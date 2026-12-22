import { expect, test } from 'vitest';
import type { RaceDef } from '../data/races';
import type { AptLetter } from './genome';
import type { Entrant } from './race';
import { makeRng } from './rng';
import { COURSE_SHAPES } from '../data/courses';
import { curveAt, simulateRace, type Replay } from './sim';

const RACE: RaceDef = { id: 't', name: '시험', turn: 3, event: 'run', distance: 'mile', kind: 'league', league: 0 };
const allB = Object.fromEntries(['run', 'swim', 'fly', 'hurdle', 'short', 'mile', 'middle', 'long', 'front', 'stalker', 'mid', 'closer'].map((k) => [k, 'B' as AptLetter]));
const STAT = (n: number) => ({ speed: n, stamina: n, power: n, guts: n, wits: n });

function ent(id: string, over: Partial<Entrant> = {}): Entrant {
  return {
    id, owner: 'me', stats: STAT(300), aptitude: { ...allB }, condition: 2, raceMult: 1, extraMult: 1, grade: 0,
    strategy: 'stalker', personality: 'social', traits: [], skills: [],
    look: { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false }, ...over,
  };
}
const field = (n: number) => Array.from({ length: n }, (_, i) => ent(`e${i}`));

// 시각 t 의 위치 (프레임 사이 직선 보간)
function posAt(rp: Replay, i: number, t: number): number {
  const k = Math.min(rp.x.length - 2, Math.floor(t / rp.step)), f = t / rp.step - k;
  return rp.x[k][i] + (rp.x[k + 1][i] - rp.x[k][i]) * f;
}

test('같은 씨앗이면 같은 경기', () => {
  const a = simulateRace(makeRng(7), RACE, field(6)), b = simulateRace(makeRng(7), RACE, field(6));
  expect(a).toEqual(b);
});

test('모두 결승: 결승 시각 유한, 마지막 프레임은 결승선 넘어, 순위는 결승 시각 순', () => {
  const { order, replay } = simulateRace(makeRng(3), RACE, field(6));
  expect(replay.length).toBe(1600);
  expect(replay.finish.every(Number.isFinite)).toBe(true);
  for (const x of replay.x[replay.x.length - 1]) expect(x).toBeGreaterThanOrEqual(1600);
  const byTime = [...replay.ids].sort((p, q) => replay.finish[replay.ids.indexOf(p)] - replay.finish[replay.ids.indexOf(q)]);
  expect(order).toEqual(byTime);
  expect(replay.x[0].every((x) => x === 0)).toBe(true);
});

test('능력 0 인 선수 혼자: 600초 안에 결승, 사진 판정 없음', () => {
  const { order, replay } = simulateRace(makeRng(1), { ...RACE, distance: 'long' }, [ent('z', { stats: STAT(0), condition: 0 })]);
  expect(order).toEqual(['z']);
  expect(replay.finish[0]).toBeLessThan(600);
  expect(replay.photo).toBe(false);
});

test('막판 스퍼트는 막판(p >= 0.85)에 기록, 수동 기술은 기록 안 함', () => {
  let fired = 0;
  for (let s = 0; s < 60; s++) {
    const { replay } = simulateRace(makeRng(s), RACE, [ent('a', { skills: ['lastSpurt', 'trackRun'] }), ent('b')]);
    for (const k of replay.skills) {
      expect(k.skillId).not.toBe('trackRun');
      if (k.skillId === 'lastSpurt') { fired++; expect(posAt(replay, k.i, k.t) / replay.length).toBeGreaterThanOrEqual(0.84); }
    }
  }
  expect(fired).toBeGreaterThan(10);
});

test('고유 기술: 200경기 중 170 이상 발동, 위치 0.7 ~ 0.9', () => {
  let fired = 0;
  const r = makeRng(11);
  for (let s = 0; s < 200; s++) {
    const { replay } = simulateRace(r, RACE, [ent('u', { skills: ['u:serin'] }), ent('b'), ent('c')]);
    const k = replay.skills.find((x) => x.skillId === 'u:serin');
    if (!k) continue;
    fired++;
    const p = posAt(replay, k.i, k.t) / replay.length;
    expect(p).toBeGreaterThan(0.69);
    expect(p).toBeLessThan(0.91);
  }
  expect(fired).toBeGreaterThanOrEqual(170);
});

