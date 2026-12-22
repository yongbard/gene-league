// 숙적 연구소 (계획 24, 12-22 사용자 답 5 나: 얼굴과 성격, 도발, 세대마다 같이 강해짐).
// 가장 센 라이벌 연구소(lab5, 오로라 유전체 재단). 리그가 바뀌어도 같은 id·이름으로 다시 만들어져 따라옴
import type { GameState } from './state';

export const NEMESIS_ID = 'lab5';
// 내가 숙적을 이긴 횟수 x 1% (10번까지) 만큼 숙적 에이스가 셈
export const nemesisBoost = (s: GameState): number => 1 + 0.01 * Math.min(10, s.nemesis?.w ?? 0);

// 경기 순서에서 내 가장 잘한 선수와 숙적 가장 잘한 선수를 비교해 전적 (숙적이 안 나왔으면 없음)
export function recordNemesis(s: GameState, order: string[], mine: string[]): 'win' | 'lose' | undefined {
  const lab = s.rivals.find((l) => l.id === NEMESIS_ID);
  if (!lab || !mine.length) return undefined;
  const theirIds = new Set([...lab.athletes, lab.ace].map((a) => a.id));
  const theirs = order.findIndex((id) => theirIds.has(id)), me = order.findIndex((id) => mine.includes(id));
  if (theirs < 0) return undefined;
  const n = (s.nemesis ??= { w: 0, l: 0 });
  if (me < theirs) { n.w++; return 'win'; }
  n.l++;
  return 'lose';
}
