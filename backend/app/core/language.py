"""The farmer's interface language for the current request.

The frontend proxy sends `X-Palm-Language`. It only steers the wording of new AI text;
stored records, API fields and fixed backend messages stay in English.
"""

from contextvars import ContextVar
from typing import Literal

Language = Literal["en", "ar"]
LANGUAGE_HEADER = "x-palm-language"

_current: ContextVar[Language] = ContextVar("palm_language", default="en")


def current_language() -> Language:
    return _current.get()


def set_language(value: str | None):
    """Set the language for this request; unknown values fall back to English."""
    return _current.set("ar" if value == "ar" else "en")


def reset_language(token) -> None:
    _current.reset(token)
