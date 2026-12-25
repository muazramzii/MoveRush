"""Display names: public pseudonyms, unique after removing what the eye skips over."""

import re
import unicodedata

_SPACES = re.compile(r"\s+")
_SEPARATORS = re.compile(r"[ ._-]")
_RESERVED = {"admin", "administrator", "moderator", "moverush", "support", "system"}


def clean_display_name(raw: str) -> str:
    name = _SPACES.sub(" ", unicodedata.normalize("NFKC", raw)).strip()
    if not 3 <= len(name) <= 20:
        raise ValueError("A display name has 3 to 20 characters.")
    if any(c not in " ._-" and unicodedata.category(c)[0] not in "LMN" for c in name):
        raise ValueError("A display name uses letters, numbers, spaces, dots, dashes, underscores.")
    if display_name_key(name) in _RESERVED or len(display_name_key(name)) < 3:
        raise ValueError("This display name is not available.")
    return name


def display_name_key(name: str) -> str:
    return _SEPARATORS.sub("", unicodedata.normalize("NFKC", name).casefold())
