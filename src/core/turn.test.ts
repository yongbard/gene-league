import { expect, test } from 'vitest';
import { EVENTS } from '../data/events';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame, type GameState } from './state';
import { endTurn, raceToday, resolveEvent, setTargets, type Action } from './turn';
import { strategyOf } from './race';
import { rivalEntrants } from './rivals';
import { leagueRaces } from '../data/races';

function setup(n = 2): GameState {
  const s = newGame(1);
  const r = makeRng(9);
  for (let i = 0; i < n; i++) {
    const a = makeAthlete(s, { grade: 2, genome: randomGenome(r), origin: 'gacha' });
    a.career.length = 8;
    s.athletes.push(a);
  }
  return s;
}
// 경기 날(계획 20)에는 행동 없이 모두 출전
const allRest = (s: GameState): Record<string, Action> => (raceToday(s) ? {} : Object.fromEntries(s.athletes.map((a) => [a.id, { kind: 'rest' } as Action])));

test('부상 선수는 훈련을 넣어도 휴식, 부상 턴 -1', () => {
  const s = setup(1);
  const a = s.athletes[0];
  a.career.injured = 2; a.career.hp = 10;
  const speed = a.career.stats.speed;
  const r = endTurn(s, { [a.id]: { kind: 'train', stat: 'speed' } });
  expect(r.ok).toBe(true);
  expect(a.career.stats.speed).toBe(speed);
  expect(a.career.hp).toBeGreaterThanOrEqual(60);
  expect(a.career.injured).toBe(1);
});

test('다른 리그 경기, 이번 턴이 아닌 경기 → 거절, 상태 그대로', () => {
  const s = setup(1);
  const a = s.athletes[0];
  s.turn = 3;
  const before = structuredClone(s);
  expect(endTurn(s, { [a.id]: { kind: 'race', raceId: 'L1-3' } }).ok).toBe(false);
  expect(endTurn(s, { [a.id]: { kind: 'race', raceId: 'L0-5' } }).ok).toBe(false);
  expect(s).toEqual(before);
});

test('계획 20: 경기 턴에는 행동을 안 골라도 다치지 않은 선수 모두 경기 (체력이 낮아도)', () => {
  const s = setup(2);
  s.turn = 3;
  expect(raceToday(s)?.id).toBe('L0-3');
  const [a, b] = s.athletes;
  b.career.hp = 5;
  const r = endTurn(s, {});
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.value.races.map((x) => x.raceId)).toEqual(['L0-3']);
  expect(r.value.races[0].mine.map((m) => m.athleteId).sort()).toEqual([a.id, b.id].sort());
  expect(raceToday(s)).toBeUndefined(); // 턴 4
});

test('계획 20: 경기 턴에 훈련·휴식은 거절, 경기가 없는 턴에 경기도 거절', () => {
  const s = setup(1);
  const [a] = s.athletes;
  s.turn = 3;
  const before = structuredClone(s);
  expect(endTurn(s, { [a.id]: { kind: 'train', stat: 'speed' } })).toEqual({ ok: false, reason: '경기 날에는 경기만 해요' });
  expect(endTurn(s, { [a.id]: { kind: 'rest' } }).ok).toBe(false);
  s.turn = 4;
  expect(endTurn(s, { [a.id]: { kind: 'race', raceId: 'L0-3' } }).ok).toBe(false);
  s.turn = 3;
  expect(s).toEqual(before);
});

test('계획 20: 경기 턴에 다친 선수는 쉬고, 둘 다 다치면 경기 없이 넘어감', () => {
  const s = setup(2);
  const [a, b] = s.athletes;
  s.turn = 3;
  a.career.injured = 2;
  const r = endTurn(s, {});
  expect(r.ok && r.value.races[0].mine.map((m) => m.athleteId)).toEqual([b.id]);
  s.turn = 6;
  b.career.injured = 3;
  const r2 = endTurn(s, {});
  expect(r2.ok && r2.value.races).toEqual([]);
  expect(s.turn).toBe(7);
});

test('사건이 남아 있으면 거절, resolveEvent 뒤에는 진행', () => {
  const s = setup(1);
  const a = s.athletes[0];
  s.pending.push({ athleteId: a.id, eventId: EVENTS[0].id });
  expect(endTurn(s, allRest(s)).ok).toBe(false);
  expect(resolveEvent(s, a.id, 0).ok).toBe(true);
  expect(s.pending).toEqual([]);
  expect(endTurn(s, allRest(s)).ok).toBe(true);
});

