import { expect, test, vi } from 'vitest';

let release: () => void = () => {};
const watch = vi.fn(() => new Promise<void>((ok) => { release = ok; }));
vi.mock('../race/viewer', () => ({ watch }));

const { pickChoice, play } = await import('./turn');
const race = { raceId: 'L0-3' } as never;

test('재생 중(경기 화면 조각을 받는 중 포함)에는 다시 보기를 눌러도 두 번째 재생이 안 돎', async () => {
  const first = play([race]);
  const second = play([race]);
  await second;
  await vi.waitFor(() => expect(watch).toHaveBeenCalledTimes(1));
  release();
  await first;
  const third = play([race]);
  await vi.waitFor(() => expect(watch).toHaveBeenCalledTimes(2));
  release();
  await third;
});

test('같은 경기를 다시 눌러도 고른 작전은 그대로, 다른 경기면 새 기본 작전', () => {
  const prev = { kind: 'race', raceId: 'L0-3', strategy: 'closer' } as const;
  expect(pickChoice(prev, { kind: 'race', raceId: 'L0-3', strategy: 'front' })).toEqual(prev);
  expect(pickChoice(prev, { kind: 'race', raceId: 'L0-5', strategy: 'front' })).toEqual({ kind: 'race', raceId: 'L0-5', strategy: 'front' });
  expect(pickChoice(prev, { kind: 'rest' })).toEqual({ kind: 'rest' });
});

test('탐험 결과 글(계획 11): 보상마다 한 줄', async () => {
  const { exploreText } = await import('./turn');
  const base = { athleteId: 'a1', place: '뒷산 오솔길' };
  expect(exploreText({ ...base, kind: 'funds', amount: 250 })).toBe('자금 +250');
  expect(exploreText({ ...base, kind: 'gems', amount: 40 })).toBe('재화 +40');
  expect(exploreText({ ...base, kind: 'hint', skillId: 'lastSpurt' })).toBe('"막판 스퍼트" 힌트');
  expect(exploreText({ ...base, kind: 'stat', stat: 'speed', amount: 6 })).toBe('속도 +6');
  expect(exploreText({ ...base, kind: 'sample', sample: 'g9' })).toBe('표본 유전자 발견!');
});

test('표본 상자(계획 13): 경기 표본과 탐험 표본을 모두', async () => {
  const { reportSamples } = await import('./turn');
  const r = { trained: [], hints: [], events: [], races: [{ mine: [{ athleteId: 'a1', place: 1, funds: 0, gems: 0, sample: 'g1' }, { athleteId: 'a2', place: 2, funds: 0, gems: 0 }] }], explores: [{ athleteId: 'a3', place: '숲속 트랙', kind: 'sample', sample: 'g2' }, { athleteId: 'a4', place: '숲속 트랙', kind: 'funds', amount: 200 }] } as never;
  expect(reportSamples(r)).toEqual(['g1', 'g2']);
});
