// 저장·불러오기·내보내기 (설계 13: 기기 안 저장 + 백업)
import type { GameState } from './state';

export const SAVE_KEY = 'geneLeague.save.v1';
export const BROKEN_KEY = 'geneLeague.save.broken';

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function valid(x: unknown): x is GameState {
  if (!isObj(x) || x.version !== 1) return false;
  if (!isObj(x.rng) || !isNum(x.rng.s)) return false;
  if (!['gems', 'funds', 'coins', 'nextId'].every((k) => isNum(x[k]))) return false;
  if (!['athletes', 'waiting', 'genes', 'retiredCoaches'].every((k) => Array.isArray(x[k]))) return false;
  if (!isObj(x.charBreak) || !isObj(x.coachBreak) || !isObj(x.pity)) return false;
  return ['athlete', 'coach', 'birthStep', 'birthGauge'].every((k) => isNum((x.pity as Record<string, unknown>)[k]));
}

function parse(text: string): GameState | null {
  try {
    const x: unknown = JSON.parse(text);
    return valid(x) ? x : null;
  } catch {
    return null;
  }
}

// 저장소 접근은 사파리 개인 창 등에서 예외가 날 수 있어 모두 감쌈
export function save(st: Store, s: GameState): boolean {
  try {
    st.setItem(SAVE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function load(st: Store): GameState | null {
  let raw: string | null;
  try {
    raw = st.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  const s = parse(raw);
  if (!s) {
    try { st.setItem(BROKEN_KEY, raw); } catch { /* 보관도 못 하면 그냥 새 게임 */ }
  }
  return s;
}

export function exportSave(s: GameState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function importSave(text: string): GameState | null {
  try {
    const bin = atob(text.trim());
    return parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}
