import { expect, test } from 'vitest';
import { makeRng } from './rng';
import { express, inherit, predict, randomGenome } from './genome';
import { baseGenome, carrierOf, wingHomo } from './testGenomes';

test('보인자 x 보인자 → 드러남 25%, 보인자 50%', () => {
  const p = predict(carrierOf('ironLung'), carrierOf('ironLung'));
  expect(p.traits.ironLung).toEqual({ shown: 0.25, carried: 0.5 });
});

test('날개 동형 우성 x 종족 없음 → wing 100%', () => {
  const p = predict(wingHomo(), baseGenome());
  expect(p.species.wing).toBe(1);
  expect(p.species.plain).toBe(0);
});

test('성격 예상: 같은 성격끼리면 100%', () => {
  expect(predict(baseGenome(), baseGenome()).personality[express(baseGenome()).personality]).toBe(1);
});

test('inherit 은 자리마다 엄마 것 하나, 아빠 것 하나', () => {
  const r = makeRng(9);
  const mom = randomGenome(r), dad = randomGenome(r);
  for (let i = 0; i < 50; i++) {
    const c = inherit(r, mom, dad, 0);
    for (const id of Object.keys(c)) {
      expect(mom[id]).toContainEqual(c[id][0]);
      expect(dad[id]).toContainEqual(c[id][1]);
    }
  }
});

test('inherit 실제 빈도가 predict 와 맞음 (2만 번, ±1%)', () => {
  const r = makeRng(10);
  const mom = carrierOf('ironLung'), dad = carrierOf('ironLung');
  let shown = 0, carried = 0;
  for (let i = 0; i < 20000; i++) {
    const p = express(inherit(r, mom, dad, 0));
    if (p.traits.includes('ironLung')) shown++;
    if (p.carried.includes('ironLung')) carried++;
  }
  expect(Math.abs(shown / 20000 - 0.25)).toBeLessThan(0.01);
  expect(Math.abs(carried / 20000 - 0.5)).toBeLessThan(0.01);
});

test('돌연변이 0.5%: 물려준 유전자 중 0.4 ~ 0.6% 가 부모에게 없던 것', () => {
  const r = makeRng(11);
  const mom = baseGenome(), dad = baseGenome();
  let changed = 0, total = 0;
  for (let i = 0; i < 20000; i++) {
    const c = inherit(r, mom, dad);
    for (const id of Object.keys(c)) for (const a of c[id]) { total++; if (a.id !== mom[id][0].id) changed++; }
  }
  // 다시 고른 결과가 우연히 같은 유전자일 수 있어 실제 바뀐 비율은 0.5% 보다 조금 낮다
  expect(changed / total).toBeGreaterThan(0.003);
  expect(changed / total).toBeLessThan(0.006);
});
