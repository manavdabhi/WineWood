"""Stable, sanitized errors for requests and background jobs."""
import hashlib
import json
import logging
from contextvars import ContextVar
import httpx
from starlette.exceptions import HTTPException
from fastapi.responses import JSONResponse

request_id = ContextVar("request_id", default="")
logger = logging.getLogger("uvicorn.error")


def event(name, **fields):
    # Model IDs can be supplied by the user. Log a stable reference without storing their input.
    if model := fields.pop("model", None):
        fields["modelRef"] = hashlib.sha256(model.encode()).hexdigest()[:16]
    logger.info(json.dumps({"event": name, "requestId": request_id.get(), **fields}, separators=(",", ":")))


def describe(exc, service="winewood"):
    retry = None
    if isinstance(exc, httpx.HTTPError):
        upstream = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
        if upstream:
            retry = exc.response.headers.get("retry-after")
        status, code, message = {
            401: (502, "provider_auth", "Provider rejected the configured credentials."),
            403: (502, "provider_denied", "Provider denied this request."),
            503: (503, "provider_unavailable", "Provider is temporarily unavailable."),
            504: (504, "provider_timeout", "The provider timed out."),
            429: (429, "rate_limited", "Provider rate limit reached. Try again later."),
        }.get(upstream, (502, "provider_error", "The provider could not complete this request."))
        if isinstance(exc, httpx.TimeoutException):
            status, code, message = 504, "provider_timeout", "The provider timed out."
        elif isinstance(exc, httpx.RequestError):
            status, code, message = 503, "provider_unavailable", "Cannot reach the configured service."
    elif isinstance(exc, HTTPException):
        status, message = exc.status_code, str(exc.detail)
        code = {404: "not_found", 409: "conflict", 413: "too_large", 422: "invalid_input",
                429: "queue_full", 499: "cancelled", 502: "invalid_provider_output",
                503: "unavailable", 504: "deadline"}.get(status, "request_failed")
        retry = (exc.headers or {}).get("Retry-After")
    elif isinstance(exc, TimeoutError):
        status, code, message = 504, "deadline", "Job deadline exceeded."
    elif isinstance(exc, (ValueError, KeyError, TypeError, IndexError)):
        status, code, message = 502, "invalid_provider_output", "Invalid provider response."
    else:
        status, code, message = 500, "internal_error", "WineWood could not complete the request."
    return status, dict(code=code, message=message, service=service, retryable=status in (429, 503, 504),
                        requestId=request_id.get(), retryAfter=retry)


def response(status, error):
    headers = {"Retry-After": error["retryAfter"]} if error["retryAfter"] else {}
    return JSONResponse({"detail": error["message"], "error": error}, status, headers=headers)
