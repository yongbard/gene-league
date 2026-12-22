// 계획 23: 은퇴 성적이 유전자에 남고(물려줄 것), 아이가 확률로 받음
import { expect, test } from 'vitest';
import { breed, retire } from './birth';
import { randomGenome } from './genome';
import { earnedLegacy, inheritLegacy, LEGACY_NAMES, legacyOf } from './legacy';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';
import { rest, train } from './training';
import { entrantOf } from './race';
import { leagueRaces } from '../data/races';

const athlete = () => { const s = newGame(3); const a = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(3)), origin: 'gacha' }); s.athletes.push(a); return { s, a }; };

test('성적: 우승 1번이면 가장 높은 능력 성장, 5번이면 우승 혈통, 경기 12번이면 강철 체력, 없으면 없음', () => {
  const { a } = athlete();
  expect(earnedLegacy(a)).toEqual([]);
  a.career.stats.power = 999; a.career.wins = 1;
  expect(earnedLegacy(a)).toEqual(['grow:power']);
  a.career.wins = 5; a.career.races = 12;
  expect(earnedLegacy(a)).toEqual(['grow:power', 'champ', 'iron']);
  for (const k of earnedLegacy(a)) expect(LEGACY_NAMES[k]).toBeTruthy();
});

test('물려받은 것 + 이번 성적, 겹치지 않고 4개까지', () => {
  const { a } = athlete();
  a.legacy = ['grow:speed', 'champ'];
  a.career.stats.power = 999; a.career.wins = 5;
  expect(legacyOf(a)).toEqual(['grow:speed', 'champ', 'grow:power']);
});

test('은퇴하면 유전자에 물려줄 것이 남음', () => {
  const { s, a } = athlete();
  a.career.wins = 1; a.career.stats.wits = 999;
  const r = retire(s, a.id);
  expect(r.ok && r.value.legacy).toEqual(['grow:wits']);
});

test('아이는 부모 것을 하나마다 절반 확률로, 3개까지', () => {
  let got = 0, n = 0;
  for (let i = 0; i < 2000; i++) {
    const l = inheritLegacy(makeRng(i), ['grow:speed', 'champ'], ['champ', 'iron']);
    expect(l.length).toBeLessThanOrEqual(3);
    expect(new Set(l).size).toBe(l.length);
    got += l.includes('grow:speed') ? 1 : 0; n++;
  }
  expect(got / n).toBeGreaterThan(0.45);
  expect(got / n).toBeLessThan(0.55);
});

test('합성: 부모 유전자의 물려줄 것이 아이에게', () => {
  const s = newGame(4);
  s.funds = 1e6;
  for (let i = 0; i < 2; i++) s.genes.push({ id: `g${i}`, grade: 0, genome: randomGenome(makeRng(i)), usesLeft: 3, source: 'retired', skills: [], legacy: ['grow:speed', 'champ', 'iron'] });
  let seen = false;
  for (let i = 0; i < 20 && !seen; i++) {
    s.genes.forEach((g) => (g.usesLeft = 3));
    const r = breed(s, 'g0', 'g1');
    if (r.ok && r.value.athlete?.legacy?.length) seen = true;
  }
  expect(seen).toBe(true);
});

test('효과: 성장은 그 능력 훈련 x1.1, 우승 혈통은 경기 세기 x1.01, 강철 체력은 휴식 +10', () => {
  const base = athlete(), lg = athlete();
  lg.a.legacy = ['grow:speed', 'champ', 'iron'];
  for (const { a } of [base, lg]) a.career.hp = 100;
  const g0 = train(base.s, base.a, 'speed', 0).gains.speed!, g1 = train(lg.s, lg.a, 'speed', 0).gains.speed!;
  expect(g1 / g0).toBeCloseTo(1.1);
  const race = leagueRaces(0)[0];
  expect(entrantOf(lg.s, lg.a, race).raceMult / entrantOf(base.s, base.a, race).raceMult).toBeCloseTo(1.01);
  for (const { s, a } of [base, lg]) { a.career.hp = 0; s.rng = makeRng(1); rest(s, a, 0); }
  expect(lg.a.career.hp - base.a.career.hp).toBe(10);
});
