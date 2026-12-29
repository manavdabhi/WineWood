"""How each kind of model is run, with the settings of ComfyUI's own templates (Comfy-Org/workflow_templates).

A model is either one file in models/checkpoints, or a file in models/diffusion_models that needs a
text encoder and a VAE beside it. Everything is recognised by file name, without loading any weights.
"""
import os
import re
from dataclasses import dataclass

from . import sizes


@dataclass(frozen=True)
class Recipe:
    name: str
    match: str
    kind: str = "image"
    steps: int = 20
    cfg: float = 1.
    sampler: str = "euler"
    scheduler: str = "simple"
    shift: tuple | None = None          # node that shifts the noise schedule, and how far
    latent: str = "EmptySD3LatentImage"
    clip: tuple = ()                    # type for the loader, then one pattern and example per text encoder
    vae: tuple = ()                     # pattern and example
    own: bool = True                    # a checkpoint of this kind brings its text encoder and VAE along
    before: str = ""                    # what this model was taught to read before a prompt
    photos: bool = False
    memory: int | None = None


T5, CLIP_L, CLIP_G = (r"(^|[^m])t5(_v1_1)?_?xxl", "t5xxl_fp8_e4m3fn_scaled.safetensors"), ("clip_l", "clip_l.safetensors"), ("clip_g", "clip_g.safetensors")
QWEN4 = (r"qwen_?3_4b", "qwen_3_4b.safetensors")
AE, FLUX2, QVAE = (r"^(?!.*flux_?2)(.*_)?(ae(_|$)|flux_?1?_vae)", "ae.safetensors"), (r"flux_?2.*ae|full_encoder_small_decoder", "flux2-vae.safetensors"), (r"qwen_image_vae", "qwen_image_vae.safetensors")
AURA, SD3 = "ModelSamplingAuraFlow", "ModelSamplingSD3"
EMPTY, EMPTY2 = "EmptyLatentImage", "EmptyFlux2LatentImage"
FLUX = dict(clip=("flux", CLIP_L, T5), vae=AE)
I1 = dict(clip=("hidream", ("clip_l_hidream", "clip_l_hidream.safetensors"), ("clip_g_hidream", "clip_g_hidream.safetensors"), T5, ("llama_3_1", "llama_3.1_8b_instruct_fp8_scaled.safetensors")), vae=AE)
ACE = dict(kind="music", shift=(AURA, 3.), latent="EmptyAceStep1.5LatentAudio", memory=8,
           clip=("ace", (r"qwen_?3?_?0_6b.*ace", "qwen_0.6b_ace15.safetensors"), (r"qwen_?3?_?(1_7|4)b.*ace", "qwen_1.7b_ace15.safetensors")),
           vae=(r"ace_?(step)?_?(v?1_?5).*vae", "ace_1.5_vae.safetensors"))
QWEN21 = dict(latent=EMPTY, clip=("qwen_image", (r"qwen3_?vl_8b", "qwen3vl_8b_int8_convrot.safetensors")), vae=(r"qwen_image_2_1.*vae", "qwen_image_2.1_vae_bf16.safetensors"))

