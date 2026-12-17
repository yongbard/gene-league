# 유니크 이상 고유 캐릭터 시험: LPC 경기 모습(장식 포함) → 그걸 참고로 AI 카드 그림 후보 4장씩.
# 실행: HF_HOME=models/hf HF_HUB_OFFLINE=1 PYTHONUTF8=1 pixelgen python src/pixel_test/gen_uniques.py
#       비교표만 다시: ... gen_uniques.py --sheet (모델 안 불러옴)
import pathlib, sys, time
from PIL import Image, ImageDraw, ImageFont
from make_refs import sheet

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "results" / "pixel_test" / "uniques"
OUT.mkdir(parents=True, exist_ok=True)

CHARS = [
    dict(id="dorgan", name="도르간", grade="유니크", sp="heavy", skill="중력 해방 · 막판 300m 에서 크게 가속",
         look=dict(female=False, body="body_muscular", skin="bronze", hair=("hair_spiked", "redhead"), top="tank", shirt="black", shorts="red", shoes="white", acc_fg=["acc_bandana"]),
         desc="muscular young man with bronze skin and spiky red hair, headband, black sleeveless top, red shorts, white sneakers, confident grin"),
    dict(id="serin", name="세린", grade="유니크", sp="wing", skill="상승 기류 · 추월당하면 날아올라 다시 앞지름",
         look=dict(female=True, body="body_female", skin="light", hair=("hair_long_messy", "platinum"), top="shirt", shirt="white", shorts="navy", shoes="sky", wings="white", acc_fg=["acc_tiara", "acc_scarf"]),
         desc="graceful young woman with fair skin and long platinum hair, small silver tiara, scarf, large white feathered wings, white t-shirt, navy shorts, calm smile"),
    dict(id="niel", name="니엘", grade="전설", sp="mix", skill="폭풍 활공 · 물 구간과 하늘 구간 모두 빨라짐",
         look=dict(female=False, body="body_male", skin="blue", hair=("hair_pigtails", "white"), top="tank", shirt="teal", shorts="black", shoes="yellow", wings="blue", acc_bg=["acc_hornsbg"], acc_fg=["acc_hornsfg", "acc_shades"]),
         desc="young man with pale blue skin, white hair, small horns, dark visor shades, blue feathered wings, fish fins on ears and a fish tail, teal sleeveless top, black shorts, yellow sneakers"),
]

# 1) LPC 경기 모습 (정면=카드 참고, 옆=경기)
for c in CHARS:
    front = sheet(c["look"], 2, c["sp"]).crop((64, 0, 128, 64))
    side = sheet(c["look"], 3, c["sp"]).crop((128, 0, 192, 64))
    front.save(OUT / f"{c['id']}_front64.png"); side.save(OUT / f"{c['id']}_side64.png")
    ref = Image.new("RGBA", (64, 64), (255, 255, 255, 255)); ref.alpha_composite(front)
    c["ref"] = ref.convert("RGB").resize((512, 512), Image.NEAREST)

# 2) AI 카드 그림 후보 4장
for c in CHARS if "--sheet" not in sys.argv else []:
    if "pipe" not in globals():
        import torch
        from diffusers import Flux2KleinPipeline
        pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", dtype=torch.bfloat16)
        pipe.enable_model_cpu_offload()
    for seed in range(1, 5):
        t = time.time()
        # 지난 시험 B 와 같은 글. 빛·불꽃 같은 등급 효과를 넣으면 그림이 흐려져서, 효과는 게임 화면에서 코드로 깐다
        prompt = ("Redraw this pixel art character as a more detailed, polished 32-bit pixel art sprite. "
                  f"Keep the same character, colors, pose and view. {c['desc']}. pixel art sprite, game asset, plain solid magenta background")
        pipe(image=c["ref"], prompt=prompt, num_inference_steps=4, guidance_scale=1.0, height=512, width=512,
             generator=torch.Generator("cpu").manual_seed(seed)).images[0].save(OUT / f"{c['id']}_card{seed}.png")
        print(c["id"], seed, round(time.time() - t, 1), "s", flush=True)

GRADE_COL = {"유니크": (242, 181, 68), "전설": (240, 123, 46)}

def card(im, col):
    # 자홍 바탕을 지우고 등급 색 둥근 빛 위에 올림
    # 그림마다 자홍 톤이 달라 밝기 대신 색조(HSV 색상 285 ~ 335도, 진한 채도)로 판별
    hsv = im.convert("RGB").convert("HSV").load()
    im = im.convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            h, s, v = hsv[x, y]
            if 202 <= h <= 237 and s > 110 and v > 90:
                px[x, y] = (0, 0, 0, 0)
    bg = Image.new("RGBA", im.size, (20, 24, 36, 255)); d = ImageDraw.Draw(bg)
    for i in range(12, 0, -1):
        k = i / 12
        d.ellipse([256 - 250 * k, 280 - 230 * k, 256 + 250 * k, 280 + 230 * k], fill=tuple(int(v * (1 - k) * 0.6 + 20 * k) for v in col) + (255,))
    bg.alpha_composite(im); return bg

# 3) 한 장으로: 줄마다 [경기 옆 | LPC 정면 | 후보 1~4]
C = 264  # 512 그림을 정확히 절반(256)으로
sheet_im = Image.new("RGB", (C * 6, (C + 40) * len(CHARS)), (24, 30, 44))
d = ImageDraw.Draw(sheet_im)
font = ImageFont.truetype("malgun.ttf", 18)
for r, c in enumerate(CHARS):
    y = r * (C + 40)
    d.text((8, y + 8), f"{c['grade']} · {c['name']} · {c['skill']}", fill=(242, 181, 68), font=font)
    tiles = [Image.open(OUT / f"{c['id']}_side64.png"), Image.open(OUT / f"{c['id']}_front64.png")]
    tiles += [card(Image.open(OUT / f"{c['id']}_card{s}.png"), GRADE_COL[c["grade"]]) for s in range(1, 5)]
    for i, im in enumerate(tiles):
        im = im.convert("RGBA").resize((C - 8, C - 8), Image.NEAREST)  # 부드럽게 줄이면 흐려 보임
        bg = Image.new("RGBA", im.size, (44, 53, 72, 255)); bg.alpha_composite(im)
        sheet_im.paste(bg.convert("RGB"), (i * C + 4, y + 36))
sheet_im.save(OUT.parent / "uniques.png")
print("->", OUT.parent / "uniques.png")
