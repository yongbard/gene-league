import { expect, test } from 'vitest';
import { pull } from './gacha';
import { rand } from './rng';
import { BROKEN_KEY, SAVE_KEY, exportSave, importSave, load, save, type Store } from './save';
import { makeAthlete, newGame } from './state';
import { baseGenome } from './testGenomes';

function memStore(): Store & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

test('저장 → 불러오기 하면 같은 상태, 같은 다음 난수', () => {
  const st = memStore(), s = newGame(1);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  expect(save(st, s)).toBe(true);
  const l = load(st)!;
  expect(l).toEqual(s);
  expect(rand(l.rng)).toBe(rand(s.rng));
});

test('저장이 없으면 null', () => {
  expect(load(memStore())).toBeNull();
});

test('깨진 JSON → null, 원문은 BROKEN_KEY 에', () => {
  const st = memStore();
  st.data[SAVE_KEY] = '{not json';
  expect(load(st)).toBeNull();
  expect(st.data[BROKEN_KEY]).toBe('{not json');
});

test('version 2 나 필드가 빠진 저장 → null', () => {
  const st = memStore();
  st.data[SAVE_KEY] = JSON.stringify({ ...newGame(1), version: 2 });
  expect(load(st)).toBeNull();
  const { genes: _, ...noGenes } = newGame(1);
  st.data[SAVE_KEY] = JSON.stringify(noGenes);
  expect(load(st)).toBeNull();
  st.data[SAVE_KEY] = JSON.stringify({ ...newGame(1), rng: { s: 'x' } });
  expect(load(st)).toBeNull();
});

test('저장소가 예외를 던져도 멈추지 않음', () => {
  const bad: Store = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); } };
  expect(save(bad, newGame(1))).toBe(false);
  expect(load(bad)).toBeNull();
});

test('exportSave → importSave 왕복, 아무 글이나 넣으면 null', () => {
  const s = newGame(3);
  pull(s, { kind: 'coach', pickupIds: ['c30'] }, 10);
  expect(importSave(exportSave(s))).toEqual(s);
  expect(importSave('hello')).toBeNull();
  expect(importSave('')).toBeNull();
});

test('범위 밖 천장 단계, 객체 아닌 선수, 자리가 빠진 유전체 → null (나중에 멈추지 않게)', () => {
  const st = memStore();
  const s = newGame(1);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  st.data[SAVE_KEY] = JSON.stringify({ ...s, pity: { ...s.pity, birthStep: 6 } });
  expect(load(st)).toBeNull();
  st.data[SAVE_KEY] = JSON.stringify({ ...s, athletes: [42] });
  expect(load(st)).toBeNull();
  const broken = structuredClone(s);
  delete (broken.athletes[0].genome as Record<string, unknown>).wing;
  st.data[SAVE_KEY] = JSON.stringify(broken);
  expect(load(st)).toBeNull();
  st.data[SAVE_KEY] = JSON.stringify(s);
  expect(load(st)).toEqual(s);
});

test('커리어가 빠진 선수, 시즌·턴이 없는 저장 → null', () => {
  const st = memStore();
  const s = newGame(1);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  const noCareer = structuredClone(s) as unknown as { athletes: Record<string, unknown>[] };
  delete noCareer.athletes[0].career;
  st.data[SAVE_KEY] = JSON.stringify(noCareer);
  expect(load(st)).toBeNull();
  const { season: _, ...noSeason } = s;
  st.data[SAVE_KEY] = JSON.stringify(noSeason);
  expect(load(st)).toBeNull();
});

test('기술 목록이 없는 유전자 → null', () => {
  const st = memStore();
  const s = newGame(1);
  s.genes.push({ id: 'g1', grade: 0, genome: structuredClone(s.athletes[0]?.genome ?? (pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 1), s.athletes[0].genome)), usesLeft: 3, source: 'retired', skills: [] });
  st.data[SAVE_KEY] = JSON.stringify(s);
  expect(load(st)).not.toBeNull();
  const bad = structuredClone(s) as unknown as { genes: Record<string, unknown>[] };
  delete bad.genes[0].skills;
  st.data[SAVE_KEY] = JSON.stringify(bad);
  expect(load(st)).toBeNull();
});