# The first match wins, so the special ones come before the general ones.
RECIPES = (
    Recipe("HiDream O1 Dev", r"hidream_?o1.*dev", steps=28, photos=True, memory=20),
    Recipe("HiDream O1", r"hidream_?o1", photos=True, memory=20),
    Recipe("HiDream I1 Fast", r"hidream_?i1.*fast", steps=16, sampler="lcm", scheduler="normal", shift=(SD3, 3.), **I1),
    Recipe("HiDream I1 Dev", r"hidream_?i1.*dev", steps=28, sampler="lcm", scheduler="normal", shift=(SD3, 6.), **I1),
    Recipe("HiDream I1", r"hidream_?i1", steps=50, cfg=5., sampler="uni_pc", shift=(SD3, 3.), **I1),
    Recipe("ACE-Step 1.5 Base", r"ace_?step.*1_?5.*base", steps=50, cfg=6., **ACE),
    Recipe("ACE-Step 1.5 SFT", r"ace_?step.*1_?5.*sft", steps=50, cfg=7., **ACE),
    Recipe("ACE-Step 1.5", r"ace_?step.*1_?5", steps=8, **ACE),
    Recipe("ACE-Step 1", r"ace_?step", kind="music", steps=50, cfg=5., shift=(SD3, 5.), latent="EmptyAceStepLatentAudio", memory=8),
    Recipe("Stable Audio 3 Base", r"stable_?audio_?3.*base", kind="music", steps=50, cfg=7., sampler="lcm", latent="EmptyLatentAudio",
           clip=("stable_audio", ("t5gemma", "t5gemma_b_b_ul2.safetensors")), own=False),
    Recipe("Stable Audio 3", r"stable_?audio_?3", kind="music", steps=8, sampler="lcm", latent="EmptyLatentAudio",
           clip=("stable_audio", ("t5gemma", "t5gemma_b_b_ul2.safetensors")), own=False),
    Recipe("Stable Audio", r"stable_?audio", kind="music", steps=50, cfg=5., sampler="dpmpp_3m_sde_gpu", scheduler="exponential", latent="EmptyLatentAudio",
           clip=("stable_audio", (r"t5_?base", "t5-base.safetensors")), own=False),
    Recipe("FLUX.3 Klein Base", r"flux_?3.*klein.*base", steps=50, cfg=3.5, latent=EMPTY2, clip=("flux3", (r"qwen3_?vl_4b", "qwen3vl_4b_int8_convrot.safetensors")), vae=FLUX2),
    Recipe("FLUX.3 Klein", r"flux_?3.*klein", steps=16, latent=EMPTY2, clip=("flux3", (r"qwen3_?vl_4b", "qwen3vl_4b_int8_convrot.safetensors")), vae=FLUX2),
    Recipe("FLUX.2 Klein Base 9B", r"flux_?2.*klein.*base.*9b", steps=20, cfg=5., latent=EMPTY2, clip=("flux2", (r"qwen_?3_8b", "qwen_3_8b_fp8mixed.safetensors")), vae=FLUX2),
    Recipe("FLUX.2 Klein 9B", r"flux_?2.*klein.*9b", steps=4, latent=EMPTY2, clip=("flux2", (r"qwen_?3_8b", "qwen_3_8b_fp8mixed.safetensors")), vae=FLUX2),
    Recipe("FLUX.2 Klein Base", r"flux_?2.*klein.*base", steps=20, cfg=5., latent=EMPTY2, clip=("flux2", QWEN4), vae=FLUX2),
    Recipe("FLUX.2 Klein", r"flux_?2.*klein", steps=4, latent=EMPTY2, clip=("flux2", QWEN4), vae=FLUX2),
    Recipe("FLUX.2", r"flux_?2", steps=20, latent=EMPTY2, clip=("flux2", (r"mistral.*flux2", "mistral_3_small_flux2_fp8.safetensors")), vae=FLUX2),
    Recipe("FLUX.1 Schnell", r"flux.*schnell", steps=4, **FLUX),
    Recipe("FLUX.1", r"flux(?!_?[23])", steps=20, **FLUX),
    Recipe("Z-Image Turbo", r"z_?image.*turbo", steps=8, sampler="res_multistep", shift=(AURA, 3.), clip=("lumina2", QWEN4), vae=AE),
    Recipe("Z-Image", r"z_?image", steps=25, cfg=4., sampler="res_multistep", shift=(AURA, 3.), clip=("lumina2", QWEN4), vae=AE),
    Recipe("Qwen-Image 2.1", r"qwen_?image_2_1", steps=25, **QWEN21),
    Recipe("Qwen-Image", r"qwen_?image", steps=20, cfg=4., shift=(AURA, 3.1), clip=("qwen_image", (r"qwen_?2_5_vl_7b", "qwen_2.5_vl_7b_fp8_scaled.safetensors")), vae=QVAE),
    Recipe("Krea 2 Turbo", r"krea_?2.*turbo", steps=8, latent=EMPTY, clip=("krea2", (r"qwen3_?vl_4b", "qwen3vl_4b_fp8_scaled.safetensors")), vae=QVAE),
    Recipe("Chroma", r"chroma1?_(hd|base|v\d|unlocked|flash)", steps=26, cfg=3.5, scheduler="beta", shift=(AURA, 1.), clip=("chroma", T5), vae=AE),
    Recipe("ERNIE-Image Turbo", r"ernie_?image.*turbo", steps=8, latent=EMPTY2, clip=("flux2", (r"ministral_3_3b", "ministral-3-3b.safetensors")), vae=FLUX2),
    Recipe("ERNIE-Image", r"ernie_?image", steps=20, cfg=4., latent=EMPTY2, clip=("flux2", (r"ministral_3_3b", "ministral-3-3b.safetensors")), vae=FLUX2),
    Recipe("Anima", r"(^|_)anima_(base|preview|v?\d)", steps=30, cfg=4., latent=EMPTY, clip=("stable_diffusion", (r"qwen_?3_0_?6b", "qwen_3_06b_base.safetensors")), vae=QVAE),
    Recipe("Lumina 2", r"lumina|neta_?yume", steps=30, cfg=4., sampler="res_multistep", shift=(AURA, 4.),
           before="You are an assistant designed to generate high quality images based on textual prompts. <Prompt Start> "),
    Recipe("Stable Diffusion 3", r"(^|_)sd_?3|stable_diffusion_3", steps=20, cfg=4., scheduler="sgm_uniform", clip=("sd3", CLIP_L, CLIP_G, T5)),
)

