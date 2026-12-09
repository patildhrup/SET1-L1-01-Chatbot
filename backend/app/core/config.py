from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# `config.py` lives in backend/app/core; the environment file lives in
# `backend/app/.env` next to the application package.
APP_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = APP_DIR / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = "Conversational AI Chatbot"
    app_version: str = "1.0.0"
    environment: str = "development"
    log_level: str = "INFO"
    cors_origins: List[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    )

    # LLM Configuration (Modular Provider)
    # Supported providers: "nvidia" (default), "groq"
    llm_provider: str = "nvidia"

    # NVIDIA NIM
    nvidia_api_key: str = ""
    nvidia_base_url: str = "https://integrate.api.nvidia.com/v1"
    nvidia_model: str = "meta/llama-3.3-70b-instruct"

    # Groq (legacy/optional fallback)
    groq_api_key: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"

    # Shared LLM settings
    llm_model: str = "meta/llama-3.3-70b-instruct"
    llm_temperature: float = 0.4
    llm_max_tokens: int = 2048
    llm_timeout_seconds: float = 30.0
    llm_max_retries: int = 3

    # Guardrails
    guardrails_enabled: bool = True

    # Rate limiting (SlowAPI)
    rate_limit_chat: str = "20/minute"
    rate_limit_conversations: str = "60/minute"

    # Conversation Memory Limits
    max_history_messages: int = 24
    max_history_tokens: int = 4500

    # Supabase Configuration
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_key: str = ""
    supabase_anon_key: str = ""
    supabase_timeout_seconds: float = 15.0

    @property
    def supabase_api_key(self) -> str:
        """Prefer service role key for server-side DB access, falling back to key/anon key."""
        return (
            self.supabase_service_role_key
            or self.supabase_key
            or self.supabase_anon_key
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
