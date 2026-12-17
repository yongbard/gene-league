// 경기 결과 간단판: 숫자로만 순위를 정함 (계획 3 이 같은 입력·출력으로 시뮬레이션 + 3D 로 바꿈)
import type { RaceDef } from '../data/races';
import { raceMult } from './career';
import { eventCoachMult } from './coaching';
import { express, type AptLetter } from './genome';
import { rand, type Rng } from './rng';
import type { Athlete, GameState, Stat } from './state';
import { CONDITION_MULT } from './training';

export interface Entrant {
  id: string;
  owner: 'me' | string; // 라이벌 연구소 id
  stats: Record<Stat, number>;
  aptitude: Record<string, AptLetter>;
  condition: number;
  raceMult: number;
  extraMult: number; // 종목형 코치
  skillCount: number;
  uniqueSkills: number;
}

const WEIGHTS: Record<RaceDef['distance'], Record<Stat, number>> = {
  short: { speed: 0.4, power: 0.3, wits: 0.1, stamina: 0.1, guts: 0.1 },
  mile: { speed: 0.35, power: 0.25, wits: 0.15, stamina: 0.15, guts: 0.1 },
  middle: { speed: 0.25, power: 0.15, wits: 0.2, stamina: 0.25, guts: 0.15 },
  long: { speed: 0.2, power: 0.1, wits: 0.2, stamina: 0.35, guts: 0.15 },
};
export const APT_MULT: Record<AptLetter, number> = { S: 1.1, A: 1.05, B: 1.0, C: 0.9, D: 0.8, E: 0.7, F: 0.6, G: 0.5 };
const STRATEGIES = ['front', 'stalker', 'mid', 'closer'];
export const SAMPLE_CHANCE: Record<RaceDef['tier'], number> = { open: 0, G3: 0.02, G2: 0.04, G1: 0.08 };
const PRIZE_FUNDS = [300, 150, 100, 60, 30];
const TIER_MULT: Record<RaceDef['tier'], number> = { open: 1, G3: 1.5, G2: 2.5, G1: 4 };
const WIN_GEMS: Record<RaceDef['tier'], number> = { open: 20, G3: 50, G2: 100, G1: 200 };

export function entrantOf(s: GameState, a: Athlete, race: RaceDef, owner = 'me'): Entrant {
  return {
    id: a.id, owner, stats: { ...a.career.stats }, aptitude: express(a.genome).aptitude, condition: a.career.condition,
    raceMult: raceMult(a), extraMult: owner === 'me' ? eventCoachMult(s, a, race.event) : 1,
    skillCount: a.career.skills.filter((k) => !k.startsWith('u:')).length,
    uniqueSkills: a.career.skills.filter((k) => k.startsWith('u:')).length,
  };
}

export function score(e: Entrant, race: RaceDef): number {
  const w = WEIGHTS[race.distance];
  const base = (Object.keys(w) as Stat[]).reduce((sum, k) => sum + e.stats[k] * w[k], 0);
  const strat = Math.max(...STRATEGIES.map((k) => APT_MULT[e.aptitude[k]]));
  return base * APT_MULT[e.aptitude[race.event]] * APT_MULT[e.aptitude[race.distance]] * strat
    * CONDITION_MULT[e.condition] * e.raceMult * e.extraMult * (1 + 0.01 * e.skillCount + 0.03 * e.uniqueSkills);
}

// 표준정규 (Box-Muller)
function gauss(r: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rand(r))) * Math.cos(2 * Math.PI * rand(r));
}

export function resolveRace(r: Rng, race: RaceDef, entrants: Entrant[]): { order: string[]; scores: Record<string, number> } {
  const scores: Record<string, number> = {};
  for (const e of entrants) scores[e.id] = score(e, race) * (1 + 0.05 * gauss(r));
  return { order: entrants.map((e) => e.id).sort((x, y) => scores[y] - scores[x]), scores };
}

// 1 ~ 3등 컨디션 +1, 9등부터 -1 (내 선수·라이벌 같게)
export function placeCondition(c: number, place: number): number {
  return place <= 3 ? Math.min(4, c + 1) : place > 8 ? Math.max(0, c - 1) : c;
}

export function prize(race: RaceDef, place: number): { funds: number; gems: number } {
  return { funds: (PRIZE_FUNDS[place - 1] ?? 0) * TIER_MULT[race.tier], gems: place === 1 ? WIN_GEMS[race.tier] : 0 };
}
