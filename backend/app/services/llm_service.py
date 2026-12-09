from functools import lru_cache
from typing import Any, Dict, List, Optional

import httpx
from langchain_core.callbacks import (
    AsyncCallbackManagerForLLMRun,
    CallbackManagerForLLMRun,
)
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langchain_nvidia_ai_endpoints import ChatNVIDIA
from pydantic import SecretStr
from tenacity import (
    AsyncRetrying,
    Retrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.core.config import Settings, get_settings
from app.core.exceptions import (
    LLMAuthError,
    LLMRateLimitError,
    LLMServiceError,
    LLMTimeoutError,
)
from app.core.logging import get_logger

logger = get_logger(__name__)


class _TransientLLMError(Exception):
    """Internal marker for transient upstream HTTP errors eligible for retry."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _to_groq_messages(messages: List[BaseMessage]) -> List[Dict[str, str]]:
    """Convert LangChain message objects to Groq OpenAI-compatible message dicts."""
    role_map = {
        "system": "system",
        "human": "user",
        "ai": "assistant",
    }
    payload: List[Dict[str, str]] = []
    for msg in messages:
        if isinstance(msg, SystemMessage):
            role = "system"
        elif isinstance(msg, HumanMessage):
            role = "user"
        elif isinstance(msg, AIMessage):
            role = "assistant"
        else:
            role = role_map.get(msg.type, "user")

        content = msg.content if isinstance(msg.content, str) else str(msg.content)
        payload.append({"role": role, "content": content})
    return payload


def _parse_chat_result(data: Dict[str, Any], model_name: str) -> ChatResult:
    """Convert Groq JSON response into a LangChain ChatResult."""
    choices = data.get("choices") or []
    if not choices:
        raise LLMServiceError("LLM provider returned an empty response.")

    message_data = choices[0].get("message") or {}
    content = message_data.get("content") or ""
    usage = data.get("usage") or {}

    ai_message = AIMessage(
        content=content,
        response_metadata={
            "model": data.get("model", model_name),
            "finish_reason": choices[0].get("finish_reason"),
            "token_usage": usage,
        },
    )
    return ChatResult(
        generations=[ChatGeneration(message=ai_message)],
        llm_output={"token_usage": usage, "model_name": data.get("model", model_name)},
    )


def _handle_http_error(response: httpx.Response) -> None:
    """Translate HTTP error responses into domain exceptions or transient retry markers."""
    status_code = response.status_code
    if status_code in (401, 403):
        logger.error(
            "Groq authentication error",
            extra={"extra_fields": {"status_code": status_code}},
        )
        raise LLMAuthError()

    if status_code == 429:
        raise _TransientLLMError(status_code, "Groq rate limit exceeded")

    if status_code >= 500:
        raise _TransientLLMError(status_code, f"Groq server error ({status_code})")

    # Non-retryable 4xx error
    try:
        err_json = response.json()
        err_msg = err_json.get("error", {}).get("message", "Invalid request to LLM.")
    except Exception:
        err_msg = "Invalid request to LLM provider."

    logger.error(
        "Groq client error",
        extra={"extra_fields": {"status_code": status_code, "detail": err_msg}},
    )
    raise LLMServiceError(f"AI provider rejected the request: {err_msg}")


class GroqChatModel(BaseChatModel):
    """LangChain BaseChatModel implementation backed by Groq's chat completions API."""

    api_key: SecretStr
    base_url: str = "https://api.groq.com/openai/v1"
    model: str = "llama-3.3-70b-versatile"
    temperature: float = 0.4
    max_tokens: int = 2048
    timeout: float = 30.0
    max_retries: int = 3

    @property
    def _llm_type(self) -> str:
        return "groq-chat"

    @property
    def _identifying_params(self) -> Dict[str, Any]:
        return {
            "model": self.model,
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "timeout": self.timeout,
        }

    def _build_request_body(
        self, messages: List[BaseMessage], stop: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        body: Dict[str, Any] = {
            "model": self.model,
            "messages": _to_groq_messages(messages),
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
        }
        if stop:
            body["stop"] = stop
        return body

    def _build_headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key.get_secret_value()}",
            "Content-Type": "application/json",
        }

    def _generate(
        self,
        messages: List[BaseMessage],
        stop: Optional[List[str]] = None,
        run_manager: Optional[CallbackManagerForLLMRun] = None,
        **kwargs: Any,
    ) -> ChatResult:
        url = f"{self.base_url.rstrip('/')}/chat/completions"
        body = self._build_request_body(messages, stop)
        headers = self._build_headers()

        try:
            for attempt in Retrying(
                stop=stop_after_attempt(max(1, self.max_retries)),
                wait=wait_exponential(multiplier=1, min=1, max=8),
                retry=retry_if_exception_type(
                    (_TransientLLMError, httpx.TimeoutException, httpx.ConnectError)
                ),
                reraise=True,
            ):
                with attempt:
                    with httpx.Client(timeout=self.timeout) as client:
                        response = client.post(url, json=body, headers=headers)
                    if response.status_code >= 400:
                        _handle_http_error(response)
                    return _parse_chat_result(response.json(), self.model)
        except _TransientLLMError as exc:
            if exc.status_code == 429:
                raise LLMRateLimitError() from exc
            raise LLMServiceError() from exc
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError() from exc
        except httpx.RequestError as exc:
            logger.error("Network error calling Groq", extra={"extra_fields": {"error": str(exc)}})
            raise LLMServiceError("Network error while contacting AI provider.") from exc

        raise LLMServiceError()

    async def _agenerate(
        self,
        messages: List[BaseMessage],
        stop: Optional[List[str]] = None,
        run_manager: Optional[AsyncCallbackManagerForLLMRun] = None,
        **kwargs: Any,
    ) -> ChatResult:
        url = f"{self.base_url.rstrip('/')}/chat/completions"
        body = self._build_request_body(messages, stop)
        headers = self._build_headers()

        try:
            async for attempt in AsyncRetrying(
                stop=stop_after_attempt(max(1, self.max_retries)),
                wait=wait_exponential(multiplier=1, min=1, max=8),
                retry=retry_if_exception_type(
                    (_TransientLLMError, httpx.TimeoutException, httpx.ConnectError)
                ),
                reraise=True,
            ):
                with attempt:
                    async with httpx.AsyncClient(timeout=self.timeout) as client:
                        response = await client.post(url, json=body, headers=headers)
                    if response.status_code >= 400:
                        _handle_http_error(response)
                    return _parse_chat_result(response.json(), self.model)
        except _TransientLLMError as exc:
            logger.warning(
                "Groq transient error exhausted retries",
                extra={"extra_fields": {"status_code": exc.status_code}},
            )
            if exc.status_code == 429:
                raise LLMRateLimitError() from exc
            raise LLMServiceError() from exc
        except httpx.TimeoutException as exc:
            logger.warning("Groq request timed out")
            raise LLMTimeoutError() from exc
        except httpx.RequestError as exc:
            logger.error("Network error calling Groq", extra={"extra_fields": {"error": str(exc)}})
            raise LLMServiceError("Network error while contacting AI provider.") from exc

        raise LLMServiceError()


