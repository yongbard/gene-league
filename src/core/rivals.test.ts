import { expect, test } from 'vitest';
import { leagueRaces } from '../data/races';
import { cupGuests, LEAGUE_BANDS, newRivals, RIVAL_STYLES, rivalEntrants, rivalSeasonEnd, rivalTurn } from './rivals';
import { newGame, STATS } from './state';
import { SKILLS } from '../data/skills';

const total = (st: Record<string, number>) => STATS.reduce((x, k) => x + st[k], 0);

test('newGame 에 라이벌 5곳, 곳마다 4명 + 에이스, 고유 캐릭터 없음, 일반 선수는 영웅 이하', () => {
  const s = newGame(1);
  expect(s.rivals.length).toBe(5);
  expect(s.rivals.map((l) => l.tier)).toEqual([1, 2, 3, 4, 5]);
  for (const l of s.rivals) {
    expect(l.athletes.length).toBe(4);
    expect(l.ace.aceName.length).toBeGreaterThan(0);
    for (const a of [...l.athletes, l.ace]) expect(a.characterId).toBeUndefined();
    for (const a of l.athletes) expect(a.grade).toBeLessThanOrEqual(3);
  }
  expect(s.rivals.map((l) => l.ace.grade)).toEqual([2, 3, 3, 4, 5]);
});

test('rivalEntrants: 곳마다 1명 (12-21 사용자: 6명 정도로), 도전전에는 에이스', () => {
  const s = newGame(3);
  const races = leagueRaces(0);
  const es = rivalEntrants(s, races[0]);
  for (const l of s.rivals) expect(es.filter((e) => e.owner === l.id).length).toBe(1);
  const ch = races.find((r) => r.rivalChallenge)!;
  expect(rivalEntrants(s, ch).map((e) => e.id).sort()).toEqual(s.rivals.map((l) => l.ace.id).sort());
});

test('rivalSeasonEnd: 커리어 끝난 선수가 새 선수로, 나머지는 시즌 +1', () => {
  const s = newGame(4);
  const lab = s.rivals[0];
  const old = lab.athletes[0], keep = lab.athletes[1];
  old.career.season = old.career.length;
  keep.career.season = 1; keep.career.length = 8;
  rivalSeasonEnd(s);
  expect(lab.athletes.map((a) => a.id)).not.toContain(old.id);
  expect(lab.athletes.length).toBe(4);
  expect(keep.career.season).toBe(2);
});

test('라이벌 컨디션이 최고로만 쏠리지 않음 (2시즌 뒤 평균 3 미만)', () => {
  const s = newGame(5);
  for (let t = 0; t < 48; t++) { s.turn = (t % 24) + 1; rivalTurn(s); }
  const all = s.rivals.flatMap((l) => [...l.athletes, l.ace]);
  expect(all.reduce((x, a) => x + a.career.condition, 0) / all.length).toBeLessThan(3);
});


test('라이벌 능력 합은 그 리그 범위 안 (루키, 1부)', () => {
  for (const league of [0, 3]) {
    const s = newGame(10 + league);
    s.league = league;
    s.rivals = newRivals(s);
    const [lo, hi] = LEAGUE_BANDS[league];
    for (const a of s.rivals.flatMap((l) => l.athletes)) {
      expect(total(a.career.stats)).toBeGreaterThanOrEqual(lo - 1);
      expect(total(a.career.stats)).toBeLessThanOrEqual(hi + 1);
    }
    for (const l of s.rivals) expect(total(l.ace.career.stats)).toBeCloseTo(hi * 1.1, -1);
  }
});

test('rivalTurn: 범위 위 아래면 턴마다 범위의 1% 오르고, 위를 넘지 않음', () => {
  const s = newGame(12);
  const [lo, hi] = LEAGUE_BANDS[0];
  const a = s.rivals[0].athletes[0];
  const before = total(a.career.stats);
  rivalTurn(s);
  expect(total(a.career.stats) - before).toBeCloseTo(Math.min(0.01 * (hi - lo), hi - before), 5);
  for (let i = 0; i < 200; i++) rivalTurn(s);
  for (const x of s.rivals.flatMap((l) => l.athletes)) expect(total(x.career.stats)).toBeLessThanOrEqual(hi + 1e-6);
});

