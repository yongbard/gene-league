# 시안 3번(AI 배경)용 버리는 시험 (12-22 UI 검토). 연구소 홈 배경 후보를 FLUX.2-klein-4B 글만으로.
# 실행: HF_HOME=models/hf HF_HUB_OFFLINE=1 PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/spike_ui/gen_bg.py
import pathlib, torch
from diffusers import Flux2KleinPipeline
OUT = pathlib.Path(__file__).resolve().parents[2] / "results" / "ui_mock"
PROMPT = ("32-bit pixel art background, interior of a futuristic sports genetics lab at night, glass capsules glowing, "
          "a running track visible through a big window with stadium lights, deep navy and teal palette with warm gold accents, "
          "cozy, detailed, game home screen background, no people, no text")
pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", dtype=torch.bfloat16)
pipe.enable_model_cpu_offload()
for seed in (1, 2, 3):
    pipe(prompt=PROMPT, num_inference_steps=4, guidance_scale=1.0, height=1024, width=576,
         generator=torch.Generator("cpu").manual_seed(seed)).images[0].save(OUT / f"bg_lab_{seed}.png")
    print(seed, flush=True)
