import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Look } from '../core/race';
import { cardHtml, cardSpec } from './card';

const look: Look = { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false };

test('cardSpec: 고유 캐릭터는 AI 그림·감은 눈·날개 내린 둘째 장, 코치 유니크 이상도 움직임', () => {
  const s = cardSpec({ grade: 4, characterId: 'serin', look });
  expect(s.kind).toBe('art');
  if (s.kind !== 'art') return;
  expect(s.blink?.box).toHaveLength(4);
  expect(s.flap).toBeTruthy();
  const c = cardSpec({ grade: 4, coachId: 'c26', look });
  expect(c.kind === 'art' && c.blink).toBeTruthy();
  const plain = cardSpec({ grade: 0, coachId: 'c01', look });
  expect(plain.kind === 'art' && !plain.blink && !plain.flap).toBe(true);
});

test('cardSpec: 그림 파일이 없거나 고유 캐릭터가 아니면 LPC 카드', () => {
  expect(cardSpec({ grade: 4, characterId: 'nobody', look }).kind).toBe('lpc');
  expect(cardSpec({ grade: 1, look }).kind).toBe('lpc');
});

test('cardHtml: 이름은 esc, 기원 등급 테두리는 그라데이션 바탕(테두리 색이 깨지지 않게)', () => {
  const h = cardHtml({ grade: 9, characterId: 'u24', look, name: '<b>x' }, 'large');
  expect(h).not.toContain('<b>');
  expect(h).toContain('linear-gradient');
  expect(h).toMatch(/--glow:#[0-9a-f]{6}/);
  expect(cardHtml({ grade: 2, look }, 'small')).toContain('data-look=');
});

test('도트가 정수 배로 (계획 25): 얼굴 48칸은 48 이나 96px, 온몸 128칸은 128 이나 256px', () => {
  const css = readFileSync('src/style.css', 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const sizes = (cls: string) => [...css.matchAll(new RegExp(`\\.gcard\\.${cls}(?!::)[^{}]*{([^}]*)}`, 'g'))].flatMap((m) => /(?:^|[; ])width: (\d+)px/.exec(m[1])?.[1] ?? []).map(Number);
  expect(sizes('small').length).toBeGreaterThan(0);
  expect(sizes('large').length).toBeGreaterThan(0);
  for (const w of sizes('small')) expect([48, 96]).toContain(w);
  for (const w of sizes('large')) expect([128, 256]).toContain(w);
});

test('작은 카드는 얼굴 그림(_h)만: 깜빡임·날개 그림을 받지 않음', () => {
  const s = cardSpec({ grade: 4, characterId: 'serin', look }, 'small');
  expect(s.kind === 'art' && s.src).toMatch(/serin_h/);
  expect(s.kind === 'art' && !s.blink && !s.flap).toBe(true);
  const l = cardSpec({ grade: 4, characterId: 'serin', look }, 'large');
  expect(l.kind === 'art' && l.blink && l.flap).toBeTruthy();
  expect(cardHtml({ grade: 4, characterId: 'serin', look }, 'small')).not.toContain('blink');
});

test('반짝이·깜빡임 시작이 카드마다 다름', () => {
  // 카드 루트에 있어야 반짝이도 씀
  const d = (id: string) => /class="gcard [^"]*" style="[^"]*--delay:(-?[\d.]+)s/.exec(cardHtml({ grade: 5, characterId: id, look }, 'small'))?.[1];
  expect(d('serin')).toBeDefined();
  expect(d('serin')).not.toBe(d('niel'));
});