test('resolveEvent: 없는 사건 → 거절', () => {
  const s = setup(1);
  expect(resolveEvent(s, s.athletes[0].id, 0).ok).toBe(false);
});

test('행동이 빠진 선수가 있으면 거절', () => {
  const s = setup(2);
  const before = structuredClone(s);
  expect(endTurn(s, { [s.athletes[0].id]: { kind: 'rest' } }).ok).toBe(false);
  expect(s).toEqual(before);
});

test('연구소가 비어 있어도 턴이 넘어가고 자금 +100', () => {
  const s = setup(0);
  expect(endTurn(s, {}).ok).toBe(true);
  expect(s.turn).toBe(2);
  expect(s.funds).toBe(1100);
});

test('경기: 내 선수 둘이 같은 경기에 나가면 한 번에 계산되고 둘 다 순위가 있음, 체력 -30', () => {
  const s = setup(2);
  s.turn = 3;
  const [a, b] = s.athletes;
  const r = endTurn(s, { [a.id]: { kind: 'race', raceId: 'L0-3' }, [b.id]: { kind: 'race', raceId: 'L0-3' } });
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.value.races.length).toBe(1);
  const mine = r.value.races[0].mine;
  expect(mine.map((m) => m.athleteId).sort()).toEqual([a.id, b.id].sort());
  expect(new Set(mine.map((m) => m.place)).size).toBe(2);
  expect(r.value.races[0].order.length).toBeGreaterThan(2); // 라이벌도 나옴
  expect(a.career.races).toBe(1);
  expect(a.career.hp).toBe(70);
});

test('턴 24 를 넘기면 시즌 끝: 시즌 +1, 턴 1, 재화 +300, 커리어 끝난 선수 은퇴 → 유전자·코치', () => {
  const s = setup(2);
  s.turn = 24;
  const [old, young] = s.athletes;
  old.career.season = 8;
  const gems = s.gems;
  const r = endTurn(s, allRest(s));
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(s.season).toBe(2);
  expect(s.turn).toBe(1);
  expect(s.gems).toBeGreaterThanOrEqual(gems + 300); // 계획 20: 턴 24 컵 상금·시즌 탐험도 더해짐
  expect(r.value.seasonEnd!.gems).toBe(300);
  expect(r.value.seasonEnd!.retired).toEqual([old.id]);
  expect(s.athletes.map((a) => a.id)).toEqual([young.id]);
  expect(s.genes.length).toBe(1);
  expect(s.retiredCoaches.length).toBe(1);
  expect(young.career.season).toBe(2);
  expect(s.pending.every((p) => p.athleteId !== old.id)).toBe(true);
});

test('목표 못 하면 다음 시즌 슬럼프, 하면 슬럼프 없음', () => {
  const s = setup(2);
  s.turn = 24;
  const [a, b] = s.athletes;
  a.career.target = { raceId: 'L0-21', place: 1, met: false };
  b.career.target = { raceId: 'L0-21', place: 5, met: true };
  endTurn(s, allRest(s));
  expect(a.career.slump).toBe(true);
  expect(b.career.slump).toBe(false);
  expect(a.career.target).toMatchObject({ met: false }); // 새 시즌 목표
});

test('목표가 없으면 턴을 넘길 때 남은 경기 중 하나가 목표가 됨', () => {
  const s = setup(1);
  endTurn(s, allRest(s));
  expect(s.athletes[0].career.target).toMatchObject({ raceId: expect.stringMatching(/^[LC]0-/), met: false });
});

test('사건은 턴마다 선수별 약 15%', () => {
  const s = setup(1);
  let n = 0;
  for (let i = 0; i < 2000; i++) {
    s.turn = 1; s.pending = [];
    const r = endTurn(s, allRest(s));
    if (r.ok) n += r.value.events.length;
  }
  expect(n / 2000).toBeGreaterThan(0.12);
  expect(n / 2000).toBeLessThan(0.18);
});

