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

The first command simulates providers. The second checks actual services, nodes and filenames without loading weights. Only the services for your chosen path need to be available. Restart the backend after changing backend/.env. Copy backend/.env.example to backend/.env if needed. Keep credentials private.

## Choose a test path

**Generation only** works without an LLM. Start a recent dedicated ComfyUI instance at http://127.0.0.1:8188. Install the base HiDream-O1-Image checkpoint or the ACE-Step 1.5 turbo all-in-one checkpoint in ComfyUI/models/checkpoints. Filenames are in .env.example. Match the architecture when changing filenames. HiDream Dev and split weights require different graphs. Check the model fits your hardware before downloading.

The graphs are built in Python. No JSON import is needed. Compare with the upstream [HiDream workflow](https://github.com/Comfy-Org/workflow_templates/blob/main/templates/image_hidream_o1.json) and [ACE-Step workflow](https://github.com/Comfy-Org/workflow_templates/blob/main/templates/audio_ace_step_1_5_checkpoint.json).

**Local refinement** uses Ollama at http://127.0.0.1:11434. Set OLLAMA_MODEL to an installed chat model with JSON output support. The default is qwen3.5:9b. Keep one backend worker. WineWood checks the ComfyUI queue, requests model eviction, runs Ollama, requests unload and checks /api/ps before allowing generation. ComfyUI cleanup is asynchronous. Its /free response does not certify actual VRAM reclamation. Watch GPU memory during the first real test. Use a dedicated instance because /free affects cached models across that instance.

**Cloud refinement** uses an OpenAI-compatible gateway. FASTLLM_URL overrides FREELLMAPI_URL and defaults to http://127.0.0.1:3001. Use the root or /v1 URL. FASTLLM_KEY overrides FREELLMAPI_API_KEY. Settings lists all IDs returned by /v1/models. Auto chooses the first ID. Choose a chat model able to return JSON. The gateway receives the brief, settings and enabled text excerpts. Photos go only to ComfyUI.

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

Open the returned mediaUrl under http://127.0.0.1:8000 and check the PNG or FLAC. Record the checkpoint, elapsed time, peak VRAM, and any ComfyUI error. GET /api/health checks the API process. GET /api/models queries the gateway.

To test in the browser run npm install then npm run dev in the repository root. Use Settings to choose cloud or local, review and edit the prompt, generate, then reopen the result in Recent. Test cancelling while ComfyUI is running. WineWood polls ComfyUI history during the open request and requests targeted cancellation on disconnect. Use a current ComfyUI with prompt-specific interrupt support.

## Scope

History and bookmarks remain in browser storage. Files stay in backend/outputs and ComfyUI retains its own files. Removing history does not delete files. Reattach photos when repeating edits. TXT and Markdown text can be included during refinement up to 32,000 characters. No document index or agent execution is included. Prompt refinement uses a general instruction. Voice-only is a conditioning request, not guaranteed stem separation. ACE-Step uses 120 BPM and C major defaults. Image enhancement enables seam smoothing.