test('붙여 넣은 저장의 이상한 값(글자 끼워 넣기·범위 밖) → null', () => {
  const s = newGame(1);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  s.retiredCoaches.push({ id: 'rc1', grade: 0, athleteId: 'x', focus: 'speed' });
  s.genes.push({ id: 'g1', grade: 0, genome: structuredClone(s.athletes[0].genome), usesLeft: 3, source: 'retired', skills: [] });
  s.charBreak.serin = 0; s.coachBreak.c01 = 1;
  expect(importSave(exportSave(s))).not.toBeNull();
  const bad: ((x: any) => void)[] = [
    (x) => { x.athletes[0].career.target = { tier: '<img src=x onerror=alert(1)>', place: 1, met: false }; },
    (x) => { x.retiredCoaches[0].focus = '<img>'; },
    (x) => { x.coachBreak.c01 = '<img>'; },
    (x) => { x.charBreak.serin = 9; },
    (x) => { x.genes[0].usesLeft = '<img>'; },
    (x) => { x.athletes[0].career.coaches = [5, null, null]; },
    (x) => { x.pending = [{ athleteId: x.athletes[0].id, eventId: 'nope' }]; },
    (x) => { x.pending = [{ athleteId: 'ghost', eventId: 'rainyRun' }]; },
    (x) => { x.turn = 25; },
    (x) => { x.athletes[0].grade = 10; },
    (x) => { x.genes[0].source = '<img>'; },
  ];
  for (const f of bad) {
    const x = structuredClone(s);
    f(x);
    expect(importSave(exportSave(x))).toBeNull();
  }
});

test('옛 목표 모양(tier), 리그 범위 밖, 점수표 없음 → null', () => {
  const s = newGame(1);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  expect(importSave(exportSave(s))).not.toBeNull();
  const bad: ((x: any) => void)[] = [
    (x) => { x.athletes[0].career.target = { tier: 'any', place: 5, met: false }; },
    (x) => { x.league = 5; },
    (x) => { delete x.standings; },
  ];
  for (const f of bad) { const x = structuredClone(s); f(x); expect(importSave(exportSave(x))).toBeNull(); }
});

test('가계도(kin): 옛 저장(없음)은 열리고, 이상한 가계도는 거절', () => {
  const s = newGame(1);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  expect(importSave(exportSave(s))).not.toBeNull();
  const node = (o: object = {}) => ({ id: 'a1', grade: 0, look: { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false }, ...o });
  const ok = structuredClone(s);
  ok.athletes[0].kin = [node({ parents: [node(), node({ sample: true })] }), node({ characterId: 'serin' })] as never;
  expect(importSave(exportSave(ok))).not.toBeNull();
  const bad: ((x: any) => void)[] = [
    (x) => { x.athletes[0].kin = [node({ look: { ...node().look, hairStyle: '<img src=x>' } }), node()]; },
    (x) => { x.athletes[0].kin = [node({ characterId: 'nobody' }), node()]; },
    (x) => { x.athletes[0].kin = [node({ parents: [node({ parents: [node(), node()] }), node()] }), node()]; },
    (x) => { x.athletes[0].kin = [node()]; },
    (x) => { x.athletes[0].kin = [node({ id: '<b>' }), node()]; },
  ];
  for (const f of bad) {
    const x = structuredClone(s);
    f(x);
    expect(importSave(exportSave(x))).toBeNull();
  }
});


test('신발(계획 10): 아는 신발이면 열리고, 모르는 신발 이름이면 null', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 0, genome: baseGenome(), origin: 'gacha' });
  s.athletes.push(a);
  a.gear = 'spikes';
  expect(importSave(exportSave(s))).toEqual(s);
  (a as { gear: string }).gear = '<img src=x>';
  expect(importSave(exportSave(s))).toBeNull();
});

test('거래(계획 12): 산 제안 목록은 글자 모양까지 확인', () => {
  const s = newGame(1);
  s.marketBought = ['m1-1-0'];
  expect(importSave(exportSave(s))).toEqual(s);
  s.marketBought = ['<b>'];
  expect(importSave(exportSave(s))).toBeNull();
});

