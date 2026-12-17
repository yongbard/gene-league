// 등급 10단계와 확률 표 (설계 6-2, 7)
import { pick, type Rng } from './rng';

export type Grade = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export const GRADE_NAMES = ['일반', '고급', '희귀', '영웅', '유니크', '전설', '신화', '초월', '불멸', '기원'] as const;
export const BIRTH_RATES = [50, 28, 14, 5.5, 2, 0.4, 0.08, 0.015, 0.004, 0.001] as const;
export const GACHA_RATES = [45, 28, 16, 7, 3, 0.8, 0.2] as const;
export const UNIQUE_MIN = 4;
export const GACHA_MAX = 6;

// 부모 등급 평균에 비례해 최대 1.5배 (둘 다 기원일 때)
export function parentMultiplier(a: Grade, b: Grade): number {
  return 1 + 0.5 * ((a + b) / 2) / 9;
}

// 유니크 이상 확률에 배수를 곱하고 늘어난 만큼 일반에서 뺀다
export function birthRates(a: Grade, b: Grade): number[] {
  const m = parentMultiplier(a, b);
  const t = BIRTH_RATES.map((p, g) => (g >= UNIQUE_MIN ? p * m : p));
  t[0] -= t.reduce((x, y) => x + y, 0) - 100;
  return t;
}

function roll(r: Rng, rates: readonly number[], atLeast = 0): Grade {
  return pick(r, rates.map((p, g) => [g as Grade, g >= atLeast ? p : 0] as const));
}

export function rollBirthGrade(r: Rng, a: Grade, b: Grade, atLeast?: Grade): Grade {
  return roll(r, birthRates(a, b), atLeast);
}

export function rollGachaGrade(r: Rng, atLeast?: Grade): Grade {
  return roll(r, GACHA_RATES, atLeast);
}