test('cupGuests: 가장 가까운 다른 리그와 가장 높은 리그(검토: 낮은 리그 컵도 강한 손님)에서 1명씩, 각 리그 범위 안', () => {
  const s = newGame(13);
  const cup = leagueRaces(0).find((r) => r.kind === 'cup')!;
  const g = cupGuests(s, cup);
  expect(g.map((e) => e.owner)).toEqual(['guest1', 'guest4']);
  expect(cupGuests({ ...s, league: 4 }, cup).map((e) => e.owner)).toEqual(['guest3', 'guest2']);
  for (const l of [1, 4]) {
    const mine = g.filter((e) => e.owner === `guest${l}`);
    expect(mine.length).toBe(1);
    for (const e of mine) {
      expect(total(e.stats)).toBeGreaterThanOrEqual(LEAGUE_BANDS[l][0] - 1);
      expect(total(e.stats)).toBeLessThanOrEqual(LEAGUE_BANDS[l][1] + 1);
    }
  }
});

test('rivalEntrants: 컵 대회에는 손님 2명도 나옴', () => {
  const s = newGame(14);
  const cup = leagueRaces(0).find((r) => r.kind === 'cup')!;
  expect(rivalEntrants(s, cup).filter((e) => e.owner.startsWith('guest')).length).toBe(2);
});

test('에이스 이름은 리그 안에서 겹치지 않음 (시드 20개)', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = newGame(seed);
    expect(new Set(s.rivals.map((l) => l.ace.aceName)).size).toBe(5);
  }
});

test('라이벌 기술: 루키 0개(에이스 2개), 2부 라이벌 2개·에이스 4개, 모두 일반 기술', () => {
  const general = new Set(SKILLS.filter((k) => k.kind === 'general').map((k) => k.id));
  const s = newGame(5);
  for (const l of s.rivals) { for (const a of l.athletes) expect(a.career.skills).toEqual([]); expect(l.ace.career.skills.length).toBe(2); }
  s.league = 2;
  for (const l of newRivals(s)) {
    for (const a of l.athletes) expect(a.career.skills.length).toBe(2);
    expect(l.ace.career.skills.length).toBe(4);
    for (const a of [...l.athletes, l.ace]) { expect(new Set(a.career.skills).size).toBe(a.career.skills.length); for (const k of a.career.skills) expect(general.has(k)).toBe(true); }
  }
});

test('컵 손님은 시즌·경기마다 정해짐, 부르기만 해서는 상태가 안 바뀜', () => {
  const s = newGame(4);
  const cup = leagueRaces(0).find((r) => r.kind === 'cup')!;
  const before = JSON.stringify(s);
  const a = cupGuests(s, cup), b = cupGuests(s, cup);
  expect(JSON.stringify(s)).toBe(before);
  expect(b).toEqual(a);
  expect(a.length).toBe(2);
  expect(a[0].id).toBe(`g1-${cup.id}-0`);
  s.season = 2;
  expect(cupGuests(s, cup)[0].stats).not.toEqual(a[0].stats);
});

test('연구소 성향: 단거리에서도 작전이 한쪽으로 몰리지 않고, 연구소마다 버릇이 있음', () => {
  const short = leagueRaces(0).find((r) => r.distance === 'short' && r.kind === 'league')!;
  const byLab: Record<string, string[]> = {};
  let fronts = 0, total = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = newGame(seed);
    for (const e of rivalEntrants(s, short)) {
      (byLab[e.owner] ??= []).push(e.strategy);
      total++;
      if (e.strategy === 'front') fronts++;
    }
  }
  if (process.env.SIMLOG) console.log(JSON.stringify(Object.fromEntries(Object.entries(byLab).map(([k, v]) => [k, ['front', 'stalker', 'mid', 'closer'].map((x) => v.filter((y) => y === x).length)]))));
  expect(fronts / total).toBeLessThan(0.6); // 성향 넣기 전 83%. 단거리는 선두형 무대라 절반쯤은 맞음
  const all = Object.values(byLab).flat();
  for (const k of ['front', 'stalker', 'mid', 'closer']) expect(all.filter((x) => x === k).length / all.length).toBeGreaterThanOrEqual(0.05);
  const share = (lab: string, ks: string[]) => byLab[lab].filter((k) => ks.includes(k)).length / byLab[lab].length;
  expect(share('lab1', ['front', 'stalker'])).toBeGreaterThanOrEqual(0.7);
  expect(share('lab3', ['mid', 'closer'])).toBeGreaterThanOrEqual(0.7);
  expect(RIVAL_STYLES.lab3.name.length).toBeGreaterThan(0);
});

test('컵 손님도 성향이 섞임 (단거리 컵이 아니어도 한 작전에 몰리지 않음)', () => {
  const cup = leagueRaces(0).find((r) => r.kind === 'cup')!;
  const s = newGame(9);
  const sts = Array.from({ length: 20 }, (_, k) => cupGuests({ ...s, season: k + 1 }, cup).map((e) => e.strategy)).flat(); // 손님 2명이라 시즌 20개로 봄
  expect(new Set(sts).size).toBeGreaterThanOrEqual(3);
});
