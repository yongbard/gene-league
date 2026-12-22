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
