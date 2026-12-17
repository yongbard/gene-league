import { expect, test } from 'vitest';
import { groupsOf, makeDirector, zoom } from './director';

test('groupsOf: 간격 2.2 넘으면 다른 무리, 앞에서부터', () => {
  expect(groupsOf([10, 9, 5, 4.5])).toEqual([[0, 1], [2, 3]]);
  expect(groupsOf([1, 3])).toEqual([[1, 0]]);
});

test('출발은 위에서, 결승 직전은 옆에서 선두 그룹', () => {
  const d = makeDirector();
  expect(d.shot([1, 0.5, 0], 0.05, 0.1, null)).toMatchObject({ view: 'top', label: '출발' });
  const s = d.shot([150, 149, 140], 0.9, 0.1, null);
  expect(s).toMatchObject({ view: 'side', label: '결승 직전 · 선두 그룹' });
  expect(s.center).toBeCloseTo(149.5);
  expect(s.spread).toBeCloseTo(1);
});

test('중반 두 무리: 선두 5초 → 후미 2.5초 → 다시 선두', () => {
  const d = makeDirector(), xs = [80, 79, 60, 59];
  expect(d.shot(xs, 0.5, 0.1, null)).toMatchObject({ view: 'sideTop', label: '선두 그룹 (2명)' });
  for (let i = 0; i < 49; i++) d.shot(xs, 0.5, 0.1, null);
  expect(d.shot(xs, 0.5, 0.2, null).label).toBe('후미 (2명)');
  for (let i = 0; i < 25; i++) d.shot(xs, 0.5, 0.1, null);
  expect(d.shot(xs, 0.5, 0.1, null).label).toBe('선두 그룹 (2명)');
});

test('세 무리면 가운데는 중위권, 한 무리면 (n명) 없음', () => {
  const d = makeDirector(), xs = [80, 60, 40];
  for (let i = 0; i < 52; i++) d.shot(xs, 0.5, 0.1, null);
  expect(d.shot(xs, 0.5, 0.1, null).label).toBe('중위권 (1명)');
  expect(makeDirector().shot([50, 49], 0.5, 0.1, null).label).toBe('선두 그룹');
});

test('기술 선수가 무엇보다 먼저, zoom 은 1 ~ 3', () => {
  const d = makeDirector();
  expect(d.shot([150, 10], 0.9, 0.1, { i: 1, name: '세린' })).toEqual({ view: 'close', center: 10, spread: 0, label: '기술 · 세린' });
  expect(zoom(0, 10)).toBe(1);
  expect(zoom(1000, 1)).toBe(3);
  expect(zoom(14, 5)).toBeCloseTo(1.9);
});
