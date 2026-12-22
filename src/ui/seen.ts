// 보관함 빨간 숫자 (계획 19): 본 대기 선수·유전자 id 는 기기 저장소 gl-seen (저장 파일 밖). 못 쓰면 이번 실행만
import type { GameState } from '../core/state';

const KEY = 'gl-seen';
let mem: string[] = []; // 기기 저장소를 못 쓸 때

function load(): Set<string> {
  try {
    const st = globalThis.localStorage;
    return new Set(st ? (JSON.parse(st.getItem(KEY) ?? '[]') as string[]) : mem);
  } catch { return new Set(mem); }
}

export const boxItems = (s: GameState): string[] => [...s.waiting.map((a) => a.id), ...s.genes.map((g) => g.id)];
export function newBoxCount(s: GameState): number {
  const seen = load();
  return boxItems(s).filter((id) => !seen.has(id)).length;
}

// 지금 보관함에 있는 것만 남겨 저장이 끝없이 커지지 않게
export function markBoxSeen(s: GameState): void {
  mem = boxItems(s);
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(mem)); } catch { /* 이번 실행만 */ }
}