# What cannot make a picture or a song from words alone, whatever the file is called otherwise.
NOT = (
    (r"wan_?2|(^|_)ltx|hunyuan_?video|mochi|(^|_)svd|video|animate_?diff|kandinsky_?5", "Makes videos, which WineWood does not do"),
    (r"hunyuan_?3d|trellis|triposplat", "Makes 3D objects, which WineWood does not do"),
    (r"refiner|seedvr|upscal|control_?net|(flux|qwen|hidream).*(fill|kontext|canny|depth|redux|edit|layered)|hidream_?e1|omnigen|radiance|marigold|lotus",
     "Works on an existing picture, so it cannot start from a prompt"),
)
UNKNOWN = "WineWood has no recipe for this one yet. Save its ComfyUI workflow in API format in backend/workflows to use it"


def plain(name):
    """The file name without folder and ending, in one way of writing."""
    return re.sub(r"[^a-z0-9]+", "_", re.sub(r"\.(safetensors|sft|ckpt|pth?|gguf|bin)$", "", re.split(r"[\\/]", name)[-1].lower())).strip("_")


def recipe(name):
    """The recipe for a file, or the reason there is none."""
    if name == os.getenv("HIDREAM_CHECKPOINT") and "dev" not in plain(name):
        return next(r for r in RECIPES if r.name == "HiDream O1")
    if name == os.getenv("ACE_CHECKPOINT"):
        return next(r for r in RECIPES if r.name == "ACE-Step 1.5")
    text = plain(name)
    reason = next((why for pattern, why in NOT if re.search(pattern, text)), None)
    return reason or next((r for r in RECIPES if re.search(r.match, text)), None)


def choose(patterns, files):
    """The installed file for each pattern, light ones first. The example's name where one is missing."""
    found, lacking = [], []
    light = sorted(files, key=lambda f: (not re.search(r"fp8|int8|gguf|q\d", f.lower()), f.lower()))
    for pattern, example in patterns:
        hit = next((f for f in light if re.search(pattern, plain(f)) and f not in found), None)
        found.append(hit) if hit else lacking.append(example)
    return found, lacking


