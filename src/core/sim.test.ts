import { expect, test } from 'vitest';
import type { RaceDef } from '../data/races';
import type { AptLetter } from './genome';
import type { Entrant } from './race';
import { makeRng } from './rng';
import { simulateRace, type Replay } from './sim';

const RACE: RaceDef = { id: 't', name: '시험', turn: 3, event: 'run', distance: 'mile', kind: 'league', league: 0 };
const allB = Object.fromEntries(['run', 'swim', 'fly', 'hurdle', 'short', 'mile', 'middle', 'long', 'front', 'stalker', 'mid', 'closer'].map((k) => [k, 'B' as AptLetter]));
const STAT = (n: number) => ({ speed: n, stamina: n, power: n, guts: n, wits: n });

function ent(id: string, over: Partial<Entrant> = {}): Entrant {
  return {
    id, owner: 'me', stats: STAT(300), aptitude: { ...allB }, condition: 2, raceMult: 1, extraMult: 1, grade: 0,
    strategy: 'stalker', personality: 'social', traits: [], skills: [],
    look: { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue' }, ...over,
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
