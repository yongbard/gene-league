import { expect, test } from 'vitest';
import { newGame } from '../core/state';
import { hallHtml } from './hall';

const look = { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false } as const;

test('명예의 전당: 순서대로 이름·우승·남긴 것, 없으면 안내', () => {
  const s = newGame(1);
  expect(hallHtml(s)).toContain('아직 은퇴한 선수가 없어요');
  s.hall = [{ id: 'a1', grade: 3, look, wins: 7, races: 20, seasons: 4, season: 6, legacy: ['champ'] }, { id: 'a2', grade: 1, look, wins: 1, races: 5, seasons: 3, season: 7 }];
  const h = hallHtml(s);
  expect(h.match(/class="hall-row"/g)).toHaveLength(2);
  expect(h).toContain('우승 7');
  expect(h).toContain('우승 혈통');
});
