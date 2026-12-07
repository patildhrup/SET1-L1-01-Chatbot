"""Chat API endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from uuid import UUID

from app.core.exceptions import (
    AppError,
    LLMAuthError,
    LLMRateLimitError,
    LLMServiceError,
    LLMTimeoutError,
    ValidationError,
)
from app.core.logging import get_logger
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chat_service import ChatService

logger = get_logger(__name__)

router = APIRouter(prefix="/api/chat", tags=["Chat"])


def get_chat_service() -> ChatService:
    """Dependency injection for ChatService."""
    return ChatService()


@router.post(
    "",
    response_model=ChatResponse,
    status_code=status.HTTP_200_OK,
    summary="Send a message and get AI response",
    responses={
        400: {"description": "Invalid request"},
        422: {"description": "Validation error"},
        429: {"description": "Rate limited by LLM provider"},
        502: {"description": "LLM provider error"},
        504: {"description": "LLM timeout"},
    },
)
async def send_message(
    request: ChatRequest,
    service: ChatService = Depends(get_chat_service),
) -> ChatResponse:
    """
    Process a user message and return the AI response.

    - If `conversation_id` is provided, continues that conversation.
    - If `conversation_id` is omitted, creates a new conversation.
    - Both the user message and AI response are persisted.
    """
    try:
        conversation, user_msg, assistant_msg = await service.process_message(
            user_message=request.message,
            conversation_id=request.conversation_id,
        )
        return ChatResponse(
            conversation_id=conversation.id,
            user_message=user_msg,
            assistant_message=assistant_msg,
        )
    except ValidationError as exc:
        logger.warning("Validation error in chat", extra={"extra_fields": {"error": str(exc)}})
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=exc.message)
    except LLMAuthError as exc:
        logger.error("LLM auth error", extra={"extra_fields": {"error": str(exc)}})
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except LLMRateLimitError as exc:
        logger.warning("LLM rate limit", extra={"extra_fields": {"error": str(exc)}})
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except LLMTimeoutError as exc:
        logger.warning("LLM timeout", extra={"extra_fields": {"error": str(exc)}})
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except LLMServiceError as exc:
        logger.error("LLM service error", extra={"extra_fields": {"error": str(exc)}})
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except AppError as exc:
        logger.error("Application error in chat", extra={"extra_fields": {"error": str(exc), "error_code": exc.error_code}})
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        logger.exception("Unexpected error in chat endpoint")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while processing your message.",
        )