import { expect, test } from 'vitest';
import credits from '../assets/lpc/credits.json';
import { creditSummary } from './credits';

test('만든 사람: LPC 그림 파일마다의 만든 사람·라이선스를 빠짐없이, 겹치지 않게', () => {
  const sum = creditSummary(credits);
  for (const c of credits) {
    for (const a of c.authors) expect(sum.authors).toContain(a);
    for (const l of c.licenses) expect(sum.licenses).toContain(l);
  }
  expect(new Set(sum.authors).size).toBe(sum.authors.length);
  expect(sum.files).toBe(credits.length);
});
