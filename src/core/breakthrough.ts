// 중복 → 돌파 → 코인 (설계 8)
import { UNIQUE_MIN, type Grade } from './grades';
import type { GameState, Result } from './state';

export const MAX_BREAK = 4;
export const COIN_BY_GRADE = [1, 2, 4, 8, 20, 40, 80, 160, 320, 640] as const;

export function addDuplicate(s: GameState, kind: 'char' | 'coach', id: string, grade: Grade): 'new' | 'break' | 'coins' {
  const owned = kind === 'char' ? s.charBreak : s.coachBreak;
  if (!(id in owned)) { owned[id] = 0; return 'new'; }
  if (owned[id] < MAX_BREAK) { owned[id]++; return 'break'; }
  s.coins += COIN_BY_GRADE[grade];
  return 'coins';
}

export function lowBreakCap(g: Grade): number {
  return g <= 1 ? 1 : g <= 3 ? 2 : 0;
}

// 일반 ~ 영웅: 같은 등급 선수 1명(연구소 또는 대기 명단)을 재료로 1돌
export function lowBreak(s: GameState, athleteId: string, materialId: string): Result<number> {
  const all = [...s.athletes, ...s.waiting];
  const a = all.find((x) => x.id === athleteId), m = all.find((x) => x.id === materialId);
  if (!a || !m || a === m) return { ok: false, reason: '선수를 찾을 수 없음' };
  if (a.characterId || a.grade >= UNIQUE_MIN) return { ok: false, reason: '고유 캐릭터는 중복으로 돌파함' };
  if (m.grade !== a.grade) return { ok: false, reason: '같은 등급 선수만 재료가 됨' };
  if (a.lowBreak >= lowBreakCap(a.grade)) return { ok: false, reason: '돌파 상한' };
  s.athletes = s.athletes.filter((x) => x !== m);
  s.waiting = s.waiting.filter((x) => x !== m);
  s.pending = s.pending.filter((p) => p.athleteId !== m.id);
  return { ok: true, value: ++a.lowBreak };
}

export function breakBonus(grade: Grade, level: number): number {
  return (grade >= UNIQUE_MIN ? 0.05 : 0.025) * level;
}
