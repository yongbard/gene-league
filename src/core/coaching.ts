// 코치 칸 3개, 코치 효과, 친밀도와 코치 사건 (설계 7, 계획 2 시작값)
import { COACHES } from '../data/coaches';
import { SKILLS } from '../data/skills';
import { express } from './genome';
import type { Grade } from './grades';
import { rand, randInt } from './rng';
import { addHint } from './skills';
import { STATS, type Athlete, type Board, type GameState, type Result, type Stat } from './state';

export interface CoachInfo { id: string; grade: Grade; kind: 'training' | 'event' | 'support'; focus: string; breakLevel: number }

export function coachInfo(s: GameState, id: string): CoachInfo | null {
  const d = COACHES.find((c) => c.id === id);
  if (d) return id in s.coachBreak ? { id, grade: d.grade, kind: d.kind, focus: d.focus, breakLevel: s.coachBreak[id] } : null;
  const r = s.retiredCoaches.find((c) => c.id === id);
  return r ? { id, grade: r.grade, kind: 'training', focus: r.focus, breakLevel: 0 } : null;
}

export function assignCoach(s: GameState, athleteId: string, slot: 0 | 1 | 2, coachId: string | null): Result<void> {
  const a = s.athletes.find((x) => x.id === athleteId);
  if (!a) return { ok: false, reason: '연구소에 없는 선수' };
  if (coachId !== null) {
    if (!coachInfo(s, coachId)) return { ok: false, reason: '가진 코치가 아님' };
    if (s.athletes.some((x) => x.career.coaches.some((c, i) => c === coachId && !(x === a && i === slot)))) {
      return { ok: false, reason: '이미 다른 칸에 있는 코치' };
    }
  }
  a.career.coaches[slot] = coachId;
  return { ok: true, value: undefined };
}

function coachesOf(s: GameState, a: Athlete): CoachInfo[] {
  return a.career.coaches.flatMap((id) => (id ? [coachInfo(s, id)].filter((c): c is CoachInfo => c !== null) : []));
}

// 훈련 칸 코치 (계획 20): 턴마다 연구소 선수들의 코치를 칸에 놓음. 15% 는 쉬고, 훈련형은 절반은 제 능력 칸
export function boardOf(s: GameState): Board {
  const coaches = labCoaches(s);
  // 코치가 없을 때 뽑힌 빈 칸은 코치를 넣으면 다시 (새 게임 턴 1)
  if (s.board && s.board.season === s.season && s.board.turn === s.turn && (Object.keys(s.board.spots).length || !coaches.length)) return s.board;
  const spots: Board['spots'] = {};
  for (const c of coaches) {
    if (rand(s.rng) < 0.15) continue;
    const at = c.kind === 'training' && rand(s.rng) < 0.5 ? (c.focus as Stat) : STATS[randInt(s.rng, STATS.length)];
    (spots[at] ??= []).push(c.id);
  }
  return (s.board = { season: s.season, turn: s.turn, spots });
}

// 연구소 선수 코치 칸에 지금 있는 코치 (칸에서 빠진 코치는 이번 턴 칸에 있어도 안 셈)
function labCoaches(s: GameState): CoachInfo[] {
  const ids = [...new Set(s.athletes.flatMap((a) => a.career.coaches).filter((id): id is string => !!id))];
  return ids.map((id) => coachInfo(s, id)).filter((c): c is CoachInfo => c !== null);
}

export function coachesAt(s: GameState, stat: Stat): CoachInfo[] {
  const lab = labCoaches(s);
  return (boardOf(s).spots[stat] ?? []).map((id) => lab.find((c) => c.id === id)).filter((c): c is CoachInfo => !!c);
}

// 칸에 있으면 0.1, 훈련형이 제 능력 칸이면 + 0.1 + 0.05 등급 + 0.05 돌파. 그 선수와 친밀도 80 이상이면 x1.5
export function trainingBonus(s: GameState, a: Athlete, stat: Stat): number {
  return coachesAt(s, stat).reduce((sum, c) => sum
    + (0.1 + (c.kind === 'training' && c.focus === stat ? 0.1 + 0.05 * c.grade + 0.05 * c.breakLevel : 0)) * ((a.career.friendship[c.id] ?? 0) >= 80 ? 1.5 : 1), 0);
}

export function recoveryBonus(s: GameState, a: Athlete): number {
  return coachesOf(s, a).filter((c) => c.kind === 'support' && c.focus === 'recovery').length * 10;
}

export function eventChanceBonus(s: GameState, a: Athlete): number {
  return coachesOf(s, a).filter((c) => c.kind === 'support' && c.focus === 'events').length * 0.1;
}

export function eventCoachMult(s: GameState, a: Athlete, event: string): number {
  return coachesOf(s, a).filter((c) => c.kind === 'event' && c.focus === event)
    .reduce((m, c) => m * (1 + 0.02 + 0.005 * c.grade), 1);
}

// 그 칸 코치와 친밀도 +5(사교적 x1.5). 그 능력을 맡은 훈련형 코치는 20% 로 코치 사건 → 그 능력 일반 기술 힌트
export function afterTraining(s: GameState, a: Athlete, stat: Stat): string[] {
  const gain = express(a.genome).personality === 'social' ? 7.5 : 5;
  const hints: string[] = [];
  for (const c of coachesAt(s, stat)) {
    a.career.friendship[c.id] = Math.min(100, (a.career.friendship[c.id] ?? 0) + gain);
    if (c.kind === 'training' && c.focus === stat && rand(s.rng) < 0.2) {
      const pool = SKILLS.filter((k) => k.kind === 'general' && k.tag === stat);
      const id = pool[randInt(s.rng, pool.length)].id;
      addHint(a, id);
      hints.push(id);
    }
  }
  return hints;
}
