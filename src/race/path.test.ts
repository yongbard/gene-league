// 휘는 트랙의 길 (계획 8): 코스 x(따라간 거리)와 레인 옆자리 → 땅 위 자리
import { expect, test } from 'vitest';
import { COURSE_SHAPES } from '../data/courses';
import { makePath } from './path';
import { TRACK_UNITS } from './playback';

const F = TRACK_UNITS;

test('직선은 그대로: (x, 옆) → (x, z0 + 옆)', () => {
  const p = makePath(COURSE_SHAPES.run, F, 3);
  expect(p.at(50, 1.5)).toEqual([50, 4.5]);
  expect(p.pose(-10)).toEqual({ x: -10, z: 3, a: 0 });
});

test('모든 모양: 길이 끊기지 않고(0.5 단위 걸음 = 0.5 거리), 결승 뒤에도 곧게 이어짐', () => {
  for (const [ev, sh] of Object.entries(COURSE_SHAPES)) {
    const p = makePath(sh, F, 0);
    for (let s = -20; s < F + 40; s += 0.5) {
      const a = p.pose(s), b = p.pose(s + 0.5);
      expect(Math.hypot(b.x - a.x, b.z - a.z), `${ev} ${s}`).toBeCloseTo(0.5, 2);
    }
  }
});

test('모든 모양: 커브 반지름 9 이상 (22명 레인 반폭 6.3 보다 커서 안쪽 레인이 접히지 않음)', () => {
  for (const sh of Object.values(COURSE_SHAPES)) for (const [len, turn] of sh) if (turn) expect(len * F / Math.abs(turn)).toBeGreaterThan(9);
});

test('원형: 반원 하나를 돌면 방향이 반대(파이), 옆자리 +는 왼쪽(z 큰 쪽)', () => {
  const p = makePath(COURSE_SHAPES.swim, F, 0);
  expect(Math.abs(p.pose(F * 0.5).a)).toBeCloseTo(Math.PI);
  const [x, z] = p.at(F * 0.05, 2);
  expect([x, z]).toEqual([F * 0.05, 2]);
});
