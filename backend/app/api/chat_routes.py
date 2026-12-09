from typing import List

from fastapi import APIRouter, Depends, status

from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ConversationCreateRequest,
    ConversationDetailResponse,
    ConversationResponse,
    DeleteConversationResponse,
    MessageResponse,
)
from app.services.chat_service import ChatService

router = APIRouter(tags=["Chat"])


def get_chat_service() -> ChatService:
    """Dependency provider for ChatService."""
    return ChatService()


@router.post(
    "/chat",
    response_model=ChatResponse,
    status_code=status.HTTP_200_OK,
    summary="Send a message and receive an AI response",
)
async def chat_endpoint(
    payload: ChatRequest,
    service: ChatService = Depends(get_chat_service),
) -> ChatResponse:
    return await service.send_message(
        message=payload.message,
        conversation_id=payload.conversation_id,
    )


@router.post(
    "/conversations",
    response_model=ConversationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new conversation",
)
async def create_conversation(
    payload: ConversationCreateRequest | None = None,
    service: ChatService = Depends(get_chat_service),
) -> ConversationResponse:
    title = payload.title if payload else "New Conversation"
    return await service.create_conversation(title=title)


@router.get(
    "/conversations",
    response_model=List[ConversationResponse],
    status_code=status.HTTP_200_OK,
    summary="List all conversations",
)
async def list_conversations(
    service: ChatService = Depends(get_chat_service),
) -> List[ConversationResponse]:
    return await service.list_conversations()


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a conversation with its messages",
)
async def get_conversation(
    conversation_id: str,
    service: ChatService = Depends(get_chat_service),
) -> ConversationDetailResponse:
    return await service.get_conversation_detail(conversation_id)


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=List[MessageResponse],
    status_code=status.HTTP_200_OK,
    summary="Get messages for a conversation",
)
async def get_conversation_messages(
    conversation_id: str,
    service: ChatService = Depends(get_chat_service),
) -> List[MessageResponse]:
    return await service.get_conversation_messages(conversation_id)


@router.delete(
    "/conversations/{conversation_id}",
    response_model=DeleteConversationResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete a conversation and its messages",
)
async def delete_conversation(
    conversation_id: str,
    service: ChatService = Depends(get_chat_service),
) -> DeleteConversationResponse:
    await service.delete_conversation(conversation_id)
    return DeleteConversationResponse(deleted=True, conversation_id=conversation_id)
