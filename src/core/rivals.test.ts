import { expect, test } from 'vitest';
import { RACES } from '../data/races';
import { rivalEntrants, rivalSeasonEnd, rivalTurn } from './rivals';
import { newGame, STATS } from './state';

const total = (st: Record<string, number>) => STATS.reduce((x, k) => x + st[k], 0);

test('newGame 에 라이벌 5곳, 곳마다 4명 + 에이스, 고유 캐릭터 없음, 일반 선수는 영웅 이하', () => {
  const s = newGame(1);
  expect(s.rivals.length).toBe(5);
  expect(s.rivals.map((l) => l.tier)).toEqual([1, 2, 3, 4, 5]);
  for (const l of s.rivals) {
    expect(l.athletes.length).toBe(4);
    expect(l.ace.aceName.length).toBeGreaterThan(0);
    for (const a of [...l.athletes, l.ace]) expect(a.characterId).toBeUndefined();
    for (const a of l.athletes) expect(a.grade).toBeLessThanOrEqual(3);
  }
  expect(s.rivals.map((l) => l.ace.grade)).toEqual([2, 3, 3, 4, 5]);
});

test('rivalTurn 한 번이면 라이벌 선수 능력 합이 오름', () => {
  const s = newGame(2);
  const before = s.rivals.flatMap((l) => l.athletes).reduce((x, a) => x + total(a.career.stats), 0);
  rivalTurn(s);
  const after = s.rivals.flatMap((l) => l.athletes).reduce((x, a) => x + total(a.career.stats), 0);
  expect(after).toBeGreaterThan(before);
});

test('rivalEntrants: 출전 조건 미달은 안 나옴, 곳마다 최대 2명, 도전전에는 에이스', () => {
  const s = newGame(3);
  const g1 = RACES.find((r) => r.tier === 'G1')!;
  for (const e of rivalEntrants(s, g1)) {
    const a = s.rivals.flatMap((l) => [...l.athletes, l.ace]).find((x) => x.id === e.id)!;
    expect(total(a.career.stats)).toBeGreaterThanOrEqual(g1.minTotal);
  }
  const open = RACES.find((r) => r.tier === 'open')!;
  const es = rivalEntrants(s, open);
  for (const l of s.rivals) expect(es.filter((e) => e.owner === l.id).length).toBeLessThanOrEqual(2);
  const ch = RACES.find((r) => r.rivalChallenge)!;
  for (const l of s.rivals) l.ace.career.stats = { speed: 900, stamina: 900, power: 900, guts: 900, wits: 900 };
  const ids = rivalEntrants(s, ch).map((e) => e.id);
  for (const l of s.rivals) expect(ids).toContain(l.ace.id);
});

test('rivalSeasonEnd: 커리어 끝난 선수가 새 선수로, 나머지는 시즌 +1', () => {
  const s = newGame(4);
  const lab = s.rivals[0];
  const old = lab.athletes[0], keep = lab.athletes[1];
  old.career.season = old.career.length;
  keep.career.season = 1; keep.career.length = 8;
  rivalSeasonEnd(s);
  expect(lab.athletes.map((a) => a.id)).not.toContain(old.id);
  expect(lab.athletes.length).toBe(4);
  expect(keep.career.season).toBe(2);
});

test('라이벌 컨디션이 최고로만 쏠리지 않음 (2시즌 뒤 평균 3 미만)', () => {
  const s = newGame(5);
  for (let t = 0; t < 48; t++) { s.turn = (t % 24) + 1; rivalTurn(s); }
  const all = s.rivals.flatMap((l) => [...l.athletes, l.ace]);
  expect(all.reduce((x, a) => x + a.career.condition, 0) / all.length).toBeLessThan(3);
});

test('이번 턴에 다친 라이벌은 부상 2턴이 그대로', () => {
  const s = newGame(6);
  const a = s.rivals[0].athletes[0];
  // 체력 40 이면 훈련하고 실패 확률 15%
  for (let seed = 1; seed < 300; seed++) { s.rng.s = seed; a.career.hp = 40; a.career.injured = 0; rivalTurn(s); if (a.career.injured) break; }
  expect(a.career.injured).toBe(2);
});

test('라이벌 시작 능력은 상한의 60% 를 넘지 않음', async () => {
  const { statCap } = await import('./career');
  const s = newGame(8);
  for (const a of s.rivals.flatMap((l) => [...l.athletes, l.ace])) expect(a.career.stats.speed).toBeLessThanOrEqual(statCap(a, 0) * 0.6 + 1e-6);
});
