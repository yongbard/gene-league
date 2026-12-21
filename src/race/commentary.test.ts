import { expect, test } from 'vitest';
import type { Replay } from '../core/sim';
import { commentary } from './commentary';

// 0.5초 프레임: a 가 앞서다(1초에 선두 확정) b 가 3초부터 선두(4초에 확정, 3초 간격), 6.5초에 85 m, b 7.43초 우승
const xa = (t: number) => (t <= 2 ? 13 * t : 26 + 11 * (t - 2)), xb = (t: number) => (t <= 2 ? 12 * t : 24 + 14 * (t - 2));
const rp: Replay = {
  length: 100, step: 0.5, ids: ['a', 'b'],
  x: Array.from({ length: 19 }, (_, k) => [xa(k / 2), xb(k / 2)]),
  finish: [2 + 74 / 11, 2 + 76 / 14], skills: [{ t: 1.2, i: 0, skillId: 'lastSpurt' }], photo: false,
};
const name = (i: number) => ['가', '나'][i];
const skill = (id: string) => ({ lastSpurt: '막판 스퍼트' } as Record<string, string>)[id] ?? id;

test('출발, 선두 바뀜, 기술, 마지막 직선, 우승 순서', () => {
  const c = commentary(rp, name, [false, true], skill);
  expect(c[0]).toEqual({ t: 0, text: '출발!' });
  expect(c.map((x) => x.text)).toEqual(['출발!', '가 선두로!', '가, 「막판 스퍼트」!', '나 선두로!', '마지막 직선!', '우리 연구소 나 우승!']);
  for (let i = 1; i < c.length; i++) expect(c[i].t).toBeGreaterThanOrEqual(c[i - 1].t);
  expect(c[c.length - 1].t).toBeCloseTo(7.43);
  expect(c.find((x) => x.text === '나 선두로!')!.t).toBe(4);
});

test('사진 판정이면 우승 앞에', () => {
  const c = commentary({ ...rp, photo: true }, name, [false, false], skill).map((x) => x.text);
  expect(c.slice(-2)).toEqual(['사진 판정!', '나 우승!']);
});

test('선두가 1초 안에 다시 바뀌면 말하지 않음, 3초에 한 번까지', () => {
  const flip: Replay = { ...rp, x: [[0, 0], [10, 9], [20, 21], [30, 29], [40, 39], [50, 49], [60, 59], [101, 70], [102, 101]], finish: [3.4, 3.95], skills: [] };
  const lead = commentary(flip, name, [false, false], skill).filter((x) => x.text.endsWith('선두로!'));
  expect(lead.map((x) => x.text)).toEqual(['가 선두로!']);
});

test('장애물: 내 선수가 걸리면 실황, 경기마다 2번까지, 남의 선수는 안 함', () => {
  const hits = [{ t: 1, i: 1 }, { t: 2, i: 0 }, { t: 3, i: 1 }, { t: 4, i: 1 }];
  const c = commentary({ ...rp, hits }, name, [false, true], skill).filter((x) => x.text.includes('장애물'));
  expect(c).toEqual([{ t: 1, text: '나 장애물에 걸림!' }, { t: 3, text: '나 장애물에 걸림!' }]);
});

test('혼합 코스: 선두가 1/3·2/3 에 들어서면 구간 줄, 혼합이 아니면 없음', () => {
  const c = commentary(rp, name, [false, false], skill, 'mixed');
  const at = (s: string) => c.find((x) => x.text === s)?.t;
  expect(at('원형 구간!')).toBe(3); // 선두가 33.3m 를 넘는 첫 프레임 (b 38m)
  expect(at('굽은 구간!')).toBe(5.5); // 66.7m (b 73m)
  expect(at('원형 구간!')!).toBeLessThan(at('굽은 구간!')!);
  expect(commentary(rp, name, [false, false], skill).some((x) => x.text.includes('구간'))).toBe(false);
});

test('마지막 직선(계획 8 검토): 마지막 곧은 구간이 늦게 시작하면 그때, 원형은 0.925', () => {
  const at = (ev?: 'swim' | 'run') => commentary(rp, name, [false, false], skill, ev).find((x) => x.text === '마지막 직선!')!.t;
  expect(at('run')).toBe(at());
  const t = at('swim'), k = t / rp.step;
  expect(Math.max(...rp.x[k])).toBeGreaterThanOrEqual(92.5);
  expect(Math.max(...rp.x[k - 1])).toBeLessThan(92.5);
});