test('사건이 남은 선수를 은퇴시켜도 게임이 막히지 않음', async () => {
  const { retire } = await import('./birth');
  const s = setup(1);
  const a = s.athletes[0];
  s.pending.push({ athleteId: a.id, eventId: EVENTS[0].id });
  retire(s, a.id);
  expect(s.pending).toEqual([]);
  expect(endTurn(s, {}).ok).toBe(true);
});

test('사건이 남은 연구소 선수를 돌파 재료로 써도 사건이 지워짐', async () => {
  const { lowBreak } = await import('./breakthrough');
  const s = setup(2);
  const [a, m] = s.athletes;
  m.grade = a.grade;
  s.pending.push({ athleteId: m.id, eventId: EVENTS[0].id });
  expect(lowBreak(s, a.id, m.id).ok).toBe(true);
  expect(s.pending).toEqual([]);
});

const POINTS = [10, 7, 5, 4, 3, 2, 1];

test('정규전: 연구소 점수는 순위 점수, 연구소마다 가장 잘한 1명만 (계획 9 검토: 라이벌도 1명만 나옴)', () => {
  const s = setup(3);
  s.turn = 3;
  const acts = Object.fromEntries(s.athletes.map((a) => [a.id, { kind: 'race', raceId: 'L0-3' } as Action]));
  const r = endTurn(s, acts);
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  const order = r.value.races[0].order;
  const owner = (id: string) => (s.athletes.some((a) => a.id === id) ? 'me' : s.rivals.find((l) => [...l.athletes, l.ace].some((a) => a.id === id))!.id);
  const want: Record<string, number> = {};
  const count: Record<string, number> = {};
  order.forEach((id, i) => { const o = owner(id); count[o] = (count[o] ?? 0) + 1; if (count[o] <= 1) want[o] = (want[o] ?? 0) + (POINTS[i] ?? 0); });
  for (const [o, v] of Object.entries(want)) expect(s.standings[o]).toBe(v);
});

test('컵 대회는 연구소 점수 없음', () => {
  const s = setup(1);
  s.turn = 12;
  endTurn(s, { [s.athletes[0].id]: { kind: 'race', raceId: 'C0-12' } });
  expect(Object.values(s.standings).every((v) => v === 0)).toBe(true);
});

function endSeason(s: GameState, me: number, others: number) {
  s.turn = 24;
  for (const k of Object.keys(s.standings)) s.standings[k] = k === 'me' ? me : others;
  return endTurn(s, allRest(s));
}

test('시즌 끝: 1위 승격(라이벌이 새 리그 범위로), 6위 강등, 점수 0 으로', async () => {
  const { LEAGUE_BANDS } = await import('./rivals');
  const s = setup(1);
  s.league = 1;
  const r = endSeason(s, 100, 10);
  expect(r.ok && r.value.seasonEnd!.league).toEqual({ rank: 1, from: 1, to: 2 });
  expect(s.league).toBe(2);
  const tot = (a: { career: { stats: Record<string, number> } }) => Object.values(a.career.stats).reduce((x, y) => x + y, 0);
  for (const a of s.rivals.flatMap((l) => l.athletes)) expect(tot(a)).toBeGreaterThanOrEqual(LEAGUE_BANDS[2][0] - 1);
  expect(Object.values(s.standings).every((v) => v === 0)).toBe(true);
  endSeason(s, 0, 10);
  expect(s.league).toBe(1);
});

test('챔피언스 1위는 그대로, 루키 6위는 그대로, 가운데는 잔류', () => {
  const s = setup(1);
  s.league = 4; endSeason(s, 100, 10); expect(s.league).toBe(4);
  s.league = 0; endSeason(s, 0, 10); expect(s.league).toBe(0);
  s.league = 2;
  s.turn = 24;
  const labs = Object.keys(s.standings).filter((k) => k !== 'me');
  labs.forEach((k, i) => { s.standings[k] = i * 10; });
  s.standings.me = 25;
  endTurn(s, allRest(s));
  expect(s.league).toBe(2);
});

