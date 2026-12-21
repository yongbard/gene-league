# 카드 마무리 (계획 4 작업 4): src/assets/cards/picks.json 의 후보 → 자홍 지움 → {id}.webp.
# 유니크 이상: 감은 눈(FLUX.2-klein 고쳐 그리기) → {id}_blink.webp, 날개가 있으면 SAM 2.1 로 {id}_wingL·R.webp 와 축 → meta.json.
# 한 장 확인 그림 results/cards/finish_sheet.png (감은 눈 상자 빨강, 날개 축 초록 점).
# 실행: HF_HOME=models/hf HF_HUB_OFFLINE=1 PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/finish_cards.py
#       작은 카드 그림만(GPU 안 씀): ... finish_cards.py --thumbs → {id}_s.webp 136 (계획 5)
import io, json, pathlib
import numpy as np, torch
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
CARDS = ROOT / "results" / "cards"
LPC = ROOT / "src" / "assets" / "lpc"
OUT = ROOT / "src" / "assets" / "cards"
CLOSE = "Same image, but the character's eyes are closed."


def key_magenta(im):
    # gen_cards.py 와 같은 색조 기준. 바깥 1픽셀은 자홍과 섞여 분홍 테두리가 되어 깎음 (anim_serin.py 시험)
    hsv = np.asarray(im.convert("RGB").convert("HSV")).astype(int)
    bg = (hsv[..., 0] >= 202) & (hsv[..., 0] <= 237) & (hsv[..., 1] > 110) & (hsv[..., 2] > 90)
    alpha = ~bg & ~grow(bg, 1)
    return np.dstack([np.asarray(im.convert("RGB")), np.where(alpha, 255, 0).astype(np.uint8)])


def grow(m, r):
    t = torch.from_numpy(m.astype(np.float32))[None, None]
    return torch.nn.functional.max_pool2d(t, 2 * r + 1, 1, r)[0, 0].numpy() > 0


def save_webp(arr, path):
    # 도트가 뭉개지지 않게: 손실 90 과 무손실 중 작은 쪽
    im = Image.fromarray(arr)
    outs = []
    for kw in ({"quality": 90}, {"lossless": True}):
        b = io.BytesIO()
        im.save(b, "WEBP", **kw)
        outs.append(b.getvalue())
    path.write_bytes(min(outs, key=len))


def front_alpha(file):
    return np.asarray(Image.open(LPC / f"{file}.png").convert("RGBA").crop((64, 0, 128, 64)))[..., 3] > 0


def blink_box(card, closed, alpha):
    # AI 카드는 머리가 커서 LPC 얼굴 비율이 안 맞음 → 머리 높이(몸 가운데 줄 기준 위 12 ~ 45%) 안에서
    # 두 그림 차이가 큰 줄 묶음 중 차이가 가장 많은 것(눈). 머리카락 끝·입 같은 작은 차이는 버림. 여유 8
    cols = alpha[:, 176:336].any(1)
    top, bot = int(np.argmax(cols)), int(len(cols) - np.argmax(cols[::-1]))
    y0, y1 = top + int(0.12 * (bot - top)), top + int(0.45 * (bot - top))
    diff = np.abs(np.asarray(closed).astype(int) - np.asarray(card).astype(int)).sum(-1) > 120
    band = np.zeros_like(diff)
    band[y0:y1, 136:376] = True
    diff &= band
    per_row = diff.sum(1)
    rows = np.nonzero(per_row >= 6)[0]
    if not len(rows):
        return [136, y0, 240, y1 - y0]
    groups, start = [], 0
    for i in range(1, len(rows) + 1):  # 6줄 넘게 끊기면 다른 묶음
        if i == len(rows) or rows[i] - rows[i - 1] > 6:
            groups.append((int(rows[start]), int(rows[i - 1]) + 1))
            start = i
    ry0, ry1 = max(groups, key=lambda g: per_row[g[0]:g[1]].sum())
    xs = np.nonzero(diff[ry0:ry1].any(0))[0]
    bx0, by0 = max(0, int(xs.min()) - 8), max(0, ry0 - 8)
    bx1, by1 = min(512, int(xs.max()) + 9), min(512, ry1 + 8)
    return [bx0, by0, bx1 - bx0, by1 - by0]


