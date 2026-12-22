import { expect, test } from 'vitest';
import { makeRng } from './rng';
import { LOCI, TRAIT_NONE } from '../data/loci';
import { aptLetter, express, randomGenome } from './genome';
import { baseGenome } from './testGenomes';

test('우성 하나면 드러남, 열성은 둘 다 있어야', () => {
  const g = baseGenome();
  g.wing = [{ id: 'wing', dom: true }, { id: 'noWing', dom: false }];
  expect(express(g).race.wing).toBe(true);
  g.trait1 = [{ id: 'ironLung', dom: false }, { id: 'none', dom: true }];
  expect(express(g).traits).not.toContain('ironLung');
  expect(express(g).carried).toContain('ironLung');
  g.trait1 = [{ id: 'ironLung', dom: false }, { id: 'ironLung', dom: false }];
  expect(express(g).traits).toContain('ironLung');
  expect(express(g).carried).not.toContain('ironLung');
});

test('우성 특성은 none 을 이김', () => {
  const g = baseGenome();
  const domTrait = LOCI.find((l) => l.id === 'trait1')!.pool.find((p) => p.dom && p.id !== TRAIT_NONE && !p.mutationOnly)!;
  g.trait1 = [{ id: 'none', dom: true }, { id: domTrait.id, dom: true }];
  expect(express(g).traits).toContain(domTrait.id);
});

test('종족: 둘이면 mix, 하나면 그 종족, 없으면 plain', () => {
  const g = baseGenome();
  expect(express(g).species).toBe('plain');
  g.wing = [{ id: 'wing', dom: true }, { id: 'noWing', dom: false }];
  expect(express(g).species).toBe('wing');
  g.fin = [{ id: 'fin', dom: true }, { id: 'fin', dom: true }];
  expect(express(g).species).toBe('mix');
});

test('적성: 날개면 fly +2, 8 에서 멈춤', () => {
  const g = baseGenome();
  g.apt_fly = [{ id: 'v3', dom: false }, { id: 'v2', dom: false }];
  expect(express(g).aptitude.fly).toBe('C');
  g.wing = [{ id: 'wing', dom: true }, { id: 'wing', dom: true }];
  expect(express(g).aptitude.fly).toBe('A');
  g.apt_fly = [{ id: 'v4', dom: false }, { id: 'v4', dom: false }];
  expect(express(g).aptitude.fly).toBe('S');
  expect(express(g).aptitude.run).toBe('G');
});

test('잠재력은 세 자리 값의 합', () => {
  const g = baseGenome();
  g.potential1 = [{ id: 'v4', dom: false }, { id: 'v1', dom: false }];
  g.potential3 = [{ id: 'v2', dom: false }, { id: 'v0', dom: false }];
  expect(express(g).potential).toBe(7);
});

test('aptLetter 경계', () => {
  expect([8, 7, 6, 5, 4, 3, 2, 1, 0].map(aptLetter)).toEqual(['S', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'G']);
});

test('LOCI 는 28자리, 특성 자리마다 우성 2·열성 3·돌연변이 전용 1 + none, 특성 id 겹침 없음', () => {
  expect(LOCI.length).toBe(28);
  const traits = LOCI.filter((l) => l.kind === 'trait');
  expect(traits.length).toBe(6);
  const ids = new Set<string>();
  for (const l of traits) {
    const real = l.pool.filter((p) => p.id !== TRAIT_NONE);
    expect(real.filter((p) => p.mutationOnly).length).toBe(1);
    expect(real.filter((p) => !p.mutationOnly && p.dom).length).toBe(2);
    expect(real.filter((p) => !p.mutationOnly && !p.dom).length).toBe(3);
    expect(l.pool.some((p) => p.id === TRAIT_NONE)).toBe(true);
    for (const p of real) { expect(ids.has(p.id)).toBe(false); ids.add(p.id); }
  }
  expect(ids.size).toBe(36);
});

test('randomGenome 은 돌연변이 전용을 안 내고, 모든 자리를 채움', () => {
  const r = makeRng(2);
  const mut = new Set(LOCI.flatMap((l) => l.pool.filter((p) => p.mutationOnly).map((p) => p.id)));
  for (let i = 0; i < 1000; i++) {
    const g = randomGenome(r);
    expect(Object.keys(g).length).toBe(28);
    for (const pair of Object.values(g)) for (const a of pair) expect(mut.has(a.id)).toBe(false);
  }
});

test('randomGenome 종족: 늘 1 ~ 2개, 혼혈은 약 10%', () => {
  const r = makeRng(12);
  let mix = 0;
  for (let i = 0; i < 20000; i++) {
    const p = express(randomGenome(r));
    const n = Number(p.race.muscle) + Number(p.race.wing) + Number(p.race.fin);
    expect(n === 1 || n === 2).toBe(true);
    if (n === 2) mix++;
  }
  expect(Math.abs(mix / 20000 - 0.1)).toBeLessThan(0.015);
});

test('적성(계획 13): 부위 없는 스피드형은 스프린트(run) +2, 부위가 있으면 없음', () => {
  const g = baseGenome();
  g.apt_run = [{ id: 'v3', dom: false }, { id: 'v2', dom: false }];
  expect(express(g).species).toBe('plain');
  expect(express(g).aptitude.run).toBe('A');
  g.wing = [{ id: 'wing', dom: true }, { id: 'wing', dom: true }];
  expect(express(g).aptitude.run).toBe('C');
});

// 계획 23: 예측표에 적성(B 이상 확률)과 머리색
test('predict: 적성은 B 이상이 될 확률, 머리색 확률 합 1', async () => {
  const { predict } = await import('./genome');
  const { baseGenome } = await import('./testGenomes');
  const m = baseGenome(), d = baseGenome();
  for (const k of ['apt_run', 'apt_swim', 'apt_fly', 'apt_hurdle', 'apt_short', 'apt_mile', 'apt_middle', 'apt_long']) { m[k] = [{ id: 'v4', dom: false }, { id: 'v4', dom: false }]; d[k] = [{ id: 'v0', dom: false }, { id: 'v0', dom: false }]; }
  m.apt_mile = [{ id: 'v4', dom: false }, { id: 'v1', dom: false }];
  d.apt_mile = [{ id: 'v1', dom: false }, { id: 'v2', dom: false }];
  const p = predict(m, d);
  expect(p.apt.middle).toBe(0); // 4 + 0 = 4 (D)
  expect(p.apt.mile).toBeCloseTo(0.25); // 4+1, 4+2, 1+1, 1+2 중 4+2=6(B) 하나
  expect(Object.values(p.hair).reduce((x, v) => x + v, 0)).toBeCloseTo(1);
});
