// 임무·출석 화면과 기록 연결 (계획 19)
import { record } from '../core/daily';
import { dayNumber } from '../core/gacha';
import type { GameState } from '../core/state';
import type { TurnReport } from '../core/turn';

export const today = (): number => dayNumber(new Date());

export function recordTurn(s: GameState, day: number, r: TurnReport): void {
  const mine = r.races.flatMap((x) => x.mine);
  record(s, day, 'train', r.trained.length);
  record(s, day, 'race', mine.length);
  record(s, day, 'win', mine.filter((m) => m.place === 1).length);
  record(s, day, 'explore', r.explores.length);
  record(s, day, 'turn', 1);
}