test('사진 판정은 1·2등 결승 차가 0.05초 아래일 때만', () => {
  const r = makeRng(5);
  let photos = 0;
  for (let s = 0; s < 300; s++) {
    const { replay } = simulateRace(r, RACE, field(6));
    const f = [...replay.finish].sort((a, b) => a - b);
    expect(replay.photo).toBe(f[1] - f[0] < 0.05);
    if (replay.photo) photos++;
  }
  expect(photos).toBeGreaterThan(0);
});

test('지구력은 장거리에서 더 중요함', () => {
  const winRate = (distance: RaceDef['distance']) => {
    const r = makeRng(21);
    let w = 0;
    for (let s = 0; s < 300; s++) {
      const { order } = simulateRace(r, { ...RACE, distance }, [
        ent('st', { stats: { ...STAT(300), stamina: 450 } }), ent('sp', { stats: { ...STAT(300), speed: 330 } })]);
      if (order[0] === 'st') w++;
    }
    return w;
  };
  expect(winRate('long')).toBeGreaterThan(winRate('short'));
});

test('평균 선수(선행형)가 남기는 체력: 마일 0.3, 장거리 0 근처', () => {
  const left = (distance: RaceDef['distance']) => simulateRace(makeRng(2), { ...RACE, distance }, field(6)).hpLeft;
  for (const h of left('mile')) expect(Math.abs(h - 0.3)).toBeLessThan(0.12);
  for (const h of left('long')) expect(Math.abs(h)).toBeLessThan(0.12);
});

// ---------- 보정 (12-17 사용자 결정: 능력 10% 가 너무 유리하면 안 되고, 작전·성격 맞춤과 판 읽기가 이기게) ----------
type Over = Partial<Entrant>;
function wins(seed: number, n: number, race: RaceDef, make: () => Entrant[], who: (id: string) => boolean): number {
  const r = makeRng(seed);
  let w = 0;
  for (let s = 0; s < n; s++) if (who(simulateRace(r, race, make()).order[0])) w++;
  const rate = w / n;
  if (process.env.SIMLOG) console.log(`${race.distance} ${rate.toFixed(3)}`);
  return rate;
}
const MILE = RACE, MIDDLE: RaceDef = { ...RACE, distance: 'middle' };
const plain = (id: string, over: Over = {}) => ent(id, { strategy: 'mid', personality: 'diligent', ...over }); // 마일 중단형 노력파 B = 맞춤 0
const six = (star: Over) => () => [plain('star', star), ...Array.from({ length: 5 }, (_, i) => plain(`o${i}`))];

test('보정: 능력 x1.1 인 1명은 6명 중 30 ~ 45% 우승', () => {
  const w = wins(101, 400, MILE, six({ stats: STAT(330) }), (id) => id === 'star');
  expect(w).toBeGreaterThanOrEqual(0.3);
  expect(w).toBeLessThanOrEqual(0.45);
});

test('보정: 능력 같고 맞춤 +3 인 1명은 6명 중 35 ~ 55% 우승', () => {
  const w = wins(102, 400, MILE, six({ strategy: 'front', personality: 'competitive', aptitude: { ...allB, front: 'A' } }), (id) => id === 'star');
  expect(w).toBeGreaterThanOrEqual(0.35);
  expect(w).toBeLessThanOrEqual(0.55);
});

test('보정: 맞춤 +2 가 능력 x1.1·맞춤 -1 을 55% 이상 이김 (중거리 둘)', () => {
  const w = wins(103, 400, MIDDLE, () => [
    ent('fit', { strategy: 'closer', personality: 'calm' }),
    ent('strong', { strategy: 'front', personality: 'calm', stats: STAT(330) })], (id) => id === 'fit');
  expect(w).toBeGreaterThanOrEqual(0.55);
});

test('보정: 선두형이 몰리면 추입형이 더 자주 이김 (선두 다툼)', () => {
  const p = (id: string, strategy: Entrant['strategy']) => plain(id, { strategy });
  const war = wins(104, 400, MILE, () => [p('f1', 'front'), p('f2', 'front'), p('f3', 'front'), p('f4', 'front'), p('c1', 'closer'), p('c2', 'closer')], (id) => id[0] === 'c');
  const calm = wins(104, 400, MILE, () => [p('f1', 'front'), p('s1', 'stalker'), p('s2', 'stalker'), p('s3', 'stalker'), p('c1', 'closer'), p('c2', 'closer')], (id) => id[0] === 'c');
  expect(war).toBeGreaterThan(calm);
});

