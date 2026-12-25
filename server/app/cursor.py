"""Opaque page markers. They carry a position, never a permission."""

import base64
import binascii
import json

from app.errors import ApiError


def encode(*parts: str | int) -> str:
    return base64.urlsafe_b64encode(json.dumps(parts).encode()).decode().rstrip("=")


def decode(cursor: str, *types: type) -> list[str | int]:
    invalid = ApiError(400, "invalid_cursor", "The page marker is not valid.")
    try:
        parts = json.loads(base64.urlsafe_b64decode(cursor + "=" * (-len(cursor) % 4)))
    except (binascii.Error, ValueError) as error:
        raise invalid from error
    if not isinstance(parts, list) or [type(part) for part in parts] != list(types):
        raise invalid
    return parts
