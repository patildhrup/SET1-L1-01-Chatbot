"""Chat business logic: orchestrates LLM, history, and persistence."""

from typing import List, Optional
from uuid import UUID

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage
from langchain_core.runnables import Runnable, RunnableConfig
from langchain_core.runnables.history import RunnableWithMessageHistory

from app.chains.conversation_chain import build_conversation_chain
from app.core.config import get_settings
from app.core.exceptions import ConversationNotFoundError, ValidationError
from app.core.logging import get_logger
from app.database.supabase import SupabaseRepository
from app.schemas.chat import MessageOut
from app.schemas.conversation import ConversationCreate, ConversationOut, ConversationUpdate, ConversationWithMessages
from app.services.history_service import (
    TrimmedInMemoryChatHistory,
    db_rows_to_langchain_messages,
    trim_conversation_history,
)

logger = get_logger(__name__)


class ChatService:
    """
    High-level chat operations:
    - Conversation lifecycle (create, list, get, update, delete)
    - Message persistence
    - LLM invocation with history management
    """

    def __init__(self, repo: Optional[SupabaseRepository] = None) -> None:
        self._repo = repo or SupabaseRepository()
        self._settings = get_settings()
        self._chain: Optional[RunnableWithMessageHistory] = None

    @property
    def chain(self) -> RunnableWithMessageHistory:
        """Lazily build and cache the conversation chain."""
        if self._chain is None:
            self._chain = build_conversation_chain(get_session_history=self._get_session_history)
        return self._chain

    def _get_session_history(self, conversation_id: str) -> TrimmedInMemoryChatHistory:
        """
        Factory for RunnableWithMessageHistory.
        Returns a per-request history populated from the database.
        This is called automatically by RunnableWithMessageHistory for each invocation.
        """
        # Fetch fresh history each time to avoid stale state across concurrent requests
        rows = self._repo.get_messages_sync(conversation_id)
        messages = db_rows_to_langchain_messages(rows)
        trimmed = trim_conversation_history(messages)
        return TrimmedInMemoryChatHistory(initial_messages=trimmed)

    # --- Conversation CRUD ---

    async def create_conversation(self, payload: ConversationCreate) -> ConversationOut:
        """Create a new conversation."""
        title = payload.title or "New Conversation"
        row = await self._repo.create_conversation(title=title)
        logger.info("Conversation created", extra={"extra_fields": {"conversation_id": row["id"]}})
        return ConversationOut(**row)

    async def list_conversations(self, limit: int = 100) -> List[ConversationOut]:
        """List conversations ordered by most recent activity."""
        rows = await self._repo.list_conversations(limit=limit)
        return [ConversationOut(**row) for row in rows]

    async def get_conversation(self, conversation_id: UUID) -> ConversationOut:
        """Get conversation metadata by ID."""
        row = await self._repo.get_conversation(str(conversation_id))
        return ConversationOut(**row)

    async def get_conversation_with_messages(self, conversation_id: UUID) -> ConversationWithMessages:
        """Get conversation with full message history."""
        conv_row = await self._repo.get_conversation(str(conversation_id))
        msg_rows = await self._repo.get_messages(str(conversation_id))
        messages = [MessageOut(**row) for row in msg_rows]
        return ConversationWithMessages(**conv_row, messages=messages)

    async def update_conversation(self, conversation_id: UUID, payload: ConversationUpdate) -> ConversationOut:
        """Update conversation title."""
        row = await self._repo.touch_conversation(str(conversation_id), title=payload.title)
        return ConversationOut(**row)

    async def delete_conversation(self, conversation_id: UUID) -> None:
        """Delete a conversation and its messages (cascade)."""
        await self._repo.delete_conversation(str(conversation_id))
        logger.info("Conversation deleted", extra={"extra_fields": {"conversation_id": str(conversation_id)}})

    # --- Chat Processing ---

    async def process_message(
        self,
        user_message: str,
        conversation_id: Optional[UUID] = None,
    ) -> tuple[ConversationOut, MessageOut, MessageOut]:
        """
        Process a user message: persist, invoke LLM, persist response, return both messages.
        Returns (conversation, user_message_row, assistant_message_row).
        """
        # 1. Resolve or create conversation
        if conversation_id:
            conv_row = await self._repo.get_conversation(str(conversation_id))
            conv = ConversationOut(**conv_row)
        else:
            # Auto-generate title from first user message (first 50 chars)
            title = user_message[:50].strip()
            if len(user_message) > 50:
                title += "..."
            conv_row = await self._repo.create_conversation(title=title or "New Conversation")
            conv = ConversationOut(**conv_row)

        # 2. Persist user message
        user_msg_row = await self._repo.create_message(
            conversation_id=str(conv.id), role="user", content=user_message
        )
        user_msg = MessageOut(**user_msg_row)

        # 3. Invoke LLM chain with history
        # RunnableWithMessageHistory will automatically:
        # - Call _get_session_history(conv.id) to get history
        # - Pass history to the chain via the "history" key
        # - Pass user_message via the "input" key
        try:
            response_text = await self.chain.ainvoke(
                {"input": user_message},
                config=RunnableConfig(configurable={"session_id": str(conv.id)}),
            )
        except Exception as exc:
            logger.error(
                "LLM invocation failed",
                extra={"extra_fields": {"conversation_id": str(conv.id), "error": str(exc)}},
            )
            # Note: In production, you might want to keep the user message and allow retry
            # For now, we re-raise to let the API layer handle it
            raise

        # 4. Persist assistant response
        assistant_msg_row = await self._repo.create_message(
            conversation_id=str(conv.id), role="assistant", content=response_text
        )
        assistant_msg = MessageOut(**assistant_msg_row)

        # 5. Update conversation updated_at timestamp
        await self._repo.touch_conversation(str(conv.id))

        logger.info(
            "Chat turn completed",
            extra={
                "extra_fields": {
                    "conversation_id": str(conv.id),
                    "user_msg_id": str(user_msg.id),
                    "assistant_msg_id": str(assistant_msg.id),
                }
            },
        )

        return conv, user_msg, assistant_msg