test('보정: 중단·추입이 몰리면 선두형이 더 자주 이김 (혼잡)', () => {
  const p = (id: string, strategy: Entrant['strategy']) => plain(id, { strategy });
  const jam = wins(105, 400, MILE, () => [p('F', 'front'), p('m1', 'mid'), p('m2', 'mid'), p('m3', 'mid'), p('c1', 'closer'), p('c2', 'closer')], (id) => id === 'F');
  const open = wins(105, 400, MILE, () => [p('F', 'front'), ...['s1', 's2', 's3', 's4', 's5'].map((x) => p(x, 'stalker'))], (id) => id === 'F');
  expect(jam).toBeGreaterThan(open);
});

test('보정: 판 읽기 — 상대 작전이 다르면 가장 좋은 내 작전도 다름 (중거리: 선행·중단·추입 모두 거리 맞춤 +1)', () => {
  const opp = (strats: Entrant['strategy'][]) => strats.map((k, i) => ent(`o${i}`, { strategy: k, personality: 'stubborn' }));
  const best = (strats: Entrant['strategy'][]) => {
    const rates = (['front', 'stalker', 'mid', 'closer'] as const).map((k) =>
      [k, wins(106, 400, MIDDLE, () => [ent('me', { strategy: k, personality: 'stubborn' }), ...opp(strats)], (id) => id === 'me')] as const);
    return [...rates].sort((a, b) => b[1] - a[1])[0][0];
  };
  const frontPack = best(['front', 'front', 'front', 'front', 'front']);
  const backPack = best(['mid', 'mid', 'mid', 'closer', 'closer']);
  const mixed = best(['front', 'stalker', 'mid', 'closer', 'stalker']);
  if (process.env.SIMLOG) console.log(frontPack, backPack, mixed);
  expect(frontPack).not.toBe('front');
  expect(['front', 'stalker']).toContain(backPack);
  expect(new Set([frontPack, backPack, mixed]).size).toBeGreaterThanOrEqual(2);
}, 30000);

test('보정: 작전마다 우승 15 ~ 40%, 거리마다 10% 이상', () => {
  const allA = Object.fromEntries(Object.keys(allB).map((k) => [k, 'A' as AptLetter]));
  const total: Record<string, number> = { front: 0, stalker: 0, mid: 0, closer: 0 };
  for (const distance of ['short', 'mile', 'middle', 'long'] as const) {
    const r = makeRng(107);
    const w: Record<string, number> = { front: 0, stalker: 0, mid: 0, closer: 0 };
    for (let s = 0; s < 200; s++) {
      const es = (['front', 'stalker', 'mid', 'closer'] as const).map((k) => ent(k, { strategy: k, personality: 'stubborn', aptitude: allA }));
      w[simulateRace(r, { ...RACE, distance }, es).order[0]]++;
    }
    if (process.env.SIMLOG) console.log(distance, w);
    for (const k of Object.keys(w)) { expect(w[k] / 200).toBeGreaterThanOrEqual(0.1); total[k] += w[k]; }
  }
  for (const k of Object.keys(total)) {
    expect(total[k] / 800).toBeGreaterThanOrEqual(0.15);
    expect(total[k] / 800).toBeLessThanOrEqual(0.4);
  }
});

test('보정: 종목 적성 S 가 C 를 70% 이상 이김', () => {
  const w = wins(108, 400, MILE, () => [ent('S', { aptitude: { ...allB, run: 'S' } }), ent('C', { aptitude: { ...allB, run: 'C' } })], (id) => id === 'S');
  expect(w).toBeGreaterThanOrEqual(0.7);
});

// ---------- 장애물 종목 (계획 6) ----------
const HURDLE: RaceDef = { ...RACE, event: 'hurdle' };

