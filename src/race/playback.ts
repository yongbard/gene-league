// 재생 기록을 화면 시간으로 (계획 3): 보간, 레인 폭, 재생 빠르기
import type { RaceDef } from '../data/races';
import { hurdleXs, type Replay } from '../core/sim';

export const TRACK_UNITS = 160; // 코스 길이를 3D 월드에서 160 단위로
export const PLAY_SECONDS: Record<RaceDef['distance'], number> = { short: 24, mile: 28, middle: 32, long: 36 };

export const laneWidth = (n: number): number => Math.min(1.25, 12 / n);

// 장애물 자리를 3D 단위로 (계획 6)
export const hurdleUnits = (rp: Replay): number[] => hurdleXs(rp.length).map((h) => (h / rp.length) * TRACK_UNITS);

// 우승 시각을 PLAY_SECONDS 에 맞추는 빠르기 (경기 초 / 화면 초)
export const playRate = (rp: Replay, distance: RaceDef['distance']): number => Math.min(...rp.finish) / PLAY_SECONDS[distance];

// 경기 시각 t 의 위치(m). 프레임 사이는 직선 보간, 결승 뒤는 조금 미끄러져 length + 3 에서 멈춤
export function positionsAt(rp: Replay, t: number): number[] {
  const k = Math.max(0, Math.min(rp.x.length - 2, Math.floor(t / rp.step)));
  const f = Math.min(1, Math.max(0, t / rp.step - k));
  return rp.ids.map((_, i) => (t >= rp.finish[i]
    ? rp.length + Math.min(3, (t - rp.finish[i]) * 2)
    : rp.x[k][i] + (rp.x[k + 1][i] - rp.x[k][i]) * f));
}
