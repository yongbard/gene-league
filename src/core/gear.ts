// 신발 사기 (계획 10): 연구소에 있는 선수에게 바로 신김. 원래 신발은 버림
import { GEAR } from '../data/gear';
import type { GameState, Result } from './state';

export function buyGear(s: GameState, athleteId: string, gearId: string): Result<void> {
  const a = s.athletes.find((x) => x.id === athleteId);
  const g = GEAR.find((x) => x.id === gearId);
  if (!a || !g) return { ok: false, reason: '살 수 없어요' };
  if (a.gear === g.id) return { ok: false, reason: '이미 신고 있어요' };
  if (s.funds < g.price) return { ok: false, reason: '연구소 자금 부족' };
  s.funds -= g.price;
  a.gear = g.id;
  return { ok: true, value: undefined };
}
