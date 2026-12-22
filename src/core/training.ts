// 훈련, 휴식, 체력, 컨디션, 부상 (설계 6-6, 계획 2 시작값)
import { growthMult, statCap } from './career';
import { growMult, ironHeal } from './legacy';
import { express } from './genome';
import { rand, randInt } from './rng';
import type { Athlete, GameState, Stat } from './state';

export const CONDITION_MULT = [0.8, 0.9, 1.0, 1.1, 1.2] as const;
// 12-17 사용자 조정: 10·3 → 30·9 (커리어 동안 상한의 70 ~ 80% 까지)
export const TRAIN_MAIN = 30;
export const TRAIN_SUB = 9;
export const SUB_STAT: Record<Stat, Stat> = { speed: 'power', stamina: 'guts', power: 'stamina', guts: 'speed', wits: 'speed' };

export interface TrainOutcome { gains: Partial<Record<Stat, number>>; failed: boolean; hpAfter: number; injured?: number }

// 고유 캐릭터는 도감 돌파, 일반 ~ 영웅은 선수 자신의 돌파
export function breakLevelOf(s: GameState, a: Athlete): number {
  return a.characterId ? (s.charBreak[a.characterId] ?? 0) : a.lowBreak;
}

export function failChance(a: Athlete): number {
  if (a.career.hp >= 50) return 0;
  const p = express(a.genome);
  const k = (p.personality === 'lazy' ? 1.5 : 1) * (p.traits.includes('sturdy') ? 0.5 : 1);
  return Math.min(1, ((50 - a.career.hp) * 1.5 / 100) * k);
}

export function trainMult(a: Athlete, coachBonus: number): number {
  const pers = express(a.genome).personality;
  return (1 + coachBonus) * CONDITION_MULT[a.career.condition] * growthMult(a)
    * (pers === 'diligent' ? 1.15 : pers === 'lazy' ? 0.9 : 1) * (a.career.slump ? 0.8 : 1);
}

export function train(s: GameState, a: Athlete, stat: Stat, coachBonus: number): TrainOutcome {
  const c = a.career;
  const failed = rand(s.rng) < failChance(a);
  c.hp = Math.max(0, c.hp - (stat === 'wits' ? 5 : 20));
  if (failed) {
    c.stats[stat] = Math.max(0, c.stats[stat] - 5);
    c.injured = 3 + randInt(s.rng, 4); // 계획 20: 3 ~ 6턴 (경기 1 ~ 2번 빠짐)
    return { gains: { [stat]: -5 }, failed, hpAfter: c.hp, injured: c.injured };
  }
  const cap = statCap(a, breakLevelOf(s, a)), m = trainMult(a, coachBonus) * growMult(a, stat);
  const gains: Partial<Record<Stat, number>> = {};
  for (const [st, base] of [[stat, TRAIN_MAIN], [SUB_STAT[stat], TRAIN_SUB]] as const) {
    const before = c.stats[st];
    c.stats[st] = Math.min(cap, before + base * m);
    gains[st] = c.stats[st] - before;
  }
  c.skillPoints += 5;
  return { gains, failed, hpAfter: c.hp };
}

export function rest(s: GameState, a: Athlete, recoveryBonus: number): void {
  const p = express(a.genome);
  const heal = 50 * (p.personality === 'lazy' ? 1.3 : 1) + (p.traits.includes('quickRecovery') ? 20 : 0) + recoveryBonus + ironHeal(a);
  a.career.hp = Math.min(100, a.career.hp + heal);
  if (rand(s.rng) < 0.3) a.career.condition = Math.min(4, a.career.condition + 1);
}

export function driftCondition(s: GameState, a: Athlete): void {
  const chance = express(a.genome).personality === 'moody' ? 0.3 : 0.1;
  if (rand(s.rng) < chance) a.career.condition = Math.max(0, Math.min(4, a.career.condition + (randInt(s.rng, 2) ? 1 : -1)));
}