test('목표: 적성이 가장 맞는 경기(수영·마일 → L0-21), 남은 경기가 없으면 null', () => {
  const s = setup(1);
  const a = s.athletes[0];
  for (const id of ['apt_run', 'apt_swim', 'apt_fly', 'apt_hurdle', 'apt_short', 'apt_mile', 'apt_middle', 'apt_long']) a.genome[id] = [{ id: 'v0', dom: false }, { id: 'v0', dom: false }];
  a.genome.apt_swim = [{ id: 'v4', dom: false }, { id: 'v4', dom: false }];
  a.genome.apt_mile = [{ id: 'v4', dom: false }, { id: 'v4', dom: false }];
  a.genome.fin = [{ id: 'noFin', dom: false }, { id: 'noFin', dom: false }];
  setTargets(s);
  expect(a.career.target!.raceId).toBe('L0-21'); // 계획 20 일정: 마일 허들(3턴마다 일정에서 수영·마일은 없음)
  expect(a.career.target!.met).toBe(false);
  expect(a.career.target!.place).toBeGreaterThanOrEqual(1);
  s.turn = 23;
  setTargets(s);
  expect(a.career.target).toBeNull();
});

test('목표 경기에서 순위 안에 들면 met', () => {
  const s = setup(1);
  const a = s.athletes[0];
  s.turn = 3;
  a.career.target = { raceId: 'L0-3', place: 99, met: false };
  endTurn(s, { [a.id]: { kind: 'race', raceId: 'L0-3' } });
  expect(a.career.target.met).toBe(true);
});

test('경기 결과에 대회 이름과 모든 출전자 이름표가 담김 (승격한 턴 24 컵 포함)', () => {
  const s = setup(1);
  s.turn = 24;
  for (const k of Object.keys(s.standings)) s.standings[k] = k === 'me' ? 100 : 0;
  const r = endTurn(s, { [s.athletes[0].id]: { kind: 'race', raceId: 'C0-24' } });
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(s.league).toBe(1);
  const race = r.value.races[0];
  expect(race.name).toBe('제네시스 컵');
  for (const id of race.order) expect(id in race.labels).toBe(true);
  for (const id of race.order.filter((x) => x !== s.athletes[0].id)) expect(race.labels[id]).toBeTruthy();
  expect(Object.values(race.labels).some((l) => l.includes('리그 선수'))).toBe(true); // 컵 손님
});

test('대기 명단 선수의 목표는 시즌 끝에 지워짐', async () => {
  const s = setup(1);
  const { moveToWaiting } = await import('./state');
  const a = s.athletes[0];
  a.career.target = { raceId: 'L0-21', place: 1, met: true };
  moveToWaiting(s, a.id);
  s.turn = 24;
  endTurn(s, {});
  expect(a.career.target).toBeNull();
});

test('목표가 없으면 지난 시즌 슬럼프도 풀림', () => {
  const s = setup(1);
  const a = s.athletes[0];
  a.career.slump = true;
  a.career.target = null;
  s.turn = 24;
  // 턴 24 에는 남은 경기가 없어 목표가 생기지 않음
  endTurn(s, allRest(s));
  expect(a.career.slump).toBe(false);
});

test('경기 결과에 재생 정보: 고른 작전, 출전 선수, 재생 기록, 내 유니폼', () => {
  const s = setup(2);
  s.turn = 3;
  const [a, b] = s.athletes;
  const r = endTurn(s, { [a.id]: { kind: 'race', raceId: 'L0-3', strategy: 'front' }, [b.id]: { kind: 'race', raceId: 'L0-3' } });
  expect(r.ok).toBe(true);
  const race = r.ok ? r.value.races[0] : null!;
  expect(race.show.strategies[a.id]).toBe('front');
  expect(race.show.strategies[b.id]).toBe(strategyOf(b, leagueRaces(0).find((x) => x.id === 'L0-3')!));
  expect(new Set(race.show.runners.map((x) => x.id))).toEqual(new Set(race.order));
  expect(race.show.replay.ids.length).toBe(race.order.length);
  expect(race.show.runners.find((x) => x.id === a.id)!.look.uniform).toBe('blue');
  expect(race.show).toMatchObject({ event: 'run', kind: 'league' });
});

test('없는 작전은 거절', () => {
  const s = setup(1);
  s.turn = 3;
  expect(endTurn(s, { [s.athletes[0].id]: { kind: 'race', raceId: 'L0-3', strategy: 'zzz' as never } }).ok).toBe(false);
  expect(endTurn(s, { [s.athletes[0].id]: { kind: 'race', raceId: 'L0-3', strategy: 'closer' } }).ok).toBe(true);
});

