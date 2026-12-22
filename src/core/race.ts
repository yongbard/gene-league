// 경기 출전 정보, 맞춤 점수, 세기 추정(score: 목표·라이벌 고르기용), 상금. 경기 자체는 sim.ts (계획 3)
import { CHARACTERS, speciesOf, type CharLook } from '../data/characters';
import { DISTANCE_FIT, PERSONALITY_FIT, type Strategy } from '../data/raceEffects';
import type { RaceDef } from '../data/races';
import { raceMult } from './career';
import { champMult } from './legacy';
import { eventCoachMult } from './coaching';
import { express, type AptLetter, type Species } from './genome';
import type { Grade } from './grades';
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
  gear?: string; // 신발 (계획 10)
  extraMult: number; // 종목형 코치
  grade: Grade;
  strategy: Strategy;
  personality: string;
  traits: string[];
  skills: string[];
  look: Look;
  characterId?: string; // 컷인 카드 그림
  hp?: number; // 경기 전 체력 0 ~ 100 (계획 20). 없으면 가득
}

export type { Strategy };
// wing·fin: 혼혈은 종족 이름만으로 어느 부위가 있는지 몰라서 따로. outfit·acc 는 고유 캐릭터만 (자기 옷, 장식)
export interface Look {
  species: Species; hairStyle: string; hairColor: string; skin: string; body: 'male' | 'female' | 'muscular'; uniform: string; wing: boolean; fin: boolean;
  acc?: string[];
  outfit?: { shirt: string; shorts: string; shoes: string; top: 'shirt' | 'tank'; wings?: string };
}

const WEIGHTS: Record<RaceDef['distance'], Record<Stat, number>> = {
  short: { speed: 0.4, power: 0.3, wits: 0.1, stamina: 0.1, guts: 0.1 },
  mile: { speed: 0.35, power: 0.25, wits: 0.15, stamina: 0.15, guts: 0.1 },
  middle: { speed: 0.25, power: 0.15, wits: 0.2, stamina: 0.25, guts: 0.15 },
  long: { speed: 0.2, power: 0.1, wits: 0.2, stamina: 0.35, guts: 0.15 },
};
export const APT_MULT: Record<AptLetter, number> = { S: 1.1, A: 1.05, B: 1.0, C: 0.9, D: 0.8, E: 0.7, F: 0.6, G: 0.5 };
// 종목(경기장) 적성 배수. 혼합(계획 7)은 직선·원형·굽은 평균
export const eventFit = (apt: Record<string, AptLetter>, event: RaceDef['event']): number =>
  event === 'mixed' ? (APT_MULT[apt.run] + APT_MULT[apt.swim] + APT_MULT[apt.fly]) / 3 : APT_MULT[apt[event]];
export const STRATEGIES: readonly Strategy[] = ['front', 'stalker', 'mid', 'closer'];
const PRIZE_FUNDS = [300, 150, 100, 60, 30];

// 연구소 유니폼 셔츠 색 (LPC cloth 팔레트 이름, 설계 15: 옷은 유전 아님)
export const UNIFORM: Record<string, string> = { me: 'blue', lab1: 'red', lab2: 'forest', lab3: 'teal', lab4: 'purple', lab5: 'yellow', guest: 'gray' };

// 맞춤 점수 -3 ~ 3: 작전 적성 + 작전과 거리 + 성격과 작전 (12-17 사용자 결정)
export function fitScore(aptitude: Record<string, AptLetter>, personality: string, strategy: Strategy, distance: RaceDef['distance']): number {
  const apt = aptitude[strategy] === 'S' || aptitude[strategy] === 'A' ? 1 : aptitude[strategy] === 'B' ? 0 : -1;
  const p = PERSONALITY_FIT[personality];
  return apt + (DISTANCE_FIT[strategy][distance] ?? 0) + (p?.good.includes(strategy) ? 1 : p?.bad.includes(strategy) ? -1 : 0);
}

export const fitMark = (score: number): '◎' | '○' | '△' => (score >= 2 ? '◎' : score >= 0 ? '○' : '△');

// 기본 작전: 고유 캐릭터는 정해진 작전, 아니면 그 경기 맞춤 점수가 가장 높은 작전 (같으면 앞 순서)
export function strategyOf(a: Athlete, race: RaceDef): Strategy {
  const c = a.characterId && CHARACTERS.find((x) => x.id === a.characterId);
  if (c) return c.strategy;
  const p = express(a.genome);
  let best: Strategy = 'front', bestScore = -Infinity;
  for (const k of STRATEGIES) {
    const f = fitScore(p.aptitude, p.personality, k, race.distance);
    if (f > bestScore) { best = k; bestScore = f; }
  }
  return best;
}

