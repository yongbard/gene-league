// 기술 배우기와 힌트 (설계 6-4, 6-6 인자 계승)
import { SKILLS } from '../data/skills';
import { rand, type Rng } from './rng';
import type { Athlete, GameState, GeneRecord, Result } from './state';

export const MAX_HINT = 3;

export function skillCost(a: Athlete, id: string): number {
  const k = SKILLS.find((x) => x.id === id);
  return k ? Math.round(k.cost * (1 - 0.1 * Math.min(MAX_HINT, a.career.hints[id] ?? 0))) : Infinity;
}

export function addHint(a: Athlete, id: string): void {
  a.career.hints[id] = Math.min(MAX_HINT, (a.career.hints[id] ?? 0) + 1);
}

export function learnSkill(s: GameState, athleteId: string, skillId: string): Result<void> {
  const a = s.athletes.find((x) => x.id === athleteId);
  const k = SKILLS.find((x) => x.id === skillId);
  if (!a || !k) return { ok: false, reason: '선수나 기술을 찾을 수 없음' };
  if (k.kind === 'unique') return { ok: false, reason: '고유 기술은 배울 수 없음' };
  if (a.career.skills.includes(skillId)) return { ok: false, reason: '이미 배움' };
  const cost = skillCost(a, skillId);
  if (a.career.skillPoints < cost) return { ok: false, reason: '기술 점수 부족' };
  a.career.skillPoints -= cost;
  a.career.skills.push(skillId);
  return { ok: true, value: undefined };
}

// 부모 유전자 주인이 배웠던 일반 기술마다 20% 로 힌트 1
export function inheritHints(r: Rng, child: Athlete, parents: GeneRecord[]): void {
  for (const p of parents) for (const id of p.skills) if (!id.startsWith('u:') && rand(r) < 0.2) addHint(child, id);
}
