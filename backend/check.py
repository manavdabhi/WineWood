"""Read-only service checks for the machine running WineWood."""
import httpx

from .main import AUTH, COMFY, GATEWAY, LOCAL, MODEL, Generation, image_graph, music_graph


def inspect():
    with httpx.Client(timeout=20, trust_env=False) as client:
        for name, url, headers in [
            ("Gateway", GATEWAY + "/models", AUTH),
            ("Ollama", LOCAL + "/api/tags", {}),
            ("ComfyUI", COMFY + "/object_info", {}),
        ]:
            try:
                data = client.get(url, headers=headers).raise_for_status().json()
                if name == "Gateway":
                    print(name, len(data["data"]), "models advertised")
                elif name == "Ollama":
                    installed = [item["name"] for item in data["models"]]
                    print(name, MODEL, "installed" if MODEL in installed or MODEL+":latest" in installed else "missing")
                else:
                    checkpoints = data["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"][0]
                    for kind, model in [("image", "hidream-o1"), ("music", "ace-step")]:
                        req = Generation(kind=kind, modelId=model, prompt="test", refined="test", seed=1)
                        graph = image_graph(req, []) if kind == "image" else music_graph(req)
                        missing = {node["class_type"] for node in graph.values()} - data.keys()
                        ckpt = graph["1"]["inputs"]["ckpt_name"]
                        print(model, ckpt, "installed" if ckpt in checkpoints else "missing",
                              "missing nodes:", sorted(missing))
            except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
                print(name, "check failed:", type(exc).__name__)


if __name__ == "__main__":
    inspect()
