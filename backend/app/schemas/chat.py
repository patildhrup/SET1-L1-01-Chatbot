"""Chat request/response schemas."""

from datetime import datetime
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class ChatRequest(BaseModel):
    """Incoming chat message from the client."""

    message: str = Field(..., min_length=1, max_length=8000, description="User message content")
    conversation_id: Optional[UUID] = Field(
        default=None, description="Existing conversation ID; omit to create a new one"
    )

    @field_validator("message")
    @classmethod
    def message_not_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Message cannot be empty or whitespace only.")
        return v.strip()


class MessageOut(BaseModel):
    """A single message in a conversation (user or assistant)."""

    id: UUID
    conversation_id: UUID
    role: Literal["user", "assistant", "system"]
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatResponse(BaseModel):
    """Response returned after processing a chat message."""

    conversation_id: UUID
    user_message: MessageOut
    assistant_message: MessageOut