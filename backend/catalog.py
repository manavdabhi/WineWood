"""Discover installed models without loading their weights."""
import asyncio
import json
import math
from pathlib import Path
import os
import subprocess

import httpx
import psutil

from . import sizes


def device():
    info = {"ram": round(psutil.virtual_memory().total / 2**30, 1),
            "gpu": None, "vram": None}
    try:
        output = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
            timeout=3, text=True, stderr=subprocess.DEVNULL,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        name, size = output.splitlines()[0].rsplit(",", 1)
        info.update(gpu=name.strip(), vram=round(float(size)/1024, 1))
    except (OSError, subprocess.SubprocessError, IndexError, ValueError):
        pass
    return info


async def read(client, url):
    return (await client.get(url, timeout=6)).raise_for_status().json()


async def ollama(client, url):
    entries = (await read(client, url+"/api/tags"))["models"]
    result = []
    for row in entries:
        name = row.get("name") or row.get("model")
        if not name or "embed" in name.lower():
            continue
        size = row.get("size") or 0
        estimate = math.ceil(size / 2**30 * 1.25 + 1) if size else None
        result.append(dict(id=name, name=name, kind="llm", memory=estimate,
                           workflow="Ollama", photos=False))
    return result


async def checkpoints(client, url):
    data = await read(client, url+"/object_info/CheckpointLoaderSimple")
    return data["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"][0]


def profile(name):
    normalized = name.lower().replace("-", "_").replace(".", "_")
    if name == os.getenv("HIDREAM_CHECKPOINT") or ("hidream_o1" in normalized and "dev" not in normalized):
        return "hidream", "image", 20
    if name == os.getenv("ACE_CHECKPOINT") or ("ace_step_1_5" in normalized and "aio" in normalized):
        return "ace", "music", 8
    if any(term in normalized for term in ("flux", "hidream", "ace_step", "sd3", "wan2", "z_image")):
        return "unsupported", "image", None
    return "sd", "image", None


WORKFLOWS = Path(__file__).with_name("workflows")


def templates():
    # Only allow workflows installed on disk by the machine owner.
    for path in sorted(WORKFLOWS.glob("*.json")):
        try:
            graph = json.loads(path.read_text(encoding="utf-8-sig"))
            if not isinstance(graph, dict):
                continue
            output = next((key for key, node in graph.items() if isinstance(node, dict)
                           and node.get("class_type") in ("SaveImage", "SaveAudio")), None)
            if not output or '"$prompt"' not in json.dumps(graph):
                continue
            kind = "image" if graph[output]["class_type"] == "SaveImage" else "music"
            yield "workflow:"+path.stem, kind, graph, output
        except (OSError, ValueError):
            continue


def bind(graph, req):
    width, height = sizes.drawn(sizes.wanted(req.settings), "custom", 16)
    values = {"$prompt": req.refined, "$seed": req.seed, "$width": width, "$height": height,
              "$lyrics": req.lyrics or "", "$duration": req.settings.length}
    for node in graph.values():
        for key, value in node["inputs"].items():
            if isinstance(value, str) and value in values:
                node["inputs"][key] = values[value]
    return graph


async def discover(local, comfy):
    async with httpx.AsyncClient(trust_env=False) as client:
        tags, files, stats, hardware = await asyncio.gather(
            ollama(client, local), checkpoints(client, comfy), read(client, comfy+"/system_stats"),
            asyncio.to_thread(device), return_exceptions=True)
    errors = []
    if isinstance(tags, Exception):
        tags = []
        errors.append("Cannot reach Ollama or read its model list.")
    if not isinstance(files, list):
        files = []
        errors.append("Cannot read ComfyUI checkpoints. Check the server and checkpoint loader.")
    if isinstance(hardware, Exception):
        hardware = dict(gpu=None, ram=None, vram=None)
    if isinstance(stats, dict):
        for dev in stats.get("devices", []):
            if dev.get("type") in ("cuda", "hip") and dev.get("vram_total"):
                hardware.update(gpu=dev.get("name"), vram=round(dev["vram_total"]/2**30, 1))
                break
    for name in files:
        workflow, kind, memory = profile(name)
        tags.append(dict(id="comfy:"+name, name=name, kind=kind, memory=memory,
                         workflow=workflow, photos=workflow=="hidream",
                         pixels=sizes.AREA["hidream" if workflow == "hidream" else "sd"][1] if kind == "image" else None))
    for uid, kind, _, _ in templates():
        tags.append(dict(id=uid, name=uid.split(":", 1)[1], kind=kind, memory=None,
                         workflow="Custom ComfyUI", photos=False, pixels=sizes.AREA["custom"][1]))
    return dict(models=tags, device=hardware, errors=errors)
