import { expect, test } from 'vitest';
import { statCap } from './career';
import { makeRng } from './rng';
import { makeAthlete, newGame, type Athlete, type GameState } from './state';
import { baseGenome } from './testGenomes';
import { failChance, rest, train } from './training';

function setup(personality = 'competitive', trait5 = 'none'): [GameState, Athlete] {
  const s = newGame(1);
  const g = baseGenome();
  const dom = !['timid', 'lazy', 'moody', 'stubborn', 'longPrime', 'painTolerance', 'growthSpurt'].includes(personality);
  g.personality = [{ id: personality, dom }, { id: personality, dom }];
  g.trait5 = [{ id: trait5, dom: true }, { id: trait5, dom: true }];
  const a = makeAthlete(s, { grade: 9, genome: g, origin: 'gacha' }); // 상한이 커서 막히지 않게
  a.career.length = 10; // 시즌 1 = 신인(성장 1.0)
  return [s, a];
}

test('보통 컨디션·신인·코치 없음: 속도 +30, 힘 +9, 체력 -20, 기술 점수 +5', () => {
  const [s, a] = setup();
  const before = { ...a.career.stats };
  const o = train(s, a, 'speed', 0);
  expect(o.failed).toBe(false);
  expect(a.career.stats.speed - before.speed).toBeCloseTo(30);
  expect(a.career.stats.power - before.power).toBeCloseTo(9);
  expect(a.career.hp).toBe(80);
  expect(a.career.skillPoints).toBe(5);
});

test('노력파 x1.15, 게으름 x0.9, 컨디션 최고 x1.2, 코치 보너스 0.3 이면 x1.3', () => {
  const gain = (p: string, cond: number, coach: number) => {
    const [s, a] = setup(p); a.career.condition = cond;
    const b = a.career.stats.guts; train(s, a, 'guts', coach); return a.career.stats.guts - b;
  };
  expect(gain('diligent', 2, 0)).toBeCloseTo(34.5);
  expect(gain('lazy', 2, 0)).toBeCloseTo(27);
  expect(gain('competitive', 4, 0)).toBeCloseTo(36);
  expect(gain('competitive', 2, 0.3)).toBeCloseTo(39);
});

test('슬럼프면 x0.8', () => {
  const [s, a] = setup(); a.career.slump = true;
  const b = a.career.stats.speed; train(s, a, 'speed', 0);
  expect(a.career.stats.speed - b).toBeCloseTo(24);
});

test('상한을 넘지 않음', () => {
  const [s, a] = setup();
  a.career.stats.speed = statCap(a, 0) - 1;
  train(s, a, 'speed', 0);
  expect(a.career.stats.speed).toBeCloseTo(statCap(a, 0));
});

test('failChance: 체력 50 이상 0, 체력 30 이면 0.3, 게으름 0.45, 튼튼함 0.15', () => {
  const [, a] = setup(); a.career.hp = 50; expect(failChance(a)).toBe(0);
  a.career.hp = 30; expect(failChance(a)).toBeCloseTo(0.3);
  const [, l] = setup('lazy'); l.career.hp = 30; expect(failChance(l)).toBeCloseTo(0.45);
  const [, t] = setup('competitive', 'sturdy'); t.career.hp = 30; expect(failChance(t)).toBeCloseTo(0.15);
});

test('실패하면 주 능력 -5, 부상 3 ~ 6턴 (계획 20: 경기 1 ~ 2번 빠짐), 능력 증가 없음', () => {
  for (let seed = 1; seed < 100; seed++) {
    const [s, a] = setup(); s.rng = makeRng(seed); a.career.hp = 0;
    const before = { ...a.career.stats };
    const o = train(s, a, 'speed', 0);
    if (!o.failed) continue;
    expect(a.career.stats.speed).toBeCloseTo(before.speed - 5);
    expect(a.career.stats.power).toBeCloseTo(before.power);
    expect(a.career.injured).toBeGreaterThanOrEqual(3);
    expect(a.career.injured).toBeLessThanOrEqual(6);
    expect(o.injured).toBe(a.career.injured);
    return;
  }
  throw new Error('실패 사례를 못 찾음');
});

test('휴식: 체력 +50, 빠른 회복 +20, 최대 100', () => {
  const [s, a] = setup(); a.career.hp = 20; rest(s, a, 0); expect(a.career.hp).toBe(70);
  const [s2, q] = setup('competitive', 'quickRecovery'); q.career.hp = 20; rest(s2, q, 0); expect(q.career.hp).toBe(90);
  rest(s2, q, 0); expect(q.career.hp).toBe(100);
});

test('판단 훈련은 체력 -5', () => {
  const [s, a] = setup(); train(s, a, 'wits', 0); expect(a.career.hp).toBe(95);
});