test('장애물이 아닌 경기는 결과가 그대로 (계획 6 전 고정값)', () => {
  const r = simulateRace(makeRng(5), RACE, [0, 1, 2, 3, 4, 5].map((i) => ent(`e${i}`, { stats: STAT(280 + i * 10) })));
  expect(r.order).toEqual(['e4', 'e5', 'e0', 'e2', 'e1', 'e3']);
  expect(r.replay.finish.map((x) => Math.round(x * 1000) / 1000)).toEqual([89.029, 89.517, 89.047, 90.023, 87.841, 87.965]);
  expect(r.replay.hits ?? []).toEqual([]);
});

test('장애물 경기: 걸림이 재생 기록에 남음', () => {
  const r = makeRng(11);
  let hits = 0;
  for (let k = 0; k < 20; k++) hits += simulateRace(r, HURDLE, field(6)).replay.hits!.length;
  expect(hits).toBeGreaterThan(20);
});

test('장애물 넘기 기술이 있으면 장애물 경기에서 더 빠름', () => {
  const r = makeRng(12);
  let gain = 0;
  for (let k = 0; k < 200; k++) {
    const f = simulateRace(r, HURDLE, [ent('a', { skills: ['hurdleJump'] }), ent('b')]).replay.finish;
    gain += f[1] - f[0];
  }
  expect(gain / 200).toBeGreaterThan(0.2);
});

test('보정(장애물): 능력 x1.1 인 1명은 6명 중 30 ~ 45% 우승', () => {
  const w = wins(104, 400, { ...HURDLE }, six({ stats: STAT(330) }), (id) => id === 'star');
  expect(w).toBeGreaterThanOrEqual(0.3);
  expect(w).toBeLessThanOrEqual(0.45);
});

test('장애물 적성 A 는 B 들 사이에서 평균(1/6)보다 자주 이김', () => {
  expect(wins(105, 400, HURDLE, six({ aptitude: { ...allB, hurdle: 'A' } }), (id) => id === 'star')).toBeGreaterThan(0.25);
});

// ---------- 혼합 코스 (계획 7): 달리기 → 수영 → 비행 ----------
const MIXED: RaceDef = { ...RACE, event: 'mixed' };

test('보정(혼합): 능력 x1.1 인 1명은 6명 중 30 ~ 45% 우승', () => {
  const w = wins(106, 400, MIXED, six({ stats: STAT(330) }), (id) => id === 'star');
  expect(w).toBeGreaterThanOrEqual(0.3);
  expect(w).toBeLessThanOrEqual(0.45);
});

test('혼합: 세 종목 A 가 달리기만 S(수영·비행 C)를 60% 이상 이김', () => {
  const w = wins(107, 400, MIXED, () => [ent('all', { aptitude: { ...allB, run: 'A', swim: 'A', fly: 'A' } }), ent('one', { aptitude: { ...allB, run: 'S', swim: 'C', fly: 'C' } })], (id) => id === 'all');
  expect(w).toBeGreaterThanOrEqual(0.6);
});

test('혼합: 수영 S 선수는 수영 구간(1/3 ~ 2/3)에서 앞서 나감', () => {
  const r = makeRng(13);
  let gain = 0;
  for (let k = 0; k < 100; k++) {
    const rp = simulateRace(r, MIXED, [ent('s', { aptitude: { ...allB, swim: 'S' } }), ent('b')]).replay;
    const at = (frac: number) => { const f = rp.x.findIndex((xs) => Math.max(...xs) >= frac * rp.length); return rp.x[f][0] - rp.x[f][1]; };
    gain += at(0.66) - at(0.34);
  }
  expect(gain / 100).toBeGreaterThan(2);
});

test('혼합(계획 7 검토): 비행 수동 기술 활공(체력 x0.85)은 비행 구간에서만', () => {
  const hp = (race: RaceDef, skills: string[]) => simulateRace(makeRng(21), race, [ent('a', { skills })]).hpLeft[0];
  const LONG = { ...MIXED, distance: 'long' } as RaceDef, FLY = { ...LONG, event: 'fly' } as RaceDef;
  const inMixed = hp(LONG, ['glide']) - hp(LONG, []), inFly = hp(FLY, ['glide']) - hp(FLY, []);
  expect(inMixed).toBeGreaterThan(0);
  expect(inMixed).toBeLessThan(inFly * 0.5);
});

// ---------- 경기장 모양 (계획 8): 원형(swim)·굽은(fly) 트랙에 커브 ----------
const OVAL: RaceDef = { ...RACE, event: 'swim' }, TWISTY: RaceDef = { ...RACE, event: 'fly' };

