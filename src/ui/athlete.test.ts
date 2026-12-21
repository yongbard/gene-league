import { expect, test } from 'vitest';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame } from '../core/state';
import { treeHtml } from './athlete';

const look = { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false } as const;

test('가계도 칸: 기록 없는 자리는 "기록 없음", 표본은 "표본", 고유 캐릭터는 이름', () => {
  const s = newGame(1);
  const old = makeAthlete(s, { grade: 0, genome: randomGenome(makeRng(1)), origin: 'gacha' });
  expect(treeHtml(old).match(/기록 없음/g)).toHaveLength(6);
  const kid = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'birth' });
  kid.kin = [{ id: 'a7', grade: 0, look, parents: [{ id: 'g3', grade: 2, sample: true, look }, { id: 'a2', grade: 4, characterId: 'serin', look }] }, { id: 'a8', grade: 1, look }];
  const h = treeHtml(kid);
  expect(h).toContain('선수 a7');
  expect(h).toContain('표본');
  expect(h).toContain('세린');
  expect(h.match(/기록 없음/g)).toHaveLength(2);
});
