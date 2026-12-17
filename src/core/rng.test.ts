import { expect, test } from 'vitest';
import { makeRng, rand, randInt } from './rng';

test('같은 시드는 같은 수열', () => {
  const a = makeRng(7), b = makeRng(7);
  expect([rand(a), rand(a), rand(a)]).toEqual([rand(b), rand(b), rand(b)]);
});

test('randInt 범위', () => {
  const r = makeRng(1);
  for (let i = 0; i < 1000; i++) {
    const x = randInt(r, 5);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(5);
  }
});
