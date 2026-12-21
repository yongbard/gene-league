import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Look } from '../core/race';
import { cardHtml, cardSpec } from './card';

const look: Look = { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false };

test('cardSpec: 고유 캐릭터는 AI 그림·감은 눈·날개, 코치 유니크 이상도 움직임', () => {
  const s = cardSpec({ grade: 4, characterId: 'serin', look });
  expect(s.kind).toBe('art');
  if (s.kind !== 'art') return;
  expect(s.blink?.box).toHaveLength(4);
  expect(s.wings?.L.pivot).toHaveLength(2);
  const c = cardSpec({ grade: 4, coachId: 'c26', look });
  expect(c.kind === 'art' && c.blink).toBeTruthy();
  const plain = cardSpec({ grade: 0, coachId: 'c01', look });
  expect(plain.kind === 'art' && !plain.blink && !plain.wings).toBe(true);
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

test('LPC 카드는 64 그림을 정수 배로 (테두리 안 크기가 64 의 배수, 도트 줄이 빠지지 않게)', () => {
  const css = readFileSync('src/style.css', 'utf-8');
  const inner = (sel: string) => {
    const rule = css.split('}').map((r) => r.trim()).find((r) => r.startsWith(`${sel} {`))!;
    return Number(/width: (?:min\()?(\d+)px/.exec(rule)![1]) - 2 * Number(/padding: (\d+)px/.exec(rule)?.[1] ?? 3);
  };
  for (const sel of ['.gcard.small', '.gcard.large', '.rv-pic .gcard.small']) expect(inner(sel) % 64, sel).toBe(0);
});

test('작은 카드는 작은 그림(_s)만: 깜빡임·날개 조각을 받지 않음', () => {
  const s = cardSpec({ grade: 4, characterId: 'serin', look }, 'small');
  expect(s.kind === 'art' && s.src).toMatch(/serin_s/);
  expect(s.kind === 'art' && !s.blink && !s.wings).toBe(true);
  const l = cardSpec({ grade: 4, characterId: 'serin', look }, 'large');
  expect(l.kind === 'art' && l.blink && l.wings).toBeTruthy();
  expect(cardHtml({ grade: 4, characterId: 'serin', look }, 'small')).not.toContain('blink');
});

test('반짝이·깜빡임 시작이 카드마다 다름', () => {
  // 카드 루트에 있어야 반짝이도 씀
  const d = (id: string) => /class="gcard [^"]*" style="[^"]*--delay:(-?[\d.]+)s/.exec(cardHtml({ grade: 5, characterId: id, look }, 'small'))?.[1];
  expect(d('serin')).toBeDefined();
  expect(d('serin')).not.toBe(d('niel'));
});