def describe(name, folder, parts):
    """What the interface needs to know about one file, with why it cannot run if it cannot."""
    found = recipe(name)
    text = plain(name)
    row = dict(id=("comfy:" if folder == "checkpoints" else "unet:") + name, name=name, photos=False, memory=None)
    if isinstance(found, str) or (found is None and (folder != "checkpoints" or re.search(r"audio|music|song|yue", text))):
        kind = "music" if re.search(r"audio|music|song|yue|(^|_)ace(_|$)", text) else "image"
        return row | dict(kind=kind, workflow="unsupported", why=found if isinstance(found, str) else UNKNOWN)
    if found is None:
        return row | dict(kind="image", workflow="sd", label="SDXL" if sizes.family(name) == "sdxl" else "Stable Diffusion", pixels=sizes.AREA["sd"][1])
    row |= dict(kind=found.kind, workflow={"HiDream O1": "hidream", "HiDream O1 Dev": "hidream-dev"}.get(found.name, "recipe"),
                label=found.name, memory=found.memory, photos=found.photos,
                pixels=sizes.AREA["hidream" if found.photos else "flow"][1] if found.kind == "image" else None)
    why = lacks(found, folder, parts)
    return row | dict(workflow="unsupported", why=why) if why else row


def lacks(found, folder, parts):
    """What has to be done before this can run, or nothing."""
    alone = folder == "checkpoints"
    if alone and found.own:
        return ""
    if not alone and not found.vae:
        return "Belongs in ComfyUI's models/checkpoints folder. Move it there"
    missing = [f"text_encoders/{x}" for x in choose(found.clip[1:], parts["clip"])[1]]
    missing += [] if alone else [f"vae/{x}" for x in choose([found.vae], parts["vae"])[1]]
    return "Also needs " + " and ".join(missing) + " in ComfyUI's models folder" if missing else ""


def node(name, **inputs):
    return {"class_type": name, "inputs": inputs}


def loaders(name, folder, found, parts):
    """The loader nodes, and where model, text encoder and VAE come out of them."""
    graph, model, clip, vae = {}, ["1", 0], ["1", 1], ["1", 2]
    if folder == "checkpoints":
        graph["1"] = node("CheckpointLoaderSimple", ckpt_name=name)
    elif name.lower().endswith(".gguf"):
        graph["1"] = node("UnetLoaderGGUF", unet_name=name)
    else:
        graph["1"] = node("UNETLoader", unet_name=name, weight_dtype="default")
    files, lacking = choose(found.clip[1:], parts["clip"]) if found.clip else ([], [])
    # Some SD3 checkpoints come without text encoders, so separate ones are preferred when they are there.
    if files and not lacking and (folder != "checkpoints" or not found.own or found.clip[0] == "sd3"):
        kind = ["", "", "Dual", "Triple", "Quadruple"][len(files)] + "CLIPLoader"
        names = {"clip_name": files[0]} if len(files) == 1 else {f"clip_name{i}": f for i, f in enumerate(files, 1)}
        if len(files) < 3:
            names["type"] = found.clip[0]
        if any(f.lower().endswith(".gguf") for f in files):
            kind += "GGUF"
        graph["30"] = node(kind, **names)
        clip = ["30", 0]
    if folder != "checkpoints":
        graph["31"] = node("VAELoader", vae_name=choose([found.vae], parts["vae"])[0][0])
        vae = ["31", 0]
    return graph, model, clip, vae


