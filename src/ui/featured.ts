// 연구소 대표 선수 (계획 18, 설계 11번): 고른 선수는 저장 파일 밖 기기 저장소에. 없거나 떠났으면 가장 높은 등급
import type { Athlete, GameState } from '../core/state';

const KEY = 'gl-featured';
let picked: string | undefined; // 기기 저장소를 못 써도 이번 실행 동안은 유지

const store = (): Storage | null => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

export function setFeatured(id: string): void {
  picked = id;
  try { store()?.setItem(KEY, id); } catch { /* 사생활 보호 모드: 이번 실행만 */ }
}

export function featuredAthlete(s: GameState): Athlete | undefined {
  let id = picked;
  if (id === undefined) try { id = store()?.getItem(KEY) ?? undefined; } catch { /* 위와 같음 */ }
  return s.athletes.find((a) => a.id === id) ?? s.athletes.reduce<Athlete | undefined>((best, a) => (!best || a.grade > best.grade ? a : best), undefined);
}
