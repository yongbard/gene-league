# 카드 움직임 시험(세린): 카드 그림을 부위(왼·오른 날개, 머리카락)로 나누고 감은 눈 그림을 만들어
# 화면에서 따로 움직일 레이어로 내보낸다.
# 부위 나누기: SAM 2.1 (Apache 2.0, 점으로 부위 지정). 감은 눈: FLUX.2-klein 으로 같은 그림을 눈만 감게 고쳐 그림.
# 실행: HF_HOME=models/hf PYTHONUTF8=1 pixelgen python src/pixel_test/anim_serin.py
import colorsys, json, pathlib
import numpy as np, torch
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "results" / "pixel_test" / "uniques" / "serin_card1.png"
OUT = ROOT / "results" / "pixel_test" / "anim_serin"
OUT.mkdir(parents=True, exist_ok=True)

def key_magenta(im):
    # 자홍 바탕 → 투명 (HSV 색상 285 ~ 335도, 진한 채도)
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255
    hsv = np.asarray(im.convert("RGB").convert("HSV")).astype(int)
    bg = (hsv[..., 0] >= 202) & (hsv[..., 0] <= 237) & (hsv[..., 1] > 110) & (hsv[..., 2] > 90)
    rgba = np.dstack([(a * 255).astype(np.uint8), np.where(bg, 0, 255).astype(np.uint8)])
    return rgba

card = Image.open(SRC).convert("RGB")
rgba = key_magenta(card)
Image.fromarray(rgba).save(OUT / "full.png")
alpha = rgba[..., 3] > 0

# 1) SAM 2.1 로 부위 나누기. 점 좌표는 512 그림 기준 (1 = 이 부위, 0 = 아님)
from transformers import Sam2Model, Sam2Processor
dev = "cuda"
proc = Sam2Processor.from_pretrained("facebook/sam2.1-hiera-large")
sam = Sam2Model.from_pretrained("facebook/sam2.1-hiera-large").to(dev)
PARTS = {
    "wingL": ([[70, 280], [110, 380], [60, 220]], [1, 1, 1]),
    "wingR": ([[440, 280], [400, 380], [450, 220]], [1, 1, 1]),
    # 머리카락: 양옆 긴 머리·정수리(1), 얼굴·목도리·셔츠(0)
    "hair": ([[185, 260], [340, 260], [255, 148], [200, 190], [255, 215], [255, 265], [255, 320]], [1, 1, 1, 1, 0, 0, 0]),
}
masks = {}
for name, (pts, lab) in PARTS.items():
    inp = proc(images=card, input_points=[[pts]], input_labels=[[lab]], return_tensors="pt").to(dev)
    with torch.no_grad():
        o = sam(**inp)
    m = proc.post_process_masks(o.pred_masks.cpu(), inp["original_sizes"])[0][0]  # (3, H, W) 후보
    best = int(o.iou_scores[0, 0].argmax())
    masks[name] = m[best].numpy().astype(bool) & alpha
    print(name, "pixels", int(masks[name].sum()), "score", round(float(o.iou_scores[0, 0, best]), 3), flush=True)
del sam; torch.cuda.empty_cache()

def grow(m, r):  # 마스크를 r 픽셀 넓힘
    t = torch.from_numpy(m.astype(np.float32))[None, None]
    return torch.nn.functional.max_pool2d(t, 2 * r + 1, 1, r)[0, 0].numpy() > 0

# 바깥 1픽셀은 자홍과 섞여 분홍 테두리가 됨 → 깎음
alpha = alpha & ~grow(~alpha, 1)
rgba[..., 3] = np.where(alpha, rgba[..., 3], 0)
# SAM 마스크가 날개 가장자리 선을 조금 빠뜨림 → 4픽셀 넓혀 선까지 날개에 붙임(머리카락은 제외).
# 안 그러면 날개가 움직일 때 그 선만 몸 레이어에 남아 테두리로 보임
for k in ["wingL", "wingR"]:
    masks[k] = grow(masks[k], 4) & alpha & ~masks["hair"]
masks["wingR"] &= ~masks["wingL"]

# 날개 = 몸 뒤. 몸 레이어 = 전체에서 날개를 뺀 것. 머리카락은 몸에도 남겨 둠(흔들 때 빈 곳이 안 생기게 위에 덧그림)
wings = masks["wingL"] | masks["wingR"]
def layer(mask, name):
    out = rgba.copy(); out[..., 3] = np.where(mask, rgba[..., 3], 0)
    Image.fromarray(out).save(OUT / f"{name}.png")
# 흔들 머리카락은 얼굴 양옆으로 늘어진 부분만 (가운데 목도리·위쪽 티아라가 섞여 잡혀서 뺌)
yy, xx = np.mgrid[0:512, 0:512]
side_hair = masks["hair"] & ~wings & ((xx < 215) | (xx > 300)) & (yy > 200)
layer(masks["wingL"], "wingL"); layer(masks["wingR"], "wingR"); layer(alpha & ~wings, "body"); layer(side_hair, "hair")

# 날개 축(어깨): 날개 윗부분(위 45%)에서 몸 쪽으로 가장 들어온 점
pivots = {}
for name in ["wingL", "wingR"]:
    ys, xs = np.nonzero(masks[name])
    top = ys < ys.min() + 0.45 * (ys.max() - ys.min())
    i = np.argmax(xs[top]) if name == "wingL" else np.argmin(xs[top])
    pivots[name] = [int(xs[top][i]), int(ys[top][i])]
hy, hx = np.nonzero(masks["hair"])
meta = {"pivots": pivots, "hair_top": int(hy.min()), "hair_bottom": int(hy.max())}

# 부위 확인용 색칠 그림
vis = np.asarray(card).copy()
for name, col in [("wingL", (255, 80, 80)), ("wingR", (80, 160, 255)), ("hair", (80, 255, 120))]:
    vis[masks[name]] = (vis[masks[name]] * 0.4 + np.array(col) * 0.6).astype(np.uint8)
Image.fromarray(vis).save(OUT / "parts_check.png")

# 2) 감은 눈: 같은 그림을 눈만 감게. 눈 주변만 잘라 깜빡임 조각으로 씀
from diffusers import Flux2KleinPipeline
pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", dtype=torch.bfloat16)
pipe.enable_model_cpu_offload()
closed = pipe(image=card, prompt="Same image, same character and pose, but her eyes are gently closed. Keep everything else identical. "
              "pixel art sprite, plain solid magenta background", num_inference_steps=4, guidance_scale=1.0,
              height=512, width=512, generator=torch.Generator("cpu").manual_seed(1)).images[0]
closed.save(OUT / "closed_full.png")
# 눈 영역: 두 그림 차이가 큰 곳을 얼굴 높이 안에서 찾음
diff = np.abs(np.asarray(closed).astype(int) - np.asarray(card).astype(int)).sum(-1)
face = np.zeros_like(diff, bool); face[185:240, 200:315] = True  # 눈 높이만
ys, xs = np.nonzero((diff > 120) & face)
box = [int(xs.min()) - 3, int(ys.min()) - 3, int(xs.max()) + 4, int(ys.max()) + 4]
Image.fromarray(np.asarray(closed)).crop(box).save(OUT / "blink.png")
meta["blink_box"] = box
(OUT / "meta.json").write_text(json.dumps(meta), encoding="utf-8")
print("meta", meta)