export function lookFromChar(c: CharLook, uniform: string): Look {
  return {
    species: speciesOf(c.parts), hairStyle: c.hairStyle, hairColor: c.hairColor, skin: c.skin,
    body: c.female ? 'female' : c.parts.muscle ? 'muscular' : 'male', uniform, wing: c.parts.wing, fin: c.parts.fin,
    acc: c.acc, outfit: { shirt: c.shirt, shorts: c.shorts, shoes: c.shoes, top: c.top, wings: c.wings },
  };
}

// 성별 유전자가 없어 몸은 id 해시로 (근육 종족은 muscular). 고유 캐릭터는 명단 모습
export function lookOf(a: Athlete, owner: string): Look {
  const uniform = UNIFORM[owner] ?? UNIFORM[owner.replace(/\d+$/, '')] ?? UNIFORM.guest;
  const c = a.characterId && CHARACTERS.find((x) => x.id === a.characterId);
  if (c) return lookFromChar(c.look, uniform);
  const p = express(a.genome);
  let h = 0;
  for (const ch of a.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const body = p.race.muscle ? 'muscular' : (h & 1) === 0 ? 'female' : 'male';
  return { species: p.species, ...p.look, body, wing: p.race.wing, fin: p.race.fin, uniform };
}

export function entrantOf(s: GameState, a: Athlete, race: RaceDef, owner = 'me', strategy = strategyOf(a, race)): Entrant {
  const p = express(a.genome);
  return {
    id: a.id, owner, stats: { ...a.career.stats }, aptitude: p.aptitude, condition: a.career.condition,
    raceMult: raceMult(a) * champMult(a), extraMult: owner !== 'me' ? 1 : race.event === 'mixed' // 혼합은 세 구간 종목 코치의 평균
      ? (['run', 'swim', 'fly'] as const).reduce((m, ev) => m + eventCoachMult(s, a, ev), 0) / 3 : eventCoachMult(s, a, race.event),
    grade: a.grade, characterId: a.characterId, ...(a.gear && { gear: a.gear }), strategy, personality: p.personality, traits: p.traits, skills: [...a.career.skills], look: lookOf(a, owner), hp: a.career.hp,
  };
}

export const statWeight = (race: RaceDef, stat: Stat): number => WEIGHTS[race.distance][stat];
// 화면의 "중요 능력" (계획 20): 무게가 큰 2개, 같으면 능력 순서대로
export const keyStats = (race: RaceDef): Stat[] =>
  (Object.entries(WEIGHTS[race.distance]) as [Stat, number][]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);

export function score(e: Entrant, race: RaceDef): number {
  const w = WEIGHTS[race.distance];
  const base = (Object.keys(w) as Stat[]).reduce((sum, k) => sum + e.stats[k] * w[k], 0);
  const strat = Math.max(...STRATEGIES.map((k) => APT_MULT[e.aptitude[k]]));
  return base * eventFit(e.aptitude, race.event) * APT_MULT[e.aptitude[race.distance]] * strat
    * CONDITION_MULT[e.condition] * e.raceMult * e.extraMult
    * (1 + e.skills.reduce((x, k) => x + (k.startsWith('u:') ? 0.03 : 0.01), 0)) * (e.gear ? 1.01 : 1); // 신발은 기술 하나만큼 (미리보기·목표)
}

// 표준정규 (Box-Muller)
export function gauss(r: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rand(r))) * Math.cos(2 * Math.PI * rand(r));
}

// 1 ~ 3등 컨디션 +1, 9등부터 -1 (내 선수·라이벌 같게)
export function placeCondition(c: number, place: number): number {
  return place <= 3 ? Math.min(4, c + 1) : place > 8 ? Math.max(0, c - 1) : c;
}

// 우승했을 때 표본 확률: 정규전 2% + 1% x 리그, 컵 15%
export function sampleChance(race: RaceDef): number {
  return race.kind === 'cup' ? 0.15 : 0.02 + 0.01 * race.league;
}

export function prize(race: RaceDef, place: number): { funds: number; gems: number } {
  const mult = (1 + 0.5 * race.league) * (race.kind === 'cup' ? 2 : 1);
  const gems = place !== 1 ? 0 : race.kind === 'cup' ? 300 : 20 + 20 * race.league;
  return { funds: (PRIZE_FUNDS[place - 1] ?? 0) * mult, gems };
}
