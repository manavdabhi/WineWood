"""Finish the setup from the Settings page: find local services and keep their keys in .env."""
import asyncio
import re
from pathlib import Path

import httpx
from dotenv import dotenv_values, set_key, unset_key

from . import songs

FILE = Path(__file__).with_name(".env")
# FreeLLMAPI's desktop app starts at 31415 and moves up when that is taken. Its server uses 3001.
GATEWAYS = (31415, 31416, 31417, 31418, 3001)
COMFY = (8188, 8001, 8002, 8189)


async def ask(client, url, key=None):
    try:
        reply = await client.get(url, headers={"Authorization": f"Bearer {key}"} if key else {})
    except httpx.HTTPError:
        return None, None
    try:
        return reply.status_code, reply.json()
    except ValueError:
        return reply.status_code, None


def rows(body):
    return body.get("data") if isinstance(body, dict) and isinstance(body.get("data"), list) else None


async def gateway(client, url, key):
    """closed, nokey, badkey, empty (no provider added yet) or ok."""
    status, body = await ask(client, url + "/models?available=true", key)
    if status in (401, 403):
        return "badkey" if key else "nokey"
    if status != 200 or rows(body) is None:
        return "closed"
    # The automatic routes are always listed, even when nothing can serve them.
    real = [r for r in rows(body) if not re.match(r"(auto|fusion)\b", str(r.get("id")))]
    return "ok" if real else "empty"


async def is_gateway(client, url):
    status, body = await ask(client, url + "/v1/models")
    return status == 401 and isinstance(body, dict) and "error" in body or status == 200 and rows(body) is not None


async def is_comfy(client, url):
    _, body = await ask(client, url + "/system_stats")
    return isinstance(body, dict) and "devices" in body


async def find(client, ports, check):
    urls = [f"http://127.0.0.1:{port}" for port in ports]
    hits = await asyncio.gather(*(check(client, url) for url in urls))
    return next((url for url, hit in zip(urls, hits) if hit), None)


def connect():
    return httpx.AsyncClient(timeout=2.5, trust_env=False)


async def status(gateway_url, key, comfy_url):
    async with connect() as client:
        state, found, comfy_found, comfy_ok = await asyncio.gather(
            gateway(client, gateway_url, key), find(client, GATEWAYS, is_gateway),
            find(client, COMFY, is_comfy), is_comfy(client, comfy_url))
    return {"gateway": {"state": state, "key": bool(key), "end": (key or "")[-4:],
                        "found": found if state == "closed" else gateway_url.removesuffix("/v1")},
            "comfy": {"ok": comfy_ok, "found": comfy_found}}


def store(**values):
    for name, value in values.items():
        if value:
            set_key(FILE, name, value, quote_mode="never")
        elif name in dotenv_values(FILE):
            unset_key(FILE, name, quote_mode="never")


async def add_key(key, current_url):
    """Check a FreeLLMAPI key, save it and return the address it works at. Raises ValueError in plain words."""
    key = key.strip()
    if re.match(r"cf[a-z]{2}_", key):
        raise ValueError("That is a Cloudflare key. It goes in the FreeLLMAPI app, on its Keys page. "
                         "Paste the key that starts with freellmapi- here.")
    if not re.fullmatch(r"[\w.~+/=:-]{8,300}", key, re.ASCII):
        raise ValueError("That does not look like a key. Copy it again from the top of the FreeLLMAPI Keys page.")
    async with connect() as client:
        found = await find(client, GATEWAYS, is_gateway)
        url = found + "/v1" if found else current_url
        state = await gateway(client, url, key)
    if state == "closed":
        raise ValueError("FreeLLMAPI is not open. Start it, then try again.")
    if state == "badkey":
        raise ValueError("FreeLLMAPI did not accept that key. Copy it again from the top of its Keys page.")
    store(FASTLLM_URL=url, FASTLLM_KEY=key)
    return url, key


async def add_hf(key):
    """Check a Hugging Face key and save it. Raises ValueError in plain words."""
    key = key.strip()
    if not re.fullmatch(r"hf_[A-Za-z0-9]{20,100}", key):
        raise ValueError("That is not a Hugging Face key. It starts with hf_ and comes from your Hugging Face settings.")
    await songs.check(key)
    store(HF_TOKEN=key)
    return key


async def add_comfy():
    async with connect() as client:
        url = await find(client, COMFY, is_comfy)
    if not url:
        raise ValueError("ComfyUI is not open. Start it, then try again.")
    store(COMFY_URL=url)
    return url
