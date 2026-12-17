// 턴 진행, 선택지 사건, 시즌 끝 (설계 6-6, 9, 계획 2 작업 7)
import { EVENTS } from '../data/events';
import { RACES, type RaceDef } from '../data/races';
import { retire } from './birth';
import { phase, statCap } from './career';
import { afterTraining, eventChanceBonus, recoveryBonus, trainingBonus } from './coaching';
import { express, randomGenome } from './genome';
import type { Grade } from './grades';
import { entrantOf, placeCondition, prize, resolveRace, SAMPLE_CHANCE } from './race';
import { rand, randInt } from './rng';
import { rivalEntrants, rivalSeasonEnd, rivalTurn } from './rivals';
import { newId, STATS, type Athlete, type GameState, type Result, type Stat, type Target } from './state';
import { breakLevelOf, driftCondition, rest, train, type TrainOutcome } from './training';

export const SEASON_TURNS = 24;
export const TURN_FUNDS = 100; // 12-17 사용자 조정: 40 → 100 (한 시즌 합성 12번쯤)
export type Action = { kind: 'train'; stat: Stat } | { kind: 'rest' } | { kind: 'race'; raceId: string };

export interface RaceMine { athleteId: string; place: number; funds: number; gems: number; sample?: string }

export interface TurnReport {
  trained: { athleteId: string; outcome: TrainOutcome }[];
  races: { raceId: string; order: string[]; mine: RaceMine[] }[];
  hints: { athleteId: string; skillId: string }[];
  events: { athleteId: string; eventId: string }[];
  seasonEnd?: { retired: string[]; targets: { athleteId: string; met: boolean }[]; gems: number };
}

const total = (a: Athlete) => STATS.reduce((x, k) => x + a.career.stats[k], 0);

export function availableRaces(s: GameState, a: Athlete): RaceDef[] {
  if (a.career.injured > 0 || a.career.hp < 30) return [];
  return RACES.filter((r) => r.turn === s.turn && total(a) >= r.minTotal);
}

const TARGETS: Record<string, [Target['tier'], number]> = { 신인: ['any', 5], 성장기: ['G3', 3], 전성기: ['G2', 1], 하락기: ['any', 3] };

function targetFor(a: Athlete): Target {
  const [tier, place] = TARGETS[phase(a)];
  return { tier, place, met: false };
}

export function setTargets(s: GameState): void {
  for (const a of s.athletes) a.career.target = targetFor(a);
}

const TIER_RANK = { open: 0, G3: 1, G2: 2, G1: 3 } as const;
const tierOk = (t: Target['tier'], race: RaceDef) => t === 'any' || TIER_RANK[race.tier] >= TIER_RANK[t];

function addSample(s: GameState, grade: Grade, genome = randomGenome(s.rng)): string {
  const id = newId(s, 'g');
  s.genes.push({ id, grade, genome, usesLeft: 1, source: 'sample', skills: [] });
  return id;
}

function validate(s: GameState, actions: Record<string, Action>): string | null {
  if (s.pending.length) return '먼저 사건을 골라야 함';
  for (const a of s.athletes) {
    if (a.career.injured > 0) continue;
    const act = actions[a.id];
    if (!act) return '행동을 고르지 않은 선수가 있음';
    if (act.kind === 'train' && !STATS.includes(act.stat)) return '없는 훈련';
    if (act.kind === 'race' && !availableRaces(s, a).some((r) => r.id === act.raceId)) return '나갈 수 없는 경기';
  }
  return null;
}

function runRace(s: GameState, race: RaceDef, mine: Athlete[], report: TurnReport): void {
  const rivals = rivalEntrants(s, race);
  const res = resolveRace(s.rng, race, [...mine.map((a) => entrantOf(s, a, race)), ...rivals]);
  const out: TurnReport['races'][number] = { raceId: race.id, order: res.order, mine: [] };
  for (const a of mine) {
    const place = res.order.indexOf(a.id) + 1;
    const p = prize(race, place);
    const c = a.career;
    s.funds += p.funds;
    s.gems += p.gems;
    c.races++;
    c.hp = Math.max(0, c.hp - 30);
    c.skillPoints += place === 1 ? 30 : 10;
    if (place === 1) c.wins++;
    c.condition = placeCondition(c.condition, place);
    if (c.target && place <= c.target.place && tierOk(c.target.tier, race)) c.target.met = true;
    const entry: RaceMine = { athleteId: a.id, place, funds: p.funds, gems: p.gems };
    if (place === 1 && rand(s.rng) < SAMPLE_CHANCE[race.tier]) {
      entry.sample = addSample(s, Math.min(3, TIER_RANK[race.tier] + randInt(s.rng, 2)) as Grade);
    }
    // 라이벌 도전전: 에이스보다 앞서면 15% 로 그 에이스 표본
    if (race.rivalChallenge && !entry.sample) {
      for (const lab of s.rivals) {
        const ai = res.order.indexOf(lab.ace.id);
        if (ai >= 0 && place - 1 < ai && rand(s.rng) < 0.15) {
          entry.sample = addSample(s, lab.ace.grade, structuredClone(lab.ace.genome));
          break;
        }
      }
    }
    out.mine.push(entry);
  }
  const rivalAthletes = s.rivals.flatMap((l) => [...l.athletes, l.ace]);
  for (const e of rivals) {
    const ra = rivalAthletes.find((x) => x.id === e.id);
    if (!ra) continue;
    ra.career.hp = Math.max(0, ra.career.hp - 30);
    ra.career.condition = placeCondition(ra.career.condition, res.order.indexOf(e.id) + 1);
  }
  report.races.push(out);
}

