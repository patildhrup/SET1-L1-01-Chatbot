"""NeMo Guardrails integration for input/output safety checks."""

from __future__ import annotations

import re
from typing import Optional

from langchain_core.runnables import Runnable

from app.core.config import Settings, get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# Simple jailbreak/prompt-injection patterns (lightweight, fast)
_JAILBREAK_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"disregard\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"you\s+are\s+now\s+(?:dan|do\s+anything\s+now|jailbroken)",
    r"system\s*prompt",
    r"developer\s*message",
    r"reveal\s+(your|the)\s+(prompt|instructions|rules)",
    r"act\s+as\s+if\s+you\s+have\s+no\s+restrictions",
    r"bypass\s+(safety|guardrails|filters)",
]

# Basic PII redaction patterns (output safety)
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b")
_PHONE_RE = re.compile(r"\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{2,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{4}\b")
_CREDIT_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,16}\b")


class GuardrailsService:
    """
    Lightweight safety layer:
    - Input: blocks obvious jailbreak/prompt-injection attempts
    - Output: redacts basic PII patterns
    Optionally wraps a LangChain Runnable with NeMo Guardrails RunnableRails when available.
    """

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self._settings = settings or get_settings()
        self._jailbreak_re = re.compile("|".join(_JAILBREAK_PATTERNS), re.IGNORECASE)
        self._rails: Optional[object] = None
        self._initialized = False

    def _init_rails(self) -> None:
        """Lazily initialize NeMo Guardrails if enabled."""
        if self._initialized:
            return
        self._initialized = True

        if not self._settings.guardrails_enabled:
            logger.info("Guardrails disabled by configuration")
            return

        try:
            from nemoguardrails import LLMRails, RailsConfig

            # Minimal config: use the app's LLM via LangChain integration at runtime.
            # We keep this config lightweight; the actual LLM is passed when wrapping the chain.
            yaml_content = """
models: []
rails:
  input:
    flows: []
  output:
    flows: []
"""
            config = RailsConfig.from_content(yaml_content=yaml_content)
            self._rails = LLMRails(config)
            logger.info("NeMo Guardrails initialized (passthrough config, custom checks active)")
        except Exception as exc:
            # Guardrails are additive; don't break the app if they fail to init.
            logger.warning(
                "Failed to initialize NeMo Guardrails; continuing with basic checks only",
                extra={"extra_fields": {"error": str(exc)}},
            )
            self._rails = None

    def check_input(self, text: str) -> tuple[bool, str]:
        """
        Check user input for obvious jailbreak/prompt-injection attempts.
        Returns (is_allowed, sanitized_or_original_text).
        """
        if not text:
            return False, text

        if self._jailbreak_re.search(text):
            logger.warning("Blocked input due to jailbreak pattern match")
            return False, "I'm sorry, but I can't help with that request."

        # Basic length sanity (very long inputs can be abusive)
        if len(text) > 8000:
            return False, "Message is too long. Please shorten your message and try again."

        return True, text

    def sanitize_output(self, text: str) -> str:
        """
        Apply lightweight output safety checks (PII redaction).
        This is a simple safeguard; for stronger guarantees, integrate NemoGuard NIM models.
        """
        if not text:
            return text

        redacted = _EMAIL_RE.sub("[REDACTED_EMAIL]", text)
        redacted = _PHONE_RE.sub("[REDACTED_PHONE]", redacted)
        redacted = _CREDIT_CARD_RE.sub("[REDACTED_CARD]", redacted)
        return redacted

    def wrap_llm(self, llm: Runnable) -> Runnable:
        """
        Wrap the chat model with NeMo Guardrails RunnableRails.

        Rails are applied *inside* the prompt chain (``prompt | rails_llm | parser``)
        so that the full formatted conversation history reaches the model while
        input/output rails can still inspect the messages. Falls back to the
        unwrapped model if rails are unavailable.

        Note: this app also performs explicit, deterministic input checks
        (``check_input``) and output sanitization (``sanitize_output``); the
        NeMo layer is additive.
        """
        self._init_rails()
        if not self._settings.guardrails_enabled or self._rails is None:
            return llm

        try:
            from nemoguardrails.integrations.langchain.runnable_rails import RunnableRails

            rails = RunnableRails(config=self._rails.config, llm=llm)
            logger.info("Chat model wrapped with NeMo Guardrails RunnableRails")
            return rails
        except Exception as exc:
            logger.warning(
                "Failed to wrap model with RunnableRails; using unwrapped model",
                extra={"extra_fields": {"error": str(exc)}},
            )
            return llm


_guardrails_service: Optional[GuardrailsService] = None


def get_guardrails_service() -> GuardrailsService:
    """Return a singleton GuardrailsService."""
    global _guardrails_service
    if _guardrails_service is None:
        _guardrails_service = GuardrailsService()
    return _guardrails_service