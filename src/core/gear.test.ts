// 신발 (계획 10): 연구소 자금으로 사서 선수에게 바로 신김, 새로 사면 바뀜
import { expect, test } from 'vitest';
import { buyGear } from './gear';
import { makeAthlete, newGame } from './state';
import { baseGenome } from './testGenomes';

function setup() {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'gacha' });
  s.athletes.push(a);
  return { s, a };
}

test('신발 사기: 자금이 빠지고 선수가 신음, 새로 사면 바뀜', () => {
  const { s, a } = setup();
  s.funds = 2000;
  expect(buyGear(s, a.id, 'spikes')).toEqual({ ok: true, value: undefined });
  expect(a.gear).toBe('spikes');
  expect(s.funds).toBe(1200);
  expect(buyGear(s, a.id, 'grip').ok).toBe(true);
  expect(a.gear).toBe('grip');
  expect(s.funds).toBe(400);
});

test('신발 사기 실패: 자금 부족, 이미 신은 것, 없는 신발, 연구소에 없는 선수 — 자금 그대로', () => {
  const { s, a } = setup();
  s.funds = 500;
  expect(buyGear(s, a.id, 'spikes')).toEqual({ ok: false, reason: '연구소 자금 부족' });
  s.funds = 5000;
  buyGear(s, a.id, 'spikes');
  expect(buyGear(s, a.id, 'spikes').ok).toBe(false);
  expect(buyGear(s, a.id, 'nope').ok).toBe(false);
  expect(buyGear(s, 'zzz', 'grip').ok).toBe(false);
  expect(s.funds).toBe(4200);
});