def image(job, name, folder, found, parts):
    graph, model, clip, vae = loaders(name, folder, found, parts)
    width, height = sizes.drawn(sizes.wanted(job.settings), "flow")
    if found.name.startswith("Qwen-Image 2.1"):
        graph["2"] = node("TextEncodeQwenImage21", clip=clip, prompt=job.refined, negative_prompt="", resolution=1024)
        negative = ["2", 1]
    else:
        graph["2"] = node("CLIPTextEncode", clip=clip, text=found.before + job.refined)
        graph["3"] = node("ConditioningZeroOut", conditioning=["2", 0]) if found.cfg == 1 else node("CLIPTextEncode", clip=clip, text="")
        negative = ["3", 0]
    if found.shift:
        graph["4"] = node(found.shift[0], model=model, shift=found.shift[1])
        model = ["4", 0]
    graph["5"] = node(found.latent, width=width, height=height, batch_size=1)
    if found.name.startswith("FLUX.2"):
        graph["6"] = node("Flux2Scheduler", steps=found.steps, width=width, height=height)
        graph["7"] = node("KSamplerSelect", sampler_name="euler")
        graph["8"] = node("RandomNoise", noise_seed=job.seed)
        if found.name == "FLUX.2":
            graph["10"] = node("FluxGuidance", conditioning=["2", 0], guidance=4.)
            graph["11"] = node("BasicGuider", model=model, conditioning=["10", 0])
            del graph["3"]
        else:
            graph["11"] = node("CFGGuider", model=model, positive=["2", 0], negative=negative, cfg=found.cfg)
        graph["12"] = node("SamplerCustomAdvanced", noise=["8", 0], guider=["11", 0], sampler=["7", 0], sigmas=["6", 0], latent_image=["5", 0])
        drawn = ["12", 0]
    else:
        graph["8"] = node("KSampler", model=model, seed=job.seed, steps=found.steps, cfg=found.cfg, sampler_name=found.sampler,
                          scheduler=found.scheduler, positive=["2", 0], negative=negative, latent_image=["5", 0], denoise=1.)
        drawn = ["8", 0]
    graph["9"] = node("VAEDecode", samples=drawn, vae=vae)
    graph["13"] = node("SaveImage", images=["9", 0], filename_prefix="WineWood")
    return graph


def music(job, name, folder, found, parts):
    from .graphs import MODE, language
    graph, model, clip, vae = loaders(name, folder, found, parts)
    s, tags = job.settings, f"{job.refined}, {MODE[job.settings.sound]}"
    lyrics = "[Instrumental]" if s.sound == "music" else job.lyrics or ""
    if found.name.startswith("ACE-Step 1.5"):
        graph["2"] = node("TextEncodeAceStepAudio1.5", clip=clip, tags=tags, lyrics=lyrics, seed=job.seed, bpm=120, duration=s.length,
                          timesignature="4", language=language(s.language), keyscale="C major", generate_audio_codes=True,
                          cfg_scale=2., temperature=.85, top_p=.9, top_k=0, min_p=0.)
    elif found.name == "ACE-Step 1":
        graph["2"] = node("TextEncodeAceStepAudio", clip=clip, tags=tags, lyrics=lyrics, lyrics_strength=1.)
    else:
        graph["2"] = node("CLIPTextEncode", clip=clip, text=job.refined)
    graph["3"] = node("ConditioningZeroOut", conditioning=["2", 0]) if found.name.startswith("ACE") else node("CLIPTextEncode", clip=clip, text="")
    seconds = min(s.length, 47) if found.name == "Stable Audio" else s.length  # It never learned anything longer.
    graph["4"] = node(found.latent, seconds=seconds, batch_size=1)
    if found.shift:
        graph["5"] = node(found.shift[0], model=model, shift=found.shift[1])
        model = ["5", 0]
    if found.name == "ACE-Step 1":
        graph["10"] = node("LatentOperationTonemapReinhard", multiplier=1.)
        graph["11"] = node("LatentApplyOperationCFG", model=model, operation=["10", 0])
        model = ["11", 0]
    graph["6"] = node("KSampler", model=model, seed=job.seed, steps=found.steps, cfg=found.cfg, sampler_name=found.sampler,
                      scheduler=found.scheduler, positive=["2", 0], negative=["3", 0], latent_image=["4", 0], denoise=1.)
    graph["7"] = node("VAEDecodeAudio", samples=["6", 0], vae=vae)
    graph["13"] = node("SaveAudio", audio=["7", 0], filename_prefix="WineWood")
    return graph
