// 탐험 (계획 11, 설계 14 이후): 한 턴 쓰고 체력 -20, 보상 하나
import { expect, test } from 'vitest';
import { explore, EXPLORE_HP } from './explore';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame, STATS } from './state';

function setup() {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'gacha' });
  s.athletes.push(a);
  return { s, a };
}

test('탐험: 체력 -20(0 아래로 안 감), 보상이 실제로 들어감', () => {
  const { s, a } = setup();
  a.career.hp = 70;
  const f0 = s.funds, g0 = s.gems, genes0 = s.genes.length, st0 = STATS.reduce((x, k) => x + a.career.stats[k], 0);
  const r = explore(s, a);
  expect(a.career.hp).toBe(70 - EXPLORE_HP);
  expect(r.place.length).toBeGreaterThan(0);
  if (r.kind === 'funds') expect(s.funds - f0).toBe(r.amount);
  if (r.kind === 'gems') expect(s.gems - g0).toBe(r.amount);
  if (r.kind === 'hint') expect(a.career.hints[r.skillId!]).toBeGreaterThan(0);
  if (r.kind === 'stat') expect(STATS.reduce((x, k) => x + a.career.stats[k], 0)).toBeGreaterThan(st0);
  if (r.kind === 'sample') expect(s.genes.length).toBe(genes0 + 1);
  a.career.hp = 5;
  explore(s, a);
  expect(a.career.hp).toBe(0);
});

test('탐험 보상 비율(2000번): 자금 35%, 재화 25%, 힌트 20%, 능력 15%, 표본 5% 근처', () => {
  const { s, a } = setup();
  const n: Record<string, number> = {};
  for (let k = 0; k < 2000; k++) { a.career.hp = 100; a.career.hints = {}; const r = explore(s, a); n[r.kind] = (n[r.kind] ?? 0) + 1; }
  const want = { funds: 0.35, gems: 0.25, hint: 0.2, stat: 0.15, sample: 0.05 };
  for (const [k, p] of Object.entries(want)) expect(Math.abs((n[k] ?? 0) / 2000 - p), k).toBeLessThan(0.03);
});

test('탐험 힌트(검토): 힌트 상한 3 을 넘지 않고, 이미 배운 기술·힌트가 찬 기술은 고르지 않음', () => {
  const { s, a } = setup();
  for (let k = 0; k < 600; k++) { a.career.hp = 100; explore(s, a); }
  expect(Math.max(...Object.values(a.career.hints))).toBeLessThanOrEqual(3);
  a.career.skills.push('lastSpurt');
  a.career.hints = {};
  for (let k = 0; k < 300; k++) { a.career.hp = 100; explore(s, a); }
  expect(a.career.hints.lastSpurt ?? 0).toBe(0);
});
