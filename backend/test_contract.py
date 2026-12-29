import asyncio
import io
import json
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import httpx
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image

from . import cache, catalog, jobs, limits, main, setup


class Contract(unittest.TestCase):
    def setUp(self):
        self.tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(main, "OUT", Path(self.tmp)))
        self.enterContext(patch.dict(jobs.records, clear=True))
        self.enterContext(patch.dict(main.progress.JOBS, clear=True))
        self.client = self.enterContext(TestClient(main.app, base_url="http://localhost"))
        self.brief = dict(kind="image", modelId="cloud:test", prompt="garden", refined="garden", seed=42)

    def submit(self, job, **changes):
        return self.client.post("/api/jobs", json=self.brief | changes, headers={"Idempotency-Key": job})

    def wait_for(self, uid):
        for _ in range(200):
            status = self.client.get("/api/jobs/" + uid).json()
            if status["state"] in ("succeeded", "cancelled", "failed"):
                return status
            time.sleep(.01)
        self.fail("Job did not reach a terminal state")

    def test_safely_reject_ambiguous_setup(self):
        with patch.object(setup, "save_key") as save:
            for payload in ({}, {"typo": True}, {"key": ""}, {"operation": "remove_gateway_key", "key": "test"},
                            {"operation": "set_gateway_key", "key": "   "}, {"operation": "connect_comfy", "destination": "x"}):
                reply = self.client.post("/api/setup", json=payload)
                self.assertEqual(reply.status_code, 422)
                self.assertEqual(reply.json()["error"]["requestId"], reply.headers["x-request-id"])
            save.assert_not_called()

    def test_windows_credential_rotation(self):
        path = Path(self.tmp) / ".env"
        ring = Mock()
        with patch.object(setup, "FILE", path), patch.object(setup, "use_vault", return_value=True), patch.dict(sys.modules, keyring=ring):
            setup.save_key("private-key", "http://localhost/v1")
            reference = setup.dotenv_values(path)["WINEWOOD_CREDENTIAL"]
            self.assertNotIn("private-key", path.read_text())
            ring.set_password.assert_called_once_with("WineWood", reference, "private-key")
            setup.save_key(None)
            ring.delete_password.assert_called_once_with("WineWood", reference)
            self.assertNotIn("WINEWOOD_CREDENTIAL", path.read_text())

    def test_idempotency_result_lookup_storage_and_delete(self):
        async def work(req, record):
            record.state = "running"
            buf = io.BytesIO()
            Image.new("RGB", (256, 512)).save(buf, "PNG")
            return await main.save_output(buf.getvalue(), True, req, "test")
        with patch.object(main, "perform", work):
            first = self.submit("repeatable")
            self.assertEqual(first.status_code, 202)
            result = self.wait_for("repeatable")["result"]
            self.assertEqual((result["requestedSeed"], result["effectiveSeed"], result["width"], result["height"]), (42, None, 256, 512))
            self.assertEqual(self.submit("repeatable").json()["result"], result)
            self.assertEqual(self.submit("repeatable", seed=6).status_code, 409)
            self.assertEqual(self.client.get("/api/storage").json()["count"], 1)
            self.assertEqual(self.client.delete(result["mediaUrl"]).status_code, 204)
            self.assertEqual(self.client.get(result["mediaUrl"]).status_code, 404)
            self.assertEqual(self.client.get("/api/storage").json(), {"bytes": 0, "count": 0})

    def test_queue_cancel_and_expiry(self):
        async def pending(req, record):
            await asyncio.Event().wait()
        with patch.object(main, "perform", pending), patch.dict(jobs.LIMITS, cloud=1):
            self.assertEqual(self.submit("one").status_code, 202)
            full = self.submit("two")
            self.assertEqual((full.status_code, full.headers["retry-after"]), (429, "5"))
            self.assertEqual(self.client.delete("/api/jobs/one").json()["state"], "cancelled")
            self.assertEqual(self.submit("two").status_code, 202)
            jobs.records["one"].ended = time.monotonic() - jobs.TTL - 1
            self.assertEqual(self.client.get("/api/jobs/one").status_code, 404)
            self.assertEqual(self.client.get("/api/jobs/two").status_code, 200)
            self.client.delete("/api/jobs/two")

    def test_deadline_and_rate_limit(self):
        async def slow(req, record):
            await asyncio.sleep(5)
        with patch.object(main, "perform", slow), patch.object(jobs, "DEADLINE", .01):
            self.submit("slow")
            self.assertEqual(self.wait_for("slow")["error"]["code"], "deadline")
        async def limited(req, record):
            reply = httpx.Response(429, headers={"Retry-After": "25"}, request=httpx.Request("POST", "https://example.invalid"))
            reply.raise_for_status()
        with patch.object(main, "perform", limited):
            reply = self.client.post("/api/generate", json=self.brief)
            self.assertEqual(reply.headers["retry-after"], "25")
            self.assertEqual(reply.json()["error"]["code"], "rate_limited")

    def test_upload_and_numeric_dimensions(self):
        async def check(req, record):
            self.assertEqual(req.photos, [b"test photo"])
            self.assertEqual(req.settings.resolution, "512 × 768")
            raise HTTPException(422, "Test photo rejected.")
        with patch.object(main, "perform", check):
            brief = self.brief | {"photoMode": "edit", "jobId": "upload", "settings": {"width": 512, "height": 768}}
            reply = self.client.post("/api/jobs/uploads", data={"brief": json.dumps(brief)}, files={"photos": ("photo", b"test photo")})
            self.assertEqual(reply.status_code, 202, reply.text)
            self.assertEqual(self.wait_for("upload")["error"]["code"], "invalid_input")
        for changes in ({"modelId": "comfy:"}, {"settings": {"width": 512}}, {"settings": {"widht": 512}},
                        {"settings": {"resolution": "512 × 512", "width": 512, "height": 700}}):
            self.assertEqual(self.submit("invalid", **changes).status_code, 422)

    def test_malformed_workflow_is_reported(self):
        path = Path(self.tmp)
        (path/"broken.json").write_text('{"x":{"class_type":"SaveImage"}}')
        with patch.object(catalog, "WORKFLOWS", path):
            errors = []
            self.assertEqual(list(catalog.templates(errors)), [])
            self.assertIn("broken.json", errors[0])

    def test_invalid_remote_models(self):
        main.cloud_cache.clear()
        real = httpx.AsyncClient
        transport = httpx.MockTransport(lambda _: httpx.Response(200, json={"data": ["invalid"]}))
        with patch.object(httpx, "AsyncClient", lambda **kw: real(transport=transport, **kw)):
            reply = self.client.get("/api/models")
            self.assertEqual(reply.status_code, 502)
            self.assertEqual(reply.json()["error"]["code"], "invalid_provider_output")

    def test_chunked_request_and_upstream_limits(self):
        async def check():
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url="http://localhost") as client:
                async def chunks():
                    for part in (b'{"prompt":"', b'x'*40, b'"}'):
                        yield part
                with patch.object(limits, "REQUEST_BYTES", 32):
                    reply = await client.post("/api/refine", content=chunks(), headers={"Content-Type":"application/json"})
                    self.assertEqual(reply.status_code, 413, reply.text)
            transport = httpx.MockTransport(lambda _: httpx.Response(200, content=b'x'*40))
            async with httpx.AsyncClient(transport=transport) as client:
                with self.assertRaises(HTTPException):
                    await limits.download(client, "GET", "http://localhost", limit=32)
        asyncio.run(check())

    def test_update_waits_for_active_download(self):
        async def check():
            started, finish = asyncio.Event(), asyncio.Event()
            async def stream(scope, receive, send):
                started.set()
                await finish.wait()
            guard = limits.Guard(stream, [])
            scope = {"type": "http", "method": "GET", "path": "/api/media/test", "headers": []}
            download = asyncio.create_task(guard(scope, None, None))
            await started.wait()
            ended = []
            with patch.object(main.fresh, "stamp", return_value={"changed": 1}):
                watch = asyncio.create_task(main.fresh.watch(ended.append, .01))
                await asyncio.sleep(.05)
                self.assertEqual(ended, [])
                finish.set()
                await download
                await asyncio.wait_for(watch, 1)
                self.assertEqual(ended, [75])
        asyncio.run(check())

    def test_refresh_is_coalesced(self):
        async def check():
            calls = []
            async def load():
                calls.append(1)
                await asyncio.sleep(.01)
                return len(calls)
            memo = cache.Cache(60)
            self.assertEqual(await asyncio.gather(*(memo.get("models", load, True) for _ in range(4))), [1]*4)
            self.assertEqual(await memo.get("models", load), 1)
            self.assertEqual(await memo.get("models", load, True), 2)
        asyncio.run(check())
