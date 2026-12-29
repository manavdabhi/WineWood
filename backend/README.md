# WineWood on a Windows test PC

Run everything on the same computer. Python 3.12 is the tested version. Open PowerShell in the repository root. The backend works independently of Node and Tauri.

```powershell
.\backend\start.cmd
```

The launcher creates a virtual environment, installs dependencies and runs FastAPI on loopback. Open http://127.0.0.1:8000/docs to test without the UI. In another terminal run these checks.

```powershell
.\backend\.venv\Scripts\python.exe -m unittest backend.test_api -v
.\backend\.venv\Scripts\python.exe -m backend.check
```

The first command simulates providers. The second lists detected hardware, local models, installed workflows and gateway availability without loading weights. Only the services for your chosen path need to be available. Restart the backend after changing backend/.env. Copy backend/.env.example to backend/.env if needed. Keep credentials private.

## Choose models in WineWood

Open **Models → Refresh** after installing or deleting weights. Choose an Ollama refiner or select FreeLLMAPI in Settings. Choose an image or music model separately. Cloud images can use automatic routing or a model ID from the gateway Image tab. The approved prompt and any attached photos are sent to FreeLLMAPI for cloud images. Cloud seeds and sizes depend on provider support. Music requires ComfyUI.

GET /api/models/local lists installed Ollama tags and ComfyUI checkpoint names, local workflows, device memory and per-service errors. Pass the exact returned ID as provider for local refinement or modelId for generation. GET /api/models lists available gateway models. For cloud images use modelId "cloud:" for automatic routing or "cloud:MODEL_ID".

The warning uses total RAM and GPU memory, not live free VRAM. Ollama memory is estimated at 1.25 times the model file size plus 1 GiB, rounded up. WineWood budgets another 3 GiB of system memory. HiDream and ACE use approximate 20 and 8 GiB VRAM targets. Unknown requirements trigger confirmation. Estimates are advisory, especially with CPU offload.

**Models** are found in ComfyUI's checkpoints, diffusion_models (GGUF files too, with the ComfyUI-GGUF extension), text_encoders and vae folders, and recognised by file name. recipes.py holds one line per kind of model, with the settings of ComfyUI's own templates: Stable Diffusion, SDXL, SD3, FLUX.1, 2 and 3 Klein, Z-Image, Qwen-Image, HiDream, Chroma, Krea 2, ERNIE-Image, Anima and Lumina for images, ACE-Step 1 and 1.5 and Stable Audio for music. Each file is judged by itself, so installing one never affects another. A file that cannot run is listed last with the reason in `why`, such as the text encoder it still needs. An unknown checkpoint is treated as Stable Diffusion.

For anything else, export a working ComfyUI **API format** graph to backend/workflows/YourModel.json and refresh. Use a trusted local graph with one SaveImage (PNG) or SaveAudio (FLAC) output. Replace the positive text input value with the exact JSON string "$prompt". Optional input placeholders are "$seed", "$width", "$height", "$lyrics" and "$duration". Leave loader filenames in the graph. Custom graphs do not accept attached photos. The browser cannot supply arbitrary graphs.

## Choose a test path

**Generation only** works without an LLM. Start a recent dedicated ComfyUI instance at http://127.0.0.1:8188. Install the base HiDream-O1-Image checkpoint or the ACE-Step 1.5 turbo all-in-one checkpoint in ComfyUI/models/checkpoints. Filenames are in .env.example. Check the model fits your hardware before downloading.

