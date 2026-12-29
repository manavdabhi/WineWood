"""Opt-in smoke test for an already-running WineWood API and dedicated ComfyUI."""
import io
import os
import time
import unittest
from uuid import uuid4

import httpx
from PIL import Image


@unittest.skipUnless(os.getenv("WINEWOOD_SMOKE_IMAGE_MODEL"), "Set WINEWOOD_SMOKE_IMAGE_MODEL for live generation")
class LiveIntegration(unittest.TestCase):
    def test_discover_render_decode_and_cancel(self):
        model = os.environ["WINEWOOD_SMOKE_IMAGE_MODEL"]
        with httpx.Client(base_url="http://127.0.0.1:8000", timeout=15, trust_env=False) as client:
            rows = client.get("/api/models/local?refresh=true").raise_for_status().json()["models"]
            self.assertTrue(any(row["id"] == model and row["kind"] == "image" for row in rows))
            body = dict(kind="image", modelId=model, prompt="a green pear", refined="a green pear on a table",
                        settings={"width": 512, "height": 512, "quality": "Draft"}, seed=7)
            def submit():
                return client.post("/api/jobs", headers={"Idempotency-Key": uuid4().hex}, json=body).raise_for_status().json()["statusUrl"]

            path = submit()
            try:
                deadline = time.monotonic() + 600
                while time.monotonic() < deadline:
                    job = client.get(path).raise_for_status().json()
                    if job["state"] in ("failed", "cancelled", "succeeded"):
                        break
                    time.sleep(.5)
                self.assertEqual(job["state"], "succeeded", job["error"])
                with Image.open(io.BytesIO(client.get(job["result"]["mediaUrl"]).raise_for_status().content)) as image:
                    image.load()
                    self.assertEqual(image.format, "PNG")
            finally:
                job = client.delete(path).raise_for_status().json()
                if job.get("result"):
                    client.delete(job["result"]["mediaUrl"]).raise_for_status()
            cancelled = client.delete(submit()).raise_for_status().json()
            try:
                self.assertEqual(cancelled["state"], "cancelled")
            finally:
                if cancelled.get("result"):
                    client.delete(cancelled["result"]["mediaUrl"]).raise_for_status()
