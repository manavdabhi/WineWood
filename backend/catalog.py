"""Discover installed models without loading their weights."""
import asyncio
import json
import math
from pathlib import Path
import subprocess
from functools import lru_cache

import httpx
import psutil

from . import recipes, sizes
from .limits import download


@lru_cache(maxsize=1)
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
    return (await download(client, "GET", url, limit=8_000_000, timeout=6)).raise_for_status().json()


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


def options(info, name, key):
    """The files a loader node offers, in the older and the newer way ComfyUI writes them."""
    try:
        spec = info[name]["input"]["required"][key]
        listed = spec[0] if isinstance(spec[0], list) else spec[1]["options"]
        return [f for f in listed if isinstance(f, str)]
    except (KeyError, IndexError, TypeError):
        return []


async def installed(client, url):
    """Every model file ComfyUI can load: whole checkpoints, and the parts of split models."""
    names = ("CheckpointLoaderSimple", "UNETLoader", "CLIPLoader", "VAELoader", "UnetLoaderGGUF", "CLIPLoaderGGUF")
    replies = await asyncio.gather(*(read(client, f"{url}/object_info/{n}") for n in names), return_exceptions=True)
    if isinstance(replies[0], Exception):
        raise replies[0]
    info = {}
    for reply in replies:
        info |= reply if isinstance(reply, dict) else {}
    both = lambda one, two, key: list(dict.fromkeys(options(info, one, key) + options(info, two, key)))
    return {"checkpoints": options(info, "CheckpointLoaderSimple", "ckpt_name"), "unet": both("UNETLoader", "UnetLoaderGGUF", "unet_name"),
            "clip": both("CLIPLoader", "CLIPLoaderGGUF", "clip_name"), "vae": options(info, "VAELoader", "vae_name")}


def rows(files):
    """One entry per file, the ones that can run first. A file in both folders is listed once."""
    found = [recipes.describe(name, "checkpoints", files) for name in files["checkpoints"]]
    found += [recipes.describe(name, "unet", files) for name in files["unet"] if name not in files["checkpoints"]]
    return sorted(found, key=lambda row: row["workflow"] == "unsupported")


WORKFLOWS = Path(__file__).with_name("workflows")


def templates(errors=None):
    # Only allow workflows installed on disk by the machine owner.
    for path in sorted(WORKFLOWS.glob("*.json")):
        try:
            graph = json.loads(path.read_text(encoding="utf-8-sig"))
            if not isinstance(graph, dict) or not graph or not all(
                    isinstance(n, dict) and isinstance(n.get("class_type"), str)
                    and isinstance(n.get("inputs"), dict) for n in graph.values()):
                raise ValueError("Each node needs class_type and inputs.")
            outputs = [k for k,n in graph.items() if n["class_type"] in ("SaveImage", "SaveAudio")]
            if len(outputs) != 1:
                raise ValueError("Choose exactly one save node.")
            tokens = {v for n in graph.values() for v in n["inputs"].values() if isinstance(v, str) and v.startswith("$")}
            if "$prompt" not in tokens or tokens - {"$prompt","$seed","$width","$height","$lyrics","$duration"}:
                raise ValueError("Missing or unknown workflow placeholder.")
            output = outputs[0]
            kind = "image" if graph[output]["class_type"] == "SaveImage" else "music"
            yield "workflow:"+path.stem, kind, graph, output
        except (OSError, ValueError) as exc:
            if errors is not None:
                errors.append(f"{path.name}: {exc}")


def bind(graph, req):
    width, height = sizes.drawn(sizes.wanted(req.settings), "custom", 16)
    values = {"$prompt": req.refined, "$seed": req.seed, "$width": width, "$height": height,
              "$lyrics": req.lyrics or "", "$duration": req.settings.length}
    for node in graph.values():
        for key, value in node["inputs"].items():
            if isinstance(value, str) and value in values:
                node["inputs"][key] = values[value]
            # A song's length saved inside the workflow gives way to the one that was chosen.
            elif (req.kind == "music" and key in ("seconds", "duration") and "Audio" in node.get("class_type", "")
                  and isinstance(value, (int, float)) and not isinstance(value, bool)):
                node["inputs"][key] = req.settings.length
    return graph


async def discover(local, comfy):
    async with httpx.AsyncClient(trust_env=False) as client:
        tags, files, stats, hardware = await asyncio.gather(
            ollama(client, local), installed(client, comfy), read(client, comfy+"/system_stats"),
            asyncio.to_thread(device), return_exceptions=True)
    errors = []
    services = {"ollama": not isinstance(tags, Exception), "comfy": not isinstance(files, Exception)}
    if isinstance(tags, Exception):
        tags = []
        errors.append("Cannot reach Ollama or read its model list.")
    if isinstance(files, Exception):
        files = dict(checkpoints=[], unet=[], clip=[], vae=[])
        errors.append("Cannot read ComfyUI checkpoints. Check the server and checkpoint loader.")
    if isinstance(hardware, Exception):
        hardware = dict(gpu=None, ram=None, vram=None)
    hardware = dict(hardware)
    if isinstance(stats, dict) and isinstance(stats.get("devices"), list):
        for dev in stats.get("devices", []):
            if isinstance(dev, dict) and dev.get("type") in ("cuda", "hip") and dev.get("vram_total"):
                hardware.update(gpu=dev.get("name"), vram=round(dev["vram_total"]/2**30, 1))
                break
    tags += rows(files)
    for uid, kind, _, _ in templates(errors):
        tags.append(dict(id=uid, name=uid.split(":", 1)[1], kind=kind, memory=None,
                         workflow="Custom ComfyUI", photos=False, pixels=sizes.AREA["custom"][1]))
    return dict(models=tags, device=hardware, errors=errors, services=services)
