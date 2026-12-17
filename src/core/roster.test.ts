import { expect, test } from 'vitest';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, moveToLab, moveToWaiting, newGame, LAB_SLOTS } from './state';

test('대기 명단 → 연구소: 칸이 있으면 옮기고, 꽉 차면 거절', () => {
  const s = newGame(1); const r = makeRng(1);
  for (let i = 0; i < LAB_SLOTS; i++) s.athletes.push(makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' }));
  const w = makeAthlete(s, { grade: 1, genome: randomGenome(r), origin: 'gacha' });
  s.waiting.push(w);
  const before = structuredClone(s);
  expect(moveToLab(s, w.id).ok).toBe(false);
  expect(s).toEqual(before);
  expect(moveToWaiting(s, s.athletes[0].id).ok).toBe(true);
  expect(moveToLab(s, w.id).ok).toBe(true);
  expect(s.athletes.map((a) => a.id)).toContain(w.id);
});

test('연구소 → 대기 명단: 코치 칸을 비우고 사건도 지움, 대기 명단이 꽉 차면 거절', () => {
  const s = newGame(1); const r = makeRng(2);
  const a = makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' });
  a.career.coaches = ['c01', null, null];
  s.athletes.push(a);
  s.pending.push({ athleteId: a.id, eventId: 'rainyRun' });
  expect(moveToWaiting(s, a.id).ok).toBe(true);
  expect(a.career.coaches).toEqual([null, null, null]);
  expect(s.pending).toEqual([]);
  expect(moveToWaiting(s, 'nobody').ok).toBe(false);
});
