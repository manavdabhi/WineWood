"""Bounded body reads, including chunked input and decompressed upstream content."""
import time
from uuid import uuid4

import httpx
from fastapi import HTTPException
from starlette.datastructures import Headers, MutableHeaders
from . import errors, fresh

REQUEST_BYTES = 30_000_000
MEDIA_BYTES = 100_000_000


async def download(client, method, url, limit=MEDIA_BYTES, **kwargs):
    async with client.stream(method, url, **kwargs) as response:
        body = bytearray()
        async for chunk in response.aiter_bytes(65536):
            if len(body) + len(chunk) > limit:
                raise HTTPException(502, "Provider response exceeds the size limit.")
            body.extend(chunk)
        headers = dict(response.headers)
        headers.pop("content-encoding", None)
        return httpx.Response(response.status_code, headers=headers, content=bytes(body), request=response.request)


class Guard:
    def __init__(self, app, origins):
        self.app, self.origins = app, origins

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        token = errors.request_id.set(uuid4().hex)
        started = time.monotonic()
        fresh.busy += 1
        received = 0
        status = None

        async def limited():
            nonlocal received
            event = await receive()
            received += len(event.get("body", b""))
            if received > REQUEST_BYTES:
                raise HTTPException(413, "Attachments exceed request size.")
            return event

        async def identified(event):
            nonlocal status
            if event["type"] == "http.response.start":
                status = event["status"]
                MutableHeaders(scope=event)["X-Request-ID"] = errors.request_id.get()
            await send(event)

        try:
            headers = Headers(scope=scope)
            length = headers.get("content-length", "0")
            if headers.get("origin") not in [None, *self.origins]:
                raise HTTPException(403, "Origin denied.")
            if not length.isascii() or not length.isdecimal() or len(length) > 19:
                raise HTTPException(400, "Invalid Content-Length.")
            if int(length) > REQUEST_BYTES:
                raise HTTPException(413, "Attachments exceed request size.")
            await self.app(scope, limited, identified)
        except Exception as exc:
            if status is not None:
                raise
            await errors.response(*errors.describe(exc))(scope, receive, identified)
        finally:
            fresh.busy -= 1
            errors.logger.debug("request_complete request=%s elapsed=%.3f", errors.request_id.get(), time.monotonic() - started)
            errors.request_id.reset(token)
