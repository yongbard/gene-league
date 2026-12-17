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
