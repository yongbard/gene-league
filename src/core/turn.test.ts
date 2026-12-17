import { expect, test } from 'vitest';
import { EVENTS } from '../data/events';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame, type GameState } from './state';
import { availableRaces, endTurn, resolveEvent, type Action } from './turn';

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
const allRest = (s: GameState): Record<string, Action> => Object.fromEntries(s.athletes.map((a) => [a.id, { kind: 'rest' } as Action]));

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

test('출전 조건이 안 맞는 경기, 이번 턴이 아닌 경기 → 거절, 상태 그대로', () => {
  const s = setup(1);
  const a = s.athletes[0];
  s.turn = 22; // 궤도 그랑프리(G1, 능력 합 2200)
  const before = structuredClone(s);
  expect(endTurn(s, { [a.id]: { kind: 'race', raceId: 'orbitalGP' } }).ok).toBe(false);
  expect(endTurn(s, { [a.id]: { kind: 'race', raceId: 'rookieDash' } }).ok).toBe(false);
  expect(s).toEqual(before);
});

test('체력 30 미만이면 경기 목록에 없음', () => {
  const s = setup(1);
  s.turn = 3;
  expect(availableRaces(s, s.athletes[0]).map((r) => r.id)).toEqual(['rookieDash']);
  s.athletes[0].career.hp = 29;
  expect(availableRaces(s, s.athletes[0])).toEqual([]);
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
  const r = endTurn(s, { [a.id]: { kind: 'race', raceId: 'rookieDash' }, [b.id]: { kind: 'race', raceId: 'rookieDash' } });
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
  expect(s.gems).toBe(gems + 300);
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
  a.career.target = { tier: 'G2', place: 1, met: false };
  b.career.target = { tier: 'any', place: 5, met: true };
  endTurn(s, allRest(s));
  expect(a.career.slump).toBe(true);
  expect(b.career.slump).toBe(false);
  expect(a.career.target).toMatchObject({ met: false }); // 새 시즌 목표
});

test('목표가 없으면 턴을 넘길 때 단계에 맞는 목표가 생김', () => {
  const s = setup(1);
  endTurn(s, allRest(s));
  expect(s.athletes[0].career.target).toEqual({ tier: 'any', place: 5, met: false });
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
