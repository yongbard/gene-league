// 저장·불러오기·내보내기 (설계 13: 기기 안 저장 + 백업)
import { CHARACTERS } from '../data/characters';
import { GEAR } from '../data/gear';
import { EVENTS } from '../data/events';
import { LOCI } from '../data/loci';
import { BIRTH_PITY } from './birth';
import { LEGACY_IDS } from './legacy';
import { STRATEGIES } from './race';
import { fitLab, STATS, type GameState } from './state';

export const SAVE_KEY = 'geneLeague.save.v1';
export const BROKEN_KEY = 'geneLeague.save.broken';

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

// 불러온 저장(특히 붙여 넣은 글)은 믿을 수 없음: 나중에 합성·표시에서 멈추거나, 화면에 글이 그대로 끼어들지 않게
// 화면에 나가는 값은 모두 숫자·정해진 목록 안의 글인지까지 확인
const isInt = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
const isStr = (x: unknown) => typeof x === 'string';
const allValues = (o: unknown, f: (v: unknown) => boolean) => isObj(o) && Object.values(o).every(f);
const validGenome = (g: unknown) => isObj(g) && LOCI.every((l) => Array.isArray(g[l.id]) && (g[l.id] as unknown[]).length === 2
  && (g[l.id] as unknown[]).every((a) => isObj(a) && isStr(a.id) && typeof a.dom === 'boolean'));
const validTarget = (t: unknown) => t === null || (isObj(t) && /^[LC]\d-\d{1,2}$/.test(String(t.raceId)) && isNum(t.place) && typeof t.met === 'boolean');
const validCareer = (c: unknown) => isObj(c) && isObj(c.stats) && STATS.every((k) => isNum((c.stats as Record<string, unknown>)[k]))
  && ['hp', 'season', 'length', 'injured', 'skillPoints', 'wins', 'races'].every((k) => isNum(c[k])) && isInt(c.condition, 0, 4)
  && Array.isArray(c.skills) && c.skills.every(isStr) && Array.isArray(c.coaches) && c.coaches.length === 3
  && c.coaches.every((x) => x === null || isStr(x)) && allValues(c.hints, isNum) && allValues(c.friendship, isNum)
  && typeof c.slump === 'boolean' && validTarget(c.target);
const CHAR_IDS = new Set(CHARACTERS.map((c) => c.id));
const GEAR_IDS = new Set(GEAR.map((g) => g.id));
const validEntries = (xs: unknown, needGenome: boolean, needCareer = false) => Array.isArray(xs)
  && xs.every((e) => isObj(e) && isStr(e.id) && isInt(e.grade, 0, 9) && (!needGenome || validGenome(e.genome))
    && (e.characterId === undefined || CHAR_IDS.has(e.characterId as string))
    && (!needCareer || (validCareer(e.career) && isInt(e.lowBreak ?? 0, 0, 4) && (e.kin === undefined || validPair(e.kin, 0)) && (e.gear === undefined || GEAR_IDS.has(e.gear as string)))));
// 가계도: 화면 글·그림 파일 이름으로 쓰이므로 글자 모양까지, 깊이는 2대까지
const word = (x: unknown) => typeof x === 'string' && /^[a-z0-9_]{0,24}$/.test(x);
const validLook = (l: unknown) => isObj(l) && ['heavy', 'wing', 'ocean', 'mix', 'plain'].includes(l.species as string)
  && ['hairStyle', 'hairColor', 'skin', 'uniform'].every((k) => word(l[k])) && ['male', 'female', 'muscular'].includes(l.body as string)
  && typeof l.wing === 'boolean' && typeof l.fin === 'boolean' && (l.acc === undefined || (Array.isArray(l.acc) && l.acc.every(word)))
  && (l.outfit === undefined || (isObj(l.outfit) && ['shirt', 'shorts', 'shoes'].every((k) => word((l.outfit as Record<string, unknown>)[k]))
    && ['shirt', 'tank'].includes((l.outfit as Record<string, unknown>).top as string)
    && ((l.outfit as Record<string, unknown>).wings === undefined || word((l.outfit as Record<string, unknown>).wings))));
const validKin = (k: unknown, depth: number): boolean => isObj(k) && typeof k.id === 'string' && /^[a-z0-9-]{1,40}$/.test(k.id)
  && isInt(k.grade, 0, 9) && (k.characterId === undefined || CHAR_IDS.has(k.characterId as string)) && (k.sample === undefined || k.sample === true)
  && validLook(k.look) && (k.parents === undefined || (depth < 1 && validPair(k.parents, depth + 1)));
const validPair = (p: unknown, depth: number) => Array.isArray(p) && p.length === 2 && p.every((k) => validKin(k, depth));
const validGene = (g: Record<string, unknown>) => isNum(g.usesLeft) && ['retired', 'sample'].includes(g.source as string)
  && Array.isArray(g.skills) && g.skills.every(isStr) && (g.kin === undefined || validKin(g.kin, 0));

// 임무 기록 (계획 19): 숫자 칸과 받은 임무 id 목록만
const counts = (o: unknown) => allValues(o, (v) => isInt(v, 0, 1e7)) && Object.keys(o as object).length <= 16;
const ids = (a: unknown) => Array.isArray(a) && a.length <= 32 && a.every((m) => typeof m === 'string' && /^[dw]-[a-z]{1,12}$/.test(m));
const validDaily = (d: unknown) => isObj(d) && ['day', 'week', 'attendDay'].every((k) => isInt(d[k], -1, 1e7)) && isInt(d.attendN, 0, 7)
  && counts(d.counts) && counts(d.wcounts) && ids(d.claimed) && ids(d.wclaimed);

