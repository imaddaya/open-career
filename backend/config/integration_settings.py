"""Local frontend integration only; never use these settings for deployment."""

from .settings import *  # noqa: F403


# Next.js forwards relative API calls over the dedicated Docker API network.
# No forwarded-host trust or wildcard origins are needed for this local setup.
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "backend"]
CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:3100"]

# Cookies are scoped to hosts, not ports: keep the original development stack
# and the integration stack from overwriting each other's session/CSRF cookies.
SESSION_COOKIE_NAME = "open_career_integration_session"
CSRF_COOKIE_NAME = "open_career_integration_csrf"
