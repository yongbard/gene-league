// 자동 플레이로 숫자 확인 (계획 2 작업 8). 평소 npm test 에서는 건너뜀
// 실행: SIM=1 npx vitest run src/tools/sim.test.ts  → logs/sim-{날짜}.txt
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { breed, toGene } from '../core/birth';
import { pull } from '../core/gacha';
import { GRADE_NAMES, type Grade } from '../core/grades';
import { LEAGUE_NAMES } from '../data/races';
import { load, save, type Store } from '../core/save';
import { freeSeats, moveToLab, newGame, STATS, LAB_SLOTS, type GameState } from '../core/state';
import { availableRaces, endTurn, resolveEvent, type Action } from '../core/turn';

const SEASONS = 30;

function playTurn(s: GameState): { wins: number; rank?: number } {
  for (const p of [...s.pending]) resolveEvent(s, p.athleteId, 0);
  const actions: Record<string, Action> = {};
  for (const a of s.athletes) {
    const races = availableRaces(s, a);
    if (a.career.hp < 40 || a.career.injured > 0) actions[a.id] = { kind: 'rest' };
    else if (races.length) actions[a.id] = { kind: 'race', raceId: races[0].id };
    else actions[a.id] = { kind: 'train', stat: STATS.reduce((lo, k) => (a.career.stats[k] < a.career.stats[lo] ? k : lo), STATS[0]) };
  }
  const r = endTurn(s, actions);
  if (!r.ok) throw new Error(r.reason);
  return { wins: r.value.races.flatMap((x) => x.mine).filter((m) => m.place === 1).length, rank: r.value.seasonEnd?.league.rank };
}

// 뽑기·합성·명단 정리
function manage(s: GameState, stat: { births: number; pulls: number; top: Grade }): void {
  while (s.gems >= 1000) {
    while (freeSeats(s) < 10 && s.waiting.length) toGene(s, s.waiting[0].id);
    const r = pull(s, { kind: 'athlete', pickupId: 'serin' }, 10);
    if (!r.ok) break;
    stat.pulls += 10;
  }
  while (s.genes.length >= 2 && s.funds >= 200) {
    if (freeSeats(s) < 1 && s.waiting.length) toGene(s, [...s.waiting].sort((x, y) => x.grade - y.grade)[0].id);
    const [m, d] = [...s.genes].sort((x, y) => y.grade - x.grade);
    const r = breed(s, m.id, d.id);
    if (!r.ok) break;
    stat.births++;
    if (r.value.grade > stat.top) stat.top = r.value.grade;
  }
  // 연구소 빈칸은 대기 명단에서 등급 높은 순으로
  for (const w of [...s.waiting].sort((x, y) => y.grade - x.grade)) if (s.athletes.length < LAB_SLOTS) moveToLab(s, w.id);
}

test.skipIf(!process.env.SIM)('30시즌 자동 플레이가 예외 없이 돌고 저장 검사를 통과', () => {
  const s = newGame(2026);
  const lines = ['시즌 | 리그 | 순위 | 탄생 | 뽑기 | 우승 | 자금 | 재화 | 최고 탄생 등급 | 탄생 천장 단계 | 유전자 | 연구소 평균 능력 합'];
  let pityReach9 = 0;
  for (let season = 1; season <= SEASONS; season++) {
    const stat = { births: 0, pulls: 0, top: 0 as Grade };
    let wins = 0;
    manage(s, stat);
    const league = s.league;
    let rank = 0;
    for (let t = 0; t < 24; t++) {
      const r = playTurn(s);
      wins += r.wins;
      if (r.rank) rank = r.rank;
      manage(s, stat);
    }
    if (!pityReach9 && s.pity.birthStep === 5) pityReach9 = season;
    const avg = s.athletes.length ? Math.round(s.athletes.reduce((x, a) => x + STATS.reduce((y, k) => y + a.career.stats[k], 0), 0) / s.athletes.length) : 0;
    lines.push([season, LEAGUE_NAMES[league], rank, stat.births, stat.pulls, wins, s.funds, s.gems, GRADE_NAMES[stat.top], s.pity.birthStep, s.genes.length, avg].join(' | '));
  }
  lines.push(`기원 확정 단계(birthStep 5)에 닿은 시즌: ${pityReach9 || '30시즌 안에 못 닿음'}`);
  mkdirSync('logs', { recursive: true });
  writeFileSync(`logs/sim-${new Date().toISOString().slice(0, 10)}.txt`, lines.join('\n') + '\n', 'utf-8');
  console.log(lines.join('\n'));

  const mem: Record<string, string> = {};
  const st: Store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  expect(save(st, s)).toBe(true);
  expect(load(st)).not.toBeNull();
}, 600_000);
