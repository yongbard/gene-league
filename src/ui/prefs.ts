// 연출 설정 (계획 19): 기기 저장소 gl-prefs (저장 파일 밖). 못 쓰면 이번 실행만
export interface Prefs { reveal: 'normal' | 'fast' | 'result'; still: boolean }
const KEY = 'gl-prefs';
const DEFAULT: Prefs = { reveal: 'normal', still: false };
let cur: Prefs | null = null;

export function prefs(): Prefs {
  if (cur) return cur;
  try {
    const p = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Partial<Prefs>;
    cur = { reveal: ['normal', 'fast', 'result'].includes(p.reveal as string) ? p.reveal! : DEFAULT.reveal, still: p.still === true };
  } catch { cur = { ...DEFAULT }; }
  return cur;
}

export function setPrefs(p: Partial<Prefs>): void {
  cur = { ...prefs(), ...p };
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(cur)); } catch { /* 이번 실행만 */ }
}

// 움직임 줄이기: 기기 설정이거나 게임 설정
export const stillMotion = (): boolean => prefs().still || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
