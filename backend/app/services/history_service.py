from typing import Dict, List, Optional, Sequence

from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, trim_messages

from app.core.config import get_settings


def estimate_message_tokens(messages: Sequence[BaseMessage]) -> int:
    """
    Lightweight token estimator (~4 chars per token + per-message overhead).
    Avoids downloading external tokenizers at runtime while keeping context bounded.
    """
    total = 0
    for msg in messages:
        content = msg.content if isinstance(msg.content, str) else str(msg.content)
        total += max(1, len(content) // 4) + 4
    return total


class TrimmedInMemoryChatHistory(BaseChatMessageHistory):
    """
    Per-request isolated chat history populated from persisted database rows.
    Database persistence is handled explicitly by ChatService to prevent duplicate writes.
    """

    def __init__(self, initial_messages: Optional[List[BaseMessage]] = None) -> None:
        self._messages: List[BaseMessage] = list(initial_messages or [])

    @property
    def messages(self) -> List[BaseMessage]:
        return list(self._messages)

    def add_messages(self, messages: Sequence[BaseMessage]) -> None:
        self._messages.extend(messages)

    def clear(self) -> None:
        self._messages.clear()


def db_rows_to_langchain_messages(rows: List[Dict[str, str]]) -> List[BaseMessage]:
    """Convert database message dicts into LangChain BaseMessage objects."""
    converted: List[BaseMessage] = []
    for row in rows:
        role = (row.get("role") or "").lower()
        content = row.get("content") or ""
        if role == "user":
            converted.append(HumanMessage(content=content))
        elif role == "assistant":
            converted.append(AIMessage(content=content))
        elif role == "system":
            converted.append(SystemMessage(content=content))
    return converted


def trim_conversation_history(
    messages: List[BaseMessage],
    max_messages: int | None = None,
    max_tokens: int | None = None,
) -> List[BaseMessage]:
    """
    Trim conversation history to both a message-count window and a token budget,
    preserving the most recent turns.
    """
    if not messages:
        return []

    settings = get_settings()
    msg_limit = max_messages if max_messages is not None else settings.max_history_messages
    token_limit = max_tokens if max_tokens is not None else settings.max_history_tokens

    recent_slice = messages[-msg_limit:] if msg_limit > 0 else messages
    trimmed = trim_messages(
        recent_slice,
        max_tokens=token_limit,
        strategy="last",
        token_counter=estimate_message_tokens,
        include_system=True,
        allow_partial=False,
    )
    return list(trimmed)
