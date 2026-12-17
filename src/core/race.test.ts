import { expect, test } from 'vitest';
import { leagueRaces, LEAGUE_NAMES, type RaceDef } from '../data/races';
import { entrantOf, fitMark, fitScore, lookOf, prize, resolveRace, sampleChance, score, strategyOf, type Entrant } from './race';
import { SKILL_RACE, TRAIT_RACE } from '../data/raceEffects';
import { SKILLS } from '../data/skills';
import { TRAIT_NAMES } from '../data/loci';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';
import { baseGenome, wingHomo } from './testGenomes';
import { applyCharacter } from './birth';
import { CHARACTERS } from '../data/characters';
import { express, type AptLetter } from './genome';
import { LOCI } from '../data/loci';

const RACE: RaceDef = { id: 't', name: '시험', turn: 3, event: 'run', distance: 'short', kind: 'league', league: 0 };
const allB = Object.fromEntries(['run', 'swim', 'fly', 'hurdle', 'short', 'mile', 'middle', 'long', 'front', 'stalker', 'mid', 'closer'].map((k) => [k, 'B' as AptLetter]));

function ent(id: string, over: Partial<Entrant> = {}): Entrant {
  return { id, owner: 'me', stats: { speed: 100, stamina: 0, power: 0, guts: 0, wits: 0 }, aptitude: { ...allB }, condition: 2, raceMult: 1, extraMult: 1, grade: 0, strategy: 'front', personality: 'moody', traits: [], skills: [],
    look: { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue' }, ...over };
}

test('short 는 속도 가중치 0.4', () => {
  expect(score(ent('a'), RACE)).toBeCloseTo(40);
});

test('적성 S 는 B 보다 점수 x1.1, 작전은 가장 좋은 작전 적성', () => {
  expect(score(ent('a', { aptitude: { ...allB, run: 'S' } }), RACE)).toBeCloseTo(44);
  expect(score(ent('a', { aptitude: { ...allB, closer: 'A' } }), RACE)).toBeCloseTo(42);
});

test('기술 하나 +1%, 고유 기술 +3%, 컨디션 최고 x1.2', () => {
  expect(score(ent('a', { skills: ['lastSpurt', 'clutch', 'u:serin'] }), RACE)).toBeCloseTo(40 * 1.05);
  expect(score(ent('a', { condition: 4 }), RACE)).toBeCloseTo(48);
});

test('resolveRace: 점수 차가 크면 거의 늘 이김 (1000번 중 990번 이상)', () => {
  const r = makeRng(1);
  let win = 0;
  for (let i = 0; i < 1000; i++) {
    const res = resolveRace(r, RACE, [ent('weak'), ent('strong', { stats: { speed: 130, stamina: 0, power: 0, guts: 0, wits: 0 } })]);
    if (res.order[0] === 'strong') win++;
  }
  expect(win).toBeGreaterThanOrEqual(990);
});

test('resolveRace: 비슷하면 엎치락뒤치락', () => {
  const r = makeRng(2);
  let win = 0;
  for (let i = 0; i < 1000; i++) if (resolveRace(r, RACE, [ent('x'), ent('y')]).order[0] === 'x') win++;
  expect(win).toBeGreaterThan(400);
  expect(win).toBeLessThan(600);
});

test('prize: 2부 정규 1등 자금 600 재화 60, 2등 재화 0, 6등 0, 컵 1등 자금 1200 재화 300', () => {
  const r = { ...RACE, league: 2 };
  expect(prize(r, 1)).toEqual({ funds: 600, gems: 60 });
  expect(prize(r, 2)).toEqual({ funds: 300, gems: 0 });
  expect(prize(r, 6)).toEqual({ funds: 0, gems: 0 });
  expect(prize({ ...r, kind: 'cup' }, 1)).toEqual({ funds: 1200, gems: 300 });
});

test('sampleChance: 정규 우승 2% + 1% x 리그, 컵 15%', () => {
  expect(sampleChance({ ...RACE, league: 3 })).toBeCloseTo(0.05);
  expect(sampleChance({ ...RACE, kind: 'cup' })).toBe(0.15);
});

test('entrantOf: 선수 적성·종목 코치·기술 수가 들어감', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: applyCharacter(wingHomo(), CHARACTERS.find((c) => c.id === 'serin')!), characterId: 'serin', origin: 'gacha' });
  a.career.skills.push('lastSpurt');
  const e = entrantOf(s, a, RACE);
  expect(e).toMatchObject({ id: a.id, owner: 'me', extraMult: 1, grade: 4, strategy: 'closer', personality: 'calm' });
  expect(e.skills).toEqual(['u:serin', 'lastSpurt']);
  expect(e.traits).toContain('windRider');
  expect(e.look).toMatchObject({ species: 'wing', uniform: 'blue' });
  expect(e.aptitude.run).toBe('G');
  expect(entrantOf(s, a, RACE, 'me', 'front').strategy).toBe('front');
});

