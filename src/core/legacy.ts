// 물려줄 것 (계획 23, 12-22 사용자 "유전 깊게"): 은퇴할 때 성적이 유전자에 남고, 아이가 하나마다 절반 확률로 받음
import { rand, type Rng } from './rng';
import type { Athlete, Stat } from './state';

// state.ts 와 서로 불러오므로 값은 여기 따로 (STATS 와 같은 순서)
const STATS: readonly Stat[] = ['speed', 'stamina', 'power', 'guts', 'wits'];

export const LEGACY_IDS = [...STATS.map((k) => `grow:${k}`), 'champ', 'iron'] as const;
export const LEGACY_NAMES: Record<string, string> = {
  'grow:speed': '속도 성장', 'grow:stamina': '지구력 성장', 'grow:power': '힘 성장', 'grow:guts': '근성 성장', 'grow:wits': '판단 성장',
  champ: '우승 혈통', iron: '강철 체력',
};
export const LEGACY_TEXT: Record<string, string> = {
  champ: '경기 세기 +1%', iron: '휴식 회복 +10', ...Object.fromEntries(STATS.map((k) => [`grow:${k}`, '그 능력 훈련 +10%'])),
};
const MAX_KEPT = 4, MAX_BORN = 3;

// 이번 선수 생활 성적: 우승 1번 → 가장 높은 능력 성장, 우승 5번 → 우승 혈통, 경기 12번 → 강철 체력
export function earnedLegacy(a: Athlete): string[] {
  const c = a.career, out: string[] = [];
  if (c.wins >= 1) out.push(`grow:${STATS.reduce((best, k) => (c.stats[k] > c.stats[best] ? k : best), STATS[0])}`);
  if (c.wins >= 5) out.push('champ');
  if (c.races >= 12) out.push('iron');
  return out;
}

export const legacyOf = (a: Athlete): string[] => [...new Set([...(a.legacy ?? []), ...earnedLegacy(a)])].slice(0, MAX_KEPT);

export function inheritLegacy(r: Rng, mom: string[], dad: string[]): string[] {
  const got: string[] = [];
  for (const id of new Set([...mom, ...dad])) if (rand(r) < 0.5) got.push(id); // 둘 다 가진 것도 50% (화면 표시와 같게)
  return got.slice(0, MAX_BORN);
}

export const growMult = (a: Athlete, stat: Stat): number => (a.legacy?.includes(`grow:${stat}`) ? 1.1 : 1);
export const champMult = (a: Athlete): number => (a.legacy?.includes('champ') ? 1.01 : 1);
export const ironHeal = (a: Athlete): number => (a.legacy?.includes('iron') ? 10 : 0);
