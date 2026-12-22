import { expect, test } from 'vitest';
import { careerLength, phase, statCap } from './career';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';
import { baseGenome } from './testGenomes';

function pot12() {
  const g = baseGenome();
  for (const id of ['potential1', 'potential2', 'potential3']) g[id] = [{ id: 'v2', dom: false }, { id: 'v2', dom: false }];
  return g;
}

test('처음 능력치는 상한의 15%, 체력 100, 컨디션 2', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: pot12(), origin: 'gacha' });
  expect(statCap(a, 0)).toBe(1250);
  expect(a.career.stats.speed).toBeCloseTo(1250 * 0.15);
  expect(a.career.stats.wits).toBeCloseTo(1250 * 0.15);
  expect(a.career).toMatchObject({ hp: 100, condition: 2, season: 1, coaches: [null, null, null], injured: 0, skillPoints: 0, slump: false });
  expect(a.id).toMatch(/^a\d+$/);
});

test('돌파 보너스가 상한에 들어감', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: pot12(), origin: 'gacha' });
  expect(statCap(a, 2)).toBeCloseTo(1250 * 1.1);
});

test('단계: 길이 8 이면 시즌 1 신인, 2 ~ 3 성장기, 4 ~ 6 전성기, 7 ~ 8 하락기', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 0, genome: baseGenome(), origin: 'gacha' });
  a.career.length = 8;
  const at = (n: number) => { a.career.season = n; return phase(a); };
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(at)).toEqual(['신인', '성장기', '성장기', '전성기', '전성기', '전성기', '하락기', '하락기']);
});

test('커리어 길이 3 ~ 5 (계획 20), 긴 전성기 +1, 늙지 않는 몸이면 6', () => {
  const r = makeRng(3);
  const seen = new Set<number>();
  for (let i = 0; i < 500; i++) seen.add(careerLength(r, baseGenome()));
  expect([...seen].sort((x, y) => x - y)).toEqual([3, 4, 5]);
  const ageless = baseGenome();
  ageless.trait5 = [{ id: 'ageless', dom: true }, { id: 'none', dom: true }];
  expect(careerLength(r, ageless)).toBe(6);
  const lp = baseGenome();
  lp.trait5 = [{ id: 'longPrime', dom: false }, { id: 'longPrime', dom: false }];
  for (let i = 0; i < 200; i++) expect(careerLength(r, lp)).toBeGreaterThanOrEqual(4);
});

test('고유 캐릭터는 고유 기술을 배운 채로', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: baseGenome(), characterId: 'serin', origin: 'gacha' });
  expect(a.career.skills).toEqual(['u:serin']);
});

test('newGame: 시즌 1, 턴 1, 사건 없음', () => {
  expect(newGame(1)).toMatchObject({ season: 1, turn: 1, pending: [] });
});
