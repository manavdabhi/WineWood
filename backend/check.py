"""Read-only checks for model discovery on the current machine."""
import asyncio

import httpx
from fastapi import HTTPException

from .main import local_models, models


async def inspect():
    data = await local_models()
    print("Hardware", data["device"])
    for message in data["errors"]:
        print(message)
    for item in data["models"]:
        print(item["kind"], item["id"], item["workflow"])
    try:
        print("FreeLLMAPI", len((await models())["models"]), "models")
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        print("FreeLLMAPI check failed", type(exc).__name__)
    except HTTPException as exc:
        print(exc.detail)


if __name__ == "__main__":
    asyncio.run(inspect())