test('미리보기(rivalEntrants)는 상태를 안 바꾸고, 실제 경기 출전과 같음 (정규전·컵)', () => {
  for (const [turn, raceId] of [[3, 'L0-3'], [12, 'C0-12']] as const) {
    const s = setup(1);
    s.turn = turn;
    const race = leagueRaces(0).find((r) => r.id === raceId)!;
    const before = JSON.stringify(s);
    const preview = rivalEntrants(s, race);
    expect(JSON.stringify(s)).toBe(before);
    const me = s.athletes[0];
    const r = endTurn(s, { [me.id]: { kind: 'race', raceId } });
    expect(r.ok).toBe(true);
    const order = r.ok ? r.value.races[0].order : [];
    expect(new Set(preview.map((e) => e.id))).toEqual(new Set(order.filter((id) => id !== me.id)));
    expect(r.ok && r.value.races[0].show.strategies[preview[0].id]).toBe(preview[0].strategy);
  }
});

test('경기 화면 정보에 고유 캐릭터 id 와 자기 옷 (컷인 카드 그림)', () => {
  const s = setup(2);
  s.turn = 3;
  const [a] = s.athletes;
  a.characterId = 'serin';
  const r = endTurn(s, { ...allRest(s), [a.id]: { kind: 'race', raceId: 'L0-3' } });
  const runner = r.ok ? r.value.races[0].show.runners.find((x) => x.id === a.id)! : null!;
  expect(runner.characterId).toBe('serin');
  expect(runner.look.outfit?.shirt).toBe('white');
});

test('일정: 정규전에 허들 2경기 ("허들 레이스")', () => {
  const hs = leagueRaces(0).filter((r) => r.event === 'hurdle');
  expect(hs).toHaveLength(2);
  expect(hs.every((r) => r.rivalChallenge || r.name.includes('허들 레이스'))).toBe(true); // 도전전은 도전전 이름
});

test('계획 20: 탐험 행동은 없음, 시즌이 바뀔 때 남은 선수마다 한 번 탐험', () => {
  const s = setup(2);
  const [a, b] = s.athletes;
  expect(endTurn(s, { [a.id]: { kind: 'explore' } as never, [b.id]: { kind: 'rest' } })).toEqual({ ok: false, reason: '없는 행동' });
  s.turn = 24;
  a.career.season = 8;
  const r = endTurn(s, {});
  expect(r.ok && r.value.explores.map((x) => x.athleteId)).toEqual([b.id]); // 은퇴한 선수는 안 함
});

test('검토: 예전 일정의 경기(L0-7)를 가리키던 목표는 턴을 넘길 때 새 일정의 경기로', () => {
  const s = setup(1);
  s.athletes[0].career.target = { raceId: 'L0-7', place: 1, met: false };
  endTurn(s, allRest(s));
  expect(s.athletes[0].career.target!.raceId).not.toBe('L0-7');
});

test('검토: 턴을 넘기면 다음 턴 훈련 칸 코치를 미리 뽑아 둠 (저장에 남아 다시 열어도 같음)', () => {
  const s = setup(1);
  endTurn(s, allRest(s));
  expect(s.board).toMatchObject({ season: s.season, turn: s.turn });
});

// 계획 21: 경기 결과는 "경기 시작" 뒤에. 미리보기는 상태를 안 바꾸고, 같은 스퍼트면 실제 턴과 같은 결과
test('previewRace: 상태 그대로, 같은 스퍼트로 endTurn 하면 같은 경기', async () => {
  const { previewRace } = await import('./turn');
  const s = setup(2);
  s.turn = 3;
  const [a] = s.athletes;
  const before = structuredClone(s);
  const p = previewRace(s, {}, { [a.id]: 30 })!;
  expect(s).toEqual(before);
  const r = endTurn(s, {}, { [a.id]: 30 });
  expect(r.ok && r.value.races[0].show.replay).toEqual(p.show.replay);
  expect(r.ok && r.value.races[0].order).toEqual(p.order);
});

test('previewRace: 경기 턴이 아니면 null', async () => {
  const { previewRace } = await import('./turn');
  expect(previewRace(setup(1), {}, {})).toBeNull();
});
