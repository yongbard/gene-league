// 저장·불러오기·내보내기 (설계 13: 기기 안 저장 + 백업)
import { LOCI } from '../data/loci';
import { BIRTH_PITY } from './birth';
import { STATS, type GameState } from './state';

export const SAVE_KEY = 'geneLeague.save.v1';
export const BROKEN_KEY = 'geneLeague.save.broken';

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

// 불러온 저장(특히 붙여 넣은 글)은 믿을 수 없음: 나중에 합성·표시에서 멈추지 않게 구조까지 확인
const validGenome = (g: unknown) => isObj(g) && LOCI.every((l) => Array.isArray(g[l.id]) && (g[l.id] as unknown[]).length === 2
  && (g[l.id] as unknown[]).every((a) => isObj(a) && typeof a.id === 'string' && typeof a.dom === 'boolean'));
const validCareer = (c: unknown) => isObj(c) && isObj(c.stats) && STATS.every((k) => isNum((c.stats as Record<string, unknown>)[k]))
  && ['hp', 'condition', 'season', 'length', 'injured', 'skillPoints', 'wins', 'races'].every((k) => isNum(c[k]))
  && Array.isArray(c.skills) && Array.isArray(c.coaches) && c.coaches.length === 3 && isObj(c.hints) && isObj(c.friendship);
const validEntries = (xs: unknown, needGenome: boolean, needCareer = false) => Array.isArray(xs)
  && xs.every((e) => isObj(e) && typeof e.id === 'string' && isNum(e.grade) && (!needGenome || validGenome(e.genome))
    && (!needCareer || validCareer(e.career)));

function valid(x: unknown): x is GameState {
  if (!isObj(x) || x.version !== 1) return false;
  if (!isObj(x.rng) || !isNum(x.rng.s)) return false;
  if (!['gems', 'funds', 'coins', 'nextId'].every((k) => isNum(x[k]))) return false;
  if (!['athletes', 'waiting'].every((k) => validEntries(x[k], true, true)) || !validEntries(x.genes, true)) return false;
  if (!(x.genes as Record<string, unknown>[]).every((g) => Array.isArray(g.skills))) return false;
  if (!validEntries(x.retiredCoaches, false) || !isNum(x.season) || !isNum(x.turn) || !Array.isArray(x.pending)) return false;
  if (!Array.isArray(x.rivals) || !x.rivals.every((l) => isObj(l) && validEntries(l.athletes, true, true) && validEntries([l.ace], true, true))) return false;
  if (!isObj(x.charBreak) || !isObj(x.coachBreak) || !isObj(x.pity)) return false;
  const p = x.pity as Record<string, unknown>;
  if (!Number.isInteger(p.birthStep) || (p.birthStep as number) < 0 || (p.birthStep as number) >= BIRTH_PITY.length) return false;
  return ['athlete', 'coach', 'birthGauge'].every((k) => isNum(p[k]));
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