test('경기장 모양: 구간 길이 비율 합 1, 직선·장애물은 커브 없음', () => {
  for (const sh of Object.values(COURSE_SHAPES)) expect(sh.reduce((x, [len]) => x + len, 0)).toBeCloseTo(1, 6);
  expect(COURSE_SHAPES.run).toEqual([[1, 0]]);
  expect(COURSE_SHAPES.hurdle).toEqual([[1, 0]]);
  expect(curveAt('swim', 0.3)).toBeGreaterThan(0);
  expect(curveAt('run', 0.3)).toBe(0);
});

test('보정(원형): 능력 x1.1 인 1명은 6명 중 30 ~ 45% 우승', () => {
  const w = wins(109, 400, OVAL, six({ stats: STAT(330) }), (id) => id === 'star');
  expect(w).toBeGreaterThanOrEqual(0.3);
  expect(w).toBeLessThanOrEqual(0.45);
});

test('보정(굽은): 능력 x1.1 인 1명은 6명 중 30 ~ 45% 우승', () => {
  const w = wins(110, 400, TWISTY, six({ stats: STAT(330) }), (id) => id === 'star');
  expect(w).toBeGreaterThanOrEqual(0.3);
  expect(w).toBeLessThanOrEqual(0.45);
});

test('원형 적성 S 가 C 를 70% 이상 이김', () => {
  const w = wins(111, 400, OVAL, () => [ent('S', { aptitude: { ...allB, swim: 'S' } }), ent('C', { aptitude: { ...allB, swim: 'C' } })], (id) => id === 'S');
  expect(w).toBeGreaterThanOrEqual(0.7);
});

test('곡선 유지(waveCut)·급커브 꺾기(thermalRide)는 그 경기장 커브에서 빨라짐', () => {
  for (const [race, skill] of [[OVAL, 'waveCut'], [TWISTY, 'thermalRide']] as const) {
    const r = makeRng(14);
    let gain = 0;
    for (let k = 0; k < 100; k++) {
      const f = simulateRace(r, race, [ent('a', { skills: [skill] }), ent('b')]).replay.finish;
      gain += f[1] - f[0];
    }
    expect(gain / 100).toBeGreaterThan(0.2);
  }
});

// ---------- 신발 (계획 10) ----------
// 같은 씨앗으로 신발 있을 때와 없을 때 a 의 결승 시각 차 평균 (+ 면 빨라짐)
function gearGain(race: RaceDef, gear: string, seed: number): number {
  let gain = 0;
  for (let k = 0; k < 100; k++) {
    const w = simulateRace(makeRng(seed + k), race, [ent('a', { gear }), ent('b')]).replay.finish[0];
    const wo = simulateRace(makeRng(seed + k), race, [ent('a'), ent('b')]).replay.finish[0];
    gain += wo - w;
  }
  return gain / 100;
}

test('스파이크는 스프린트에서 빠르고, 다른 경기 결과는 신발 없을 때와 같음', () => {
  expect(gearGain(RACE, 'spikes', 1500)).toBeGreaterThan(0.5);
  expect(gearGain(OVAL, 'spikes', 1600)).toBe(0);
});

test('그립화는 코너 레이스에서, 쿠션화는 원형에서, 허들화는 허들에서, 올라운드화는 어디서나 빨라짐', () => {
  expect(gearGain(TWISTY, 'grip', 1700)).toBeGreaterThan(0.2);
  expect(gearGain(OVAL, 'cushion', 1800)).toBeGreaterThan(0.1);
  expect(gearGain(HURDLE, 'hurdler', 1900)).toBeGreaterThan(0.2);
  for (const race of [RACE, OVAL, TWISTY]) expect(gearGain(race, 'trainer', 2000)).toBeGreaterThan(0.1);
});

test('보정(신발, 계획 10 검토): 6명 중 신발 신은 1명은 제 트랙에서 22 ~ 40% 우승 (능력 x1.1 보다 세지 않게)', () => {
  for (const [race, gear, seed] of [[RACE, 'spikes', 121], [OVAL, 'cushion', 122], [TWISTY, 'grip', 123], [HURDLE, 'hurdler', 124], [RACE, 'trainer', 125], [OVAL, 'trainer', 126]] as const) {
    const w = wins(seed, 400, race, six({ gear }), (id) => id === 'star');
    expect(w, `${gear} ${race.event}`).toBeGreaterThanOrEqual(0.22);
    expect(w, `${gear} ${race.event}`).toBeLessThanOrEqual(0.4);
  }
}, 30000);

