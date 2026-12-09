"""Conversation management API endpoints."""

from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException, Request, status, Query
from uuid import UUID

from app.core.config import get_settings
from app.core.exceptions import (
    AppError,
    ConversationNotFoundError,
    DatabaseError,
    ValidationError,
)
from app.core.logging import get_logger
from app.core.rate_limit import limiter
from app.schemas.conversation import ConversationCreate, ConversationOut, ConversationUpdate, ConversationWithMessages
from app.services.chat_service import ChatService

logger = get_logger(__name__)

router = APIRouter(prefix="/api/conversations", tags=["Conversations"])


@lru_cache(maxsize=1)
def get_chat_service() -> ChatService:
    """Dependency injection for ChatService (cached singleton to reuse the chain)."""
    return ChatService()


@router.post(
    "",
    response_model=ConversationOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new conversation",
    responses={422: {"description": "Validation error"}, 503: {"description": "Database unavailable"}},
)
@limiter.limit(get_settings().rate_limit_conversations)
async def create_conversation(
    request: Request,
    payload: ConversationCreate,
    service: ChatService = Depends(get_chat_service),
) -> ConversationOut:
    """Create a new empty conversation."""
    try:
        return await service.create_conversation(payload)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=exc.message)
    except DatabaseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error creating conversation")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while creating the conversation.",
        )


@router.get(
    "",
    response_model=list[ConversationOut],
    status_code=status.HTTP_200_OK,
    summary="List all conversations",
    responses={503: {"description": "Database unavailable"}},
)
@limiter.limit(get_settings().rate_limit_conversations)
async def list_conversations(
    request: Request,
    limit: int = Query(default=50, ge=1, le=200, description="Maximum number of conversations to return"),
    service: ChatService = Depends(get_chat_service),
) -> list[ConversationOut]:
    """List conversations ordered by most recent activity."""
    try:
        return await service.list_conversations(limit=limit)
    except DatabaseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error listing conversations")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while listing conversations.",
        )


@router.get(
    "/{conversation_id}",
    response_model=ConversationOut,
    status_code=status.HTTP_200_OK,
    summary="Get conversation metadata",
    responses={404: {"description": "Conversation not found"}, 503: {"description": "Database unavailable"}},
)
@limiter.limit(get_settings().rate_limit_conversations)
async def get_conversation(
    request: Request,
    conversation_id: UUID,
    service: ChatService = Depends(get_chat_service),
) -> ConversationOut:
    """Get conversation metadata by ID."""
    try:
        return await service.get_conversation(conversation_id)
    except ConversationNotFoundError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except DatabaseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error getting conversation")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while retrieving the conversation.",
        )


@router.get(
    "/{conversation_id}/messages",
    response_model=ConversationWithMessages,
    status_code=status.HTTP_200_OK,
    summary="Get conversation with full message history",
    responses={404: {"description": "Conversation not found"}, 503: {"description": "Database unavailable"}},
)
@limiter.limit(get_settings().rate_limit_conversations)
async def get_conversation_messages(
    request: Request,
    conversation_id: UUID,
    service: ChatService = Depends(get_chat_service),
) -> ConversationWithMessages:
    """Get conversation with all its messages."""
    try:
        return await service.get_conversation_with_messages(conversation_id)
    except ConversationNotFoundError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except DatabaseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error getting conversation messages")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while retrieving messages.",
        )


@router.patch(
    "/{conversation_id}",
    response_model=ConversationOut,
    status_code=status.HTTP_200_OK,
    summary="Update conversation (e.g., rename)",
    responses={
        404: {"description": "Conversation not found"},
        422: {"description": "Validation error"},
        503: {"description": "Database unavailable"},
    },
)
@limiter.limit(get_settings().rate_limit_conversations)
async def update_conversation(
    request: Request,
    conversation_id: UUID,
    payload: ConversationUpdate,
    service: ChatService = Depends(get_chat_service),
) -> ConversationOut:
    """Update conversation title."""
    try:
        return await service.update_conversation(conversation_id, payload)
    except ConversationNotFoundError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=exc.message)
    except DatabaseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error updating conversation")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while updating the conversation.",
        )


@router.delete(
    "/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a conversation",
    responses={404: {"description": "Conversation not found"}, 503: {"description": "Database unavailable"}},
)
@limiter.limit(get_settings().rate_limit_conversations)
async def delete_conversation(
    request: Request,
    conversation_id: UUID,
    service: ChatService = Depends(get_chat_service),
) -> None:
    """Delete a conversation and all its messages."""
    try:
        await service.delete_conversation(conversation_id)
    except ConversationNotFoundError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except DatabaseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error deleting conversation")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while deleting the conversation.",
        )