def wing_points(e):
    # 날개 부품 앞 보기 1칸에서 몸 밖(가운데에서 20픽셀 넘게)의 날개 점, 왼·오른 3점씩(높이 25·50·75%) x 8
    a = front_alpha("wing_bg") | front_alpha("wing_fg")
    ys, xs = np.nonzero(a)
    pts = {}
    for side, sel in (("L", xs < 32 - 20), ("R", xs >= 32 + 20)):
        sy, sx = ys[sel], xs[sel]
        order = np.argsort(sy)
        pts[side] = [[int(sx[order[int(q * (len(order) - 1))]]) * 8 + 4, int(sy[order[int(q * (len(order) - 1))]]) * 8 + 4] for q in (0.25, 0.5, 0.75)]
    return pts


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    roster = {e["id"]: e for e in json.loads((ROOT / "data" / "cards" / "roster.json").read_text(encoding="utf-8"))}
    picks = json.loads((OUT / "picks.json").read_text(encoding="utf-8"))
    animated = lambda e: e["grade"] >= 4
    has_wing = lambda e: any(f == "wing_bg" for f, _, _ in e["layers"])

    from diffusers import Flux2KleinPipeline
    from transformers import Sam2Model, Sam2Processor
    pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", dtype=torch.bfloat16)
    pipe.enable_model_cpu_offload()
    proc = Sam2Processor.from_pretrained("facebook/sam2.1-hiera-large")
    sam = Sam2Model.from_pretrained("facebook/sam2.1-hiera-large").to("cuda")

    meta, checks = {}, []
    for pid, seed in picks.items():
        e = roster[pid]
        card = Image.open(CARDS / "cand" / f"{pid}_{seed}.png").convert("RGB")
        rgba = key_magenta(card)
        save_webp(rgba, OUT / f"{pid}.webp")
        vis = Image.fromarray(rgba)
        if animated(e):
            cpath = CARDS / "closed" / f"{pid}_{seed}.png"  # 다시 돌릴 때 감은 눈 그림은 다시 안 만듦
            if cpath.exists():
                closed = Image.open(cpath).convert("RGB")
            else:
                closed = pipe(image=card, prompt=CLOSE, num_inference_steps=4, guidance_scale=1.0, height=512, width=512,
                              generator=torch.Generator("cpu").manual_seed(1)).images[0]
                cpath.parent.mkdir(exist_ok=True)
                closed.save(cpath)
            box = blink_box(card, closed, rgba[..., 3] > 0)
            x, y, w, h = box
            # 감은 눈 조각: 자홍 지우기는 몸 그림의 투명 자리를 그대로 씀(조각이 바탕을 덮지 않게)
            piece = np.dstack([np.asarray(closed)[y:y + h, x:x + w], rgba[y:y + h, x:x + w, 3]])
            save_webp(piece, OUT / f"{pid}_blink.webp")
            m = {"blink": box}
            d = ImageDraw.Draw(vis)
            d.rectangle([x, y, x + w, y + h], outline=(255, 0, 0), width=2)
            if has_wing(e):
                alpha = rgba[..., 3] > 0
                pts, wings, wing = wing_points(e), {}, np.zeros((512, 512), bool)
                for side in ("L", "R"):
                    inp = proc(images=card, input_points=[[pts[side] + [[256, 330]]]], input_labels=[[[1, 1, 1, 0]]], return_tensors="pt").to("cuda")
                    with torch.no_grad():
                        o = sam(**inp)
                    mk = proc.post_process_masks(o.pred_masks.cpu(), inp["original_sizes"])[0][0]
                    # 날개 가장자리 선이 몸 그림에 남지 않게 4픽셀 넓힘 (anim_serin.py 시험)
                    wing |= grow(mk[int(o.iou_scores[0, 0].argmax())].numpy().astype(bool), 4) & alpha
                # SAM 이 두 날개를 한 덩어리로, 머리 꼭대기까지 잡기도 함 → 몸 가운데 띠(가운데 ±50)를 빼고 좌우로 나눔
                cx = int(np.median(np.nonzero(alpha)[1]))
                xx = np.arange(512)[None, :]
                masks = {"L": wing & (xx < cx - 50), "R": wing & (xx > cx + 50)}
                # 축 = 어깨: 몸 가운데 ±50, 높이는 머리 위에서 몸 키의 45% (머리 큰 카드 그림 비율)
                cols = alpha[:, cx - 80:cx + 80].any(1)
                top, bot = int(np.argmax(cols)), int(len(cols) - np.argmax(cols[::-1]))
                sy = top + int(0.45 * (bot - top))
                for side in ("L", "R"):
                    piece = rgba.copy()
                    piece[..., 3] = np.where(masks[side], rgba[..., 3], 0)
                    save_webp(piece, OUT / f"{pid}_wing{side}.webp")
                    wings[side] = [cx - 50 if side == "L" else cx + 50, sy]
                    d.ellipse([wings[side][0] - 6, wings[side][1] - 6, wings[side][0] + 6, wings[side][1] + 6], fill=(0, 255, 0))
                m["wings"] = wings
            meta[pid] = m
        checks.append((pid, vis))
        print(pid, "done", flush=True)
    (OUT / "meta.json").write_text(json.dumps(meta), encoding="utf-8")

    cols, C = 9, 160
    sheet = Image.new("RGB", (cols * C, ((len(checks) + cols - 1) // cols) * (C + 16)), (40, 46, 60))
    d = ImageDraw.Draw(sheet)
    for i, (pid, im) in enumerate(checks):
        x, y = (i % cols) * C, (i // cols) * (C + 16)
        sheet.paste(im.resize((C - 4, C - 4), Image.NEAREST), (x + 2, y + 2), im.resize((C - 4, C - 4), Image.NEAREST))
        d.text((x + 4, y + C), pid, fill="white")
    sheet.save(CARDS / "finish_sheet.png")
    print(len(checks), "cards ->", OUT)
    thumbs()


def thumbs():
    for p in sorted(OUT.glob("*.webp")):
        if "_" in p.stem:  # 조각·작은 그림은 건너뜀 (id 에는 밑줄이 없음)
            continue
        save_webp(np.asarray(Image.open(p).convert("RGBA").resize((136, 136), Image.LANCZOS)), OUT / f"{p.stem}_s.webp")
    print("thumbs ->", OUT)


if __name__ == "__main__":
    import sys
    thumbs() if "--thumbs" in sys.argv else main()