test('계획 20: 연구소에 5명 있던 예전 저장은 불러올 때 등급 높은 2명만 연구소에', () => {
  const st = memStore(), s = newGame(1);
  for (const g of [0, 4, 1, 3, 2] as const) s.athletes.push(makeAthlete(s, { grade: g, genome: baseGenome(), origin: 'gacha' }));
  st.data[SAVE_KEY] = JSON.stringify(s);
  const l = load(st)!;
  expect(l.athletes.map((a) => a.grade)).toEqual([4, 3]);
  expect(l.waiting).toHaveLength(3);
});

test('계획 20: 훈련 칸 코치(board)는 모양이 맞으면 그대로, 이상하면 그 칸만 버리고 열림', () => {
  const st = memStore(), s = newGame(1);
  s.board = { season: 1, turn: 1, spots: { speed: ['c01'] } };
  st.data[SAVE_KEY] = JSON.stringify(s);
  expect(load(st)!.board).toEqual(s.board);
  for (const bad of [{ season: 'x', turn: 1, spots: {} }, { season: 1, turn: 1, spots: { jump: ['c01'] } }, { season: 1, turn: 1, spots: { speed: [1] } }, { season: 1, turn: 1, spots: { speed: Array(40).fill('c01') } }]) {
    st.data[SAVE_KEY] = JSON.stringify({ ...s, board: bad });
    const l = load(st);
    expect(l).not.toBeNull();
    expect(l!.board).toBeUndefined();
  }
});

test('계획 21: 진행 중인 경기(raceLive)는 모양이 맞으면 그대로, 이상하면 그 칸만 버림', () => {
  const st = memStore(), s = newGame(1);
  s.raceLive = { season: 1, turn: 3, strategies: { a1: 'closer' } };
  st.data[SAVE_KEY] = JSON.stringify(s);
  expect(load(st)!.raceLive).toEqual(s.raceLive);
  for (const bad of [{ season: 1, turn: 3, strategies: { a1: 'fly' } }, { season: 1, turn: 99, strategies: {} }, 'x']) {
    st.data[SAVE_KEY] = JSON.stringify({ ...s, raceLive: bad });
    expect(load(st)!.raceLive).toBeUndefined();
  }
});

test('계획 23: 물려줄 것·발견 기록은 아는 것만, 모르는 것은 그 칸만 버리고 열림', () => {
  const st = memStore(), s = newGame(1);
  const a = makeAthlete(s, { grade: 0, genome: baseGenome(), origin: 'gacha' });
  a.legacy = ['grow:speed', 'champ'];
  s.athletes.push(a);
  s.genes.push({ id: 'g1', grade: 0, genome: baseGenome(), usesLeft: 1, source: 'retired', skills: [], legacy: ['iron'] });
  s.found = [];
  st.data[SAVE_KEY] = JSON.stringify(s);
  const l = load(st)!;
  expect(l.athletes[0].legacy).toEqual(['grow:speed', 'champ']);
  expect(l.genes[0].legacy).toEqual(['iron']);
  const bad = JSON.parse(JSON.stringify(s));
  bad.athletes[0].legacy = ['<img>'];
  bad.genes[0].legacy = 'champ';
  bad.found = ['nope', 1];
  st.data[SAVE_KEY] = JSON.stringify(bad);
  const b = load(st)!;
  expect(b.athletes[0].legacy).toBeUndefined();
  expect(b.genes[0].legacy).toBeUndefined();
  expect(b.found).toBeUndefined();
});

test('계획 24: 숙적 전적·명예의 전당은 모양이 맞으면 그대로, 아니면 그 칸만 버림', () => {
  const st = memStore(), s = newGame(1);
  s.nemesis = { w: 2, l: 3 };
  s.hall = [{ id: 'a1', grade: 2, wins: 3, races: 10, seasons: 4, season: 5, look: { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false } }];
  st.data[SAVE_KEY] = JSON.stringify(s);
  const l = load(st)!;
  expect(l.nemesis).toEqual({ w: 2, l: 3 });
  expect(l.hall).toHaveLength(1);
  st.data[SAVE_KEY] = JSON.stringify({ ...s, nemesis: { w: -1, l: 'x' }, hall: [{ id: '<b>', wins: 'x' }] });
  const b = load(st)!;
  expect(b.nemesis).toBeUndefined();
  expect(b.hall).toBeUndefined();
});
