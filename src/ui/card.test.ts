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
