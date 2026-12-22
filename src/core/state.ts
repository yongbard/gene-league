// 게임 상태 하나 (계획 1 작업 5). 함수들은 성공할 때만 이 객체를 바꾼다
import type { Daily } from './daily';
import { careerLength, statCap } from './career';
import type { Genome } from './genome';
import type { Grade } from './grades';
import { makeRng, type Rng } from './rng';
import { newRivals, type RivalLab } from './rivals';
import type { Look, Strategy } from './race';

export type Stat = 'speed' | 'stamina' | 'power' | 'guts' | 'wits';
export const STATS: readonly Stat[] = ['speed', 'stamina', 'power', 'guts', 'wits'];

export interface Target { raceId: string; place: number; met: boolean } // 이번 시즌 이 대회에서 place 등 안

export interface Career {
  stats: Record<Stat, number>;
  hp: number; // 체력 0 ~ 100
  condition: number; // 0 ~ 4 (최악 ~ 최고)
  season: number; // 몇 번째 시즌
  length: number; // 커리어 시즌 수
  injured: number; // 남은 부상 턴
  skills: string[];
  hints: Record<string, number>;
  skillPoints: number;
  coaches: (string | null)[]; // 칸 3
  friendship: Record<string, number>;
  slump: boolean;
  target: Target | null;
  wins: number;
  races: number;
}

export interface Athlete {
  id: string;
  grade: Grade;
  genome: Genome;
  characterId?: string;
  lowBreak: number; // 일반 ~ 영웅 돌파
  origin: 'gacha' | 'birth';
  parents?: [string, string];
  kin?: [Kin, Kin]; // 가계도: 엄마·아빠 (그 부모까지)
  gear?: string; // 신발 id (계획 10, src/data/gear.ts)
  legacy?: string[]; // 부모에게 물려받은 것 (계획 23, src/core/legacy.ts)
  career: Career;
}

// 가계도 한 칸 (계획 5). 부모 유전자가 다 쓰여 지워져도 남게 모습까지 적어 둠. 2대까지만
export interface Kin { id: string; grade: Grade; characterId?: string; sample?: true; look: Look; parents?: [Kin, Kin] }

export interface GeneRecord { id: string; grade: Grade; genome: Genome; usesLeft: number; source: 'retired' | 'sample'; characterId?: string; skills: string[]; kin?: Kin; legacy?: string[] }
export interface RetiredCoach { id: string; grade: Grade; athleteId: string; characterId?: string; focus: Stat } // 은퇴 때 가장 높던 능력을 맡는 훈련형

export interface GameState {
  version: 1;
  rng: Rng;
  gems: number;
  funds: number;
  coins: number;
  nextId: number;
  athletes: Athlete[];
  waiting: Athlete[];
  genes: GeneRecord[];
  charBreak: Record<string, number>; // 가진 고유 캐릭터와 돌파(0 ~ 4)
  coachBreak: Record<string, number>; // 가진 뽑기 코치와 돌파
  retiredCoaches: RetiredCoach[];
  pity: { athlete: number; coach: number; birthStep: number; birthGauge: number };
  season: number;
  turn: number; // 1 ~ 24
  pending: { athleteId: string; eventId: string }[]; // 고를 때까지 턴을 못 넘기는 사건
  rivals: RivalLab[];
  league: number; // 0 루키 ~ 4 챔피언스
  standings: Record<string, number>; // 이번 시즌 연구소 점수 ('me' + 라이벌 id)
  marketBought?: string[]; // 이번 턴 거래소에서 산 제안 id (계획 12)
  daily?: Daily; // 일일·주간 임무와 출석 (계획 19). 예전 저장엔 없음
  board?: Board; // 이번 턴 훈련 칸에 놓인 코치 (계획 20). 지난 턴 것이면 새로 뽑음
  nemesis?: { w: number; l: number }; // 숙적과의 전적, 내 쪽에서 (계획 24)
  hall?: HallEntry[]; // 명예의 전당: 은퇴한 선수 기록 (계획 24)
  found?: string[]; // 처음 본 돌연변이 전용 유전자 (계획 23, 도감)
  raceLive?: RaceLive; // "경기 시작"을 누르고 아직 끝나지 않은 경기 (계획 21). 다시 열면 스퍼트 없이 결과
}

export interface HallEntry { id: string; grade: Grade; characterId?: string; look: Look; wins: number; races: number; seasons: number; season: number; legacy?: string[] }

export interface RaceLive { season: number; turn: number; strategies: Record<string, Strategy>; spurts?: Record<string, number> }

export interface Board { season: number; turn: number; spots: Partial<Record<Stat, string[]>> }

export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };

export const LAB_SLOTS = 2; // 계획 20 (12-22 사용자: 훈련은 2명)
export const WAITING_MAX = 30;

