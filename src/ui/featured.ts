// 연구소 대표 선수 2명 (계획 18 설계 11번, 계획 19 사용자 "대표 선수는 2명"): 고른 선수는 저장 파일 밖 기기 저장소에 "id1,id2".
// 떠난 선수 자리는 등급이 높은 선수로 채움
import type { Athlete, GameState } from '../core/state';

const KEY = 'gl-featured';
let picked: string[] | undefined; // 기기 저장소를 못 써도 이번 실행 동안은 유지

const store = (): Storage | null => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

function stored(): string[] {
  if (picked) return picked;
  try { return (store()?.getItem(KEY) ?? '').split(',').filter(Boolean); } catch { return []; }
}

export function featuredPair(s: GameState): Athlete[] {
  const keep = stored().map((id) => s.athletes.find((a) => a.id === id)).filter((a): a is Athlete => !!a);
  const rest = s.athletes.filter((a) => !keep.includes(a)).sort((a, b) => b.grade - a.grade); // sort 는 같은 등급이면 순서 그대로
  return [...keep, ...rest].slice(0, 2);
}

// 고른 선수가 왼쪽, 원래 왼쪽은 오른쪽으로
export function setFeatured(id: string, s?: GameState): void {
  const prev = s ? featuredPair(s).map((a) => a.id) : stored();
  picked = id ? [id, ...prev.filter((x) => x !== id)].slice(0, 2) : [];
  try { store()?.setItem(KEY, picked.join(',')); } catch { /* 사생활 보호 모드: 이번 실행만 */ }
}