// 작전 적성만 바꾼 유전체: apt_{작전} 자리를 값 n 인 유전자 둘로
function withApt(over: Record<string, number>, personality = 'moody') {
  const g = baseGenome();
  for (const [k, n] of Object.entries(over)) {
    const l = LOCI.find((x) => x.id === `apt_${k}`)!;
    const al = l.pool.find((p) => p.value === n)!;
    g[l.id] = [{ id: al.id, dom: al.dom }, { id: al.id, dom: al.dom }];
  }
  const pl = LOCI.find((x) => x.id === 'personality')!.pool.find((p) => p.id === personality)!;
  g.personality = [{ id: pl.id, dom: pl.dom }, { id: pl.id, dom: pl.dom }];
  return g;
}

test('fitScore: 작전 적성 + 작전과 거리 + 성격과 작전', () => {
  expect(fitScore({ ...allB, closer: 'A' }, 'calm', 'closer', 'long')).toBe(3);
  expect(fitScore({ ...allB, front: 'C' }, 'calm', 'front', 'long')).toBe(-3);
  expect(fitScore({ ...allB }, 'moody', 'mid', 'mile')).toBe(0);
  expect([fitMark(2), fitMark(1), fitMark(0), fitMark(-1)]).toEqual(['◎', '○', '○', '△']);
});

test('strategyOf: 고유 캐릭터는 정해진 작전, 아니면 맞춤 점수 최고, 같으면 선두형', () => {
  const s = newGame(1);
  const serin = makeAthlete(s, { grade: 4, genome: baseGenome(), characterId: 'serin', origin: 'gacha' });
  expect(strategyOf(serin, RACE)).toBe('closer');
  const long = { ...RACE, distance: 'long' as const };
  const a = makeAthlete(s, { grade: 1, genome: withApt({ closer: 4 }), origin: 'birth' });
  expect(express(a.genome).aptitude.closer).not.toBe(express(a.genome).aptitude.front);
  expect(strategyOf(a, long)).toBe('closer');
  const plain = makeAthlete(s, { grade: 1, genome: withApt({}), origin: 'birth' });
  expect(strategyOf(plain, { ...RACE, distance: 'middle' })).toBe('stalker'); // 중거리: 선행·중단·추입 +1, 같으면 앞 순서
  expect(strategyOf(plain, { ...RACE, distance: 'short' })).toBe('front');
});

test('lookOf: 근육은 muscular, 유니폼은 연구소 색', () => {
  const s = newGame(1);
  const g = baseGenome();
  g.muscle = [{ id: 'muscle', dom: true }, { id: 'muscle', dom: true }];
  const a = makeAthlete(s, { grade: 1, genome: g, origin: 'birth' });
  expect(lookOf(a, 'me')).toMatchObject({ body: 'muscular', uniform: 'blue', species: 'heavy' });
  expect(lookOf(a, 'lab3').uniform).toBe('teal');
  expect(lookOf(a, 'guest2').uniform).toBe('gray');
  const b = makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' });
  expect(['male', 'female']).toContain(lookOf(b, 'me').body);
});

test('경기 효과 표: 일반 기술 20개 모두, 특성 키는 모두 있는 특성', () => {
  const general = SKILLS.filter((k) => k.kind === 'general').map((k) => k.id);
  expect(general.length).toBe(20);
  for (const id of general) expect(SKILL_RACE[id]).toBeDefined();
  for (const id of Object.keys(TRAIT_RACE)) expect(TRAIT_NAMES[id]).toBeDefined();
});

test('리그 5개, 리그마다 12경기(정규 10 + 컵 2), 턴, 라이벌 도전전 2, id 겹침 없음', () => {
  expect(LEAGUE_NAMES).toEqual(['루키 리그', '3부 리그', '2부 리그', '1부 리그', '챔피언스 리그']);
  const ids = new Set<string>();
  for (let l = 0; l < 5; l++) {
    const rs = leagueRaces(l);
    expect(rs.filter((r) => r.kind === 'league').map((r) => r.turn)).toEqual([3, 5, 7, 9, 11, 13, 15, 17, 19, 21]);
    expect(rs.filter((r) => r.kind === 'cup').map((r) => r.turn)).toEqual([12, 24]);
    expect(rs.filter((r) => r.rivalChallenge).map((r) => r.turn)).toEqual([9, 19]);
    expect(rs.every((r) => r.league === l)).toBe(true);
    expect(new Set(rs.map((r) => r.event)).size).toBe(3);
    for (const r of rs) { expect(ids.has(r.id)).toBe(false); ids.add(r.id); }
  }
});
