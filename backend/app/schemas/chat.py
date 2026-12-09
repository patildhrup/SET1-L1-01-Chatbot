from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class ChatRequest(BaseModel):
    """Incoming chat message payload."""

    message: str = Field(..., min_length=1, max_length=16000, description="User message text")
    conversation_id: Optional[str] = Field(
        default=None,
        description="Existing conversation UUID. If omitted, a new conversation is created.",
    )

    @field_validator("message")
    @classmethod
    def validate_non_empty_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty or whitespace only.")
        return cleaned


class MessageResponse(BaseModel):
    """Serialized chat message."""

    id: str
    conversation_id: str
    role: Literal["user", "assistant", "system"]
    content: str
    created_at: datetime


class ConversationCreateRequest(BaseModel):
    """Payload to create a new conversation."""

    title: Optional[str] = Field(default="New Conversation", max_length=120)


class ConversationResponse(BaseModel):
    """Serialized conversation metadata."""

    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class ConversationDetailResponse(ConversationResponse):
    """Conversation metadata with its messages."""

    messages: List[MessageResponse] = Field(default_factory=list)


class ChatResponse(BaseModel):
    """Structured response returned by POST /api/chat."""

    conversation_id: str
    conversation_title: str
    user_message: MessageResponse
    assistant_message: MessageResponse


class DeleteConversationResponse(BaseModel):
    """Confirmation response for conversation deletion."""

    deleted: bool
    conversation_id: str


class ErrorResponse(BaseModel):
    """Standardized API error payload."""

    error: str
    message: str
