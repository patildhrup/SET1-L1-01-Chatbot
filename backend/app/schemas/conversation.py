"""Conversation request/response schemas."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class ConversationCreate(BaseModel):
    """Payload for creating a new conversation."""

    title: Optional[str] = Field(default=None, max_length=120, description="Optional conversation title")

    @field_validator("title")
    @classmethod
    def title_not_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and not v.strip():
            return None
        return v.strip() if v else None


class ConversationUpdate(BaseModel):
    """Payload for updating a conversation (e.g., renaming)."""

    title: str = Field(..., min_length=1, max_length=120, description="New conversation title")

    @field_validator("title")
    @classmethod
    def title_not_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Title cannot be empty or whitespace only.")
        return v.strip()


class ConversationOut(BaseModel):
    """Conversation metadata returned to the client."""

    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ConversationWithMessages(ConversationOut):
    """Conversation with its full message history."""

    messages: List["MessageOut"] = []

    model_config = {"from_attributes": True}


# Forward reference resolution
from .chat import MessageOut  # noqa: E402

ConversationWithMessages.model_rebuild()