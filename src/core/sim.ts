// 경기 시뮬레이션 (계획 3): 0.1초마다 선수마다 위치·속도·체력. 순위와 재생 기록을 돌려줌
// 능력은 출전 선수 평균에 대한 비율(rel)로 써서 리그가 달라도 같은 차이는 같은 만큼 유리 (12-17 사용자 결정: 능력 차 줄이고 맞춤이 이기게)
import { PERSONALITY_RACE, SKILL_RACE, TRAIT_RACE, UNIQUE_RACE, type RaceMod, type SkillRace, type Strategy } from '../data/raceEffects';
import { COURSE_SHAPES } from '../data/courses';
import { GEAR } from '../data/gear';
import type { RaceDef } from '../data/races';
import { APT_MULT, fitScore, gauss, type Entrant } from './race';
import { rand, type Rng } from './rng';
import { STATS, type Stat } from './state';
import { CONDITION_MULT } from './training';

export interface Replay {
  length: number;
  step: number; // 프레임 간격(초)
  ids: string[];
  x: number[][]; // 프레임마다 ids 순서의 위치(m)
  finish: number[]; // ids 순서의 결승 시각(초)
  skills: { t: number; i: number; skillId: string }[];
  photo: boolean;
  hits?: { t: number; i: number }[]; // 장애물에 걸림 (장애물 경기만)
  hp?: number[][]; // 프레임마다 남은 지구력 비율 0 ~ 1 (계획 21: 스퍼트 버튼 옆 막대)
}

export const COURSE_M: Record<RaceDef['distance'], number> = { short: 1200, mile: 1600, middle: 2000, long: 2600 };
// 출발 / 중반 / 막판 목표 = 최고 속도 x 이 배수
export const STRATEGY_PACE: Record<Strategy, [number, number, number]> = {
  front: [1.0, 0.965, 0.975],
  stalker: [0.98, 0.965, 0.99],
  mid: [0.96, 0.96, 1.005],
  closer: [0.94, 0.955, 1.025],
};
// 보정값 (작업 3 보정 시험으로 맞춤). 막판 스퍼트는 남은 체력 비율만큼 (아껴 둔 작전이 막판에 빠름)
export const BALANCE = { speedExp: 0.07, formSd: 0.012, fitStep: 0.004, spurt: 0.2, gutsLate: 0.03, paceWar: 1.4, block: 0.18,
  hurdleDip: 0.04, hurdleKnock: 0.05, hurdleHit: 0.3, curve: 0.0025 }; // curve(계획 8): 곡률 1 마다 커브에서 잃는 속도 // 장애물(계획 6): 넘을 때 속도 감소, 걸림 확률(/판단), 걸리면 감소
// 장애물은 100m 마다, 결승선 위는 없음
// 혼합 코스(계획 7): 3등분 구간 종목
export const MIXED_LEGS = ['run', 'swim', 'fly'] as const;
export const legOf = (p: number): number => Math.min(2, Math.floor(p * 3));
// 위치 p(0 ~ 1)의 곡률 = 도는 각 / 길이 비율 (곧은 구간 0)
export function curveAt(event: RaceDef['event'], p: number): number {
  let at = 0;
  for (const [len, turn] of COURSE_SHAPES[event]) { if (p < at + len) return Math.abs(turn) / len; at += len; }
  return 0;
}
export const hurdleXs = (L: number): number[] => Array.from({ length: Math.ceil(L / 100) - 1 }, (_, k) => (k + 1) * 100);
// 평균 선수(rel 1, 선행형)가 끝날 때 남기는 체력
const LEFT: Record<RaceDef['distance'], number> = { short: 0.45, mile: 0.3, middle: 0.15, long: 0 };
const PHASE_END = [0.1, 0.66, 1];
const DT = 0.1, FRAME = 0.5, MAX_T = 600;

const a4 = (l: string) => APT_MULT[l as keyof typeof APT_MULT] ** 0.25;

