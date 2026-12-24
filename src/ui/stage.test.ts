import { expect, test } from 'vitest';
import type { Grade } from '../core/grades';
import { glowOf } from './card';
import { stageHtml, stageParams } from './stage';

const GRADES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as Grade[];

test('무대 효과 세기 (12-22 시안 2번): 입자 60개 이하, 일반·고급은 빛줄기 없음, 번개는 신화부터, 등급이 오르면 약해지지 않음', () => {
  let prev = { rays: 0, particles: 0 };
  for (const g of GRADES) {
    const p = stageParams(g);
    expect(p.particles).toBeLessThanOrEqual(60);
    if (g <= 1) expect(p.rays).toBe(0);
    expect(p.bolts).toBe(g >= 6);
    expect(p.glow).toBe(glowOf(g));
    expect(p.particles).toBeGreaterThanOrEqual(prev.particles);
    expect(p.rays).toBeGreaterThanOrEqual(prev.rays);
    prev = p;
  }
});

test('무대 canvas 글', () => {
  const h = stageHtml(4);
  expect(h).toContain('class="stage-fx"');
  expect(h).toContain('data-grade="4"');
  expect(stageHtml(6, 'big')).toContain('class="stage-fx big"');
});

test('무대는 도트로 (계획 25): 1 도트 = 2px, 초당 12번이면 충분', async () => {
  const { STAGE_DOT, STAGE_FPS } = await import('./stage');
  expect(STAGE_DOT).toBe(2);
  expect(STAGE_FPS).toBe(12);
});
