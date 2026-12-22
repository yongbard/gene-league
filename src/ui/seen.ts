// 보관함 빨간 숫자 (계획 19): 본 대기 선수·유전자 id 는 기기 저장소 gl-seen (저장 파일 밖). 못 쓰면 이번 실행만
import type { GameState } from '../core/state';

const KEY = 'gl-seen';
let seen: Set<string> | null = null;

function load(): Set<string> {
  if (seen) return seen;
  try { seen = new Set(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '[]') as string[]); } catch { seen = new Set(); }
  return seen;
}

export const boxItems = (s: GameState): string[] => [...s.waiting.map((a) => a.id), ...s.genes.map((g) => g.id)];
export const newBoxCount = (s: GameState): number => boxItems(s).filter((id) => !load().has(id)).length;

// 지금 보관함에 있는 것만 남겨 저장이 끝없이 커지지 않게
export function markBoxSeen(s: GameState): void {
  seen = new Set(boxItems(s));
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify([...seen])); } catch { /* 이번 실행만 */ }
}
