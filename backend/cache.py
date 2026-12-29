"""Time-limited discovery results shared by overlapping desktop refreshes."""
import asyncio
from time import monotonic


class Cache:
    def __init__(self, ttl):
        self.ttl = ttl
        self.entries = {}

    async def get(self, key, loader, refresh=False):
        stamp, task = self.entries.get(key, (0, None))
        if task is None or task.done() and (refresh or monotonic() - stamp >= self.ttl):
            task = asyncio.create_task(loader())
            self.entries[key] = monotonic(), task
        try:
            return await asyncio.shield(task) if not task.done() else task.result()
        except Exception:
            if self.entries.get(key, (None, None))[1] is task:
                self.entries.pop(key, None)
            raise

    def peek(self, key):
        stamp, task = self.entries.get(key, (0, None))
        if task and task.done() and not task.cancelled() and not task.exception() and monotonic() - stamp < self.ttl:
            return task.result()
        return None

    def clear(self):
        self.entries.clear()
