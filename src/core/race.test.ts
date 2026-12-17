import { expect, test } from 'vitest';
import { leagueRaces, LEAGUE_NAMES, type RaceDef } from '../data/races';
import { entrantOf, prize, resolveRace, sampleChance, score, type Entrant } from './race';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';
import { baseGenome } from './testGenomes';
import type { AptLetter } from './genome';

const RACE: RaceDef = { id: 't', name: '시험', turn: 3, event: 'run', distance: 'short', kind: 'league', league: 0 };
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

test('prize: 2부 정규 1등 자금 600 재화 60, 2등 재화 0, 6등 0, 컵 1등 자금 1200 재화 300', () => {
  const r = { ...RACE, league: 2 };
  expect(prize(r, 1)).toEqual({ funds: 600, gems: 60 });
  expect(prize(r, 2)).toEqual({ funds: 300, gems: 0 });
  expect(prize(r, 6)).toEqual({ funds: 0, gems: 0 });
  expect(prize({ ...r, kind: 'cup' }, 1)).toEqual({ funds: 1200, gems: 300 });
});

test('sampleChance: 정규 우승 2% + 1% x 리그, 컵 15%', () => {
  expect(sampleChance({ ...RACE, league: 3 })).toBeCloseTo(0.05);
  expect(sampleChance({ ...RACE, kind: 'cup' })).toBe(0.15);
});

test('entrantOf: 선수 적성·종목 코치·기술 수가 들어감', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: baseGenome(), characterId: 'serin', origin: 'gacha' });
  a.career.skills.push('lastSpurt');
  const e = entrantOf(s, a, RACE);
  expect(e).toMatchObject({ id: a.id, owner: 'me', skillCount: 1, uniqueSkills: 1, extraMult: 1 });
  expect(e.aptitude.run).toBe('G');
});

test('리그 5개, 리그마다 12경기(정규 10 + 컵 2), 턴, 라이벌 도전전 2, id 겹침 없음', () => {
  expect(LEAGUE_NAMES).toEqual(['루키 리그', '3부 리그', '2부 리그', '1부 리그', '챔피언스 리그']);
  const ids = new Set<string>();
  for (let l = 0; l < 5; l++) {
    const rs = leagueRaces(l);
    expect(rs.filter((r) => r.kind === 'league').map((r) => r.turn)).toEqual([3, 5, 7, 9, 11, 13, 15, 17, 19, 21]);
    expect(rs.filter((r) => r.kind === 'cup').map((r) => r.turn)).toEqual([12, 24]);
    expect(rs.filter((r) => r.rivalChallenge).map((r) => r.turn)).toEqual([9, 19]);
    expect(rs.every((r) => r.league === l)).toBe(true);
    expect(new Set(rs.map((r) => r.event)).size).toBe(3);
    for (const r of rs) { expect(ids.has(r.id)).toBe(false); ids.add(r.id); }
  }
});
