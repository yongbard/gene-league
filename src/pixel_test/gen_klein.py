# FLUX.2-klein-4B 로 선수 도트를 만들어 본다.
# 가: 글만 주기 / 나: LPC 기준 그림을 참고 그림으로 주기 (같은 선수 유지되는지)
# 실행: HF_HOME=models/hf PYTHONUTF8=1 pixelgen python src/pixel_test/gen_klein.py
import inspect, pathlib, time, torch
from diffusers import Flux2KleinPipeline
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
REF = ROOT / "results" / "pixel_test" / "refs"
OUT = ROOT / "results" / "pixel_test" / "klein"
OUT.mkdir(parents=True, exist_ok=True)

DESC = {
    "heavy": "muscular young man with dark brown skin and spiky black hair, red sleeveless running top, black shorts, white sneakers",
    "wing": "slim young woman with fair skin and long platinum blonde hair, large white feathered wings on her back, sky blue t-shirt, navy shorts, white sneakers",
    "sea": "young man with pale blue skin, swept navy hair, fish fins instead of ears, small fish tail, teal t-shirt, charcoal shorts, yellow sneakers",
}
VIEW = {
    "front": "full body, front view, standing, facing the viewer",
    "side": "full body, side view, running to the right, mid stride",
}

t0 = time.time()
pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", dtype=torch.bfloat16)
# 도트 LoRA(Limbicnation/pixel-art-lora)는 이 모델과 안 맞아 화면이 검게 깨짐(세기 0.25 이상). 기본 모델만 씀
# pipe.load_lora_weights("Limbicnation/pixel-art-lora", weight_name="pytorch_lora_weights.safetensors")
pipe.enable_model_cpu_offload()  # 12GB GPU: 글 인코더와 본체를 번갈아 올림
print("load", round(time.time() - t0), "s", flush=True)
has_image = "image" in inspect.signature(pipe.__call__).parameters
print("reference image supported:", has_image, flush=True)

def run(name, prompt, image=None, seed=7):
    t = time.time()
    kw = dict(prompt=prompt, num_inference_steps=4, guidance_scale=1.0, height=512, width=512,
              generator=torch.Generator("cpu").manual_seed(seed))
    if image is not None:
        kw["image"] = image
    pipe(**kw).images[0].save(OUT / f"{name}.png")
    print(name, round(time.time() - t, 1), "s", flush=True)

for sp, d in DESC.items():
    for v, vd in VIEW.items():
        base = f"pixel art sprite, 32-bit pixel art, {d}, sci-fi track athlete, {vd}, game asset, plain solid magenta background"
        run(f"A_{sp}_{v}", base)
        if has_image:
            ref = Image.open(REF / f"{sp}_{v}512.png").convert("RGB")
            run(f"B_{sp}_{v}", "Redraw this pixel art character as a more detailed, polished 32-bit pixel art sprite. "
                               f"Keep the same character, colors, pose and view. {d}. pixel art sprite, game asset, plain solid magenta background", ref)
print("total", round(time.time() - t0), "s")
