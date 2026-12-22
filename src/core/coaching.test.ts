import { expect, test } from 'vitest';
import { retire } from './birth';
import { afterTraining, assignCoach, boardOf, coachInfo, eventCoachMult, recoveryBonus, trainingBonus } from './coaching';
import { makeAthlete, newGame, type Board, type GameState } from './state';
import { baseGenome } from './testGenomes';
import { entrantOf } from './race';
import { leagueRaces } from '../data/races';

function setup(personality = 'competitive') {
  const s = newGame(1);
  const g = baseGenome();
  g.personality = [{ id: personality, dom: true }, { id: personality, dom: true }];
  const a = makeAthlete(s, { grade: 2, genome: g, origin: 'gacha' });
  const b = makeAthlete(s, { grade: 2, genome: baseGenome(), origin: 'gacha' });
  s.athletes.push(a, b);
  s.coachBreak = { c22: 1, c01: 0, c03: 0, c26: 0 }; // c22 영웅 훈련형 지구력, c01 일반 훈련형 속도, c03 지원형 회복, c26 유니크 종목형 수영
  return { s, a, b };
}

test('같은 코치를 두 선수에게, 한 선수의 두 칸에 → 거절, 상태 그대로', () => {
  const { s, a, b } = setup();
  expect(assignCoach(s, a.id, 0, 'c22').ok).toBe(true);
  const before = structuredClone(s);
  expect(assignCoach(s, b.id, 0, 'c22').ok).toBe(false);
  expect(assignCoach(s, a.id, 1, 'c22').ok).toBe(false);
  expect(s).toEqual(before);
});

test('없는 코치, 갖지 않은 뽑기 코치, 없는 선수 → 거절', () => {
  const { s, a } = setup();
  expect(assignCoach(s, a.id, 0, 'zzz').ok).toBe(false);
  expect(assignCoach(s, a.id, 0, 'c30').ok).toBe(false);
  expect(assignCoach(s, 'nobody', 0, 'c22').ok).toBe(false);
});

test('null 이면 칸을 비움', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 2, 'c01');
  expect(assignCoach(s, a.id, 2, null).ok).toBe(true);
  expect(a.career.coaches).toEqual([null, null, null]);
});

// 계획 20: 코치는 턴마다 훈련 칸에 놓이고(board), 그 칸에서 훈련하는 선수는 누구든 보너스
const put = (s: GameState, spots: Board['spots']) => { s.board = { season: s.season, turn: s.turn, spots }; };

test('칸에 놓인 코치: 있으면 0.1, 훈련형이 제 능력 칸이면 + 0.1 + 0.15 + 0.05 = 0.4, 없는 칸은 0', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 0, 'c22');
  assignCoach(s, a.id, 1, 'c03');
  put(s, { stamina: ['c22'], speed: ['c03'] });
  expect(trainingBonus(s, a, 'stamina')).toBeCloseTo(0.4);
  expect(trainingBonus(s, a, 'speed')).toBeCloseTo(0.1);
  expect(trainingBonus(s, a, 'power')).toBe(0);
});

test('코치가 몰린 칸은 더해짐, 다른 선수 코치가 놓인 칸도 같이 씀, 연구소 선수 칸에서 빠진 코치는 안 셈', () => {
  const { s, a, b } = setup();
  assignCoach(s, a.id, 0, 'c22');
  assignCoach(s, b.id, 0, 'c01');
  put(s, { stamina: ['c22', 'c01'] });
  expect(trainingBonus(s, b, 'stamina')).toBeCloseTo(0.5);
  assignCoach(s, b.id, 0, null);
  expect(trainingBonus(s, b, 'stamina')).toBeCloseTo(0.4);
});

test('친밀도 80 이상이면 그 코치 보너스 x1.5', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 0, 'c22');
  put(s, { stamina: ['c22'] });
  a.career.friendship.c22 = 80;
  expect(trainingBonus(s, a, 'stamina')).toBeCloseTo(0.6);
});

test('boardOf: 없으면 뽑고, 같은 턴엔 그대로(난수도 안 씀), 턴이 바뀌면 새로. 연구소 선수 코치만, 한 코치는 한 칸', () => {
  const { s, a, b } = setup();
  assignCoach(s, a.id, 0, 'c22');
  assignCoach(s, a.id, 1, 'c01');
  assignCoach(s, b.id, 0, 'c03');
  const first = boardOf(s);
  const rng = structuredClone(s.rng);
  expect(boardOf(s)).toBe(first);
  expect(s.rng).toEqual(rng);
  const ids = Object.values(first.spots).flat();
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.every((id) => ['c22', 'c01', 'c03'].includes(id))).toBe(true);
  s.turn++;
  expect(boardOf(s)).not.toBe(first);
  expect(boardOf(s).turn).toBe(s.turn);
});