// 평균 선수의 (v/top)^2 평균 → 1 m 마다 닳는 양 (선행형 표로 계산, 표를 바꾸면 따라 바뀜)
function drainPerMeter(distance: RaceDef['distance']): number {
  const p = STRATEGY_PACE.stalker;
  const lens = [PHASE_END[0], PHASE_END[1] - PHASE_END[0], 1 - PHASE_END[1]];
  const late = p[2] * (1 + BALANCE.gutsLate);
  const meanSq = lens[0] * p[0] ** 2 + lens[1] * p[1] ** 2 + lens[2] * late ** 2;
  return (1 - LEFT[distance]) / COURSE_M[distance] / meanSq;
}

function mergeMods(list: (RaceMod | undefined)[]): Required<Omit<RaceMod, 'event'>> & { event: Record<string, number> } {
  const m = { top: 1, late: 1, hpMax: 1, drain: 1, midDrain: 1, accel: 1, startAccel: 1, lateAccel: 1, noise: 1, skill: 0,
    blockChance: 1, blockSoft: false, cup: 1, behind: 1, secondWind: 0, hurdle: 1, event: { run: 1, swim: 1, fly: 1, hurdle: 1 } as Record<string, number> };
  for (const x of list) {
    if (!x) continue;
    for (const k of ['top', 'late', 'hpMax', 'drain', 'midDrain', 'accel', 'startAccel', 'lateAccel', 'noise', 'blockChance', 'cup', 'behind', 'hurdle'] as const) m[k] *= x[k] ?? 1;
    m.skill += x.skill ?? 0;
    m.secondWind += x.secondWind ?? 0;
    m.blockSoft ||= !!x.blockSoft;
    for (const [ev, v] of Object.entries(x.event ?? {})) m.event[ev] *= v;
  }
  return m;
}

interface Boost { speed: number; accel: number; until: number }
interface Runner {
  e: Entrant; rel: Record<Stat, number>; mods: ReturnType<typeof mergeMods>;
  top: number; tops?: number[]; drains?: number[]; bends: number[]; acc: number; hpMax: number; hp: number; drain: number; skillChance: number;
  x: number; v: number; done: boolean; finish: number; tired: boolean; wound: boolean;
  blockedUntil: number; blockRolled: [boolean, boolean];
  active: { id: string; when: string; from: number; used: boolean }[];
  uniqueAt: number; boosts: Boost[]; hurdle: number; nextH: number; spurtAt: number; spurtMul: number;
}

