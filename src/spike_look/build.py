# 비교 시험 페이지 만들기: LPC 그림을 data: 주소로 넣고 출처(만든 사람)를 채운다.
import base64, csv, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[2]
ASSET = ROOT / "data" / "spike_assets"
HERE = pathlib.Path(__file__).parent

# 받은 파일 이름 -> LPC 원래 경로 (출처 찾기용)
SRC = {
    "body_male": "body/bodies/male/run.png", "body_female": "body/bodies/female/run.png",
    "body_muscular": "body/bodies/muscular/run.png",
    "head_male": "head/heads/human/male/run.png", "head_female": "head/heads/human/female/run.png",
    "face_male": "head/faces/${head}/neutral/run.png", "face_female": "head/faces/${head}/neutral/run.png",
    "hair_long": "hair/long/adult/run.png", "hair_bob": "hair/bob/adult/run.png", "hair_buzz": "hair/buzzcut/adult/run.png",
    "wing_bg": "body/wings/feathered/adult/bg/run/white.png", "wing_fg": "body/wings/feathered/adult/fg/run/white.png",
    "tail_bg": "body/tail/lizard/adult/bg/run.png", "tail_fg": "body/tail/lizard/adult/fg/run.png",
    "fin": "head/fins/fin/adult/run.png",
    "shirt_m": "torso/clothes/shortsleeve/shortsleeve/male/run.png",
    "shirt_f": "torso/clothes/shortsleeve/shortsleeve/female/run.png",
    "shorts_m": "legs/shorts/shorts/male/run.png", "shorts_f": "legs/shorts/shorts/thin/run.png",
    "shoes_m": "feet/shoes/basic/male/run.png", "shoes_f": "feet/shoes/basic/thin/run.png",
    "tank_m": "torso/clothes/sleeveless/sleeveless1/male/run.png",
    "tank_f": "torso/clothes/sleeveless/sleeveless1/female/run.png",
    # 장식: 유니크 캐릭터 시험 그림에 쓰임
    "acc_bandana": "hat/cloth/bandana/adult/run.png", "acc_tiara": "hat/formal/tiara/adult/run.png",
    "acc_hornsbg": "hat/accessory/horns_short/bg/adult/run.png", "acc_hornsfg": "hat/accessory/horns_short/fg/adult/run.png",
    "acc_shades": "facial/glasses/shades/adult/run.png", "acc_scarf": "neck/scarf/run.png",
    **{f"hair_{h}": f"hair/{h}/adult/run.png" for h in
       ["pixie", "spiked", "messy1", "curly_short", "pigtails", "long_messy", "idol", "bangs", "afro", "swoop"]},
}

# LPC 공식 팔레트(ulpc). 그림마다 어느 팔레트로 칠해졌는지는 색이 가장 많이 맞는 것으로 고름
PALS = {g: json.loads((ASSET / "lpc_palettes" / f"{g}_ulpc.json").read_text(encoding="utf-8")) for g in ["body", "hair", "cloth"]}

def png_colors(path):
    # 그림에 쓰인 색과 그 픽셀 수
    from PIL import Image
    cols = {}
    for p in Image.open(path).convert("RGBA").getdata():
        if p[3] > 200:
            cols[p[:3]] = cols.get(p[:3], 0) + 1
    return cols

def source_palette(path):
    cols, best = png_colors(path), (0, None)
    for g, pals in PALS.items():
        for k, hexes in pals.items():
            pal = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in hexes]
            n = sum(c for rgb, c in cols.items() if any(all(abs(rgb[i] - q[i]) <= 1 for i in range(3)) for q in pal))
            if n > best[0]:
                best = (n, f"{g}:{k}")
    return best[1]

assets = {k: "data:image/png;base64," + base64.b64encode((ASSET / "lpc" / f"{k}.png").read_bytes()).decode()
          for k in SRC}

rows = {r["filename"].strip(): r for r in csv.DictReader((ASSET / "lpc_credits.csv").open(encoding="utf-8"))}
authors, missing = [], []
for path in SRC.values():
    r = rows.get(path) or rows.get(re.sub(r"/run/[^/]+\.png$", "/run.png", path))
    if not r:
        missing.append(path)
        continue
    for a in r["authors"].split(","):
        a = a.strip()
        if a and a not in authors:
            authors.append(a)
assert not missing, f"출처 없음: {missing}"

html = (HERE / "look.template.html").read_text(encoding="utf-8")
srcpal = {k: source_palette(ASSET / "lpc" / f"{k}.png") for k in SRC}
html = html.replace("/*PALS*/{}", json.dumps(PALS)).replace("/*SRCPAL*/{}", json.dumps(srcpal))
html = html.replace("/*ASSETS*/{}", json.dumps(assets))
webp = ROOT / "results" / "pixel_test" / "compare_web.webp"  # AI 도트 시험 비교표
html = html.replace("/*AIIMG*/", "data:image/webp;base64," + base64.b64encode(webp.read_bytes()).decode())
uniq = ROOT / "results" / "pixel_test" / "uniques_web.webp"  # 유니크 캐릭터 시험
html = html.replace("/*UNIQIMG*/", "data:image/webp;base64," + base64.b64encode(uniq.read_bytes()).decode())
ad = ROOT / "results" / "pixel_test" / "anim_serin"  # 카드 움직임 시험 레이어
anim = {k: "data:image/webp;base64," + base64.b64encode((ad / f"{k}.webp").read_bytes()).decode() for k in ["wingL", "wingR", "body", "hair", "blink"]}
anim["meta"] = json.loads((ad / "meta.json").read_text(encoding="utf-8"))
html = html.replace("/*ANIM*/{}", json.dumps(anim))
html = html.replace('/*CREDITS*/""', json.dumps(", ".join(authors), ensure_ascii=False))
assert not re.search(r"/\*(ASSETS|CREDITS|PALS|SRCPAL|AIIMG|UNIQIMG|ANIM)\*/", html)
(HERE / "look-compare.html").write_text(html, encoding="utf-8")
print(len(authors), "authors;", len(html) // 1024, "KB")