The graphs are built in Python. No JSON import is needed. Compare with the upstream [HiDream workflow](https://github.com/Comfy-Org/workflow_templates/blob/main/templates/image_hidream_o1.json) and [ACE-Step workflow](https://github.com/Comfy-Org/workflow_templates/blob/main/templates/audio_ace_step_1_5_checkpoint.json).

**Local refinement** uses Ollama at http://127.0.0.1:11434. Set OLLAMA_MODEL to an installed chat model with JSON output support. The UI passes the selected tag. OLLAMA_MODEL is only a fallback for legacy API calls without a provider. Keep one backend worker. WineWood checks the ComfyUI queue, requests model eviction, runs Ollama, requests unload and checks /api/ps before allowing generation. ComfyUI cleanup is asynchronous. Its /free response does not certify actual VRAM reclamation. Watch GPU memory during the first real test. Use a dedicated instance because /free affects cached models across that instance.

**Cloud refinement** uses an OpenAI-compatible gateway. FASTLLM_URL overrides FREELLMAPI_URL and defaults to http://127.0.0.1:3001. Use the root or /v1 URL. FASTLLM_KEY overrides FREELLMAPI_API_KEY. Settings lists IDs returned by /v1/models?available=true. Auto chooses the first ID. Choose a chat model able to return JSON. The gateway receives the brief, settings and enabled text excerpts. Refinement does not send photos. GET /api/setup reports whether the gateway and ComfyUI answer. POST /api/setup with {"key": "..."} checks a gateway key, saves it as FASTLLM_KEY in .env and uses it without a restart; {"comfy": true} finds ComfyUI on another port and saves COMFY_URL. Keys are never returned.

**Image size** is settings.resolution as "WIDTH × HEIGHT", from 256 pixels a side up to 12 megapixels. sizes.py picks the size to draw at: up to 4 megapixels for HiDream, about 1 for SDXL and cloud models, and a small first pass followed by a second one at about 1 megapixel for SD 1.x. The result is then resized to exactly what was asked. For cloud:auto and any ratio but square, the models in SHAPED are tried first because they draw the shape they are asked for. If none is available, the gateway picks one and the shape is trimmed out of a square. When a provider refuses the size, one more request goes out without any. If that fails too, the answer says what the gateway said.

**Cloud music:** modelId cloud:NAME sends music to the gateway's /v1/audio/speech with that model name. modelId cloud: (Auto) first tries /v1/music/generations and /v1/audio/generations, which FreeLLMAPI does not document, then the models it lists whose names look musical, then a few known music models. It never asks for speech without a model name, because a speech model would read the prompt aloud. If nothing answers, the error says so.

**Length and formats:** settings.length goes into the ComfyUI graph, custom workflows included, and a song that comes back more than a second too long is ended at the chosen length with a short fade. GET /api/media/{id}?format=png, jpg, webp, mp3, wav or flac returns a converted copy.

**Updates:** started by start.cmd, the API ends with code 75 when its files change and nothing is being made, and start.cmd starts it again. /api/health reports current. Raise VERSION in fresh.py together with API in src/lib/setup.ts when the interface needs something new.

## Manual acceptance test

In Swagger select POST /api/refine, Try it out, and replace the body with this example. Change local to api for the gateway. The response should contain editable parts and no generated file.

```json
{"kind":"image","modelId":"hidream-o1","prompt":"A garden at sunrise","llm":"local"}
```

Use POST /api/generate with an edited prompt, or start here to skip refinement.

```json
{"kind":"image","modelId":"hidream-o1","prompt":"A garden at sunrise","refined":"A garden at sunrise with orange marigolds","settings":{"quality":"Draft"},"seed":42}
```

For a short instrumental test use this body instead.

```json
{"kind":"music","modelId":"ace-step","prompt":"Quiet piano","refined":"Gentle piano improvisation","settings":{"sound":"music","length":30},"seed":42}
```

Open the returned mediaUrl under http://127.0.0.1:8000 and check the PNG or FLAC. Send an optional jobId of your own with /api/generate and poll GET /api/progress/{jobId} meanwhile. It returns stage (waiting, loading, reading, creating, finishing or cloud) with value and max for the current step count, read from the ComfyUI websocket. If that stream is unavailable the generation still runs and only the stage detail is missing. Record the checkpoint, elapsed time, peak VRAM, and any ComfyUI error. GET /api/health checks the API process. GET /api/models queries the gateway.

To test in the browser run npm install then npm run dev in the repository root. Use Settings to choose cloud or local, review and edit the prompt, generate, then reopen the result in Recent. Test cancelling while ComfyUI is running. WineWood polls ComfyUI history during the open request and requests targeted cancellation on disconnect. Use a current ComfyUI with prompt-specific interrupt support.

## Scope

History and bookmarks remain in browser storage. Files stay in backend/outputs and ComfyUI retains its own files. Removing history does not delete files. Reattach photos when repeating edits. TXT and Markdown text can be included during refinement up to 32,000 characters. No document index or agent execution is included. Prompt refinement uses a general instruction. Voice-only is a conditioning request, not guaranteed stem separation. ACE-Step uses 120 BPM and C major defaults. Image enhancement enables seam smoothing.
