from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

import httpx

from app.core.config import Settings, get_settings
from app.core.exceptions import ConversationNotFoundError, DatabaseError, ValidationError
from app.core.logging import get_logger

logger = get_logger(__name__)


def validate_uuid(value: str, field_name: str = "conversation_id") -> str:
    """Validate UUID string format and return normalized string."""
    try:
        return str(UUID(value))
    except (ValueError, TypeError) as exc:
        raise ValidationError(f"Invalid {field_name}: '{value}' is not a valid UUID.") from exc


class SupabaseRepository:
    """Async data-access layer for Supabase PostgreSQL via PostgREST."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self._settings = settings or get_settings()
        if not self._settings.supabase_url or not self._settings.supabase_api_key:
            raise DatabaseError("Supabase credentials are not configured.")

        self._base_url = f"{self._settings.supabase_url.rstrip('/')}/rest/v1"
        self._headers = {
            "apikey": self._settings.supabase_api_key,
            "Authorization": f"Bearer {self._settings.supabase_api_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }
        self._timeout = self._settings.supabase_timeout_seconds

    async def _request(
        self,
        method: str,
        path: str,
        params: Optional[Dict[str, str]] = None,
        json_body: Optional[Dict[str, Any]] = None,
        extra_headers: Optional[Dict[str, str]] = None,
    ) -> Any:
        url = f"{self._base_url}/{path.lstrip('/')}"
        headers = dict(self._headers)
        if extra_headers:
            headers.update(extra_headers)

        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.request(
                    method=method,
                    url=url,
                    params=params,
                    json=json_body,
                    headers=headers,
                )
        except httpx.TimeoutException as exc:
            logger.error("Supabase request timed out", extra={"extra_fields": {"path": path}})
            raise DatabaseError("Database request timed out.") from exc
        except httpx.RequestError as exc:
            logger.error(
                "Supabase connection error",
                extra={"extra_fields": {"path": path, "error": str(exc)}},
            )
            raise DatabaseError("Unable to connect to the database.") from exc

        if response.status_code >= 400:
            logger.error(
                "Supabase HTTP error",
                extra={
                    "extra_fields": {
                        "path": path,
                        "status_code": response.status_code,
                        "body": response.text[:300],
                    }
                },
            )
            raise DatabaseError("Database operation failed.")

        if not response.content:
            return None
        return response.json()

    async def create_conversation(self, title: str = "New Conversation") -> Dict[str, Any]:
        """Insert a new conversation row and return it."""
        clean_title = (title or "New Conversation").strip()[:120] or "New Conversation"
        rows = await self._request(
            "POST",
            "conversations",
            json_body={"title": clean_title},
        )
        if not rows:
            raise DatabaseError("Failed to create conversation.")
        return rows[0]

    async def list_conversations(self, limit: int = 100) -> List[Dict[str, Any]]:
        """List conversations ordered by most recently updated."""
        rows = await self._request(
            "GET",
            "conversations",
            params={
                "select": "id,title,created_at,updated_at",
                "order": "updated_at.desc",
                "limit": str(limit),
            },
        )
        return rows or []

    async def get_conversation(self, conversation_id: str) -> Dict[str, Any]:
        """Fetch a single conversation by ID or raise ConversationNotFoundError."""
        cid = validate_uuid(conversation_id)
        rows = await self._request(
            "GET",
            "conversations",
            params={
                "select": "id,title,created_at,updated_at",
                "id": f"eq.{cid}",
                "limit": "1",
            },
        )
        if not rows:
            raise ConversationNotFoundError(cid)
        return rows[0]

    async def touch_conversation(
        self, conversation_id: str, title: Optional[str] = None
    ) -> Dict[str, Any]:
        """Update conversation updated_at timestamp and optionally its title."""
        cid = validate_uuid(conversation_id)
        payload: Dict[str, Any] = {
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        if title is not None:
            payload["title"] = title.strip()[:120] or "New Conversation"

        rows = await self._request(
            "PATCH",
            "conversations",
            params={"id": f"eq.{cid}"},
            json_body=payload,
        )
        if not rows:
            raise ConversationNotFoundError(cid)
        return rows[0]

    async def delete_conversation(self, conversation_id: str) -> None:
        """Delete a conversation (cascade deletes its messages)."""
        cid = validate_uuid(conversation_id)
        rows = await self._request(
            "DELETE",
            "conversations",
            params={"id": f"eq.{cid}"},
        )
        if not rows:
            raise ConversationNotFoundError(cid)

    async def get_messages(self, conversation_id: str) -> List[Dict[str, Any]]:
        """Retrieve all messages for a conversation ordered chronologically."""
        cid = validate_uuid(conversation_id)
        # Ensure conversation exists first
        await self.get_conversation(cid)
        rows = await self._request(
            "GET",
            "messages",
            params={
                "select": "id,conversation_id,role,content,created_at",
                "conversation_id": f"eq.{cid}",
                "order": "created_at.asc",
            },
        )
        return rows or []

    async def create_message(
        self, conversation_id: str, role: str, content: str
    ) -> Dict[str, Any]:
        """Persist a single message row."""
        cid = validate_uuid(conversation_id)
        rows = await self._request(
            "POST",
            "messages",
            json_body={
                "conversation_id": cid,
                "role": role,
                "content": content,
            },
        )
        if not rows:
            raise DatabaseError("Failed to persist message.")
        return rows[0]

    # --- Synchronous methods (used to load history for the prompt chain) ---

    def _request_sync(
        self,
        method: str,
        path: str,
        params: Optional[Dict[str, str]] = None,
        json_body: Optional[Dict[str, Any]] = None,
        extra_headers: Optional[Dict[str, str]] = None,
    ) -> Any:
        """Synchronous version of _request for use in sync callbacks."""
        url = f"{self._base_url}/{path.lstrip('/')}"
        headers = dict(self._headers)
        if extra_headers:
            headers.update(extra_headers)

        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.request(
                    method=method,
                    url=url,
                    params=params,
                    json=json_body,
                    headers=headers,
                )
        except httpx.TimeoutException as exc:
            logger.error("Supabase request timed out", extra={"extra_fields": {"path": path}})
            raise DatabaseError("Database request timed out.") from exc
        except httpx.RequestError as exc:
            logger.error(
                "Supabase connection error",
                extra={"extra_fields": {"path": path, "error": str(exc)}},
            )
            raise DatabaseError("Unable to connect to the database.") from exc

        if response.status_code >= 400:
            logger.error(
                "Supabase HTTP error",
                extra={
                    "extra_fields": {
                        "path": path,
                        "status_code": response.status_code,
                        "body": response.text[:300],
                    }
                },
            )
            raise DatabaseError("Database operation failed.")

        if not response.content:
            return None
        return response.json()

    def get_messages_sync(self, conversation_id: str) -> List[Dict[str, Any]]:
        """Synchronous: retrieve all messages for a conversation ordered chronologically."""
        cid = validate_uuid(conversation_id)
        # Ensure conversation exists first
        self.get_conversation_sync(cid)
        rows = self._request_sync(
            "GET",
            "messages",
            params={
                "select": "id,conversation_id,role,content,created_at",
                "conversation_id": f"eq.{cid}",
                "order": "created_at.asc",
            },
        )
        return rows or []

    def get_conversation_sync(self, conversation_id: str) -> Dict[str, Any]:
        """Synchronous: fetch a single conversation by ID or raise ConversationNotFoundError."""
        cid = validate_uuid(conversation_id)
        rows = self._request_sync(
            "GET",
            "conversations",
            params={
                "select": "id,title,created_at,updated_at",
                "id": f"eq.{cid}",
                "limit": "1",
            },
        )
        if not rows:
            raise ConversationNotFoundError(cid)
        return rows[0]
