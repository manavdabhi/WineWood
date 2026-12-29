"""Single-worker loopback launcher with graceful update restart."""
import asyncio
import uvicorn
from . import fresh


async def serve():
    server = uvicorn.Server(uvicorn.Config("backend.main:app", host="127.0.0.1", port=8000, timeout_graceful_shutdown=30))
    updated = False

    def drain(_):
        nonlocal updated
        updated = True
        server.should_exit = True

    watcher = asyncio.create_task(fresh.watch(drain))
    try:
        await server.serve()
    finally:
        watcher.cancel()
        await asyncio.gather(watcher, return_exceptions=True)
    return fresh.AGAIN if updated else 0 if server.started else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(serve()))
