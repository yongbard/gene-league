# 카드 그림을 128칸 32색 도트로 (계획 25, 12-24 사용자 결정): results/cards/cand 원본(512, 자홍 배경) → src/assets/cards/
#   {id}.webp 128칸 온몸, {id}_h.webp 48칸 얼굴, {id}_blink.webp 감은 눈 조각, {id}_flap.webp 날개를 내린 둘째 장. 자리는 meta.json (128칸 기준)
# 배경은 바깥에서 이어진 자홍과 거의 같은 색의 갇힌 칸만 지움 (전에는 색만 보고 지워 분홍 신발·날개까지 사라졌음)
# 실행(약 1분): PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\audio_1\python.exe src/tools/pixel_cards.py   → 확인 그림 results/cards/pixel_sheet.png
import json, os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
CARDS, OUT = ROOT / "results" / "cards", ROOT / "src" / "assets" / "cards"
G, COLORS, HEAD, INK = 128, 32, 48, (11, 16, 32)


def alpha_of(im):
    rgb = np.asarray(im).astype(int)
    # 자홍 배경은 자리마다 조금씩 달라 가장자리에서 완만한 면으로 맞춤
    y, x = np.mgrid[-1:1:512j, -1:1:512j]
    base = np.stack([np.ones_like(x), x, y, x * x, y * y, x * y], -1)
    ring = np.ones((512, 512), bool)
    ring[8:-8, 8:-8] = False
    fit = np.linalg.lstsq(base[ring], rgb[ring], rcond=None)[0]
    near = np.abs(rgb - base @ fit).sum(2)
    # 발밑 그림자: 배경과 색조가 같고 더 어두운 자홍. 분홍 신발은 채도가 낮아 안 걸림
    h, s, v = np.moveaxis(np.asarray(im.convert("HSV")).astype(int), 2, 0)
    hb = int(np.median(h[ring]))
    shadow = (np.arange(512)[:, None] > 400) & (np.abs(h - hb) < 9) & (s > 205) & (v > 45)
    lab, _ = nd.label((near < 66) | shadow)
    rim = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, rim[rim > 0])
    hole, n = nd.label((near < 45) & ~bg)  # 팔과 몸 사이처럼 갇힌 배경
    if n:
        size = nd.sum(np.ones_like(hole), hole, range(1, n + 1))
        bg |= np.isin(hole, 1 + np.nonzero(size > 60)[0])
    a = ~nd.binary_dilation(bg)
    lab, n = nd.label(a, np.ones((3, 3)))  # 떨어진 부스러기 지움
    size = nd.sum(a, lab, range(1, n + 1))
    return np.isin(lab, 1 + np.nonzero(size > 400)[0])


def shrink(rgb, a):
    k = 512 // G
    f = lambda x: x.reshape(G, k, G, k, -1).mean((1, 3))
    fa = f(a[..., None].astype(float))
    return f(rgb * a[..., None]) / np.maximum(fa, 1e-6), fa[..., 0] > 0.5


def palette(px):
    # 많이 쓰인 색부터 서로 먼 색을 고른 뒤 k-평균. 넓이는 제곱근으로 줄여 눈·입 같은 작은 색이 살아남게
    u, cnt = np.unique(px.round().astype(int), axis=0, return_counts=True)
    w, u = np.sqrt(cnt), u.astype(float)
    ctr = [u[np.argmax(w)]]
    d = ((u - ctr[0]) ** 2).sum(1)
    while len(ctr) < min(COLORS, len(u)):
        ctr.append(u[np.argmax(d * w)])
        d = np.minimum(d, ((u - ctr[-1]) ** 2).sum(1))
    ctr = np.array(ctr)
    for _ in range(12):
        lab = ((u[:, None] - ctr[None]) ** 2).sum(2).argmin(1)
        for k in range(len(ctr)):
            if (lab == k).any():
                ctr[k] = np.average(u[lab == k], axis=0, weights=w[lab == k])
    return ctr.round()


snap = lambda c, pal: pal[((c[..., None, :] - pal) ** 2).sum(-1).argmin(-1)]


def outlined(rgb, a):
    ring = nd.binary_dilation(a) & ~a
    out = np.zeros((*a.shape, 4), np.uint8)
    out[a, :3], out[a, 3] = rgb[a], 255
    out[ring] = (*INK, 255)
    return out


save = lambda arr, name: Image.fromarray(arr).save(OUT / f"{name}.webp", lossless=True, quality=100, method=6)


