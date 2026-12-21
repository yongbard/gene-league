import { expect, test } from 'vitest';
import type { Replay } from '../core/sim';
import { hurdleUnits, laneWidth, PLAY_SECONDS, playRate, positionsAt, TRACK_UNITS } from './playback';

const rp: Replay = { length: 100, step: 0.5, ids: ['a', 'b'], x: [[0, 0], [40, 30], [80, 60], [101, 90], [102, 101]], finish: [1.45, 1.95], skills: [], photo: false };

test('positionsAt: 프레임 사이는 직선 보간, 결승 뒤는 length + 3 에서 멈춤', () => {
  expect(positionsAt(rp, 0.25)).toEqual([20, 15]);
  expect(positionsAt(rp, 0.75)[1]).toBeCloseTo(45);
  expect(positionsAt(rp, 1.45 + 1)[0]).toBeCloseTo(102);
  expect(positionsAt(rp, 30)).toEqual([103, 103]);
});

test('laneWidth: 6명 1.25, 24명 0.5', () => {
  expect(laneWidth(6)).toBe(1.25);
  expect(laneWidth(24)).toBe(0.5);
});

test('playRate x 재생 시간 = 우승 시각', () => {
  expect(playRate(rp, 'mile') * PLAY_SECONDS.mile).toBeCloseTo(1.45);
});

test('장애물 자리(3D 단위): 결승선 앞까지 100m 마다', () => {
  const u = hurdleUnits({ length: 1600 } as Replay);
  expect(u).toHaveLength(15);
  expect(u[0]).toBeCloseTo(TRACK_UNITS / 16);
  expect(Math.max(...u)).toBeLessThan(TRACK_UNITS);
});
