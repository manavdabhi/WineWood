"""Music from the cloud: the free ACE-Step 1.5 page of its makers on Hugging Face, used with the person's own key."""
import json
import os
import re
import time
from uuid import uuid4

import httpx

from . import progress
from .graphs import LANG, MODE

HUB = os.getenv("HF_URL", "https://huggingface.co").rstrip("/")
SPACE = os.getenv("HF_MUSIC_URL", "https://ace-music-ace-step-v1-5.hf.space").rstrip("/")
CLOSED = "The free music page on Hugging Face is not answering right now. Try again later."
CHANGED = "The free music page on Hugging Face has changed, and WineWood does not know the new one yet."
MOST = 900  # seconds, waiting in line included


class Trouble(Exception):
    """Something to tell the person, already in plain words."""


def suffix(data):
    """The file ending for these bytes, or None when they are not audio."""
    if data[:4] == b"fLaC":
        return ".flac"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return ".wav"
    if data[:4] == b"OggS":
        return ".ogg"
    if data[:3] == b"ID3" or len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0:
        return ".mp3"
    return None


def web(**kwargs):
    return httpx.AsyncClient(**{"timeout": httpx.Timeout(30, read=90)} | kwargs)


async def check(key):
    """Raises ValueError when Hugging Face does not know this key."""
    try:
        async with web(timeout=15) as client:
            reply = await client.get(HUB + "/api/whoami-v2", headers={"Authorization": f"Bearer {key}"})
    except httpx.HTTPError as e:
        raise ValueError("Cannot reach Hugging Face. Check your internet connection.") from e
    if reply.status_code in (401, 403):
        raise ValueError("Hugging Face did not accept that key. Create a new one and copy it again.")
    if reply.status_code != 200:
        raise ValueError(f"Hugging Face is not answering properly ({reply.status_code}). Try again later.")


def fill(page, req):
    """The page's own form, in its order, with only the fields WineWood knows changed."""
    try:
        parts = {c["id"]: c for c in page["components"]}
        job = next(d for d in page["dependencies"] if d.get("api_name") == "generation_wrapper")
        form = [parts[i] for i in job["inputs"]]
        languages = {c[-1] if isinstance(c, list) else c
                     for p in form if p["props"].get("label") == "Vocal Language" for c in p["props"].get("choices") or []}
        sound, code = req.settings.sound, LANG.get(req.settings.language.replace(" ", "_"), "unknown")
        want = {
            "Prompt": f"{req.refined}, {MODE[sound]}",
            "Lyrics": "[Instrumental]" if sound == "music" else req.lyrics or "",
            "Vocal Language": code if sound != "music" and code in languages else "unknown",
            "Audio Duration (seconds)": req.settings.length, "batch size": 1, "Audio Format": "flac",
            "Random Seed": False, "Seed": str(req.seed % 2**32),
        }
        labels = [p["props"].get("label") for p in form]
        if any(labels.count(name) != 1 for name in want):
            raise Trouble(CHANGED)
        return job["id"], [want[name] if name in want else None if p["type"] == "state" else p["props"].get("value")
                           for name, p in zip(labels, form)]
    except (KeyError, TypeError, AttributeError, StopIteration) as e:
        raise Trouble(CHANGED) from e


def song(node):
    """The first finished song anywhere in an answer. The page sends whole answers and small changes alike."""
    if isinstance(node, dict):
        path = node.get("path")
        if isinstance(path, str) and path.endswith(".flac"):
            return path
        node = list(node.values())
    if isinstance(node, list):
        return next(filter(None, map(song, node)), None)
    return None


def why(output):
    said = " ".join(str((output or {}).get("error") or "").split())
    if re.search(r"quota|runs limit", said, re.I):
        return ("Your free Hugging Face time for today is used up. It comes back 24 hours after your first song. "
                "Shorter songs use less of it.")
    if not said:
        return "Hugging Face could not make this song. Try again, or choose a shorter length."
    return "Hugging Face could not make this song. It said: " + re.sub(r"[\w-]{28,}", "…", said)[:300]


async def make(req, key, gone):
    """The finished song as FLAC. `gone` tells whether the person cancelled, which also frees the page."""
    head, session, end = {"x-hf-authorization": f"Bearer {key}"}, uuid4().hex, time.monotonic() + MOST
    try:
        async with web(headers=head) as client:
            page = await client.get(SPACE + "/config")
            if page.status_code != 200:
                raise Trouble(CLOSED)
            number, data = fill(page.json(), req)
            sent = await client.post(SPACE + "/gradio_api/queue/join",
                                     json={"data": data, "fn_index": number, "session_hash": session})
            if sent.status_code != 200:
                raise Trouble("Hugging Face is very busy right now. Try again in a minute."
                              if sent.status_code in (429, 503) else CLOSED)
            path = await listen(client, session, req.jobId, gone, end)
            file = await client.get(SPACE + "/gradio_api/file=" + path)
            if file.status_code != 200 or suffix(file.content) != ".flac":
                raise Trouble("Hugging Face made the song, but it could not be downloaded. Try again.")
            return file.content
    except (httpx.HTTPError, ValueError) as e:
        raise Trouble(CLOSED) from e


async def listen(client, session, job, gone, end):
    path = None
    async with client.stream("GET", SPACE + "/gradio_api/queue/data", params={"session_hash": session}) as events:
        if events.status_code != 200:
            raise Trouble(CLOSED)
        async for line in events.aiter_lines():
            if await gone():
                raise Trouble("Cancelled")
            if time.monotonic() > end:
                raise Trouble("Hugging Face took too long. Try again later, or choose a shorter length.")
            if not line.startswith("data:"):
                continue
            message = json.loads(line[5:])
            kind = message.get("msg")
            if kind == "estimation":
                progress.report(job, "waiting")
            elif kind == "process_starts":
                progress.report(job, "cloud")
            elif kind == "progress":
                now = (message.get("progress_data") or [{}])[-1].get("progress")
                if isinstance(now, (int, float)) and 0 < now <= 1:
                    progress.report(job, "cloud", round(now * 100), 100)
            elif kind in ("process_generating", "process_completed"):
                path = song(message.get("output")) or path
                if kind == "process_completed":
                    if not message.get("success") or not path:
                        raise Trouble(why(message.get("output")))
                    return path
            elif kind in ("unexpected_error", "server_stopped", "close_stream"):
                raise Trouble(CLOSED)
    raise Trouble(CLOSED)
