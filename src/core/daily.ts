// 매일 할 일 (계획 19, 12-22 사용자 "필요한 기능 추가, 다 승인"): 일일·주간 임무와 7일 출석.
// 날짜(day: 기기 현지 날 번호)는 화면 쪽에서 넘김 (규칙 코드는 Date 를 안 씀)
import type { GameState, Result } from './state';

export type DailyKey = 'train' | 'race' | 'win' | 'pull' | 'birth' | 'turn' | 'explore';
export interface Daily {
  day: number; week: number;
  counts: Partial<Record<DailyKey, number>>; claimed: string[];
  wcounts: Partial<Record<DailyKey, number>>; wclaimed: string[];
  attendDay: number; attendN: number; // 마지막으로 출석 보상을 받은 날, 이번 7일 중 받은 칸 수
}
export interface Reward { gems?: number; funds?: number; coins?: number }
export interface Mission { id: string; text: string; key: DailyKey | 'all'; goal: number; reward: Reward }

// 보상 (계획 19 검토: 처음 값이 일주일 뽑기 약 38번이라 경기 보상보다 커서 줄임 → 약 20번)
export const DAILY: Mission[] = [
  { id: 'd-train', text: '훈련 5번 하기', key: 'train', goal: 5, reward: { gems: 30 } },
  { id: 'd-race', text: '경기에 1번 나가기', key: 'race', goal: 1, reward: { gems: 30 } },
  { id: 'd-turn', text: '턴 3번 넘기기', key: 'turn', goal: 3, reward: { funds: 300 } },
  { id: 'd-pull', text: '뽑기 1번 하기', key: 'pull', goal: 1, reward: { gems: 20 } },
  { id: 'd-all', text: '오늘 임무 모두 끝내기', key: 'all', goal: 1, reward: { gems: 50 } },
];
export const WEEKLY: Mission[] = [
  { id: 'w-win', text: '경기 3번 우승하기', key: 'win', goal: 3, reward: { gems: 200 } },
  { id: 'w-birth', text: '합성 2번 하기', key: 'birth', goal: 2, reward: { gems: 150 } },
  { id: 'w-turn', text: '턴 20번 넘기기', key: 'turn', goal: 20, reward: { gems: 100 } },
  { id: 'w-race', text: '경기에 6번 나가기 (선수마다 셈)', key: 'race', goal: 6, reward: { funds: 1500 } }, // 계획 20 검토: 탐험은 시즌이 바뀔 때만이라 뺌
];
export const ATTEND: Reward[] = [{ gems: 50 }, { funds: 500 }, { gems: 80 }, { funds: 800 }, { gems: 100 }, { coins: 20 }, { gems: 500 }];

const weekOf = (day: number) => Math.floor((day + 3) / 7); // 월요일 시작

export function dailyOf(s: GameState, day: number): Daily {
  const d = (s.daily ??= { day, week: weekOf(day), counts: {}, claimed: [], wcounts: {}, wclaimed: [], attendDay: -1, attendN: 0 });
  if (d.day !== day) { d.day = day; d.counts = {}; d.claimed = []; }
  if (d.week !== weekOf(day)) { d.week = weekOf(day); d.wcounts = {}; d.wclaimed = []; }
  return d;
}

export function record(s: GameState, day: number, key: DailyKey, n = 1): void {
  if (n <= 0) return;
  const d = dailyOf(s, day);
  d.counts[key] = (d.counts[key] ?? 0) + n;
  d.wcounts[key] = (d.wcounts[key] ?? 0) + n;
}

const give = (s: GameState, r: Reward) => { s.gems += r.gems ?? 0; s.funds += r.funds ?? 0; s.coins += r.coins ?? 0; };

export function progress(s: GameState, day: number, m: Mission): number {
  const d = dailyOf(s, day);
  if (m.key === 'all') return DAILY.every((x) => x.key === 'all' || d.claimed.includes(x.id)) ? 1 : 0;
  return Math.min(m.goal, (WEEKLY.includes(m) ? d.wcounts : d.counts)[m.key] ?? 0);
}

export const isClaimed = (s: GameState, day: number, m: Mission): boolean => {
  const d = dailyOf(s, day);
  return (WEEKLY.includes(m) ? d.wclaimed : d.claimed).includes(m.id);
};

export function claimMission(s: GameState, day: number, id: string): Result<Reward> {
  const m = [...DAILY, ...WEEKLY].find((x) => x.id === id);
  if (!m) return { ok: false, reason: '없는 임무' };
  if (isClaimed(s, day, m)) return { ok: false, reason: '이미 받았어요' };
  if (progress(s, day, m) < m.goal) return { ok: false, reason: '아직 다 못 했어요' };
  const d = dailyOf(s, day);
  (WEEKLY.includes(m) ? d.wclaimed : d.claimed).push(m.id);
  give(s, m.reward);
  return { ok: true, value: m.reward };
}

export const missionsReady = (s: GameState, day: number): number =>
  [...DAILY, ...WEEKLY].filter((m) => !isClaimed(s, day, m) && progress(s, day, m) >= m.goal).length;

export const attendReady = (s: GameState, day: number): boolean => dailyOf(s, day).attendDay !== day;

// 받은 칸 번호(1 ~ 7)를 돌려줌
export function claimAttend(s: GameState, day: number): Result<number> {
  const d = dailyOf(s, day);
  if (d.attendDay === day) return { ok: false, reason: '오늘은 이미 받았어요' };
  d.attendN = (d.attendN % 7) + 1;
  d.attendDay = day;
  give(s, ATTEND[d.attendN - 1]);
  return { ok: true, value: d.attendN };
}
