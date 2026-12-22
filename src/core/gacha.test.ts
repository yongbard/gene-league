import { expect, test } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { buy, dailyPickups, dayNumber, pull, type Banner } from './gacha';
import { express, randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';

const ATH: Banner = { kind: 'athlete', pickupIds: ['serin'] };
const COACH: Banner = { kind: 'coach', pickupIds: ['c30'] };

test('재화 부족 → 거절, 상태 그대로', () => {
  const s = newGame(1); s.gems = 999;
  const before = structuredClone(s);
  expect(pull(s, ATH, 10).ok).toBe(false);
  expect(s).toEqual(before);
});

test('대기 명단이 넘칠 10연차 → 거절, 상태 그대로', () => {
  const s = newGame(1);
  const r = makeRng(1);
  for (let i = 0; i < 26; i++) (i < 5 ? s.athletes : s.waiting).push(makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' }));
  const before = structuredClone(s);
  expect(pull(s, ATH, 10).ok).toBe(false);
  expect(s).toEqual(before);
  expect(pull(s, COACH, 10).ok).toBe(true); // 코치 뽑기는 자리가 필요 없음
});

test('픽업이 그 배너 종류가 아니면 거절', () => {
  const s = newGame(1);
  expect(pull(s, { kind: 'athlete', pickupIds: ['c01'] }, 1).ok).toBe(false);
  expect(pull(s, { kind: 'coach', pickupIds: ['serin'] }, 1).ok).toBe(false);
});

test('1회: 재화 100 빠지고, 낮은 등급이면 선수가 생김', () => {
  const s = newGame(2);
  const r = pull(s, ATH, 1);
  expect(r.ok).toBe(true);
  expect(s.gems).toBe(2900);
  if (r.ok && r.value[0].result === 'athlete') expect(s.athletes.map((a) => a.id)).toContain(r.value[0].athleteId);
});

test('10연차에 희귀 이상 1장 이상 (1000번)', () => {
  const s = newGame(3); s.gems = 1e9;
  for (let i = 0; i < 1000; i++) {
    const r = pull(s, ATH, 10);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.some((x) => x.grade >= 2)).toBe(true);
    s.athletes = []; s.waiting = [];
  }
});

test('200번째 뽑기는 픽업 확정, 게이지 0', () => {
  const s = newGame(4); s.gems = 1e9;
  let last;
  for (let i = 0; i < 200; i++) { const r = pull(s, ATH, 1); if (r.ok) last = r.value[0]; s.athletes = []; s.waiting = []; }
  expect(last).toMatchObject({ id: 'serin', pity: true, grade: 4 });
  expect(s.pity.athlete).toBe(0);
});

test('뽑은 고유 캐릭터 선수는 대표 성격이 드러남', () => {
  const s = newGame(5); s.gems = 1e9; s.pity.athlete = 199;
  const r = pull(s, ATH, 1);
  expect(r.ok && r.value[0].result).toBe('new');
  const a = s.athletes.find((x) => x.characterId === 'serin')!;
  expect(express(a.genome).personality).toBe('calm');
});

test('뽑기 분포가 표와 맞음 (코치 10만 번 1회씩, 일반 45% ± 0.5)', () => {
  const s = newGame(6); s.gems = 1e9;
  let n = 0;
  for (let i = 0; i < 100000; i++) { s.pity.coach = 0; const r = pull(s, COACH, 1); if (r.ok && r.value[0].grade === 0) n++; } // 천장은 빼고 표만 확인
  expect(n / 100000).toBeGreaterThan(0.445);
  expect(n / 100000).toBeLessThan(0.455);
});

test('한 등급 캐릭터를 모두 4돌로 만든 뒤 뽑으면 코인 (선수 안 생김)', () => {
  const s = newGame(7); s.gems = 1e9;
  for (const c of CHARACTERS.filter((x) => x.grade === 4)) s.charBreak[c.id] = 4;
  s.pity.athlete = 199;
  const r = pull(s, ATH, 1);
  expect(r.ok && r.value[0].result).toBe('coins');
  expect(s.coins).toBe(20);
  expect(s.athletes.length).toBe(0);
});

test('상점: 코인 부족 거절, 초월 이상은 팔지 않음, 사면 결과대로', () => {
  const s = newGame(8);
  expect(buy(s, 'char', 'serin').ok).toBe(false); // 코인 0
  s.coins = 1e6;
  const top = CHARACTERS.find((c) => c.grade >= 7)!;
  expect(buy(s, 'char', top.id).ok).toBe(false);
  expect(buy(s, 'char', 'serin')).toEqual({ ok: true, value: 'new' });
  expect(s.coins).toBe(1e6 - 200);
  expect(s.athletes.some((a) => a.characterId === 'serin')).toBe(true);
  expect(buy(s, 'char', 'serin')).toEqual({ ok: true, value: 'break' });
  expect(buy(s, 'coach', COACHES[0].id)).toEqual({ ok: true, value: 'new' });
  s.charBreak.serin = 4;
  const before = structuredClone(s);
  expect(buy(s, 'char', 'serin').ok).toBe(false); // 다 돌파한 것을 사면 코인만 날림
  expect(s).toEqual(before);
});

test('픽업은 유니크 이상만 (낮은 등급 코치 픽업 거절)', () => {
  const s = newGame(9);
  expect(pull(s, { kind: 'coach', pickupIds: ['c01'] }, 10).ok).toBe(false);
});

test('10연차 도중 천장: 게이지 190 이면 10번째, 195 면 5번째가 픽업, 이어서 계속 셈', () => {
  const s = newGame(10); s.gems = 1e9;
  s.pity.athlete = 190;
  let r = pull(s, ATH, 10);
  expect(r.ok && r.value.map((x) => x.pity)).toEqual([false, false, false, false, false, false, false, false, false, true]);
  expect(r.ok && r.value[9].id).toBe('serin');
  expect(s.pity.athlete).toBe(0);
  s.athletes = []; s.waiting = []; s.pity.athlete = 195;
  r = pull(s, ATH, 10);
  expect(r.ok && r.value.findIndex((x) => x.pity)).toBe(4);
  expect(s.pity.athlete).toBe(5);
});

test('오늘의 픽업 3명 (12-22 사용자): 유니크·전설·신화 한 명씩, 등급마다 하루에 한 번 바뀌고 다 돌면 처음으로', () => {
  const day = dayNumber(new Date(2026, 11, 21, 12));
  const grade = (id: string) => [...CHARACTERS, ...COACHES].find((x) => x.id === id)!.grade;
  for (const kind of ['athlete', 'coach'] as const) {
    for (let d = 0; d < 30; d++) expect(dailyPickups(kind, day + d).map(grade)).toEqual([4, 5, 6]);
  }
  expect(dailyPickups('athlete', day)).toEqual(dailyPickups('athlete', day));
  const n = CHARACTERS.filter((c) => c.grade === 4).length;
  expect(dailyPickups('athlete', day + 1)[0]).not.toBe(dailyPickups('athlete', day)[0]);
  expect(dailyPickups('athlete', day + n)[0]).toBe(dailyPickups('athlete', day)[0]);
});

test('픽업 3명이면 나온 등급의 픽업이 30% 남짓 (선수 전설, 12-22 사용자: 조금만 확률 업)', () => {
  const s = newGame(11); s.gems = 1e9;
  const ids = dailyPickups('athlete', 0);
  let same = 0, hit = 0;
  for (let i = 0; i < 3000; i++) {
    s.athletes = []; s.waiting = []; s.charBreak = {}; s.pity.athlete = 0;
    const r = pull(s, { kind: 'athlete', pickupIds: ids }, 10);
    for (const it of r.ok ? r.value : []) if (it.grade === 5) { same++; if (it.id === ids[1]) hit++; }
  }
  expect(same).toBeGreaterThan(150); // 전설 0.8% x 3만 번
  expect(hit / same).toBeGreaterThan(0.18);
  expect(hit / same).toBeLessThan(0.45);
}, 30000); // 3만 번 뽑기라 전체 시험과 같이 돌면 5초를 넘기기도 함

test('픽업 3명일 때 천장은 셋 중 하나', () => {
  const s = newGame(12); s.gems = 1e9;
  const ids = dailyPickups('athlete', 0);
  const got = new Set<string>();
  for (let i = 0; i < 40; i++) {
    s.athletes = []; s.waiting = []; s.pity.athlete = 199;
    const r = pull(s, { kind: 'athlete', pickupIds: ids }, 1);
    expect(r.ok && r.value[0].pity).toBe(true);
    if (r.ok) got.add(r.value[0].id!);
  }
  expect([...got].every((id) => ids.includes(id))).toBe(true);
  expect(got.size).toBe(3);
});

test('픽업 중 하나라도 뽑기 대상이 아니면 거절', () => {
  const s = newGame(13); s.gems = 1e9;
  expect(pull(s, { kind: 'athlete', pickupIds: ['serin', 'c01'] }, 1).ok).toBe(false);
  expect(pull(s, { kind: 'athlete', pickupIds: [] }, 1).ok).toBe(false);
});

test('날 번호: 그 기기의 0시에 바뀜', () => {
  expect(dayNumber(new Date(2026, 11, 21, 23, 59))).not.toBe(dayNumber(new Date(2026, 11, 22, 0, 1)));
  expect(dayNumber(new Date(2026, 11, 21, 1))).toBe(dayNumber(new Date(2026, 11, 21, 23)));
});

test('오늘 픽업 배너로 뽑기가 됨', () => {
  const s = newGame(3);
  s.gems = 1100;
  const day = dayNumber(new Date());
  expect(pull(s, { kind: 'athlete', pickupIds: dailyPickups('athlete', day) }, 10).ok).toBe(true);
  expect(pull(s, { kind: 'coach', pickupIds: dailyPickups('coach', day) }, 1).ok).toBe(true);
});

test('픽업과 같은 등급이 나오면 30% 는 픽업, 나머지 70% 는 그 등급에서 고르게 (코치 유니크 3명이면 0.3 + 0.7/3)', () => {
  const s = newGame(8); s.gems = 1e9;
  const b: Banner = { kind: 'coach', pickupIds: ['c26'] }; // 유니크 코치 3명 중 하나
  let same = 0, hit = 0;
  for (let i = 0; i < 400000; i++) {
    s.pity.coach = 0;
    const r = pull(s, b, 1);
    if (r.ok && r.value[0].grade === 4) { same++; if (r.value[0].id === 'c26') hit++; }
  }
  expect(hit / same).toBeGreaterThan(0.51);
  expect(hit / same).toBeLessThan(0.56);
});
