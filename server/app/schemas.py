"""Shared response and request building blocks."""

from pydantic import BaseModel, ConfigDict


class Payload(BaseModel):
    """Request body. Unknown fields are refused instead of silently dropped."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)


class View(BaseModel):
    model_config = ConfigDict(from_attributes=True)