test('boardOf: 코치는 약 15% 쉬고, 훈련형은 절반 넘게 제 능력 칸', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 0, 'c22');
  let away = 0, home = 0;
  for (let i = 0; i < 2000; i++) {
    s.turn = (i % 24) + 1; s.season = 1 + Math.floor(i / 24);
    const spots = boardOf(s).spots;
    if (!Object.values(spots).flat().length) away++;
    if (spots.stamina?.includes('c22')) home++;
  }
  expect(away / 2000).toBeGreaterThan(0.12);
  expect(away / 2000).toBeLessThan(0.18);
  expect(home / 2000).toBeGreaterThan(0.5);
});

test('afterTraining: 그 칸 코치 친밀도 +5, 사교적이면 +7.5, 최대 100, 다른 칸 코치는 그대로', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 0, 'c22');
  put(s, { stamina: ['c22'] });
  afterTraining(s, a, 'stamina');
  expect(a.career.friendship.c22).toBe(5);
  afterTraining(s, a, 'speed');
  expect(a.career.friendship.c22).toBe(5);
  const t = setup('social');
  assignCoach(t.s, t.a.id, 0, 'c22');
  put(t.s, { stamina: ['c22'] });
  afterTraining(t.s, t.a, 'stamina');
  expect(t.a.career.friendship.c22).toBe(7.5);
  t.a.career.friendship.c22 = 99;
  afterTraining(t.s, t.a, 'stamina');
  expect(t.a.career.friendship.c22).toBe(100);
});

test('afterTraining: 코치 사건은 약 20%, 힌트는 그 능력 기술', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 0, 'c22');
  put(s, { stamina: ['c22'] });
  let n = 0;
  for (let i = 0; i < 2000; i++) {
    const hints = afterTraining(s, a, 'stamina');
    n += hints.length;
    for (const h of hints) expect(['paceKeep', 'breathControl']).toContain(h);
  }
  expect(n / 2000).toBeGreaterThan(0.17);
  expect(n / 2000).toBeLessThan(0.23);
});

test('지원형 회복 +10, 종목형 유니크 수영 x(1.02 + 0.02)', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 0, 'c03');
  assignCoach(s, a.id, 1, 'c26');
  expect(recoveryBonus(s, a)).toBe(10);
  expect(eventCoachMult(s, a, 'swim')).toBeCloseTo(1.04);
  expect(eventCoachMult(s, a, 'run')).toBe(1);
});

test('은퇴하면 가장 높던 능력을 맡는 훈련형 코치가 생김', () => {
  const { s, a } = setup();
  a.career.stats.guts = 999;
  retire(s, a.id);
  const rc = s.retiredCoaches[0];
  expect(rc.focus).toBe('guts');
  expect(coachInfo(s, rc.id)).toMatchObject({ kind: 'training', focus: 'guts', grade: 2, breakLevel: 0 });
});

test('은퇴한 선수 칸에 있던 코치는 다른 선수가 쓸 수 있음', () => {
  const { s, a, b } = setup();
  assignCoach(s, a.id, 0, 'c22');
  retire(s, a.id);
  expect(assignCoach(s as GameState, b.id, 0, 'c22').ok).toBe(true);
});

test('혼합 경기(계획 7 검토): 종목 코치는 세 구간 평균만큼 (수영 코치 x1.04 → (1.04 + 1 + 1) / 3)', () => {
  const { s, a } = setup();
  assignCoach(s, a.id, 1, 'c26');
  const cup = leagueRaces(0).find((r) => r.event === 'mixed')!;
  expect(entrantOf(s, a, cup).extraMult).toBeCloseTo((1.04 + 2) / 3);
});

test('검토: 코치가 없을 때 뽑힌 빈 칸은 코치를 넣으면 같은 턴에 다시 뽑음', () => {
  const { s, a } = setup();
  expect(boardOf(s).spots).toEqual({});
  assignCoach(s, a.id, 0, 'c22');
  const rng = structuredClone(s.rng);
  boardOf(s);
  expect(s.rng).not.toEqual(rng);
});
