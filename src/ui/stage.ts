// 무대 효과 층 (계획 18, 12-22 사용자가 고른 시안 2번): 선수 뒤 등급 색 빛줄기, 떠오르는 불꽃 입자, 발밑 빛 무대, 신화부터 번개.
// 화면을 그린 뒤 mountStage 가 canvas.stage-fx 마다 그리기 시작. canvas 가 빠지면 멈추고, 탭이 숨으면 쉼
import type { Grade } from '../core/grades';
import { glowOf } from './card';

export interface StageParams { rays: number; particles: number; bolts: boolean; glow: string }

// 폰 성능 (계획 18 검토): 흐린 빛이라 화소 비율 1 로 충분, 초당 30번만 그림, 입자 그림자 흐림(shadowBlur) 없이 두 겹 원으로
export const STAGE_DPR = 1;
export const STAGE_FPS = 30;

const RAYS = [0, 0, 6, 8, 10, 12, 14, 16, 16, 18];
const PARTICLES = [8, 12, 18, 24, 32, 40, 48, 54, 58, 60];

export const stageParams = (g: Grade): StageParams => ({ rays: RAYS[g], particles: PARTICLES[g], bolts: g >= 6, glow: glowOf(g) });

export const stageHtml = (g: Grade, cls = ''): string => `<canvas class="stage-fx${cls ? ` ${cls}` : ''}" data-grade="${g}" aria-hidden="true"></canvas>`;

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

interface Ember { x: number; y: number; r: number; v: number; ph: number }

function run(cv: HTMLCanvasElement): void {
  const ctx = cv.getContext('2d');
  if (!ctx) return; // 시험 환경(jsdom)
  const p = stageParams(Number(cv.dataset.grade) as Grade);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, drawn = -1e9;
  const embers: Ember[] = Array.from({ length: p.particles }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, v: 0.02 + Math.random() * 0.05, ph: Math.random() * 6.28 }));
  const bolts = p.bolts ? Array.from({ length: 4 }, () => ({ x: 0.15 + Math.random() * 0.7, y: 0.08 + Math.random() * 0.35, seed: Math.random() })) : [];

  const frame = (ms: number) => {
    if (!cv.isConnected) return;
    if (document.hidden) { document.addEventListener('visibilitychange', () => requestAnimationFrame(frame), { once: true }); return; }
    if (ms - drawn < 1000 / STAGE_FPS - 2) { requestAnimationFrame(frame); return; }
    drawn = ms;
    const t = ms / 1000;
    if (cv.clientWidth !== w || cv.clientHeight !== h) {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * STAGE_DPR); cv.height = Math.round(h * STAGE_DPR);
    }
    ctx.setTransform(STAGE_DPR, 0, 0, STAGE_DPR, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.42, fy = h * 0.88;
    // 빛줄기: 천천히 돎
    if (p.rays) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.08);
      const len = Math.max(w, h);
      for (let i = 0; i < p.rays; i++) {
        ctx.rotate((Math.PI * 2) / p.rays);
        const g = ctx.createLinearGradient(0, 0, 0, -len);
        g.addColorStop(0, rgba(p.glow, 0.3)); g.addColorStop(1, rgba(p.glow, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-len * 0.07, -len); ctx.lineTo(len * 0.07, -len); ctx.fill();
      }
      ctx.restore();
    }
    // 뒤 빛
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.6);
    halo.addColorStop(0, rgba(p.glow, 0.35)); halo.addColorStop(1, rgba(p.glow, 0));
    ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
    // 발밑 무대와 고리
    const st = ctx.createRadialGradient(cx, fy, 4, cx, fy, w * 0.45);
    st.addColorStop(0, rgba(p.glow, 0.85)); st.addColorStop(0.35, rgba(p.glow, 0.35)); st.addColorStop(1, rgba(p.glow, 0));
    ctx.fillStyle = st; ctx.beginPath(); ctx.ellipse(cx, fy, w * 0.45, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(p.glow, 0.7 + 0.2 * Math.sin(t * 2)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, fy, w * 0.3, h * 0.035, 0, 0, Math.PI * 2); ctx.stroke();
    // 불꽃 입자: 위로 떠오르며 깜빡
    for (const e of embers) {
      const y = ((e.y - t * e.v) % 1 + 1) % 1, x = e.x * w + Math.sin(t + e.ph) * 6, a = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 3 + e.ph));
      ctx.fillStyle = rgba(p.glow, a * 0.25); ctx.beginPath(); ctx.arc(x, y * h, e.r * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(p.glow, a); ctx.beginPath(); ctx.arc(x, y * h, e.r, 0, Math.PI * 2); ctx.fill();
    }
    // 번개: 잠깐씩 번쩍
    for (const b of bolts) {
      if (Math.sin(t * 1.7 + b.seed * 20) < 0.85) continue;
      ctx.strokeStyle = 'rgba(255,245,200,.9)'; ctx.lineWidth = 2;
      let x = b.x * w, y = b.y * h;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += Math.sin(b.seed * 50 + k * 7) * 14; y += 16; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function mountStage(root: HTMLElement): void {
  for (const cv of root.querySelectorAll<HTMLCanvasElement>('canvas.stage-fx')) run(cv);
}
