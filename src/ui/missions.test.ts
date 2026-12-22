import { expect, test } from 'vitest';
import { dailyOf } from '../core/daily';
import { newGame } from '../core/state';
import type { TurnReport } from '../core/turn';
import { recordTurn } from './missions';

test('턴 결과를 임무 기록으로: 훈련 수, 경기 출전, 우승, 탐험, 턴', () => {
  const s = newGame(1);
  const r = {
    trained: [{}, {}], explores: [{}], hints: [], events: [],
    races: [{ mine: [{ place: 1 }, { place: 3 }] }, { mine: [{ place: 2 }] }],
  } as unknown as TurnReport;
  recordTurn(s, 100, r);
  expect(dailyOf(s, 100).counts).toEqual({ train: 2, race: 3, win: 1, explore: 1, turn: 1 });
});

test('임무 화면 (계획 19): 출석 7칸, 일일·주간 진행 막대, 다 한 것만 받기', async () => {
  const { missionsHtml } = await import('./missions');
  const { record, claimAttend } = await import('../core/daily');
  const s = newGame(2);
  let h = missionsHtml(s, 200, '');
  expect(h.match(/class="attend-day/g)).toHaveLength(7);
  expect(h).toContain('1일째 보상 받기');
  claimAttend(s, 200);
  h = missionsHtml(s, 200, 'attend');
  expect(h).toContain('오늘은 받았어요');
  record(s, 200, 'pull', 1);
  h = missionsHtml(s, 200, 'daily');
  expect(h.match(/class="mission/g)!.length).toBeGreaterThanOrEqual(5);
  expect(h).toMatch(/data-act="claim" data-id="d-pull" >/);
  expect(h).toMatch(/data-act="claim" data-id="d-train" disabled/);
});
