import { expect, test } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { LOCI } from '../data/loci';
import { addDuplicate, breakBonus, lowBreak, lowBreakCap } from './breakthrough';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame, type Athlete, type GameState } from './state';
import type { Grade } from './grades';

function athlete(s: GameState, grade: Grade, characterId?: string): Athlete {
  const a: Athlete = makeAthlete(s, { grade, genome: randomGenome(makeRng(s.nextId)), origin: 'gacha', characterId });
  s.athletes.push(a);
  return a;
}

test('처음 → new, 다음 네 번 → break(1~4), 다섯 번째 → coins', () => {
  const s = newGame(1);
  expect(addDuplicate(s, 'char', 'serin', 4)).toBe('new');
  expect(s.charBreak.serin).toBe(0);
  for (let i = 1; i <= 4; i++) {
    expect(addDuplicate(s, 'char', 'serin', 4)).toBe('break');
    expect(s.charBreak.serin).toBe(i);
  }
  expect(addDuplicate(s, 'char', 'serin', 4)).toBe('coins');
  expect(s.coins).toBe(20);
  expect(s.charBreak.serin).toBe(4);
});

test('코치 중복은 coachBreak 에 쌓임', () => {
  const s = newGame(1);
  addDuplicate(s, 'coach', 'c01', 0);
  addDuplicate(s, 'coach', 'c01', 0);
  expect(s.coachBreak.c01).toBe(1);
  expect(s.charBreak.c01).toBeUndefined();
});

test('lowBreakCap', () => {
  expect([0, 1, 2, 3, 4, 9].map((g) => lowBreakCap(g as Grade))).toEqual([1, 1, 2, 2, 0, 0]);
});

test('일반 ~ 영웅 돌파: 같은 등급 재료만, 상한에서 멈춤, 재료는 사라짐', () => {
  const s = newGame(1);
  const a = athlete(s, 1), m1 = athlete(s, 1), m2 = athlete(s, 1), rare = athlete(s, 2);
  expect(lowBreak(s, a.id, rare.id)).toEqual({ ok: false, reason: expect.any(String) });
  expect(s.athletes).toContain(rare);
  expect(lowBreak(s, a.id, m1.id)).toEqual({ ok: true, value: 1 });
  expect(s.athletes.find((x) => x.id === m1.id)).toBeUndefined();
  const before = structuredClone(s);
  expect(lowBreak(s, a.id, m2.id).ok).toBe(false);
  expect(s).toEqual(before);
});

test('재료는 대기 명단에서도 쓸 수 있고, 자기 자신은 안 됨', () => {
  const s = newGame(1);
  const a = athlete(s, 3), w = athlete(s, 3);
  s.athletes = s.athletes.filter((x) => x !== w);
  s.waiting.push(w);
  expect(lowBreak(s, a.id, a.id).ok).toBe(false);
  expect(lowBreak(s, a.id, w.id)).toEqual({ ok: true, value: 1 });
  expect(s.waiting.length).toBe(0);
});

test('고유 캐릭터 선수는 lowBreak 불가', () => {
  const s = newGame(1);
  const u = athlete(s, 4, 'serin'), m = athlete(s, 4);
  expect(lowBreak(s, u.id, m.id).ok).toBe(false);
});

test('breakBonus', () => {
  expect(breakBonus(4, 4)).toBeCloseTo(0.2);
  expect(breakBonus(1, 1)).toBeCloseTo(0.025);
});

test('데이터: 고유 24명(12/6/3/1/1/1), 코치 30명(8/7/6/4/3/1/1), id 겹침 없음', () => {
  const count = (gs: Grade[]) => [4, 5, 6, 7, 8, 9].map((g) => gs.filter((x) => x === g).length);
  expect(count(CHARACTERS.map((c) => c.grade))).toEqual([12, 6, 3, 1, 1, 1]);
  expect([0, 1, 2, 3, 4, 5, 6].map((g) => COACHES.filter((c) => c.grade === g).length)).toEqual([8, 7, 6, 4, 3, 1, 1]);
  const ids = [...CHARACTERS.map((c) => c.id), ...COACHES.map((c) => c.id)];
  expect(new Set(ids).size).toBe(ids.length);
  for (const c of CHARACTERS) {
    expect(LOCI.find((l) => l.id === c.signatureTraitLocus)!.pool.some((p) => p.id === c.signatureTrait)).toBe(true);
    expect(LOCI.find((l) => l.id === 'personality')!.pool.some((p) => p.id === c.personality)).toBe(true);
  }
  expect(CHARACTERS.find((c) => c.id === 'serin')).toMatchObject({ name: '세린', grade: 4, species: 'wing', personality: 'calm', strategy: 'closer' });
});

test('newGame: 재화 3000, 자금 1000, 비어 있음', () => {
  const s = newGame(5);
  expect(s).toMatchObject({ version: 1, gems: 3000, funds: 1000, coins: 0, athletes: [], waiting: [], genes: [] });
});
