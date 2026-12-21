import { expect, test } from 'vitest';
import credits from '../assets/lpc/credits.json';
import { CARD_ART_CREDIT, creditSummary } from './credits';

test('만든 사람: LPC 그림 파일마다의 만든 사람·라이선스를 빠짐없이, 겹치지 않게', () => {
  const sum = creditSummary(credits);
  for (const c of credits) {
    for (const a of c.authors) expect(sum.authors).toContain(a);
    for (const l of c.licenses) expect(sum.licenses).toContain(l);
  }
  expect(new Set(sum.authors).size).toBe(sum.authors.length);
  expect(sum.files).toBe(credits.length);
});

test('만든 사람: 카드 그림 출처(모델과 라이선스)', () => {
  for (const w of ['FLUX.2-klein-4B', 'Apache 2.0', 'SAM 2.1', 'CC-BY-SA 3.0']) expect(CARD_ART_CREDIT).toContain(w);
});