const MUTANTS = new Set(LOCI.flatMap((l) => l.pool.filter((a) => a.mutationOnly).map((a) => a.id)));

function validRaceLive(r: unknown): boolean {
  if (!isObj(r) || !isInt(r.season, 1, 1e6) || !isInt(r.turn, 1, 24) || !isObj(r.strategies)) return false;
  const e = Object.entries(r.strategies);
  if (r.spurts !== undefined && !(isObj(r.spurts) && Object.keys(r.spurts).length <= 8 && Object.values(r.spurts).every((t) => isNum(t) && (t as number) >= 0 && (t as number) <= 600))) return false;
  return e.length <= 8 && e.every(([, v]) => STRATEGIES.includes(v as never));
}

function validBoard(b: unknown): boolean {
  if (!isObj(b) || !isInt(b.season, 1, 1e6) || !isInt(b.turn, 1, 24) || !isObj(b.spots)) return false;
  return Object.entries(b.spots).every(([k, v]) => STATS.includes(k as never) && Array.isArray(v) && v.length <= 32 && v.every(isStr));
}

function valid(x: unknown): x is GameState {
  if (!isObj(x) || x.version !== 1) return false;
  if (!isObj(x.rng) || !isNum(x.rng.s)) return false;
  if (!['gems', 'funds', 'coins', 'nextId'].every((k) => isNum(x[k]))) return false;
  if (!['athletes', 'waiting'].every((k) => validEntries(x[k], true, true)) || !validEntries(x.genes, true)) return false;
  if (!(x.genes as Record<string, unknown>[]).every(validGene)) return false;
  if (x.marketBought !== undefined && !(Array.isArray(x.marketBought) && x.marketBought.every((m) => typeof m === 'string' && /^m\d{1,7}-\d{1,2}-\d$/.test(m)))) return false;
  if (!validEntries(x.retiredCoaches, false) || !(x.retiredCoaches as Record<string, unknown>[]).every((c) => STATS.includes(c.focus as never) && isStr(c.athleteId))) return false;
  // 계획 23: 물려줄 것·발견 기록은 그 칸만 버림
  for (const e of [...(x.athletes as Record<string, unknown>[]), ...(x.waiting as Record<string, unknown>[]), ...(x.genes as Record<string, unknown>[])]) {
    if (e.legacy !== undefined && !(Array.isArray(e.legacy) && e.legacy.length <= 4 && e.legacy.every((k) => (LEGACY_IDS as readonly unknown[]).includes(k)))) delete e.legacy;
  }
  if (x.found !== undefined && !(Array.isArray(x.found) && x.found.length <= 64 && x.found.every((k) => MUTANTS.has(k as string)))) delete x.found;
  if (x.raceLive !== undefined && !validRaceLive(x.raceLive)) delete x.raceLive;
  if (x.nemesis !== undefined && !(isObj(x.nemesis) && isInt(x.nemesis.w, 0, 1e6) && isInt(x.nemesis.l, 0, 1e6))) delete x.nemesis;
  if (x.hall !== undefined && !(Array.isArray(x.hall) && x.hall.length <= 60 && x.hall.every((h) => isObj(h) && isStr(h.id) && /^a\d{1,7}$/.test(h.id as string)
    && isInt(h.grade, 0, 9) && validLook(h.look) && ['wins', 'races', 'seasons', 'season'].every((k) => isInt(h[k], 0, 1e6))
    && (h.characterId === undefined || CHARACTERS.some((c) => c.id === h.characterId))
    && (h.legacy === undefined || (Array.isArray(h.legacy) && h.legacy.every((k) => (LEGACY_IDS as readonly unknown[]).includes(k))))))) delete x.hall; // 진행 중 경기만 버림
  if (x.board !== undefined && !validBoard(x.board)) delete x.board; // 훈련 칸 코치만 버림 (다음에 새로 뽑힘)
  if (x.daily !== undefined && !validDaily(x.daily)) delete x.daily; // 임무 기록만 버림 (계획 19 검토: 저장 전체를 잃지 않게)
  if (!isInt(x.season, 1, 1e6) || !isInt(x.turn, 1, 24)) return false;
  if (!isInt(x.league, 0, 4) || !allValues(x.standings, isNum)) return false;
  const lab = new Set((x.athletes as Record<string, unknown>[]).map((a) => a.id));
  if (!Array.isArray(x.pending) || !x.pending.every((e) => isObj(e) && lab.has(e.athleteId) && EVENTS.some((ev) => ev.id === e.eventId))) return false;
  if (!Array.isArray(x.rivals) || !x.rivals.every((l) => isObj(l) && isStr(l.name) && validEntries(l.athletes, true, true)
    && validEntries([l.ace], true, true) && isObj(l.ace) && isStr(l.ace.aceName))) return false;
  if (!allValues(x.charBreak, (v) => isInt(v, 0, 4)) || !allValues(x.coachBreak, (v) => isInt(v, 0, 4)) || !isObj(x.pity)) return false;
  const p = x.pity as Record<string, unknown>;
  if (!isInt(p.birthStep, 0, BIRTH_PITY.length - 1)) return false;
  return ['athlete', 'coach', 'birthGauge'].every((k) => isNum(p[k]));
}

function parse(text: string): GameState | null {
  try {
    const x: unknown = JSON.parse(text);
    if (!valid(x)) return null;
    fitLab(x);
    return x;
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
