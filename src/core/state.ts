// 게임 상태 하나 (계획 1 작업 5). 함수들은 성공할 때만 이 객체를 바꾼다
import type { Genome } from './genome';
import type { Grade } from './grades';
import { makeRng, type Rng } from './rng';

export interface Athlete {
  id: string;
  grade: Grade;
  genome: Genome;
  characterId?: string;
  lowBreak: number; // 일반 ~ 영웅 돌파
  origin: 'gacha' | 'birth';
  parents?: [string, string];
}

export interface GeneRecord { id: string; grade: Grade; genome: Genome; usesLeft: number; source: 'retired' | 'sample'; characterId?: string }
export interface RetiredCoach { id: string; grade: Grade; athleteId: string; characterId?: string }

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
}

export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };

export const LAB_SLOTS = 5;
export const WAITING_MAX = 30;

export function newGame(seed: number): GameState {
  return {
    version: 1, rng: makeRng(seed), gems: 3000, funds: 1000, coins: 0, nextId: 1,
    athletes: [], waiting: [], genes: [], charBreak: {}, coachBreak: {}, retiredCoaches: [],
    pity: { athlete: 0, coach: 0, birthStep: 0, birthGauge: 0 },
  };
}

export function newId(s: GameState, prefix: string): string {
  return `${prefix}${s.nextId++}`;
}

// 연구소 칸이 남으면 연구소, 아니면 대기 명단 (자리 확인은 부르는 쪽에서 먼저)
export function placeAthlete(s: GameState, a: Athlete): void {
  (s.athletes.length < LAB_SLOTS ? s.athletes : s.waiting).push(a);
}

export function freeSeats(s: GameState): number {
  return LAB_SLOTS - s.athletes.length + WAITING_MAX - s.waiting.length;
}