def _build_chat_model(cfg: Settings) -> BaseChatModel:
    """Construct the chat model for the configured provider."""
    provider = cfg.llm_provider.lower().strip()

    if provider == "nvidia":
        if not cfg.nvidia_api_key:
            raise LLMAuthError("NVIDIA_API_KEY is not configured.")

        model_name = cfg.nvidia_model or cfg.llm_model
        try:
            # ChatNVIDIA uses `max_completion_tokens` (not max_tokens) and does not
            # expose max_retries/timeout as top-level fields. Retries/timeouts are
            # handled by the chain invocation layer (see ChatService) and the
            # underlying HTTP client respectively.
            return ChatNVIDIA(
                model=model_name,
                nvidia_api_key=cfg.nvidia_api_key,
                base_url=cfg.nvidia_base_url,
                temperature=cfg.llm_temperature,
                max_completion_tokens=cfg.llm_max_tokens,
            )
        except Exception as exc:
            logger.error(
                "Failed to initialize NVIDIA NIM model",
                extra={"extra_fields": {"error": str(exc)}},
            )
            raise LLMServiceError("Failed to initialize NVIDIA NIM model.") from exc

    if provider == "groq":
        if not cfg.groq_api_key:
            raise LLMAuthError("GROQ_API_KEY is not configured.")
        model_name = (
            cfg.llm_model
            if cfg.llm_model and "/" not in cfg.llm_model
            else "llama-3.3-70b-versatile"
        )
        return GroqChatModel(
            api_key=SecretStr(cfg.groq_api_key),
            base_url=cfg.groq_base_url,
            model=model_name,
            temperature=cfg.llm_temperature,
            max_tokens=cfg.llm_max_tokens,
            timeout=cfg.llm_timeout_seconds,
            max_retries=cfg.llm_max_retries,
        )

    raise LLMServiceError(f"Unsupported LLM provider: {cfg.llm_provider}")


@lru_cache(maxsize=4)
def _get_chat_model_cached(signature: str) -> BaseChatModel:
    """Cached wrapper so the model/client is constructed once per configuration."""
    return _build_chat_model(get_settings())


def _settings_signature(cfg: Settings) -> str:
    return "|".join(
        [
            cfg.llm_provider,
            cfg.nvidia_model,
            cfg.llm_model,
            str(cfg.llm_temperature),
            str(cfg.llm_max_tokens),
            "nvidia-key-set" if cfg.nvidia_api_key else "nvidia-key-missing",
            "groq-key-set" if cfg.groq_api_key else "groq-key-missing",
        ]
    )


def get_chat_model(settings: Optional[Settings] = None) -> BaseChatModel:
    """
    Factory that returns the configured LangChain chat model.
    Supports NVIDIA NIM (default) and Groq as a fallback provider.
    The instance is cached per configuration signature to avoid rebuilding
    clients on every request.
    """
    cfg = settings or get_settings()
    return _get_chat_model_cached(_settings_signature(cfg))
