// 무대 효과 층 (계획 25, 도트): 떠오르는 불꽃 도트, 신화부터 번개, 유니크 이상 등장 화면(.big)은 등급 색 빛줄기.
// 화면을 그린 뒤 mountStage 가 canvas.stage-fx 마다 그리기 시작. canvas 가 빠지면 멈추고, 탭이 숨으면 쉼
import type { Grade } from '../core/grades';
import { glowOf } from './card';
import { stillMotion } from './prefs';

export interface StageParams { rays: number; particles: number; bolts: boolean; glow: string }

// 1 도트 = 2px, 초당 12번: 도트 그림다운 움직임이고 폰에도 가벼움
export const STAGE_DOT = 2;
export const STAGE_FPS = 12;

const RAYS = [0, 0, 6, 8, 10, 12, 14, 16, 16, 18];
const PARTICLES = [8, 12, 18, 24, 32, 40, 48, 54, 58, 60];

export const stageParams = (g: Grade): StageParams => ({ rays: RAYS[g], particles: PARTICLES[g], bolts: g >= 6, glow: glowOf(g) });

export const stageHtml = (g: Grade, cls = ''): string => `<canvas class="stage-fx${cls ? ` ${cls}` : ''}" data-grade="${g}" aria-hidden="true"></canvas>`;

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // 반투명 대신 점무늬로 옅어짐

function run(cv: HTMLCanvasElement): void {
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const p = stageParams(Number(cv.dataset.grade) as Grade), big = cv.classList.contains('big'), still = stillMotion();
  const [r, g, b] = rgbOf(p.glow), lit = `rgb(${[r, g, b].map((v) => Math.round(v + (255 - v) * 0.6))})`;
  const embers = Array.from({ length: p.particles }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.06, ph: Math.random() * 6.28, s: Math.random() < 0.3 ? 2 : 1 }));
  const bolts = p.bolts ? Array.from({ length: 4 }, () => ({ x: 0.15 + Math.random() * 0.7, y: 0.05 + Math.random() * 0.3, seed: Math.random() })) : [];
  let w = 0, h = 0, drawn = -1e9;

  const rays = (t: number) => {
    const im = ctx.createImageData(w, h), cx = w / 2, cy = h * 0.42, reach = Math.hypot(w, h) * 0.55;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy, turn = ((Math.atan2(dy, dx) / (Math.PI * 2) + t * 0.02) * p.rays % 1 + 1) % 1;
      const light = 1.15 - Math.hypot(dx, dy) / reach - (turn < 0.5 ? 0 : 0.5);
      if (light * 16 <= BAYER[(y % 4) * 4 + (x % 4)]) continue;
      const i = (y * w + x) * 4;
      im.data[i] = r * 0.55; im.data[i + 1] = g * 0.55; im.data[i + 2] = b * 0.55; im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  };

  const frame = (ms: number) => {
    if (!cv.isConnected) return;
    if (document.hidden) { document.addEventListener('visibilitychange', () => requestAnimationFrame(frame), { once: true }); return; }
    if (ms - drawn < 1000 / STAGE_FPS - 2) { requestAnimationFrame(frame); return; }
    drawn = ms;
    const t = ms / 1000;
    w = Math.ceil(cv.clientWidth / STAGE_DOT); h = Math.ceil(cv.clientHeight / STAGE_DOT);
    if (!w || !h) { requestAnimationFrame(frame); return; }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.clearRect(0, 0, w, h);
    if (big && p.rays) rays(t);
    for (const e of embers) {
      const y = ((e.y - t * e.v) % 1 + 1) % 1, x = e.x * w + Math.sin(t + e.ph) * 3;
      ctx.fillStyle = Math.sin(t * 3 + e.ph) > 0.3 ? lit : p.glow;
      ctx.fillRect(Math.round(x), Math.round(y * h), e.s, e.s);
    }
    for (const k of bolts) { // 번개: 잠깐씩 번쩍
      if (Math.sin(t * 1.7 + k.seed * 20) < 0.85) continue;
      ctx.fillStyle = lit;
      let x = Math.round(k.x * w);
      const y = Math.round(k.y * h);
      for (let j = 0; j < 32; j++) { x += Math.sin(k.seed * 50 + (j >> 3) * 7) > 0 ? 1 : -1; ctx.fillRect(x, y + j, 2, 1); }
    }
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function mountStage(root: HTMLElement): void {
  for (const cv of root.querySelectorAll<HTMLCanvasElement>('canvas.stage-fx')) run(cv);
}
