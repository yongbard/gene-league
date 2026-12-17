# LPC 부품으로 종족별 선수 3명을 합성해 기준 그림(앞모습 카드, 옆모습 달리기)을 만든다.
# 시험판(look.template.html)의 lpcSheet 와 같은 규칙: 공식 팔레트로 색 바꾸기.
import json, pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
LPC = ROOT / "data" / "spike_assets" / "lpc"
PAL = ROOT / "data" / "spike_assets" / "lpc_palettes"
OUT = ROOT / "results" / "pixel_test" / "refs"
OUT.mkdir(parents=True, exist_ok=True)

PALS = {g: json.loads((PAL / f"{g}_ulpc.json").read_text(encoding="utf-8")) for g in ["body", "hair", "cloth"]}
SRC = {"body": "body:light", "head": "body:light", "face": "body:light", "fin": "body:light", "tail": "body:light",
       "hair": "hair:orange", "wing": "hair:white", "shirt": "cloth:white", "tank": "cloth:white",
       "shorts": "cloth:white", "shoes": "cloth:white"}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def recolor(name, row, group, target):
    im = Image.open(LPC / f"{name}.png").convert("RGBA").crop((0, row * 64, 512, row * 64 + 64))
    if not target:
        return im
    sg, sk = SRC[name.split("_")[0]].split(":")
    src, dst = [rgb(h) for h in PALS[sg][sk]], [rgb(h) for h in PALS[group][target]]
    px = im.load()
    for y in range(64):
        for x in range(512):
            r, g, b, a = px[x, y]
            if not a:
                continue
            for s, d in zip(src, dst):
                if abs(s[0] - r) <= 1 and abs(s[1] - g) <= 1 and abs(s[2] - b) <= 1:
                    px[x, y] = (*d, a)
                    break
    return im

ATHLETES = {
    "heavy": dict(female=False, body="body_muscular", skin="bronze", hair=("hair_spiked", "black"), top="tank", shirt="red", shorts="black", shoes="white"),
    "wing": dict(female=True, body="body_female", skin="light", hair=("hair_long_messy", "platinum"), top="shirt", shirt="sky", shorts="navy", shoes="white", wings="white"),
    "sea": dict(female=False, body="body_male", skin="blue", hair=("hair_swoop", "navy"), top="shirt", shirt="teal", shorts="charcoal", shoes="yellow"),
}

def sheet(a, row, sp):
    g = "f" if a["female"] else "m"
    L = [(n, None, None) for n in a.get("acc_bg", [])]  # 장식(뒤): 원래 색 그대로
    if sp in ("wing", "mix"): L.append(("wing_bg", "hair", a["wings"]))
    if sp in ("sea", "mix"): L.append(("tail_bg", "body", a["skin"]))
    L += [(a["body"], "body", a["skin"]), (f"shoes_{g}", "cloth", a["shoes"]), (f"shorts_{g}", "cloth", a["shorts"]),
          (f"{a['top']}_{g}", "cloth", a["shirt"]), (f"head_{'female' if a['female'] else 'male'}", "body", a["skin"]),
          (f"face_{'female' if a['female'] else 'male'}", "body", a["skin"])]
    if sp in ("sea", "mix"): L.append(("fin", "body", a["skin"]))
    L.append((a["hair"][0], "hair", a["hair"][1]))
    L += [(n, None, None) for n in a.get("acc_fg", [])]  # 장식(앞)
    if sp in ("wing", "mix"): L.append(("wing_fg", "hair", a["wings"]))
    if sp in ("sea", "mix"): L.append(("tail_fg", "body", a["skin"]))
    out = Image.new("RGBA", (512, 64))
    for name, grp, t in L:
        out.alpha_composite(recolor(name, row, grp, t))
    return out

if __name__ == "__main__":
  for sp, a in ATHLETES.items():
    front, side = sheet(a, 2, sp).crop((64, 0, 128, 64)), sheet(a, 3, sp).crop((128, 0, 192, 64))
    front.save(OUT / f"{sp}_front64.png"); side.save(OUT / f"{sp}_side64.png")
    # AI 참고용: 흰 배경 위 8배 (512px)
    for tag, im in [("front", front), ("side", side)]:
        big = Image.new("RGBA", (64, 64), (255, 255, 255, 255)); big.alpha_composite(im)
        big.convert("RGB").resize((512, 512), Image.NEAREST).save(OUT / f"{sp}_{tag}512.png")
  print("refs ->", OUT)
