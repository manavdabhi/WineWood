"""Finish the setup from the Settings page: find local services and keep their keys in .env."""
import asyncio
import os
import re
import tempfile
from uuid import uuid4
from pathlib import Path

import httpx
from .limits import download
from dotenv import dotenv_values, set_key, unset_key

FILE = Path(__file__).with_name(".env")
# FreeLLMAPI's desktop app starts at 31415 and moves up when that is taken. Its server uses 3001.
GATEWAYS = (31415, 31416, 31417, 31418, 3001)
COMFY = (8188, 8001, 8002, 8189)


async def ask(client, url, key=None):
    try:
        reply = await download(client, "GET", url, limit=2_000_000, headers={"Authorization": f"Bearer {key}"} if key else {})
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
    real = [r for r in rows(body) if isinstance(r, dict) and isinstance(r.get("id"), str) and not re.match(r"(auto|fusion)\b", r["id"])]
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
        state, comfy_ok = await asyncio.gather(gateway(client, gateway_url, key), is_comfy(client, comfy_url))
        found, comfy_found = await asyncio.gather(
            find(client, GATEWAYS, is_gateway) if state == "closed" else asyncio.sleep(0, result=None),
            find(client, COMFY, is_comfy) if not comfy_ok else asyncio.sleep(0, result=comfy_url))
    return {"gateway": {"state": state, "key": bool(key), "end": (key or "")[-4:],
                        "found": found if state == "closed" else gateway_url.removesuffix("/v1")},
            "comfy": {"ok": comfy_ok, "found": comfy_found}}


def store(**values):
    with tempfile.NamedTemporaryFile(dir=FILE.parent, delete=False) as out:
        temp = Path(out.name)
    try:
        if FILE.exists():
            temp.write_bytes(FILE.read_bytes())
        for name, value in values.items():
            if value:
                set_key(temp, name, value, quote_mode="never")
            elif name in dotenv_values(temp):
                unset_key(temp, name, quote_mode="never")
        temp.replace(FILE)
    finally:
        temp.unlink(missing_ok=True)


def use_vault():
    return os.name == "nt"


def credential(reference):
    if reference and use_vault():
        import keyring
        return keyring.get_password("WineWood", reference)
    return None


def save_key(key, url=None):
    old = dotenv_values(FILE).get("WINEWOOD_CREDENTIAL") if FILE.exists() else None
    values = {"FASTLLM_KEY": key, "FREELLMAPI_API_KEY": "", "WINEWOOD_CREDENTIAL": ""}
    if url:
        values["FASTLLM_URL"] = url
    if use_vault():
        import keyring
        reference = uuid4().hex if key else ""
        if key:
            keyring.set_password("WineWood", reference, key)
        values.update(FASTLLM_KEY="", WINEWOOD_CREDENTIAL=reference)
        try:
            store(**values)
        except Exception:
            if reference:
                keyring.delete_password("WineWood", reference)
            raise
        if old:
            try:
                keyring.delete_password("WineWood", old)
            except keyring.errors.PasswordDeleteError:
                # The new configuration is already committed.
                pass
    else:
        store(**values)


async def add_key(key, current_url, destination=None):
    """Check a FreeLLMAPI key, save it and return the address it works at. Raises ValueError in plain words."""
    key = key.strip()
    if re.match(r"cf[a-z]{2}_", key):
        raise ValueError("That is a Cloudflare key. It goes in the FreeLLMAPI app, on its Keys page. "
                         "Paste the key that starts with freellmapi- here.")
    if not re.fullmatch(r"[\w.~+/=:-]{8,300}", key, re.ASCII):
        raise ValueError("That does not look like a key. Copy it again from the top of the FreeLLMAPI Keys page.")
    async with connect() as client:
        url = current_url
        if destination and destination.rstrip("/") != current_url.removesuffix("/v1"):
            if destination not in {f"http://127.0.0.1:{port}" for port in GATEWAYS} or not await is_gateway(client, destination):
                raise ValueError("Select a discovered gateway in Settings.")
            url = destination + "/v1"
        state = await gateway(client, url, key)
    if state == "closed":
        raise ValueError("FreeLLMAPI is not open. Start it, then try again.")
    if state == "badkey":
        raise ValueError("FreeLLMAPI did not accept that key. Copy it again from the top of its Keys page.")
    save_key(key, url)
    return url, key


async def add_comfy():
    async with connect() as client:
        url = await find(client, COMFY, is_comfy)
    if not url:
        raise ValueError("ComfyUI is not open. Start it, then try again.")
    store(COMFY_URL=url)
    return url