test('혼합(계획 13): 원형 출발 기술(인코스 파고들기)은 원형 구간이 시작될 때 씀', () => {
  let fired = 0;
  for (let k = 0; k < 40; k++) {
    const rp = simulateRace(makeRng(300 + k), MIXED, [ent('a', { skills: ['diveSwim'], stats: STAT(600) }), ent('b')]).replay;
    for (const sk of rp.skills.filter((x) => x.skillId === 'diveSwim')) {
      fired++;
      expect(posAt(rp, 0, sk.t)).toBeGreaterThanOrEqual(rp.length / 3 - 30);
    }
  }
  expect(fired).toBeGreaterThan(10);
});

// 계획 20: 체력이 낮으면 지구력 게이지가 줄어 막판에 처짐 (100 → 1배, 0 → 0.7배)
test('체력: 100 은 체력 없는 출전자와 같은 경기, 0 이면 늦게 들어옴', () => {
  const LONG: RaceDef = { ...RACE, distance: 'long' };
  const base = simulateRace(makeRng(5), LONG, field(6));
  const full = simulateRace(makeRng(5), LONG, field(6).map((e) => ({ ...e, hp: 100 })));
  expect(full).toEqual(base);
  const tired = simulateRace(makeRng(5), LONG, field(6).map((e, i) => (i === 0 ? { ...e, hp: 0 } : e)));
  expect(tired.replay.finish[0]).toBeGreaterThan(base.replay.finish[0]);
});

test('검토: 불러온 저장의 이상한 체력(1e6, -50)은 0 ~ 100 으로 봄', () => {
  const LONG: RaceDef = { ...RACE, distance: 'long' };
  const at = (hp: number) => simulateRace(makeRng(5), LONG, field(6).map((e, i) => (i === 0 ? { ...e, hp } : e)));
  expect(at(1e6)).toEqual(at(100));
  expect(at(-50)).toEqual(at(0));
});

// 계획 21: 스퍼트 버튼. 누른 시각(경기 초) 전까지는 똑같고, 그 뒤만 달라짐
test('스퍼트: 없거나 결승 뒤에 누르면 그대로, 누른 시각 전 위치는 같음', () => {
  const LONG: RaceDef = { ...RACE, distance: 'long' };
  const base = simulateRace(makeRng(5), LONG, field(6));
  expect(simulateRace(makeRng(5), LONG, field(6), {})).toEqual(base);
  expect(simulateRace(makeRng(5), LONG, field(6), { e0: 9999 })).toEqual(base);
  const early = simulateRace(makeRng(5), LONG, field(6), { e0: 20 });
  expect(early.replay.x.slice(0, 40)).toEqual(base.replay.x.slice(0, 40)); // 0.5초 프레임, 20초 = 40번째
  expect(early.replay.x).not.toEqual(base.replay.x);
});

test('스퍼트: 절반 전에 누르면 무리해서 늦고, 남은 지구력이 넉넉할 때(마일 70%) 누르면 빨라짐', () => {
  const MILE: RaceDef = { ...RACE, distance: 'mile' };
  const base = simulateRace(makeRng(5), MILE, field(6));
  const f0 = base.replay.finish[0];
  expect(simulateRace(makeRng(5), MILE, field(6), { e0: 5 }).replay.finish[0]).toBeGreaterThan(f0);
  expect(simulateRace(makeRng(5), MILE, field(6), { e0: Math.round(f0 * 0.7) }).replay.finish[0]).toBeLessThan(f0);
});

test('재생 기록에 프레임마다 남은 지구력 비율(0 ~ 1)', () => {
  const r = simulateRace(makeRng(5), RACE, field(6)).replay;
  expect(r.hp).toHaveLength(r.x.length);
  expect(r.hp![0]).toEqual([1, 1, 1, 1, 1, 1]);
  expect(r.hp!.flat().every((v) => v >= 0 && v <= 1)).toBe(true);
});
