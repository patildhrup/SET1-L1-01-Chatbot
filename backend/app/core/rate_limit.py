"""SlowAPI rate limiter configuration."""

from slowapi import Limiter
from slowapi.util import get_remote_address

# Global limiter instance (keyed by client IP). In production behind a proxy,
# configure forwarded headers / trusted proxies as needed.
limiter = Limiter(key_func=get_remote_address)