export function newGame(seed: number): GameState {
  const s: GameState = {
    version: 1, rng: makeRng(seed), gems: 3000, funds: 1000, coins: 0, nextId: 1,
    athletes: [], waiting: [], genes: [], charBreak: {}, coachBreak: {}, retiredCoaches: [],
    pity: { athlete: 0, coach: 0, birthStep: 0, birthGauge: 0 },
    season: 1, turn: 1, pending: [], rivals: [], league: 0, standings: {},
  };
  s.rivals = newRivals(s);
  s.standings = resetStandings(s);
  return s;
}

export function resetStandings(s: GameState): Record<string, number> {
  return Object.fromEntries(['me', ...s.rivals.map((l) => l.id)].map((k) => [k, 0]));
}

export function newId(s: GameState, prefix: string): string {
  return `${prefix}${s.nextId++}`;
}

export interface NewAthlete { grade: Grade; genome: Genome; characterId?: string; origin: 'gacha' | 'birth'; parents?: [string, string] }

// 선수를 만들 때는 늘 이 함수로: 커리어 시작값(능력 = 상한의 15%)을 채운다
export function makeAthlete(s: GameState, n: NewAthlete): Athlete {
  const a = { id: newId(s, 'a'), lowBreak: 0, ...n } as Athlete;
  const start = statCap(a, 0) * 0.15;
  a.career = {
    stats: { speed: start, stamina: start, power: start, guts: start, wits: start },
    hp: 100, condition: 2, season: 1, length: careerLength(s.rng, n.genome), injured: 0,
    skills: n.characterId ? [`u:${n.characterId}`] : [], hints: {}, skillPoints: 0,
    coaches: [null, null, null], friendship: {}, slump: false, target: null, wins: 0, races: 0,
  };
  return a;
}

// 연구소 칸이 남으면 연구소, 아니면 대기 명단 (자리 확인은 부르는 쪽에서 먼저)
export function placeAthlete(s: GameState, a: Athlete): void {
  (s.athletes.length < LAB_SLOTS ? s.athletes : s.waiting).push(a);
}

export function freeSeats(s: GameState): number {
  return LAB_SLOTS - s.athletes.length + WAITING_MAX - s.waiting.length;
}

export function moveToLab(s: GameState, waitingId: string): Result<void> {
  const a = s.waiting.find((x) => x.id === waitingId);
  if (!a) return { ok: false, reason: '대기 명단에 없는 선수' };
  if (s.athletes.length >= LAB_SLOTS) return { ok: false, reason: '연구소가 꽉 찼어요. 보관함에서 바꿀 수 있어요' };
  s.waiting = s.waiting.filter((x) => x !== a);
  s.athletes.push(a);
  return { ok: true, value: undefined };
}

// 연구소를 떠나는 선수: 코치 칸과 남은 사건을 비움
function leaveLab(s: GameState, a: Athlete): void {
  a.career.coaches = [null, null, null];
  s.pending = s.pending.filter((p) => p.athleteId !== a.id);
}

// 대기 명단으로 내리면 코치 칸과 남은 사건을 비움
export function moveToWaiting(s: GameState, athleteId: string): Result<void> {
  const a = s.athletes.find((x) => x.id === athleteId);
  if (!a) return { ok: false, reason: '연구소에 없는 선수' };
  if (s.waiting.length >= WAITING_MAX) return { ok: false, reason: '대기 명단이 꽉 참' };
  s.athletes = s.athletes.filter((x) => x !== a);
  leaveLab(s, a);
  s.waiting.push(a);
  return { ok: true, value: undefined };
}

// 연구소가 꽉 찼을 때 보관함 선수를 들임: 같은 자리에 넣고 나간 선수는 대기로
export function swapIn(s: GameState, waitingId: string, athleteId: string): Result<void> {
  const w = s.waiting.find((x) => x.id === waitingId), i = s.athletes.findIndex((x) => x.id === athleteId);
  if (!w || i < 0) return { ok: false, reason: '바꿀 선수가 없음' };
  const out = s.athletes[i];
  leaveLab(s, out);
  s.athletes[i] = w;
  s.waiting = [...s.waiting.filter((x) => x !== w), out];
  return { ok: true, value: undefined };
}

// 예전 저장(연구소 5칸): 등급 높은 2명만 남기고 나머지는 대기로. 대기 칸이 꽉 차도 옮김 (선수를 잃지 않게)
export function fitLab(s: GameState): void {
  if (s.athletes.length <= LAB_SLOTS) return;
  const sorted = [...s.athletes].sort((a, b) => b.grade - a.grade);
  s.athletes = sorted.slice(0, LAB_SLOTS);
  for (const a of sorted.slice(LAB_SLOTS)) { leaveLab(s, a); s.waiting.push(a); }
}
