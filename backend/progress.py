"""What each running job is doing, read from ComfyUI's own event stream.

The interface sends a jobId with /api/generate and polls /api/progress/{jobId}.
Nothing here can fail a generation: without the stream the stage is simply less detailed.
"""
import asyncio
import contextlib
import json
from uuid import uuid4

from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

JOBS: dict[str, dict] = {}
KEEP = 50


def report(job, stage, value=0, total=0):
    """Stages: waiting, loading, reading, creating, finishing, cloud."""
    if not job:
        return
    JOBS.pop(job, None)
    JOBS[job] = {"stage": stage, "value": value, "max": total}
    while len(JOBS) > KEEP:
        JOBS.pop(next(iter(JOBS)))


def stage_of(class_type):
    """Which stage a ComfyUI node belongs to, or None when it is too small to mention."""
    if "Loader" in class_type:
        return "loading"
    if "TextEncode" in class_type:
        return "reading"
    if "Sampler" in class_type and "Select" not in class_type and class_type != "SamplerLCM":
        return "creating"
    if "Decode" in class_type or class_type.startswith("Save"):
        return "finishing"
    return None


def follow(job, graph, message):
    """Apply one ComfyUI event to the job."""
    kind, data = message.get("type"), message.get("data") or {}
    node = graph.get(str(data.get("node")))
    if kind not in ("executing", "progress") or not node:
        return
    stage = stage_of(node["class_type"])
    if not stage:
        return
    if kind == "progress" and data.get("max"):
        value, total = data.get("value", 0), data["max"]
        if stage == "creating":  # Drawing in two passes still fills one bar.
            passes = {key: n.get("inputs", {}).get("steps") for key, n in graph.items() if stage_of(n["class_type"]) == stage}
            if len(passes) > 1 and all(isinstance(steps, int) for steps in passes.values()):
                before = list(passes).index(str(data["node"]))
                value += sum(list(passes.values())[:before])
                total = sum(passes.values())
        report(job, stage, value, total)
    elif JOBS.get(job, {}).get("stage") != stage:
        report(job, stage)


async def listen(socket, job, graph):
    with contextlib.suppress(WebSocketException, OSError):
        async for raw in socket:
            if isinstance(raw, str):  # binary frames are preview pictures
                with contextlib.suppress(ValueError, AttributeError, TypeError, KeyError):
                    follow(job, graph, json.loads(raw))


@contextlib.asynccontextmanager
async def watch(comfy, job, graph):
    """Listen while a prompt runs. Yields the client_id to submit the prompt with."""
    client_id = uuid4().hex
    if not job:
        yield client_id
        return
    socket = task = None
    try:
        with contextlib.suppress(WebSocketException, OSError, TimeoutError, ValueError):
            socket = await connect("ws" + comfy.removeprefix("http") + "/ws?clientId=" + client_id,
                                   open_timeout=3, close_timeout=1, max_size=None, proxy=None)
            task = asyncio.create_task(listen(socket, job, graph))
        yield client_id
    finally:
        if task:
            task.cancel()
        if socket:
            with contextlib.suppress(WebSocketException, OSError, TimeoutError):
                await socket.close()
