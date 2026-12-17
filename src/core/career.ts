// 능력치 상한, 커리어 단계 (설계 6-6, 계획 2 시작값)
import { breakBonus } from './breakthrough';
import { express, type Genome } from './genome';
import { randInt, type Rng } from './rng';
import type { Athlete } from './state';

export const BASE_CAP = [600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500] as const;

export function statCap(a: Athlete, breakLevel: number): number {
  return BASE_CAP[a.grade] * (1 + 0.5 * express(a.genome).potential / 24) * (1 + breakBonus(a.grade, breakLevel));
}

export function careerLength(r: Rng, genome: Genome): number {
  const traits = express(genome).traits;
  if (traits.includes('ageless')) return 10;
  return Math.min(10, 6 + randInt(r, 5) + (traits.includes('longPrime') ? 1 : 0));
}

export type Phase = '신인' | '성장기' | '전성기' | '하락기';

export function phase(a: Athlete): Phase {
  const t = (a.career.season - 1) / a.career.length;
  return t < 0.1 ? '신인' : t < 0.35 ? '성장기' : t < 0.75 ? '전성기' : '하락기';
}

export function growthMult(a: Athlete): number {
  return { 신인: 1.0, 성장기: 1.2, 전성기: 1.0, 하락기: 0.5 }[phase(a)];
}

export function raceMult(a: Athlete): number {
  return { 신인: 1.0, 성장기: 1.0, 전성기: 1.05, 하락기: 0.97 }[phase(a)];
}