function seasonEnd(s: GameState): NonNullable<TurnReport['seasonEnd']> {
  const targets = s.athletes.filter((a) => a.career.target).map((a) => ({ athleteId: a.id, met: a.career.target!.met }));
  for (const a of s.athletes) if (a.career.target) a.career.slump = !a.career.target.met;
  const retired = s.athletes.filter((a) => a.career.season >= a.career.length).map((a) => a.id);
  for (const id of retired) retire(s, id);
  s.pending = s.pending.filter((p) => !retired.includes(p.athleteId));
  for (const a of s.athletes) a.career.season++;
  s.season++;
  s.turn = 1;
  rivalSeasonEnd(s);
  s.gems += 300;
  setTargets(s);
  return { retired, targets, gems: 300 };
}

export function endTurn(s: GameState, actions: Record<string, Action>): Result<TurnReport> {
  const bad = validate(s, actions);
  if (bad) return { ok: false, reason: bad };

  const report: TurnReport = { trained: [], races: [], hints: [], events: [] };
  for (const a of s.athletes) if (!a.career.target) a.career.target = targetFor(a);
  const wasInjured = new Set(s.athletes.filter((a) => a.career.injured > 0).map((a) => a.id));
  const racers = new Map<string, Athlete[]>();

  for (const a of s.athletes) {
    const act: Action = wasInjured.has(a.id) ? { kind: 'rest' } : actions[a.id];
    if (act.kind === 'rest') rest(s, a, recoveryBonus(s, a));
    else if (act.kind === 'train') {
      const outcome = train(s, a, act.stat, trainingBonus(s, a, act.stat));
      report.trained.push({ athleteId: a.id, outcome });
      if (!outcome.failed) for (const skillId of afterTraining(s, a, act.stat)) report.hints.push({ athleteId: a.id, skillId });
    } else racers.set(act.raceId, [...(racers.get(act.raceId) ?? []), a]);
  }
  for (const [raceId, mine] of racers) runRace(s, RACES.find((r) => r.id === raceId)!, mine, report);
  rivalTurn(s);

  for (const a of s.athletes) {
    driftCondition(s, a);
    if (wasInjured.has(a.id)) a.career.injured--;
    if (rand(s.rng) < 0.15 + eventChanceBonus(s, a)) {
      const ev = { athleteId: a.id, eventId: EVENTS[randInt(s.rng, EVENTS.length)].id };
      s.pending.push(ev);
      report.events.push(ev);
    }
  }
  s.funds += TURN_FUNDS;
  if (++s.turn > SEASON_TURNS) report.seasonEnd = seasonEnd(s);
  return { ok: true, value: report };
}

export function resolveEvent(s: GameState, athleteId: string, option: 0 | 1): Result<void> {
  const i = s.pending.findIndex((p) => p.athleteId === athleteId);
  const a = s.athletes.find((x) => x.id === athleteId);
  const ev = i >= 0 ? EVENTS.find((e) => e.id === s.pending[i].eventId) : undefined;
  if (!a || !ev) return { ok: false, reason: '고를 사건이 없음' };
  const o = ev.options[option];
  const k = o.personalityBonus?.[express(a.genome).personality] ?? 1;
  const c = a.career, e = o.effect;
  if (e.stat && e.amount) c.stats[e.stat] = Math.max(0, Math.min(statCap(a, breakLevelOf(s, a)), c.stats[e.stat] + e.amount * k));
  if (e.hp) c.hp = Math.max(0, Math.min(100, c.hp + e.hp * (e.hp > 0 ? k : 1)));
  if (e.condition) c.condition = Math.max(0, Math.min(4, c.condition + e.condition));
  if (e.skillPoints) c.skillPoints += Math.round(e.skillPoints * k);
  s.pending.splice(i, 1);
  return { ok: true, value: undefined };
}
