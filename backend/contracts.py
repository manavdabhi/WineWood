"""Public response contracts shared by Swagger and the desktop client."""
from typing import Literal
from pydantic import BaseModel, Field


class Error(BaseModel):
    code: str
    message: str
    service: str
    retryable: bool
    requestId: str
    retryAfter: str | None = None


class Failure(BaseModel):
    detail: str
    error: Error


class Health(BaseModel):
    status: str
    gateway: str
    catalog: str
    current: bool
    version: int


class Gateway(BaseModel):
    state: Literal["ok", "empty", "badkey", "nokey", "closed"]
    key: bool
    end: str
    found: str | None


class Comfy(BaseModel):
    ok: bool
    found: str | None


class Setup(BaseModel):
    gateway: Gateway
    comfy: Comfy


class Device(BaseModel):
    ram: float | None
    vram: float | None
    gpu: str | None


class Model(BaseModel):
    id: str
    name: str
    kind: Literal["image", "music", "llm"]
    workflow: str
    photos: bool
    memory: float | None
    label: str | None = None
    why: str | None = None
    pixels: int | None = None


class Catalog(BaseModel):
    models: list[Model]
    device: Device
    errors: list[str]
    services: dict[str, bool]
    version: int


Capability = Literal["chat", "structured_output", "image", "image_edit", "music", "speech", "seed"]


class RemoteModel(BaseModel):
    id: str
    capabilities: list[Capability] = Field(default_factory=list)


class Models(BaseModel):
    models: list[str]
    entries: list[RemoteModel]


class Part(BaseModel):
    text: str
    added: bool


class Refined(BaseModel):
    parts: list[Part]
    lyrics: str | None = None


class Output(BaseModel):
    id: str
    mediaUrl: str
    seed: int
    requestedSeed: int
    effectiveSeed: int | None
    model: str | None
    width: int | None = None
    height: int | None = None
    duration: float | None = None


class Progress(BaseModel):
    stage: str
    value: int = 0
    max: int = 0


class Job(BaseModel):
    id: str
    statusUrl: str
    state: Literal["queued", "running", "succeeded", "failed", "cancelled"]
    progress: Progress
    result: Output | None = None
    error: Error | None = None


class Storage(BaseModel):
    count: int
    bytes: int
