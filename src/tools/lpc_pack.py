# 경기 선수 그림 묶기 (계획 3 작업 5): data/spike_assets/lpc 의 달리기 그림에서 2·3번 줄(앞 보고 달림, 오른쪽으로 달림)만 잘라
# src/assets/lpc 에 넣고, 다시 칠하기용 팔레트(meta.json)와 출처(credits.json)를 만든다.
# 실행: PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/lpc_pack.py
import csv, json, pathlib, re
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
ASSET = ROOT / "data" / "spike_assets"
OUT = ROOT / "src" / "assets" / "lpc"

# 게임 파일 이름 -> (받은 파일 이름, LPC 원래 경로). 머리 모양은 유전자 이름 그대로 (buzz -> buzzcut)
HAIRS = ["buzzcut", "bob", "pixie", "spiked", "messy1", "curly_short", "afro", "long", "long_messy", "pigtails", "idol", "bangs", "swoop"]
SRC = {
    "body_male": ("body_male", "body/bodies/male/run.png"), "body_female": ("body_female", "body/bodies/female/run.png"),
    "body_muscular": ("body_muscular", "body/bodies/muscular/run.png"),
    "head_male": ("head_male", "head/heads/human/male/run.png"), "head_female": ("head_female", "head/heads/human/female/run.png"),
    "face_male": ("face_male", "head/faces/${head}/neutral/run.png"), "face_female": ("face_female", "head/faces/${head}/neutral/run.png"),
    "wing_bg": ("wing_bg", "body/wings/feathered/adult/bg/run/white.png"), "wing_fg": ("wing_fg", "body/wings/feathered/adult/fg/run/white.png"),
    "tail_bg": ("tail_bg", "body/tail/lizard/adult/bg/run.png"), "tail_fg": ("tail_fg", "body/tail/lizard/adult/fg/run.png"),
    "fin": ("fin", "head/fins/fin/adult/run.png"),
    "shirt_m": ("shirt_m", "torso/clothes/shortsleeve/shortsleeve/male/run.png"),
    "shirt_f": ("shirt_f", "torso/clothes/shortsleeve/shortsleeve/female/run.png"),
    "tank_m": ("tank_m", "torso/clothes/sleeveless/sleeveless1/male/run.png"),
    "tank_f": ("tank_f", "torso/clothes/sleeveless/sleeveless1/female/run.png"),
    "shorts_m": ("shorts_m", "legs/shorts/shorts/male/run.png"), "shorts_f": ("shorts_f", "legs/shorts/shorts/thin/run.png"),
    "shoes_m": ("shoes_m", "feet/shoes/basic/male/run.png"), "shoes_f": ("shoes_f", "feet/shoes/basic/thin/run.png"),
    # 장식: 고유 캐릭터 모습 (계획 4). 원래 색 그대로 씀
    "acc_bandana": ("acc_bandana", "hat/cloth/bandana/adult/run.png"), "acc_tiara": ("acc_tiara", "hat/formal/tiara/adult/run.png"),
    "acc_hornsbg": ("acc_hornsbg", "hat/accessory/horns_short/bg/adult/run.png"), "acc_hornsfg": ("acc_hornsfg", "hat/accessory/horns_short/fg/adult/run.png"),
    "acc_shades": ("acc_shades", "facial/glasses/shades/adult/run.png"), "acc_scarf": ("acc_scarf", "neck/scarf/run.png"),
    **{f"hair_{h}": ("hair_buzz" if h == "buzzcut" else f"hair_{h}", f"hair/{'buzzcut' if h == 'buzzcut' else h}/adult/run.png") for h in HAIRS},
}

PALS = {g: json.loads((ASSET / "lpc_palettes" / f"{g}_ulpc.json").read_text(encoding="utf-8")) for g in ["body", "hair", "cloth"]}


def source_palette(img):
    # 그림에 가장 많이 쓰인 공식 팔레트 (src/spike_look/build.py 와 같은 방법)
    cols = {}
    for p in img.getdata():
        if p[3] > 200:
            cols[p[:3]] = cols.get(p[:3], 0) + 1
    best = (0, None)
    for g, pals in PALS.items():
        for k, hexes in pals.items():
            pal = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in hexes]
            n = sum(c for rgb, c in cols.items() if any(all(abs(rgb[i] - q[i]) <= 1 for i in range(3)) for q in pal))
            if n > best[0]:
                best = (n, f"{g}:{k}")
    return best[1]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = {r["filename"].strip(): r for r in csv.DictReader((ASSET / "lpc_credits.csv").open(encoding="utf-8"))}
    src_pal, credits, missing = {}, [], []
    for name, (got, path) in SRC.items():
        img = Image.open(ASSET / "lpc" / f"{got}.png").convert("RGBA").crop((0, 128, 512, 256))
        img.save(OUT / f"{name}.png", optimize=True)
        src_pal[name] = "cloth:-" if name.startswith("acc_") else source_palette(img)  # 장식은 다시 칠하지 않음
        r = rows.get(path) or rows.get(re.sub(r"/run/[^/]+\.png$", "/run.png", path))
        if not r:
            missing.append(path)
            continue
        credits.append({"file": name, "path": path, "authors": [a.strip() for a in r["authors"].split(",") if a.strip()],
                        "licenses": [x.strip() for x in r["licenses"].split(",") if x.strip()],
                        "urls": [u.strip() for u in r["urls"].split(",") if u.strip()]})
    assert not missing, f"출처 없음: {missing}"
    (OUT / "meta.json").write_text(json.dumps({"pal": PALS, "src": src_pal}, ensure_ascii=False), encoding="utf-8")
    (OUT / "credits.json").write_text(json.dumps(credits, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(SRC), "files,", sum(len(c["authors"]) for c in credits), "author entries")


if __name__ == "__main__":
    main()
