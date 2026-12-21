# 카드 그림 후보 (계획 4 작업 3): roster.json 54명 x 시드 1 ~ 4 를 FLUX.2-klein-4B 로. 이미 있는 파일은 건너뜀(끊겨도 이어서).
# 끝나면 비교표 results/cards/sheet_{n}.png: 줄마다 [LPC 참고 | 후보 1 ~ 4 (자홍 지우고 등급 빛 위)]
# 실행: HF_HOME=models/hf HF_HUB_OFFLINE=1 PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/gen_cards.py
#       비교표만 다시: ... gen_cards.py --sheet (모델 안 불러옴)
import json, pathlib, sys, time
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
CARDS = ROOT / "results" / "cards"
CAND = CARDS / "cand"
SEEDS = range(1, 5)
# 시험 B 그대로. 등급 빛·불꽃 같은 효과는 글에 넣지 않음(그림이 흐려짐, 12-17 사용자)
PROMPT = ("Redraw this pixel art character as a more detailed, polished 32-bit pixel art sprite. "
          "Keep the same character, colors, pose and view. {desc}. pixel art sprite, game asset, plain solid magenta background")
GRADE_NAMES = ["일반", "고급", "희귀", "영웅", "유니크", "전설", "신화", "초월", "불멸", "기원"]
GRADE_RGB = [(154, 160, 166), (76, 175, 80), (59, 130, 246), (168, 85, 247), (242, 181, 68), (240, 123, 46), (229, 72, 77),
             (244, 244, 245), (184, 150, 46), (167, 139, 250)]  # src/ui/format.ts COLORS (기원은 그라데이션 중 보라)


def key_magenta(im):
    # 자홍 바탕 지우기: 색조 기준(HSV 색상 202 ~ 237, 채도 > 110, 밝기 > 90, PIL 0 ~ 255 단위). finish_cards.py 도 씀
    hsv = im.convert("RGB").convert("HSV").load()
    im = im.convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            h, s, v = hsv[x, y]
            if 202 <= h <= 237 and s > 110 and v > 90:
                px[x, y] = (0, 0, 0, 0)
    return im


def on_glow(im, col):
    bg = Image.new("RGBA", im.size, (20, 24, 36, 255))
    d = ImageDraw.Draw(bg)
    for i in range(12, 0, -1):
        k = i / 12
        d.ellipse([256 - 250 * k, 280 - 230 * k, 256 + 250 * k, 280 + 230 * k], fill=tuple(int(v * (1 - k) * 0.6 + 20 * k) for v in col) + (255,))
    bg.alpha_composite(im)
    return bg


def generate(roster):
    import torch
    from diffusers import Flux2KleinPipeline
    pipe = None
    for e in roster:
        for seed in SEEDS:
            out = CAND / f"{e['id']}_{seed}.png"
            if out.exists():
                continue
            if pipe is None:
                pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", dtype=torch.bfloat16)
                pipe.enable_model_cpu_offload()
            t = time.time()
            ref = Image.open(CARDS / "refs" / f"{e['id']}.png").convert("RGB")
            pipe(image=ref, prompt=PROMPT.format(desc=e["desc"]), num_inference_steps=4, guidance_scale=1.0, height=512, width=512,
                 generator=torch.Generator("cpu").manual_seed(seed)).images[0].save(out)
            print(e["id"], seed, round(time.time() - t, 1), "s", flush=True)


def sheets(roster):
    # 고유 24 → 2장, 코치 30 → 3장 (12명씩)
    C, font = 200, ImageFont.truetype("malgun.ttf", 18)
    groups = [g[i:i + 12] for g in ([e for e in roster if e["kind"] == "character"], [e for e in roster if e["kind"] == "coach"])
              for i in range(0, len(g), 12)]
    for n, group in enumerate(groups, 1):
        im = Image.new("RGB", (C * 5, (C + 32) * len(group)), (24, 30, 44))
        d = ImageDraw.Draw(im)
        for r, e in enumerate(group):
            y = r * (C + 32)
            col = GRADE_RGB[e["grade"]]
            d.text((8, y + 6), f"{e['id']} · {e['name']} · {GRADE_NAMES[e['grade']]}   (후보 1 ~ 4)", fill=col, font=font)
            tiles = [Image.open(CARDS / "refs" / f"{e['id']}.png").convert("RGBA")]
            tiles += [on_glow(key_magenta(Image.open(CAND / f"{e['id']}_{s}.png")), col) for s in SEEDS]
            for i, t in enumerate(tiles):
                im.paste(t.convert("RGB").resize((C - 8, C - 8), Image.NEAREST), (i * C + 4, y + 30))
                if i:
                    d.text((i * C + 10, y + 34), str(i), fill=(255, 255, 255), font=font)
        im.save(CARDS / f"sheet_{n}.png")
    print(len(groups), "sheets ->", CARDS)


if __name__ == "__main__":
    CAND.mkdir(parents=True, exist_ok=True)
    roster = json.loads((ROOT / "data" / "cards" / "roster.json").read_text(encoding="utf-8"))
    if "--sheet" not in sys.argv:
        generate(roster)
    sheets(roster)
