// 도트 그림 손질 (계획 25): LPC 64칸 선수를 카드와 같은 128칸 도트로. 색은 늘리지 않음
type Px = Uint8ClampedArray;
export const INK = [11, 16, 32] as const; // tokens.css 의 --k

// Scale2x: 2배로 키우며 비스듬한 가장자리만 다듬음
export function epx(d: Px, w: number): Px {
  const h = d.length / 4 / w, s = new Uint32Array(d.buffer, d.byteOffset, w * h), out = new Uint32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = s[y * w + x], u = y ? s[(y - 1) * w + x] : c, b = y < h - 1 ? s[(y + 1) * w + x] : c, l = x ? s[y * w + x - 1] : c, r = x < w - 1 ? s[y * w + x + 1] : c;
    const ok = l !== r && u !== b, o = y * 4 * w + x * 2;
    out[o] = ok && u === l ? u : c; out[o + 1] = ok && u === r ? u : c;
    out[o + 2 * w] = ok && b === l ? b : c; out[o + 2 * w + 1] = ok && b === r ? b : c;
  }
  return new Uint8ClampedArray(out.buffer);
}

// 그림 바깥 한 도트에 어두운 테두리
export function outline(d: Px, w: number): Px {
  const h = d.length / 4 / w, out = new Uint8ClampedArray(d), on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (on(x, y)) out[i + 3] = 255;
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) out.set([...INK, 255], i);
    else out[i + 3] = 0;
  }
  return out;
}
