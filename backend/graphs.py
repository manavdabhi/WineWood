"""ComfyUI API graphs based on Comfy-Org/workflow_templates
image_hidream_o1 and audio_ace_step_1_5_checkpoint.
"""
import os

from . import sizes

LANG = dict(zip(
    "English Hindi Punjabi Bengali Tamil Telugu Urdu Sanskrit Nepali Chinese Arabic Azerbaijani Bulgarian Catalan Croatian Czech Danish Dutch Finnish French German Greek Haitian_Creole Hebrew Hungarian Icelandic Indonesian Italian Japanese Korean Latin Lithuanian Malay Norwegian Persian Polish Portuguese Romanian Russian Serbian Slovak Spanish Swahili Swedish Thai Turkish Ukrainian Vietnamese Cantonese Tagalog".split(),
    "en hi pa bn ta te ur sa ne zh ar az bg ca hr cs da nl fi fr de el ht he hu is id it ja ko la lt ms no fa pl pt ro ru sr sk es sw sv th tr uk vi yue tl".split(),
    strict=True,
))


def node(name, **inputs):
    return {"class_type": name, "inputs": inputs}


def image_graph(job, photos):
    width, height = sizes.drawn(sizes.wanted(job.settings), "hidream", 32)
    steps = {"Draft": 16, "Standard": 28, "High": 40}[job.settings.quality]
    graph = {
        "1": node("CheckpointLoaderSimple", ckpt_name=os.getenv("HIDREAM_CHECKPOINT", "hidream_o1_image_bf16.safetensors")),
        "2": node("CLIPTextEncode", clip=["1", 1], text=job.refined),
        "3": node("CLIPTextEncode", clip=["1", 1], text=""),
        "4": node("ModelNoiseScale", model=["1", 0], noise_scale=8.0),
        "5": node("EmptyHiDreamO1LatentImage", width=width, height=height, batch_size=1),
        "6": node("BasicScheduler", model=["4", 0], scheduler="normal", steps=steps, denoise=1.0),
        "7": node("KSamplerSelect", sampler_name="dpmpp_2m_sde_gpu"),
        "8": node("SamplerCustom", model=["4", 0], positive=["2", 0], negative=["3", 0],
                  sampler=["7", 0], sigmas=["6", 0], latent_image=["5", 0],
                  add_noise=True, noise_seed=job.seed, cfg=5.0),
        "9": node("VAEDecode", samples=["8", 0], vae=["1", 2]),
    }
    if job.settings.enhance:
        graph["10"] = node("HiDreamO1PatchSeamSmoothing", model=["4", 0], start_percent=.8,
                           end_percent=1., pattern="single_shift", passes="ramp_2_4", blend="median", strength=1.)
        graph["8"]["inputs"]["model"] = ["10", 0]
    if photos:
        refs = {}
        for i, name in enumerate(photos, 1):
            key = str(20+i)
            graph[key] = node("LoadImage", image=name)
            refs[f"images.image_{i}"] = [key, 0]
        graph["11"] = node("HiDreamO1ReferenceImages", positive=["2", 0], negative=["3", 0], **refs)
        graph["8"]["inputs"].update(positive=["11", 0], negative=["11", 1])
        instruction = {"edit": "Edit the input photo.", "merge": "Combine both photos.",
                       "reference": "Use the second photo as a reference for the first."}
        graph["2"]["inputs"]["text"] = instruction[job.photoMode] + " " + job.refined
    graph["13"] = node("SaveImage", images=["9", 0], filename_prefix="WineWood")
    return graph


def music_graph(job):
    s = job.settings
    mode = {"music": "instrumental", "voice": "a cappella, isolated vocals", "both": "vocals and instruments"}
    return {
        "1": node("CheckpointLoaderSimple", ckpt_name=os.getenv("ACE_CHECKPOINT", "ace_step_1.5_turbo_aio.safetensors")),
        "2": node("TextEncodeAceStepAudio1.5", clip=["1", 1], tags=f"{job.refined}, {mode[s.sound]}",
                  lyrics="[Instrumental]" if s.sound == "music" else job.lyrics or "",
                  seed=job.seed, bpm=120, duration=s.length, timesignature="4",
                  language=LANG.get(s.language.replace(" ", "_"), "unknown"), keyscale="C major",
                  generate_audio_codes=True, cfg_scale=2., temperature=.85, top_p=.9, top_k=0, min_p=0.),
        "3": node("ConditioningZeroOut", conditioning=["2", 0]),
        "4": node("EmptyAceStep1.5LatentAudio", seconds=s.length, batch_size=1),
        "5": node("ModelSamplingAuraFlow", model=["1", 0], shift=3.),
        "6": node("KSampler", model=["5", 0], seed=job.seed, steps=8, cfg=1., sampler_name="euler",
                  scheduler="simple", positive=["2", 0], negative=["3", 0], latent_image=["4", 0], denoise=1.),
        "7": node("VAEDecodeAudio", samples=["6", 0], vae=["1", 2]),
        "13": node("SaveAudio", audio=["7", 0], filename_prefix="WineWood"),
    }


def sd_graph(job, checkpoint):
    """Standard single-file SD 1.x / SDXL text-to-image workflow."""
    size, family = sizes.wanted(job.settings), sizes.family(checkpoint)
    steps = {"Draft": 12, "Standard": 24, "High": 36}[job.settings.quality]
    full = sizes.drawn(size, family)
    # SD 1.x repeats the subject when it starts large, so it lays the picture out small first.
    first = sizes.scale(size, sizes.AREA["sd"][0], 64) if family == "sd" else full
    graph = {
        "1": node("CheckpointLoaderSimple", ckpt_name=checkpoint),
        "2": node("CLIPTextEncode", clip=["1", 1], text=job.refined),
        "3": node("CLIPTextEncode", clip=["1", 1], text=""),
        "4": node("EmptyLatentImage", width=first[0], height=first[1], batch_size=1),
        "5": node("KSampler", model=["1", 0], seed=job.seed, steps=steps,
                  cfg=6., sampler_name="euler", scheduler="normal", positive=["2", 0],
                  negative=["3", 0], latent_image=["4", 0], denoise=1.),
        "6": node("VAEDecode", samples=["5", 0], vae=["1", 2]),
        "13": node("SaveImage", images=["6", 0], filename_prefix="WineWood"),
    }
    if full[0] * full[1] > first[0] * first[1] * 1.2:
        graph["7"] = node("LatentUpscale", samples=["5", 0], upscale_method="nearest-exact",
                          width=full[0], height=full[1], crop="disabled")
        graph["8"] = node("KSampler", **graph["5"]["inputs"] | dict(
            steps=steps // 2, latent_image=["7", 0], denoise=.55))
        graph["6"]["inputs"]["samples"] = ["8", 0]
    return graph