def wing_frame(pid, rgb, a, piv):
    # 날개만 어깨를 축으로 5도 돌린 둘째 장 (칸 단위라 도트가 안 뭉개짐). 날개 자리는 예전 SAM 조각에서
    out_rgb, out_a = rgb.copy(), a.copy()
    cols = a[:, G // 2 - 20:G // 2 + 20].any(1).nonzero()[0]
    cx = np.median(a[cols[len(cols) * 2 // 3]:].nonzero()[1])
    xx = np.arange(G)[None]
    masks = {}
    for side in "LR":
        old = np.load(CARDS / "wingmask" / f"{pid}_{side}.npy")
        zone = nd.binary_closing(np.pad(old, 12), np.ones((3, 3)), iterations=10)[12:-12, 12:-12]
        masks[side] = nd.binary_dilation(zone, iterations=2) & a & (xx < cx - 13 if side == "L" else xx > cx + 13)
        out_a &= ~masks[side]
    yy, xg = np.mgrid[:G, :G]
    for side, deg in (("L", -5), ("R", 5)):
        px, py = piv[side][0] / 4, piv[side][1] / 4
        t = np.deg2rad(deg)
        sx = (np.cos(t) * (xg - px) + np.sin(t) * (yy - py) + px).round().astype(int)
        sy = (-np.sin(t) * (xg - px) + np.cos(t) * (yy - py) + py).round().astype(int)
        ok = (sx >= 0) & (sx < G) & (sy >= 0) & (sy < G)
        hit = np.zeros_like(a)
        hit[ok] = masks[side][sy[ok], sx[ok]]
        hit &= ~out_a
        out_rgb[hit] = rgb[sy[hit], sx[hit]]
        out_a |= hit
    seam = (masks["L"] | masks["R"]) & ~out_a & (np.abs(xg - cx) < 20)  # 어깨에 틈이 생기면 원래 날개로 메움
    out_a |= seam
    return outlined(out_rgb, out_a)


def one(job):
    pid, seed, old = job
    im = Image.open(CARDS / "cand" / f"{pid}_{seed}.png").convert("RGB")
    full = alpha_of(im)
    c, a = shrink(np.asarray(im).astype(float), full)
    pal = palette(c[a])
    rgb = np.where(a[..., None], snap(c, pal), 0).astype(np.uint8)
    body = outlined(rgb, a)
    save(body, pid)
    meta = {}
    # 얼굴 칸: 머리 가운데(날개가 있으면 다리 가운데), 머리 꼭대기부터
    ys = a[:, 44:84].any(1).nonzero()[0]
    top, bot = int(ys[0]), int(ys[-1])
    part = slice(int(top + (bot - top) * .62), G) if "wings" in old else slice(top, int(top + (bot - top) * .4))
    xs = a[part].any(0).nonzero()[0]
    mid = int(np.clip((xs.min() + xs.max()) / 2, 52, 76))
    y0 = max(0, top - 1)
    save(body[y0:y0 + HEAD, mid - HEAD // 2:mid + HEAD // 2], pid + "_h")
    if "blink" in old:
        x, y, w, h = old["blink"]
        x0, y0b, x1, y1 = x // 4, y // 4, -(-(x + w) // 4), -(-(y + h) // 4)
        shut, _ = shrink(np.asarray(Image.open(CARDS / "closed" / f"{pid}_{seed}.png").convert("RGB")).astype(float), full)
        s = outlined(np.where(a[..., None], snap(shut, pal), 0).astype(np.uint8), a)
        save(s[y0b:y1, x0:x1], pid + "_blink")
        meta["blink"] = [x0, y0b, x1 - x0, y1 - y0b]
    if "wings" in old:
        save(wing_frame(pid, rgb, a, old["wings"]), pid + "_flap")
        meta["flap"] = True
    return pid, meta


def main():
    old = json.loads((CARDS / "meta_512.json").read_text("utf-8"))
    picks = json.loads((OUT / "picks.json").read_text("utf-8"))
    with ProcessPoolExecutor(8) as ex:
        res = dict(ex.map(one, [(p, s, old.get(p, {})) for p, s in picks.items()], chunksize=8))
    (OUT / "meta.json").write_text(json.dumps({k: v for k, v in res.items() if v}), "utf-8")
    ids, C = list(res), 132
    sheet = Image.new("RGB", (16 * C, -(-len(ids) // 16) * C), (46, 61, 99))
    for i, p in enumerate(ids):
        im = Image.open(OUT / f"{p}.webp").convert("RGBA")
        sheet.paste(im, (i % 16 * C, i // 16 * C), im)
        ImageDraw.Draw(sheet).text((i % 16 * C, i // 16 * C), p, fill="white")
    sheet.save(CARDS / "pixel_sheet.png")
    print(len(ids), "cards")


if __name__ == "__main__":
    os.environ["OMP_NUM_THREADS"] = "1"
    main()