// spurts: 선수 id → 스퍼트 버튼을 누른 경기 시각(초, 계획 21). 누른 순간 경기 절반 이후이고 남은 지구력이 결승까지
// 버틸 만큼(SPURT_NEED 배)이면 그때부터 2% 더, 아니면 무리해서 10% 덜·두 배로 닳음. 막판 속도로 바꾸지는 않음
// (계획 21 검토: 막판 속도까지 열면 "절반 넘으면 누름" 하나로 단거리·마일 대부분을 이김)
export const SPURT_GOOD = 1.02, SPURT_BAD = 0.9, SPURT_NEED = 1.3, SPURT_EMPTY = 0.85;
export function simulateRace(r: Rng, race: RaceDef, entrants: Entrant[], spurts: Record<string, number> = {}): { order: string[]; replay: Replay; hpLeft: number[] } {
  const L = COURSE_M[race.distance];
  const D = drainPerMeter(race.distance);
  const n = entrants.length;
  const eff = entrants.map((e) => Object.fromEntries(STATS.map((k) => [k,
    Math.max(50, e.stats[k]) * CONDITION_MULT[e.condition] * e.raceMult * e.extraMult])) as Record<Stat, number>);
  const mean = Object.fromEntries(STATS.map((k) => [k, eff.reduce((x, s) => x + s[k], 0) / n])) as Record<Stat, number>;
  const count = (k: Strategy) => entrants.filter((e) => e.strategy === k).length;
  const paceWar = count('front') >= 3; // 선두 다툼
  const crowd = n >= 5 && (count('mid') + count('closer')) / n >= 0.6; // 혼잡

  const runners: Runner[] = entrants.map((e, i) => {
    const rel = Object.fromEntries(STATS.map((k) => [k, eff[i][k] / mean[k]])) as Record<Stat, number>;
    const mods = mergeMods([...e.traits.map((t) => TRAIT_RACE[t]), PERSONALITY_RACE[e.personality]]);
    const evs: string[] = race.event === 'mixed' ? [...MIXED_LEGS] : [race.event];
    // 신발은 수동 기술처럼 (계획 10)
    const passive = [...e.skills.map((k) => SKILL_RACE[k]), GEAR.find((g) => g.id === e.gear)?.race].filter((k): k is SkillRace => k?.when === 'passive' && (!k.event || evs.includes(k.event)));
    const pDrain = passive.reduce((x, k) => x * (k.drain ?? 1), 1);
    const pNoise = passive.reduce((x, k) => x * (k.noise ?? 1), 1);
    const pHurdle = passive.reduce((x, k) => x * (k.hurdle ?? 1), 1);
    const fit = 1 + BALANCE.fitStep * fitScore(e.aptitude, e.personality, e.strategy, race.distance);
    const form = 1 + BALANCE.formSd * gauss(r) * mods.noise * pNoise / Math.sqrt(rel.wits);
    // 종목에 매인 것(적성·종목 보정·고집쟁이·종목 수동 기술)만 종목마다. 혼합은 구간마다 따로
    const topOf = (ev: Exclude<RaceDef['event'], 'mixed'>) => {
      const eventApt = e.aptitude[ev];
      const stubborn = e.personality === 'stubborn' ? (eventApt === 'S' || eventApt === 'A' ? 1.02 : 0.98) : 1;
      const pTop = passive.filter((k) => !k.event || k.event === ev).reduce((x, k) => x * (k.top ?? 1), 1);
      return 18 * rel.speed ** BALANCE.speedExp * a4(eventApt) * a4(e.aptitude[race.distance]) * fit * form
        * mods.top * pTop * mods.event[ev] * (race.kind === 'cup' ? mods.cup : 1) * stubborn;
    };
    const tops = race.event === 'mixed' ? MIXED_LEGS.map(topOf) : undefined;
    // 종목 수동 기술의 체력 배수도 혼합은 그 구간에서만
    // 커브 손실 배수: 적성이 좋을수록 덜 (2 - 적성 배수) x 커브 수동 기술. 혼합은 구간마다
    const bendOf = (ev: Exclude<RaceDef['event'], 'mixed'>) => (2 - APT_MULT[e.aptitude[ev]]) * passive.filter((k) => !k.event || k.event === ev).reduce((x, k) => x * (k.curve ?? 1), 1);
    const bends = race.event === 'mixed' ? MIXED_LEGS.map(bendOf) : [bendOf(race.event)];
    const drains = tops && MIXED_LEGS.map((ev) => mods.drain * passive.filter((k) => !k.event || k.event === ev).reduce((x, k) => x * (k.drain ?? 1), 1));
    const top = tops ? tops[0] : topOf(race.event as Exclude<RaceDef['event'], 'mixed'>);
    const hpMax = rel.stamina ** 0.6 * a4(e.aptitude[race.distance]) ** 2 * mods.hpMax * (0.7 + 0.3 * Math.max(0, Math.min(100, e.hp ?? 100)) / 100); // 계획 20: 지친 선수는 막판에 처짐
    const active = e.skills.flatMap((id) => {
      const k = SKILL_RACE[id];
      if (!k || k.when === 'passive' || (k.event && !evs.includes(k.event))) return [];
      // 중반 기술은 중반 안 무작위 지점에서 (한꺼번에 터지지 않게)
      // 혼합에서 종목 출발 기술은 그 구간이 시작될 때 (계획 13)
      const legStart = race.event === 'mixed' && k.event && k.when === 'start' ? MIXED_LEGS.indexOf(k.event as typeof MIXED_LEGS[number]) / 3 : -1;
      const from = legStart > 0 ? legStart : k.from ?? (k.when === 'middle' ? 0.15 + 0.45 * rand(r) : k.when === 'start' ? 0 : PHASE_END[1]);
      return [{ id, when: k.when, from, used: false }];
    });
    const uniqueAt = e.skills.some((k) => k.startsWith('u:')) ? UNIQUE_RACE.from + (UNIQUE_RACE.to - UNIQUE_RACE.from) * rand(r) : Infinity;
    return {
      e, rel, mods, top, tops, drains, bends, acc: 0.8 * Math.sqrt(rel.power) * mods.accel, hpMax, hp: hpMax, drain: mods.drain * pDrain,
      skillChance: Math.min(0.9, 0.45 * Math.sqrt(rel.wits) + mods.skill),
      x: 0, v: 0, done: false, finish: Infinity, tired: false, wound: false,
      blockedUntil: -1, blockRolled: [false, false], active, uniqueAt, boosts: [], hurdle: mods.hurdle * pHurdle, nextH: 100, spurtAt: spurts[e.id] ?? Infinity, spurtMul: 0,
    };
  });

  const replay: Replay = { length: L, step: FRAME, ids: entrants.map((e) => e.id), x: [runners.map(() => 0)], finish: [], skills: [], photo: false, hits: [], hp: [runners.map(() => 1)] };
  const fire = (ru: Runner, i: number, t: number, id: string, speed = 0, dur = 0, accel = 1, heal = 0) => {
    replay.skills.push({ t: Math.round(t * 10) / 10, i, skillId: id });
    if (dur) ru.boosts.push({ speed, accel, until: t + dur });
    if (heal) ru.hp = Math.min(ru.hpMax, ru.hp + heal * ru.hpMax);
  };
  const tryActive = (ru: Runner, i: number, t: number, when: string, p: number) => {
    for (const s of ru.active) {
      if (s.used || s.when !== when || p < s.from) continue;
      s.used = true;
      if (rand(r) >= ru.skillChance) continue;
      const k = SKILL_RACE[s.id];
      if (k.unblock) ru.blockedUntil = t;
      fire(ru, i, t, s.id, k.speed ?? 0, k.dur ?? 0, k.accel ?? 1, k.heal ?? 0);
    }
  };

  let t = 0, tick = 0;
  while (t < MAX_T) {
    const xs = runners.map((ru) => ru.x);
    const rankOf = (i: number) => 1 + xs.filter((x, j) => j !== i && (x > xs[i] || (x === xs[i] && j < i))).length;
    const near = (i: number, d: number) => xs.filter((x, j) => j !== i && Math.abs(x - xs[i]) <= d).length;
    runners.forEach((ru, i) => {
      if (ru.done) { ru.v *= 0.95; ru.x += ru.v * DT; return; }
      const p = ru.x / L;
      const phase = p < PHASE_END[0] ? 0 : p < PHASE_END[1] ? 1 : 2;
      const late = phase === 2;
      if (ru.tops) { ru.top = ru.tops[legOf(p)]; ru.drain = ru.drains![legOf(p)]; }

      // 막힘: 중단·추입형이 중반·막판에 들어설 때 한 번씩
      if (phase > 0 && (ru.e.strategy === 'mid' || ru.e.strategy === 'closer') && !ru.blockRolled[phase - 1]) {
        ru.blockRolled[phase - 1] = true;
        const chance = Math.min(0.6, BALANCE.block / ru.rel.wits) * ru.mods.blockChance * (crowd ? 1.5 : 1);
        if (rand(r) < chance) { ru.blockedUntil = t + 1.5; tryActive(ru, i, t, 'blocked', p); }
      }
      tryActive(ru, i, t, 'start', p);
      if (phase >= 1) tryActive(ru, i, t, 'middle', p);
      if (late) {
        tryActive(ru, i, t, 'late', p);
        if (xs.some((x, j) => j !== i && x < xs[i] && xs[i] - x <= 1)) tryActive(ru, i, t, 'chased', p);
        if (rankOf(i) > n / 2) tryActive(ru, i, t, 'behind', p);
      }
      if (near(i, 1) > 0) tryActive(ru, i, t, 'close', p);
      if (ru.hp < 0.2 * ru.hpMax) tryActive(ru, i, t, 'tired', p);
      if (p >= ru.uniqueAt) {
        ru.uniqueAt = Infinity;
        if (rand(r) < UNIQUE_RACE.chance) fire(ru, i, t, ru.e.skills.find((k) => k.startsWith('u:'))!, UNIQUE_RACE.speed, UNIQUE_RACE.dur, 1, UNIQUE_RACE.heal);
      }

      const spurting = t >= ru.spurtAt;
      let target = ru.top * STRATEGY_PACE[ru.e.strategy][phase];
      if (late) target *= (1 + BALANCE.gutsLate * Math.sqrt(ru.rel.guts)) * ru.mods.late * (1 + BALANCE.spurt * Math.max(0, Math.min(1, ru.hp / ru.hpMax)));
      if (spurting && !ru.spurtMul) ru.spurtMul = p >= 0.5 && ru.hp >= (L - ru.x) * D * ru.drain * SPURT_NEED ? SPURT_GOOD : SPURT_BAD; // 절반 전은 늘 무리
      if (spurting) target *= ru.spurtMul;
      if (late) {
        if (rankOf(i) > 4) target *= ru.mods.behind;
        if (ru.e.personality === 'competitive' && near(i, 2) > 0) target *= 1.015;
      }
      if (ru.e.personality === 'timid' && phase >= 1 && near(i, 3) >= (crowd ? 2 : 3)) target *= 0.98;
      if (ru.hp <= 0) target *= 0.92 + 0.04 * Math.min(1.5, ru.rel.guts);
      if (spurting && ru.hp <= 0) target *= SPURT_EMPTY; // 스퍼트 중 바닥나면 크게 처짐
      if (t < ru.blockedUntil) target *= ru.mods.blockSoft ? 0.95 : 0.9;
      const bend = curveAt(race.event, p);
      if (bend) target *= 1 - BALANCE.curve * bend * ru.bends[ru.tops ? legOf(p) : 0];
      ru.boosts = ru.boosts.filter((b) => b.until > t);
      target += ru.boosts.reduce((x, b) => x + b.speed, 0);
      const acc = ru.acc * (phase === 0 ? 1.5 * ru.mods.startAccel : 1) * (late ? ru.mods.lateAccel : 1)
        * ru.boosts.reduce((x, b) => x * b.accel, 1);
      ru.v += (target - ru.v) * Math.min(1, DT * acc);

      const dx = ru.v * DT;
      // 선두 다툼: 선두형은 다 지치고, 바로 뒤 선행형도 빠른 흐름에 끌려 반만큼
      const war = !paceWar || phase === 2 ? 1 : ru.e.strategy === 'front' ? BALANCE.paceWar : ru.e.strategy === 'stalker' ? 1 + (BALANCE.paceWar - 1) / 2 : 1;
      ru.hp -= dx * (ru.v / ru.top) ** 2 * D * ru.drain * (phase === 1 ? ru.mods.midDrain : 1) * war * (ru.spurtMul === SPURT_BAD ? 2 : 1); // 무리한 스퍼트는 두 배로 닳음
      if (ru.hp <= 0 && !ru.wound) {
        ru.wound = true;
        if (ru.mods.secondWind) ru.hp += ru.mods.secondWind * ru.hpMax;
      }
      // 장애물: 장애물 경기에서만 난수를 씀 (다른 종목 결과는 그대로)
      if (race.event === 'hurdle' && ru.x + dx >= ru.nextH && ru.nextH < L) {
        ru.nextH += 100;
        const hit = rand(r) < BALANCE.hurdleKnock / ru.rel.wits * ru.hurdle;
        ru.v *= 1 - (hit ? BALANCE.hurdleHit : BALANCE.hurdleDip) * ru.hurdle;
        if (hit) replay.hits!.push({ t, i });
      }
      if (ru.x + dx >= L) { ru.finish = t + (L - ru.x) / ru.v; ru.done = true; }
      ru.x += dx;
    });
    t = Math.round((t + DT) * 10) / 10;
    if (++tick % (FRAME / DT) === 0) {
      replay.x.push(runners.map((ru) => Math.round(ru.x * 10) / 10));
      replay.hp!.push(runners.map((ru) => Math.round(Math.max(0, Math.min(1, ru.hp / ru.hpMax)) * 100) / 100));
      if (runners.every((ru) => ru.done)) break;
    }
  }

  replay.finish = runners.map((ru) => ru.finish);
  const idx = runners.map((_, i) => i).sort((a, b) => replay.finish[a] - replay.finish[b] || a - b);
  replay.photo = n >= 2 && replay.finish[idx[1]] - replay.finish[idx[0]] < 0.05;
  return { order: idx.map((i) => entrants[i].id), replay, hpLeft: runners.map((ru) => ru.hp) };
}
