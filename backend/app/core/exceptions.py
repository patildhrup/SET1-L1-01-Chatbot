from fastapi import status


class AppError(Exception):
    """Base application error mapped to a safe HTTP response."""

    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_code: str = "internal_error",
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class ValidationError(AppError):
    """Raised when user input fails domain validation."""

    def __init__(self, message: str) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            error_code="validation_error",
        )


class ConversationNotFoundError(AppError):
    """Raised when a requested conversation does not exist."""

    def __init__(self, conversation_id: str) -> None:
        super().__init__(
            message=f"Conversation '{conversation_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="conversation_not_found",
        )


class LLMAuthError(AppError):
    """Raised when LLM provider authentication fails."""

    def __init__(
        self, message: str = "LLM provider authentication failed. Check server API key configuration."
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_502_BAD_GATEWAY,
            error_code="llm_auth_error",
        )


class LLMRateLimitError(AppError):
    """Raised when the LLM provider rate-limits requests."""

    def __init__(
        self, message: str = "The AI service is currently rate-limited. Please retry shortly."
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="llm_rate_limit",
        )


class LLMTimeoutError(AppError):
    """Raised when an LLM request exceeds the configured timeout."""

    def __init__(
        self, message: str = "The AI service timed out while generating a response. Please try again."
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            error_code="llm_timeout",
        )


class LLMServiceError(AppError):
    """Raised for general upstream LLM failures."""

    def __init__(
        self, message: str = "Unable to generate a response from the AI service right now."
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_502_BAD_GATEWAY,
            error_code="llm_service_error",
        )


class DatabaseError(AppError):
    """Raised when Supabase PostgreSQL operations fail."""

    def __init__(
        self, message: str = "Database service is temporarily unavailable. Please try again."
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            error_code="database_error",
        )
