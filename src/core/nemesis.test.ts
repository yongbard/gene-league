// 계획 24: 숙적 연구소(오로라 유전체 재단 lab5), 시즌 끝 순위표, 명예의 전당
import { expect, test } from 'vitest';
import { retire, toGene } from './birth';
import { randomGenome } from './genome';
import { NEMESIS_ID } from './nemesis';
import { makeRng } from './rng';
import { makeAthlete, newGame, STATS, type GameState } from './state';
import { endTurn } from './turn';
import { LEAGUE_BANDS, newRivals } from './rivals';

function setup(): GameState {
  const s = newGame(1);
  for (let i = 0; i < 2; i++) { const a = makeAthlete(s, { grade: 2, genome: randomGenome(makeRng(9 + i)), origin: 'gacha' }); a.career.length = 8; s.athletes.push(a); }
  return s;
}
const total = (a: { career: { stats: Record<string, number> } }) => STATS.reduce((x, k) => x + a.career.stats[k], 0);

test('경기마다 숙적과의 전적: 내 가장 잘한 선수가 숙적보다 앞이면 승, 아니면 패', () => {
  const s = setup();
  s.turn = 3;
  const r = endTurn(s, {});
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  const race = r.value.races[0];
  const mine = Math.min(...race.mine.map((m) => m.place));
  const theirs = Math.min(...race.order.flatMap((id, i) => (race.labels[id]?.startsWith('오로라') ? [i + 1] : [])));
  expect(race.nemesis).toBe(mine < theirs ? 'win' : 'lose');
  expect((s.nemesis?.w ?? 0) + (s.nemesis?.l ?? 0)).toBe(1);
});

test('숙적은 내가 이길수록 강해짐: 에이스 능력 합이 내가 이긴 횟수 x 1% 더 (10번까지)', () => {
  const s = setup();
  const base = total(newRivals(s).find((l) => l.id === NEMESIS_ID)!.ace);
  s.nemesis = { w: 10, l: 0 };
  const strong = total(newRivals(s).find((l) => l.id === NEMESIS_ID)!.ace);
  expect(strong / base).toBeCloseTo(1.1, 1);
  expect(base).toBeCloseTo(LEAGUE_BANDS[0][1] * 1.1, 0);
});

test('시즌 끝 보고에 점수를 지우기 전 순위표(점수 높은 순)', () => {
  const s = setup();
  s.turn = 24;
  s.standings = { me: 10, lab1: 30, lab2: 5, lab3: 0, lab4: 20, lab5: 25 };
  const r = endTurn(s, {});
  expect(r.ok && r.value.seasonEnd!.table.map(([id]) => id).slice(0, 2)).toEqual(['lab1', 'lab5']);
  expect(r.ok && r.value.seasonEnd!.table.length).toBe(6);
});

test('명예의 전당: 은퇴한 선수(경기에 나간 적 있음)만, 우승 많은 순으로 60명까지', () => {
  const s = setup();
  const [a, b] = s.athletes;
  a.career.wins = 3; a.career.races = 10;
  retire(s, a.id);
  expect(s.hall).toHaveLength(1);
  expect(s.hall![0]).toMatchObject({ id: a.id, wins: 3, races: 10, grade: 2 });
  s.athletes = s.athletes.filter((x) => x !== b); s.waiting.push(b);
  toGene(s, b.id);
  expect(s.hall).toHaveLength(1);
  for (let i = 0; i < 70; i++) { const c = makeAthlete(s, { grade: 0, genome: randomGenome(makeRng(i)), origin: 'gacha' }); c.career.wins = i % 7; c.career.races = 1; s.athletes.push(c); retire(s, c.id); }
  expect(s.hall).toHaveLength(60);
  expect(s.hall![0].wins).toBe(6);
});

test('검토: 점수가 같으면 순위표에서도 내가 아래 (순위·강등 글과 같게)', () => {
  const s = setup();
  s.turn = 24;
  s.athletes = [];
  s.standings = { me: 0, lab1: 0, lab2: 0, lab3: 0, lab4: 0, lab5: 0 };
  const r = endTurn(s, {});
  expect(r.ok && r.value.seasonEnd!.table.at(-1)![0]).toBe('me');
});

test('검토: 아이가 물려받을 확률은 하나마다 50% (부모 둘 다 가져도)', async () => {
  const { inheritLegacy } = await import('./legacy');
  let n = 0;
  for (let i = 0; i < 2000; i++) if (inheritLegacy(makeRng(i), ['champ'], ['champ']).includes('champ')) n++;
  expect(n / 2000).toBeGreaterThan(0.45);
  expect(n / 2000).toBeLessThan(0.55);
});
