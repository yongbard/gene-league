# AI 결과를 진짜 도트로 정리(Pixel Snapper)하고, LPC 기준과 나란히 놓은 비교표를 만든다.
# 실행: PYTHONUTF8=1 pixelgen python src/pixel_test/compare.py
import pathlib
from PIL import Image, ImageDraw, ImageFont
from pixel_snapper import PixelSnapperConfig, process_file_cli

ROOT = pathlib.Path(__file__).resolve().parents[2]
RES = ROOT / "results" / "pixel_test"
KLEIN, SNAP = RES / "klein", RES / "snapped"
SNAP.mkdir(exist_ok=True)

for f in sorted(KLEIN.glob("*.png")):
    process_file_cli(str(f), str(SNAP / f.name), PixelSnapperConfig(k_colors=24))

def remove_white(im):
    # 자홍색(마젠타) 바탕을 투명으로. 흰 날개가 지워지지 않게 흰색은 건드리지 않음
    im = im.convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if r > 150 and b > 150 and g < 110 and abs(r - b) < 80:
                px[x, y] = (0, 0, 0, 0)
    return im

CELL = 200
cols = [("LPC 지금", lambda sp, v: Image.open(RES / "refs" / f"{sp}_{v}64.png")),
        ("A 글만", lambda sp, v: Image.open(KLEIN / f"A_{sp}_{v}.png")),
        ("A 정리 후", lambda sp, v: remove_white(Image.open(SNAP / f"A_{sp}_{v}.png"))),
        ("B LPC 참고", lambda sp, v: Image.open(KLEIN / f"B_{sp}_{v}.png")),
        ("B 정리 후", lambda sp, v: remove_white(Image.open(SNAP / f"B_{sp}_{v}.png")))]
rows = [(sp, v) for sp in ["heavy", "wing", "sea"] for v in ["front", "side"]]
sheet = Image.new("RGB", (CELL * len(cols), 28 + CELL * len(rows)), (24, 30, 44))
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype("malgun.ttf", 16)
except OSError:
    font = ImageFont.load_default()
for c, (title, _) in enumerate(cols):
    d.text((c * CELL + 8, 6), title, fill=(230, 235, 245), font=font)
for r, (sp, v) in enumerate(rows):
    for c, (_, get) in enumerate(cols):
        try:
            im = get(sp, v).convert("RGBA")
        except FileNotFoundError:
            continue
        s = (CELL - 8) / max(im.size)
        im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.NEAREST)
        bg = Image.new("RGBA", (CELL - 8, CELL - 8), (44, 53, 72, 255)); bg.alpha_composite(im, ((bg.width - im.width) // 2, (bg.height - im.height) // 2))
        sheet.paste(bg.convert("RGB"), (c * CELL + 4, 28 + r * CELL + 4))
    d.text((4, 28 + r * CELL + 4), f"{sp}/{v}", fill=(242, 181, 68), font=font)
sheet.save(RES / "compare.png")
for f in sorted(SNAP.glob("*.png")):
    print(f.name, Image.open(f).size)
print("->", RES / "compare.png")
