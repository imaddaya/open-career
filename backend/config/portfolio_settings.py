"""Isolated portfolio verification; never connect this stack to owner data."""
from .integration_settings import *  # noqa: F403

CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:3121"]
SESSION_COOKIE_NAME = "open_career_portfolio_session"
CSRF_COOKIE_NAME = "open_career_portfolio_csrf"
