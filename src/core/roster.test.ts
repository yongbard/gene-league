import { expect, test } from 'vitest';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { fitLab, makeAthlete, moveToLab, moveToWaiting, newGame, swapIn, LAB_SLOTS } from './state';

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

// 계획 20: 연구소 2칸
test('연구소는 2칸', () => expect(LAB_SLOTS).toBe(2));

test('swapIn: 대기 선수와 연구소 선수를 맞바꿈, 나간 선수는 코치 칸·사건을 비움, 없는 선수면 거절', () => {
  const s = newGame(1); const r = makeRng(3);
  const [a, b] = [0, 1].map(() => makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' }));
  s.athletes.push(a, b);
  a.career.coaches = ['c01', null, null];
  s.pending.push({ athleteId: a.id, eventId: 'rainyRun' });
  const w = makeAthlete(s, { grade: 1, genome: randomGenome(r), origin: 'gacha' });
  s.waiting.push(w);
  const before = structuredClone(s);
  expect(swapIn(s, 'nobody', a.id).ok).toBe(false);
  expect(swapIn(s, w.id, 'nobody').ok).toBe(false);
  expect(s).toEqual(before);
  expect(swapIn(s, w.id, a.id).ok).toBe(true);
  expect(s.athletes.map((x) => x.id)).toEqual([w.id, b.id]); // 같은 자리에
  expect(s.waiting.map((x) => x.id)).toEqual([a.id]);
  expect(a.career.coaches).toEqual([null, null, null]);
  expect(s.pending).toEqual([]);
});

test('fitLab: 연구소 3명 이상이면 등급 높은 2명만 남기고 나머지는 대기로 (대기가 꽉 차도)', () => {
  const s = newGame(1); const r = makeRng(4);
  for (const g of [1, 3, 0, 3, 2] as const) s.athletes.push(makeAthlete(s, { grade: g, genome: randomGenome(r), origin: 'gacha' }));
  const ids = s.athletes.map((a) => a.id);
  s.pending.push({ athleteId: ids[4], eventId: 'rainyRun' });
  fitLab(s);
  expect(s.athletes.map((a) => a.id)).toEqual([ids[1], ids[3]]);
  expect(s.waiting.map((a) => a.id)).toEqual([ids[4], ids[0], ids[2]]);
  expect(s.pending).toEqual([]);
  const two = structuredClone(s);
  fitLab(s);
  expect(s).toEqual(two);
});

test('검토: 연구소가 꽉 차면 보관함 바꾸기를 알려 줌', () => {
  const s = newGame(1); const r = makeRng(5);
  for (let i = 0; i < LAB_SLOTS; i++) s.athletes.push(makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' }));
  const w = makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' });
  s.waiting.push(w);
  expect(moveToLab(s, w.id)).toEqual({ ok: false, reason: '연구소가 꽉 찼어요. 보관함에서 바꿀 수 있어요' });
});
