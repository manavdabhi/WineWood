import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from . import main


class Pipeline(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.calls = []
        self.image = True
        self.fail = False
        self.client = TestClient(main.app, base_url="http://localhost")
        self.req = dict(kind="image", modelId="hidream-o1", prompt="city")
        real = httpx.AsyncClient
        self.enterContext(patch.object(main, "OUT", Path(self.temp.name)))
        self.enterContext(patch.object(main, "gpu_ready", True))
        self.enterContext(patch.object(httpx, "AsyncClient", lambda **kw: real(
            transport=httpx.MockTransport(self.handler), **kw)))

    def handler(self, request):
        path = request.url.path
        self.calls.append(path)
        if path == "/v1/models":
            return httpx.Response(200, json={"data": [{"id": "a"}, {"id": "b"}]})
        if path == "/v1/chat/completions":
            self.assertEqual(json.loads(request.content)["model"], "b")
            return httpx.Response(200, json={"choices": [{"message": {"content": '{"prompt":"city lights"}'}}]})
        if path == "/api/chat":
            return httpx.Response(200, json={"message": {"content": '{"prompt":"city lights"}'}})
        if path == "/api/ps":
            return httpx.Response(503 if self.fail else 200, json={"models": []})
        if path == "/prompt":
            self.graph = json.loads(request.content)["prompt"]
            return httpx.Response(200, json={"prompt_id": "pid"})
        if path == "/history/pid":
            key = "images" if self.image else "audio"
            item = {"filename": "output", "subfolder": "", "type": "output"}
            return httpx.Response(200, json={"pid": {"outputs": {"13": {key: [item]}}}})
        if path == "/view":
            return httpx.Response(200, content=b"\x89PNG\r\n\x1a\n" if self.image else b"fLaC")
        self.assertIn(path, ["/api/generate", "/free", "/queue"])
        return httpx.Response(200, json={})

    def test_cloud(self):
        self.assertEqual(self.client.get("/api/models").json()["models"], ["a", "b"])
        r = self.client.post("/api/refine", json=dict(self.req, llm="api", provider="b"))
        self.assertEqual(r.json()["parts"][0]["text"], "city lights")
        self.assertNotIn("/prompt", self.calls)

    def test_local_review_then_render(self):
        self.assertEqual(self.client.post("/api/refine", json=dict(self.req, llm="local")).status_code, 200)
        self.assertEqual(self.calls, ["/queue", "/free", "/api/chat", "/api/generate", "/api/ps"])
        r = self.client.post("/api/generate", json=dict(self.req, refined="edited", seed=12))
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(self.graph["2"]["inputs"]["text"], "edited")
        self.assertEqual(self.graph["8"]["inputs"]["noise_seed"], 12)
        self.assertEqual(self.client.get(r.json()["mediaUrl"]).headers["content-type"], "image/png")

    def test_failed_unload_blocks_render(self):
        self.fail = True
        self.assertEqual(self.client.post("/api/refine", json=dict(self.req, llm="local")).status_code, 502)
        r = self.client.post("/api/generate", json=dict(self.req, refined="edited", seed=12))
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("/prompt", self.calls)

    def test_audio(self):
        self.image = False
        r = self.client.post("/api/generate", json=dict(kind="music", modelId="ace-step",
            seed=5, prompt="song", refined="soft", lyrics="edited", settings={"language":"Hindi"}))
        self.assertEqual(self.graph["2"]["inputs"]["language"], "hi")
        self.assertEqual(self.graph["2"]["inputs"]["lyrics"], "edited")
        self.assertEqual(self.client.get(r.json()["mediaUrl"]).content, b"fLaC")

    def test_validation(self):
        r = self.client.post("/api/generate", json=dict(self.req, photoMode="merge", refined="a", seed=2))
        self.assertEqual(r.status_code, 422)
        self.assertEqual(self.calls, [])
