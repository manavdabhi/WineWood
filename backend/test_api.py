import asyncio
import base64
import io
import json

from PIL import Image
import tempfile
import unittest
from pathlib import Path
import unittest.mock
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from . import main


def png(width, height):
    buf = io.BytesIO()
    Image.new("RGB", (width, height), "red").save(buf, "PNG")
    return buf.getvalue()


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
        if path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name":"small:2b", "size": 2**31}]})
        if path == "/object_info/CheckpointLoaderSimple":
            choices = ["custom.safetensors", "ace_step_1_5_turbo_aio.safetensors"]
            return httpx.Response(200, json={"CheckpointLoaderSimple": {"input": {"required": {"ckpt_name": [choices]}}}})
        if path == "/system_stats":
            return httpx.Response(200, json={"devices":[{"type":"cuda","vram_total":6*2**30}]})
        if path == "/v1/images/generations":
            sent = json.loads(request.content)
            size, model = sent.get("size"), sent.get("model", "auto")
            self.asked = getattr(self, "asked", []) + [(model.split("/")[-1], size)]
            if model in main.SHAPED and model not in getattr(self, "shaped", []):
                return httpx.Response(400, json={"error": {"message": "Unknown image model"}})
            if getattr(self, "squares_only", False) and size:
                return httpx.Response(400, json={"error": "size"})
            if getattr(self, "refusal", None):
                return httpx.Response(self.refusal[0], json={"error": {"message": self.refusal[1]}})
            made = tuple(map(int, size.split("x"))) if model in main.SHAPED else (1024, 1024)
            return httpx.Response(200, json={"data":[{"b64_json":base64.b64encode(png(*made)).decode()}]})
        if path in ("/api/chat", "/api/generate"):
            self.assertEqual(json.loads(request.content)["model"], getattr(self, "selected", main.MODEL))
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
            if getattr(self, "pending", False):
                return httpx.Response(200, json={})
            key = "images" if self.image else "audio"
            item = {"filename": "output", "subfolder": "", "type": "output"}
            return httpx.Response(200, json={"pid": {"outputs": {"13": {key: [item]}}}})
        if path == "/view":
            return httpx.Response(200, content=png(*getattr(self, "made", (64, 64))) if self.image else b"fLaC")
        self.assertIn(path, ["/api/generate", "/free", "/queue", "/interrupt"])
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

    def test_discovery_and_model_selection(self):
        with patch.object(main.catalog, "device", return_value={"ram": 16}):
            data = self.client.get("/api/models/local").json()
        self.assertEqual(data["device"]["vram"], 6)
        self.assertEqual([m["kind"] for m in data["models"]], ["llm","image","music"])
        self.selected = data["models"][0]["id"]
        r = self.client.post("/api/refine", json=dict(self.req, llm="local", provider=self.selected))
        self.assertEqual(r.status_code, 200)
        r = self.client.post("/api/generate", json=dict(self.req, modelId=data["models"][1]["id"], refined="city", seed=8))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.graph["1"]["inputs"]["ckpt_name"], "custom.safetensors")
        self.assertEqual(self.graph["4"]["class_type"], "EmptyLatentImage")

    def test_stale_models(self):
        r = self.client.post("/api/refine", json=dict(self.req, llm="local", provider="removed"))
        self.assertEqual(r.status_code, 422)
        r = self.client.post("/api/generate", json=dict(self.req, modelId="comfy:removed", refined="city", seed=8))
        self.assertEqual(r.status_code, 422)
        self.assertNotIn("/prompt", self.calls)

    def test_cloud_without_local_services(self):
        r = self.client.post("/api/generate", json=dict(self.req, modelId="cloud:art", refined="city", seed=8))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.calls, ["/v1/images/generations"])
        self.assertEqual(self.client.get(r.json()["mediaUrl"]).headers["content-type"], "image/png")

    def test_installed_workflow(self):
        folder = Path(self.temp.name)
        with patch.object(main.catalog, "WORKFLOWS", folder):
            graph = {"22":{"class_type":"CLIPTextEncode","inputs":{"text":"$prompt"}},
                     "13":{"class_type":"SaveImage","inputs":{}}}
            (folder/"custom.json").write_text(json.dumps(graph))
            r = self.client.post("/api/generate", json=dict(self.req, modelId="workflow:custom", refined="edited", seed=8))
            self.assertEqual(r.status_code, 200)
            self.assertEqual(self.graph["22"]["inputs"]["text"], "edited")
            r = self.client.post("/api/generate", json=dict(self.req, modelId="workflow:../other", refined="edited", seed=8))
            self.assertEqual(r.status_code, 422)

    def picture(self, **changes):
        r = self.client.post("/api/generate", json=dict(self.req, refined="city", seed=8) | changes)
        self.assertEqual(r.status_code, 200, r.text)
        return Image.open(io.BytesIO(self.client.get(r.json()["mediaUrl"]).content)).size

    def test_sizes(self):
        shape = lambda w, h: {"settings": {"resolution": f"{w} × {h}"}}
        node = lambda key: (self.graph[key]["inputs"]["width"], self.graph[key]["inputs"]["height"])
        # HiDream draws up to four megapixels, larger is enlarged.
        self.assertEqual(self.picture(**shape(1920, 1080)), (1920, 1080))
        self.assertEqual(node("5"), (1920, 1088))
        self.assertEqual(self.picture(**shape(3840, 2160)), (3840, 2160))
        self.assertLess(node("5")[0] * node("5")[1], 4.3e6)
        # SD 1.x starts small and is drawn again larger, SDXL starts at a megapixel.
        sd = dict(modelId="comfy:custom.safetensors")
        self.assertEqual(self.picture(**sd, **shape(1080, 1920)), (1080, 1920))
        self.assertLess(max(node("4")), 850)
        self.assertEqual(node("7"), (768, 1344))
        self.assertEqual(self.graph["6"]["inputs"]["samples"], ["8", 0])
        self.assertEqual(self.picture(**sd, **shape(480, 480)), (480, 480))
        self.assertNotIn("7", self.graph)
        xl = main.sd_graph(main.Generation(**self.req, refined="a", seed=1, **shape(3840, 2160)), "sd_xl_base.safetensors")
        self.assertEqual((xl["4"]["inputs"]["width"], xl["4"]["inputs"]["height"]), (1344, 768))
        self.assertNotIn("7", xl)
        # Both passes fill one progress bar.
        self.picture(**sd, **shape(1080, 1920))
        main.progress.follow("two", self.graph, {"type": "progress", "data": {"node": "8", "value": 9, "max": 18}})
        self.assertEqual(main.progress.JOBS["two"], {"stage": "creating", "value": 45, "max": 54})
        # Cloud: the shape at one megapixel, or a square when the provider makes nothing else.
        self.assertEqual(self.picture(modelId="cloud:art", **shape(2560, 1440)), (2560, 1440))
        self.squares_only = True
        self.assertEqual(self.picture(modelId="cloud:art", **shape(2560, 1440)), (2560, 1440))
        self.assertEqual(self.asked, [("art", "1344x768"), ("art", "1344x768"), ("art", None)])
        for bad in ["100 × 100", "9999 × 9999", "wide"]:
            r = self.client.post("/api/generate", json=dict(self.req, refined="a", seed=1, settings={"resolution": bad}))
            self.assertEqual(r.status_code, 422)

    def test_automatic_cloud_model_draws_the_shape(self):
        wide, tall = ({"modelId": "cloud:", "settings": {"resolution": r}} for r in ("1280 × 720", "1080 × 1920"))
        self.shaped = [main.SHAPED[1]]
        self.assertEqual(self.picture(**wide), (1280, 720))
        self.assertEqual(self.picture(**tall), (1080, 1920))
        self.assertEqual(self.asked[:2], [("flux-2-klein-4b", "1344x768"), ("flux-2-klein-9b", "1344x768")])
        self.assertEqual(self.asked[3], ("flux-2-klein-9b", "768x1344"))
        # None of them there: one square, trimmed. No second one is paid for.
        self.shaped, self.asked = [], []
        self.assertEqual(self.picture(**wide), (1280, 720))
        self.assertEqual([m for m, _ in self.asked], ["flux-2-klein-4b", "flux-2-klein-9b", "lucid-origin", "auto"])
        self.asked = []
        self.assertEqual(self.picture(modelId="cloud:", settings={"resolution": "1080 × 1080"}), (1080, 1080))
        self.assertEqual(self.asked, [("auto", "1024x1024")])

    def test_cloud_says_why_it_failed(self):
        for status, said, words, tries in [
                (400, "All image providers failed (last: Input prompt contains NSFW content).", "safety filter", 2),
                (429, "you have used up your daily free allocation of 10,000 neurons", "free limit", 1),
                (400, "aihorde requires one 512x512 image account 0123456789abcdef0123456789abcdef", "could not do this", 2),
                (502, "All image providers failed (no usable keys).", "Keys page", 2)]:
            self.refusal, self.asked = (status, said), []
            r = self.client.post("/api/generate", json=dict(self.req, modelId="cloud:", refined="city", seed=8))
            self.assertEqual(r.status_code, 502)
            self.assertIn(words, r.json()["detail"])
            self.assertIn(said[:20], r.json()["detail"])
            self.assertNotIn("0123456789abcdef", r.text)
            self.assertEqual(len(self.asked), tries)

    def hub(self, events, asked):
        """A small copy of the music page on Hugging Face."""
        field = lambda i, label, value, kind="textbox", **more: {"id": i, "type": kind, "props": {"label": label, "value": value} | more}
        page = {"components": [
            field(9, None, "kept"), field(1, "Prompt", None), field(2, "Lyrics", None),
            field(3, "Vocal Language", "unknown", choices=[["unknown", "unknown"], ["hi", "hi"]]),
            field(4, "Random Seed", True), field(5, "Seed", "-1"), field(6, "Audio Duration (seconds)", -1),
            field(7, "batch size", 2), field(8, "Audio Format", "mp3"), field(10, None, "hidden", "state")],
            "dependencies": [{"id": 3, "api_name": "other", "inputs": []},
                             {"id": 77, "api_name": "generation_wrapper", "inputs": [9, 1, 2, 3, 4, 5, 6, 7, 8, 10]}]}
        def reply(request):
            path = request.url.path
            if path == "/api/whoami-v2":
                good = request.headers["authorization"] == "Bearer hf_" + "a" * 30
                return httpx.Response(200 if good else 401, json={})
            self.assertEqual(request.headers["x-hf-authorization"], "Bearer hf_" + "a" * 30)
            if path == "/config":
                return httpx.Response(200, json=page)
            if path == "/gradio_api/queue/join":
                asked.append(json.loads(request.content))
                return httpx.Response(200, json={"event_id": "e"})
            if path == "/gradio_api/queue/data":
                return httpx.Response(200, text="".join(f"data: {json.dumps(e)}\n\n" for e in events))
            return httpx.Response(200, content=b"fLaCsong") if path.endswith("=/tmp/a.flac") else httpx.Response(404)
        self.handler = reply
        self.page = page
        return patch.object(main, "HF_KEY", "hf_" + "a" * 30)

    def test_music_from_hugging_face(self):
        asked, skip = [], {"__type__": "update"}
        events = [{"msg": "estimation", "rank": 2}, {"msg": "process_starts"},
                  {"msg": "progress", "progress_data": [{"progress": .4}]},
                  {"msg": "process_generating", "success": True, "output": {"data": [["add", [0, "value"], {"path": "/tmp/a.flac"}]]}},
                  {"msg": "process_completed", "success": True, "output": {"data": [skip, skip]}}]
        req = dict(kind="music", modelId="hf:ace-step", prompt="song", refined="soft song", lyrics="la la", seed=5, jobId="hub")
        with self.hub(events, asked):
            r = self.client.post("/api/generate", json=dict(req, settings={"language": "Hindi", "length": 60}))
            self.assertEqual(r.status_code, 200, r.text)
            self.assertEqual(asked[0]["fn_index"], 77)
            self.assertEqual(asked[0]["data"], ["kept", "soft song, vocals and instruments", "la la", "hi", False, "5", 60, 1, "flac", None])
            self.assertEqual(main.progress.JOBS["hub"], {"stage": "cloud", "value": 40, "max": 100})
            self.assertEqual(self.client.get(r.json()["mediaUrl"]).content, b"fLaCsong")
            self.client.post("/api/generate", json=dict(req, settings={"sound": "music"}))
            self.assertEqual(asked[1]["data"][1:4], ["soft song, instrumental", "[Instrumental]", "unknown"])
            events[:] = [{"msg": "process_completed", "success": False, "output": {"error": "You have exceeded your ZeroGPU runs limit."}}]
            r = self.client.post("/api/generate", json=req)
            self.assertEqual((r.status_code, "for today is used up" in r.text), (502, True))
            del self.page["components"][1]["props"]["label"]
            self.assertIn("has changed", self.client.post("/api/generate", json=req).text)
        with patch.object(main, "HF_KEY", None):
            self.assertIn("Add your Hugging Face key", self.client.post("/api/generate", json=req).text)
        self.assertEqual(self.client.post("/api/generate", json=dict(req, kind="image")).status_code, 422)

    def test_hugging_face_key(self):
        env = Path(self.temp.name)/".env"
        with self.hub([], []), patch.object(main.setup, "FILE", env), patch.object(main, "HF_KEY", None):
            for bad in ["freellmapi-abc", "hf_" + "b" * 30]:
                self.assertEqual(self.client.post("/api/setup", json={"hf": bad}).status_code, 422)
            self.assertFalse(env.exists())
            with patch.object(main.setup, "status", unittest.mock.AsyncMock(return_value={})):
                r = self.client.post("/api/setup", json={"hf": " hf_" + "a" * 30 + " "})
                self.assertEqual(r.json(), {"hf": {"key": True, "end": "aaaa"}})
                self.assertIn("HF_TOKEN=hf_aaa", env.read_text())
                self.assertFalse(self.client.post("/api/setup", json={"hf": ""}).json()["hf"]["key"])
            self.assertNotIn("HF_TOKEN", env.read_text())

    def test_named_gateway_music(self):
        req = dict(kind="music", modelId="cloud:my-music", prompt="song", refined="soft song", lyrics="la", seed=5)
        sent = []
        def reply(request):
            sent.append((request.url.path, json.loads(request.content)))
            return httpx.Response(200, content=self.sound)
        self.handler, self.sound = reply, b"ID3tune"
        r = self.client.post("/api/generate", json=req)
        self.assertEqual(sent[0][0], "/v1/audio/speech")
        self.assertEqual(sent[0][1]["model"], "my-music")
        self.assertEqual(self.client.get(r.json()["mediaUrl"]).headers["content-type"], "audio/mpeg")
        self.sound = b"<html>"
        self.assertEqual(self.client.post("/api/generate", json=req).status_code, 502)
        self.assertEqual(self.client.post("/api/generate", json=dict(req, modelId="cloud:")).status_code, 422)

    def test_updated_files_end_the_api(self):
        fresh, ended = main.fresh, []
        self.assertTrue(self.client.get("/api/health").json()["current"])
        self.assertEqual(self.client.get("/api/models/local").json()["version"], fresh.VERSION)
        with patch.object(fresh, "stamp", lambda: {"new": 1}):
            self.assertFalse(self.client.get("/api/health").json()["current"])
            with patch.object(fresh, "busy", 1), self.assertRaises(TimeoutError):
                asyncio.run(asyncio.wait_for(fresh.watch(ended.append, .01), .2))
            asyncio.run(asyncio.wait_for(fresh.watch(ended.append, .01), 2))
        self.assertEqual(ended, [fresh.AGAIN])
        with self.assertRaises(TimeoutError):
            asyncio.run(asyncio.wait_for(fresh.watch(ended.append, .01), .2))

    def test_setup(self):
        env = Path(self.temp.name)/".env"
        env.write_text("# mine\nOLLAMA_MODEL=small:2b\nFASTLLM_KEY=old\n")
        seen = []
        def reply(request):
            seen.append(str(request.url))
            if request.url.port == 31415 and request.url.path == "/v1/models":
                key = request.headers.get("authorization", "")
                if key != "Bearer freellmapi-good":
                    return httpx.Response(401, json={"error": {"type": "authentication_error"}})
                return httpx.Response(200, json={"data": [{"id": "auto"}] + [{"id": "flux"}] * self.providers})
            if request.url.port == 8001 and request.url.path == "/system_stats":
                return httpx.Response(200, json={"devices": []})
            raise httpx.ConnectError("closed", request=request)
        self.handler, self.providers = reply, 0
        with patch.object(main.setup, "FILE", env), patch.multiple(
                main, GATEWAY="http://127.0.0.1:3001/v1", KEY=None, AUTH={}, COMFY="http://127.0.0.1:8188"):
            now = self.client.get("/api/setup").json()
            self.assertEqual(now["gateway"], {"state": "closed", "key": False, "end": "", "found": "http://127.0.0.1:31415"})
            self.assertEqual(now["comfy"], {"ok": False, "found": "http://127.0.0.1:8001"})
            for bad, words in [("cfut_abcdefgh123", "Cloudflare"), ("freellmapi-wrong", "did not accept"), ("a b\nX=1", "does not look")]:
                r = self.client.post("/api/setup", json={"key": bad})
                self.assertEqual(r.status_code, 422)
                self.assertIn(words, r.json()["detail"])
            self.assertIn("FASTLLM_KEY=old", env.read_text())
            r = self.client.post("/api/setup", json={"key": " freellmapi-good "})
            self.assertEqual(r.json()["gateway"], {"state": "empty", "key": True, "end": "good", "found": "http://127.0.0.1:31415"})
            self.assertNotIn("freellmapi-good", r.text)
            self.providers = 1
            self.assertEqual(self.client.get("/api/setup").json()["gateway"]["state"], "ok")
            self.assertEqual(self.client.get("/api/models").json()["models"], ["auto", "flux"])
            self.assertTrue(self.client.post("/api/setup", json={"comfy": True}).json()["comfy"]["ok"])
            text = env.read_text()
            for line in ["# mine", "OLLAMA_MODEL=small:2b", "FASTLLM_URL=http://127.0.0.1:31415/v1", "FASTLLM_KEY=freellmapi-good", "COMFY_URL=http://127.0.0.1:8001"]:
                self.assertIn(line, text.splitlines())
            self.assertNotIn("old", text)
            self.assertFalse(self.client.post("/api/setup", json={"key": ""}).json()["gateway"]["key"])
            self.assertNotIn("FASTLLM_KEY", env.read_text())
            r = self.client.post("/api/setup", json={"key": "freellmapi-good"}, headers={"Origin": "http://evil.example"})
            self.assertEqual(r.status_code, 403)

    def test_progress(self):
        graph = {"1": {"class_type": "CheckpointLoaderSimple"}, "2": {"class_type": "CLIPTextEncode"},
                 "4": {"class_type": "EmptyLatentImage"}, "8": {"class_type": "KSampler"}, "9": {"class_type": "VAEDecode"}}
        def seen(kind, **data):
            main.progress.follow("job", graph, {"type": kind, "data": data})
            return self.client.get("/api/progress/job").json()
        self.assertEqual(self.client.get("/api/progress/nothing").json()["stage"], "waiting")
        self.assertEqual(seen("executing", node="1")["stage"], "loading")
        self.assertEqual(seen("executing", node="2")["stage"], "reading")
        self.assertEqual(seen("executing", node="4")["stage"], "reading")
        self.assertEqual(seen("progress", node="8", value=7, max=28), {"stage": "creating", "value": 7, "max": 28})
        self.assertEqual(seen("executing", node="8")["value"], 7)
        self.assertEqual(seen("executing", node="9")["stage"], "finishing")
        self.assertEqual(seen("executing", node=None)["stage"], "finishing")

    def test_generation_works_without_the_progress_stream(self):
        with patch.object(main, "COMFY", "http://127.0.0.1:9"):
            r = self.client.post("/api/generate", json=dict(self.req, refined="city", seed=8, jobId="quiet"))
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(self.client.get("/api/progress/quiet").json()["stage"], "finishing")

    def test_cancel_reaches_comfyui(self):
        self.pending = True
        body = json.dumps(dict(self.req, refined="city", seed=8)).encode()
        scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "scheme": "http",
                 "path": "/api/generate", "raw_path": b"/api/generate", "query_string": b"", "root_path": "",
                 "headers": [(b"host", b"localhost"), (b"content-type", b"application/json")],
                 "client": ("127.0.0.1", 1), "server": ("localhost", 80)}
        incoming = [{"type": "http.request", "body": body, "more_body": False}]

        async def receive():
            # The browser goes away as soon as the prompt has been submitted.
            while not incoming and "/history/pid" not in self.calls:
                await asyncio.sleep(.01)
            return incoming.pop() if incoming else {"type": "http.disconnect"}

        async def send(message):
            pass

        asyncio.run(asyncio.wait_for(main.app(scope, receive, send), 10))
        self.assertEqual(self.calls[-2:], ["/queue", "/interrupt"])

    def test_guard(self):
        self.assertEqual(self.client.get("/api/health", headers={"origin": "http://elsewhere.test"}).status_code, 403)
        self.assertEqual(self.client.get("/api/health", headers={"origin": "http://localhost:1420"}).status_code, 200)
        r = self.client.post("/api/refine", content=b"{}", headers={"content-length": "30000001"})
        self.assertEqual(r.status_code, 413)
