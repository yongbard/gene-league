# 카드 참고 그림 (계획 4 작업 2): data/cards/roster.json 의 LPC 부품을 겹쳐 앞 보기 1칸을 흰 바탕 8배(512)로.
# 다시 칠하기는 src/race/sprites.ts recolored 와 같은 규칙(src/assets/lpc/meta.json 공식 팔레트, 색 차 1 이하).
# 실행: PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/card_refs.py
import json, pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
LPC = ROOT / "src" / "assets" / "lpc"
OUT = ROOT / "results" / "cards" / "refs"
META = json.loads((LPC / "meta.json").read_text(encoding="utf-8"))
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def layer(file, group, color):
    im = Image.open(LPC / f"{file}.png").convert("RGBA").crop((64, 0, 128, 64))  # 앞 보고 달리기 1칸
    dst = META["pal"][group].get(color)
    if not dst:
        return im
    sg, sk = META["src"][file].split(":")
    src, dst = [rgb(h) for h in META["pal"][sg][sk]], [rgb(h) for h in dst]
    px = im.load()
    for y in range(64):
        for x in range(64):
            r, g, b, a = px[x, y]
            if not a:
                continue
            for j, s in enumerate(src):
                if abs(s[0] - r) <= 1 and abs(s[1] - g) <= 1 and abs(s[2] - b) <= 1:
                    if j < len(dst):
                        px[x, y] = (*dst[j], a)
                    break
    return im


def front64(entry):
    out = Image.new("RGBA", (64, 64))
    for f, g, c in entry["layers"]:
        out.alpha_composite(layer(f, g, c))
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    roster = json.loads((ROOT / "data" / "cards" / "roster.json").read_text(encoding="utf-8"))
    tiles = []
    for e in roster:
        bg = Image.new("RGBA", (64, 64), (255, 255, 255, 255))
        bg.alpha_composite(front64(e))
        big = bg.convert("RGB").resize((512, 512), Image.NEAREST)
        big.save(OUT / f"{e['id']}.png")
        tiles.append((e, big.resize((128, 128), Image.NEAREST)))
    # 눈으로 보는 한 장: 9칸씩 줄, 아래에 id
    cols = 9
    sheet = Image.new("RGB", (cols * 132, ((len(tiles) + cols - 1) // cols) * 148), "white")
    d = ImageDraw.Draw(sheet)
    for i, (e, t) in enumerate(tiles):
        x, y = (i % cols) * 132, (i // cols) * 148
        sheet.paste(t, (x + 2, y + 2))
        d.text((x + 4, y + 132), f"{e['id']} g{e['grade']}", fill="black")
    sheet.save(OUT.parent / "refs_sheet.png")
    print(len(tiles), "refs ->", OUT)


if __name__ == "__main__":
    main()
