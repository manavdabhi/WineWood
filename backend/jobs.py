"""Bounded, single-worker generation registry. Terminal results survive client disconnects."""
import asyncio
import hashlib
import time
from dataclasses import dataclass, field
from uuid import uuid4

from fastapi import HTTPException
from . import errors, fresh, progress

TTL = 3600
DEADLINE = 3600
LIMITS = {"cloud": 8, "local": 5}
cloud_slots = asyncio.Semaphore(2)


@dataclass
class Record:
    id: str
    fingerprint: str
    pool: str
    state: str = "queued"
    created: float = field(default_factory=time.monotonic)
    ended: float | None = None
    task: asyncio.Task | None = None
    result: dict | None = None
    error: dict | None = None
    status: int = 200

    def view(self):
        return dict(id=self.id, statusUrl="/api/jobs/" + self.id, state=self.state, result=self.result,
                    error=self.error, progress=progress.JOBS.get(self.id, {"stage": self.state, "value": 0, "max": 0}))

    def finish(self, state):
        self.state, self.ended = state, time.monotonic()
        progress.report(self.id, state)
        errors.event("generation_finished", job=self.id, provider=self.pool, outcome=state,
                     code=self.error["code"] if self.error else None,
                     durationMs=round((self.ended - self.created) * 1000))


records: dict[str, Record] = {}


def prune():
    now = time.monotonic()
    ended = sorted((r for r in records.values() if r.ended is not None), key=lambda r: r.ended)
    for index, record in enumerate(ended):
        if now - record.ended > TTL or len(ended) - index > 256:
            records.pop(record.id)
            progress.JOBS.pop(record.id, None)


def lookup(uid):
    prune()
    if uid not in records:
        raise HTTPException(404, "Unknown or expired job.")
    return records[uid]


async def run(record, req, work):
    try:
        remaining = max(0, DEADLINE - (time.monotonic() - record.created))
        async with asyncio.timeout(remaining):
            record.result = await work(req, record)
        record.finish("succeeded")
    except asyncio.CancelledError:
        record.finish("cancelled")
    except Exception as exc:
        record.status, record.error = errors.describe(exc, record.pool)
        record.finish("failed")
    finally:
        record.task = None


def submit(req, work, key=None):
    prune()
    uid = key or req.jobId or str(uuid4())
    digest = hashlib.sha256(req.model_dump_json(exclude={"jobId", "photos", "provider", "llm"}).encode())
    for photo in req.photos:
        raw = photo if isinstance(photo, bytes) else photo.encode()
        digest.update(hashlib.sha256(raw).digest())
    fingerprint = digest.hexdigest()
    existing = records.get(uid)
    if existing:
        if existing.fingerprint != fingerprint:
            raise HTTPException(409, "Job ID already belongs to another request.")
        return existing
    pool = "cloud" if req.modelId.startswith("cloud:") else "local"
    if sum(r.ended is None and r.pool == pool for r in records.values()) >= LIMITS[pool]:
        raise HTTPException(429, "Generation queue is full.", headers={"Retry-After": "5"})
    record = records[uid] = Record(uid, fingerprint, pool)
    progress.report(uid, "waiting")
    task = asyncio.create_task(run(record, req.model_copy(update={"jobId": uid}), work))
    record.task = task
    fresh.busy += 1

    def completed(_):
        fresh.busy -= 1
        if record.ended is None:
            record.finish("cancelled")
        record.task = None

    task.add_done_callback(completed)
    return record


async def cancel(record):
    task = record.task
    if task and not task.done():
        if not task.cancelling():
            task.cancel()
        await asyncio.gather(task, return_exceptions=True)
    return record.view()
