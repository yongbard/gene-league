import { expect, test } from 'vitest';
import { RACES, type RaceDef } from '../data/races';
import { entrantOf, prize, resolveRace, score, type Entrant } from './race';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';
import { baseGenome } from './testGenomes';
import type { AptLetter } from './genome';

const RACE: RaceDef = { id: 't', name: '시험', turn: 3, event: 'run', distance: 'short', tier: 'open', minTotal: 0 };
const allB = Object.fromEntries(['run', 'swim', 'fly', 'hurdle', 'short', 'mile', 'middle', 'long', 'front', 'stalker', 'mid', 'closer'].map((k) => [k, 'B' as AptLetter]));

function ent(id: string, over: Partial<Entrant> = {}): Entrant {
  return { id, owner: 'me', stats: { speed: 100, stamina: 0, power: 0, guts: 0, wits: 0 }, aptitude: { ...allB }, condition: 2, raceMult: 1, extraMult: 1, skillCount: 0, uniqueSkills: 0, ...over };
}

test('short 는 속도 가중치 0.4', () => {
  expect(score(ent('a'), RACE)).toBeCloseTo(40);
});

test('적성 S 는 B 보다 점수 x1.1, 작전은 가장 좋은 작전 적성', () => {
  expect(score(ent('a', { aptitude: { ...allB, run: 'S' } }), RACE)).toBeCloseTo(44);
  expect(score(ent('a', { aptitude: { ...allB, closer: 'A' } }), RACE)).toBeCloseTo(42);
});

test('기술 하나 +1%, 고유 기술 +3%, 컨디션 최고 x1.2', () => {
  expect(score(ent('a', { skillCount: 2, uniqueSkills: 1 }), RACE)).toBeCloseTo(40 * 1.05);
  expect(score(ent('a', { condition: 4 }), RACE)).toBeCloseTo(48);
});

test('resolveRace: 점수 차가 크면 거의 늘 이김 (1000번 중 990번 이상)', () => {
  const r = makeRng(1);
  let win = 0;
  for (let i = 0; i < 1000; i++) {
    const res = resolveRace(r, RACE, [ent('weak'), ent('strong', { stats: { speed: 130, stamina: 0, power: 0, guts: 0, wits: 0 } })]);
    if (res.order[0] === 'strong') win++;
  }
  expect(win).toBeGreaterThanOrEqual(990);
});

test('resolveRace: 비슷하면 엎치락뒤치락', () => {
  const r = makeRng(2);
  let win = 0;
  for (let i = 0; i < 1000; i++) if (resolveRace(r, RACE, [ent('x'), ent('y')]).order[0] === 'x') win++;
  expect(win).toBeGreaterThan(400);
  expect(win).toBeLessThan(600);
});

test('prize: G1 우승 자금 1200 재화 200, 2등 재화 0, 6등 0', () => {
  const g1 = { ...RACE, tier: 'G1' as const };
  expect(prize(g1, 1)).toEqual({ funds: 1200, gems: 200 });
  expect(prize(g1, 2)).toEqual({ funds: 600, gems: 0 });
  expect(prize(g1, 6)).toEqual({ funds: 0, gems: 0 });
});

test('entrantOf: 선수 적성·종목 코치·기술 수가 들어감', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: baseGenome(), characterId: 'serin', origin: 'gacha' });
  a.career.skills.push('lastSpurt');
  const e = entrantOf(s, a, RACE);
  expect(e).toMatchObject({ id: a.id, owner: 'me', skillCount: 1, uniqueSkills: 1, extraMult: 1 });
  expect(e.aptitude.run).toBe('G');
});

test('데이터: 14개, 턴 3 ~ 24, open 5·G3 4·G2 3·G1 2, 라이벌 도전전 2, 한 턴에 하나', () => {
  expect(RACES.length).toBe(14);
  expect(RACES.every((r) => r.turn >= 3 && r.turn <= 24)).toBe(true);
  const n = (t: string) => RACES.filter((r) => r.tier === t).length;
  expect([n('open'), n('G3'), n('G2'), n('G1')]).toEqual([5, 4, 3, 2]);
  expect(RACES.filter((r) => r.rivalChallenge).length).toBe(2);
  expect(new Set(RACES.map((r) => r.turn)).size).toBe(14);
  expect(new Set(RACES.map((r) => r.id)).size).toBe(14);
});

test('placeCondition: 1 ~ 3등 +1, 9등부터 -1, 0 ~ 4 안', async () => {
  const { placeCondition } = await import('./race');
  expect([[2, 1], [2, 3], [2, 4], [2, 8], [2, 9], [4, 1], [0, 12]].map(([c, p]) => placeCondition(c, p))).toEqual([3, 3, 2, 2, 1, 4, 0]);
});
