import asyncio
from collections import defaultdict
from typing import Dict, List, Optional

from app.chains.conversation_chain import build_conversation_chain
from app.core.exceptions import ValidationError
from app.core.logging import get_logger
from app.database.supabase import SupabaseRepository
from app.schemas.chat import (
    ChatResponse,
    ConversationDetailResponse,
    ConversationResponse,
    MessageResponse,
)
from app.services.history_service import (
    TrimmedInMemoryChatHistory,
    db_rows_to_langchain_messages,
    trim_conversation_history,
)

logger = get_logger(__name__)

# Per-conversation locks to serialize concurrent turns in the same session safely
_conversation_locks: Dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)


def _derive_title_from_message(message: str) -> str:
    """Create a concise conversation title from the first user message."""
    single_line = " ".join(message.strip().split())
    if len(single_line) <= 50:
        return single_line
    return single_line[:47].rstrip() + "..."


class ChatService:
    """Coordinates conversation memory, LangChain execution, and Supabase persistence."""

    def __init__(self, repository: Optional[SupabaseRepository] = None) -> None:
        self._repo = repository or SupabaseRepository()

    async def create_conversation(self, title: Optional[str] = None) -> ConversationResponse:
        row = await self._repo.create_conversation(title=title or "New Conversation")
        return ConversationResponse(**row)

    async def list_conversations(self) -> List[ConversationResponse]:
        rows = await self._repo.list_conversations()
        return [ConversationResponse(**row) for row in rows]

    async def get_conversation_detail(
        self, conversation_id: str
    ) -> ConversationDetailResponse:
        conv = await self._repo.get_conversation(conversation_id)
        msgs = await self._repo.get_messages(conversation_id)
        return ConversationDetailResponse(
            **conv,
            messages=[MessageResponse(**m) for m in msgs],
        )

    async def get_conversation_messages(
        self, conversation_id: str
    ) -> List[MessageResponse]:
        rows = await self._repo.get_messages(conversation_id)
        return [MessageResponse(**row) for row in rows]

    async def delete_conversation(self, conversation_id: str) -> None:
        await self._repo.delete_conversation(conversation_id)
        _conversation_locks.pop(conversation_id, None)

    async def send_message(
        self, message: str, conversation_id: Optional[str] = None
    ) -> ChatResponse:
        clean_message = (message or "").strip()
        if not clean_message:
            raise ValidationError("Message cannot be empty.")

        if conversation_id:
            conversation = await self._repo.get_conversation(conversation_id)
            cid = conversation["id"]
        else:
            conversation = await self._repo.create_conversation(
                title=_derive_title_from_message(clean_message)
            )
            cid = conversation["id"]

        lock = _conversation_locks[cid]
        async with lock:
            # 1. Load & trim existing conversation history
            existing_rows = await self._repo.get_messages(cid)
            lc_messages = db_rows_to_langchain_messages(existing_rows)
            trimmed_history = trim_conversation_history(lc_messages)

            session_history = TrimmedInMemoryChatHistory(initial_messages=trimmed_history)

            # 2. Build and execute the LCEL conversation chain
            chain = build_conversation_chain(
                get_session_history=lambda _sid: session_history
            )
            logger.info(
                "Executing conversation chain",
                extra={
                    "extra_fields": {
                        "conversation_id": cid,
                        "history_messages": len(trimmed_history),
                    }
                },
            )
            assistant_text = await chain.ainvoke(
                {"input": clean_message},
                config={"configurable": {"session_id": cid}},
            )

            # 3. Persist user and assistant messages once after successful generation
            user_row = await self._repo.create_message(
                conversation_id=cid,
                role="user",
                content=clean_message,
            )
            assistant_row = await self._repo.create_message(
                conversation_id=cid,
                role="assistant",
                content=assistant_text,
            )

            # 4. Update conversation title if it is still the default and update timestamp
            new_title = None
            if conversation.get("title") == "New Conversation" and not existing_rows:
                new_title = _derive_title_from_message(clean_message)
            updated_conv = await self._repo.touch_conversation(cid, title=new_title)

        return ChatResponse(
            conversation_id=cid,
            conversation_title=updated_conv["title"],
            user_message=MessageResponse(**user_row),
            assistant_message=MessageResponse(**assistant_row),
        )
