"""One error shape for every failure, with a code the client can translate."""

import logging
import traceback
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, OperationalError
from starlette.exceptions import HTTPException

logger = logging.getLogger("moverush.api")

_HTTP_CODES = {404: "not_found", 405: "method_not_allowed", 413: "body_too_large"}


class ApiError(Exception):
    def __init__(
        self, status: int, code: str, message: str, headers: dict[str, str] | None = None
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.headers = headers


def error_response(
    request: Request,
    status: int,
    code: str,
    message: str,
    *,
    headers: dict[str, str] | None = None,
    fields: list[dict[str, Any]] | None = None,
) -> JSONResponse:
    error: dict[str, Any] = {
        "code": code,
        "message": message,
        "request_id": getattr(request.state, "request_id", None),
    }
    if fields:
        error["fields"] = fields
    return JSONResponse({"error": error}, status_code=status, headers=headers)


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def _api_error(request: Request, error: ApiError) -> JSONResponse:
        return error_response(
            request, error.status, error.code, error.message, headers=error.headers
        )

    @app.exception_handler(RequestValidationError)
    def _invalid(request: Request, error: RequestValidationError) -> JSONResponse:
        # The rejected value is left out on purpose: it can be a password.
        fields = [
            {"path": ".".join(str(part) for part in item["loc"]), "problem": item["type"]}
            for item in error.errors()[:20]
        ]
        return error_response(
            request, 422, "validation_error", "The request is not valid.", fields=fields
        )

    @app.exception_handler(HTTPException)
    def _http(request: Request, error: HTTPException) -> JSONResponse:
        code = _HTTP_CODES.get(error.status_code, "http_error")
        return error_response(request, error.status_code, code, str(error.detail))

    @app.exception_handler(OperationalError)
    def _database(request: Request, error: OperationalError) -> JSONResponse:
        logger.error("database unavailable", extra={"error_type": type(error.orig).__name__})
        return error_response(
            request,
            503,
            "service_unavailable",
            "The service is temporarily unavailable.",
            headers={"Retry-After": "5"},
        )

    @app.exception_handler(DBAPIError)
    def _unexpected(request: Request, error: DBAPIError) -> JSONResponse:
        # PostgreSQL repeats the refused row in its message, so only the kind and place are logged.
        diagnosis = getattr(error.orig, "diag", None)
        logger.error(
            "unexpected database error",
            extra={
                "request_id": getattr(request.state, "request_id", None),
                "error_type": type(error.orig).__name__,
                "constraint": getattr(diagnosis, "constraint_name", None),
                "column": getattr(diagnosis, "column_name", None),
                "trace": traceback.format_tb(error.__traceback__),
            },
        )
        return error_response(request, 500, "internal_error", "Something went wrong.")
