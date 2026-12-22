import { expect, test } from 'vitest';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame } from '../core/state';
import { gearHtml, treeHtml } from './athlete';
import { genericName } from './format';

const look = { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false } as const;

test('가계도 칸: 기록 없는 자리는 "기록 없음", 표본은 "표본", 고유 캐릭터는 이름', () => {
  const s = newGame(1);
  const old = makeAthlete(s, { grade: 0, genome: randomGenome(makeRng(1)), origin: 'gacha' });
  expect(treeHtml(old).match(/기록 없음/g)).toHaveLength(6);
  const kid = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'birth' });
  kid.kin = [{ id: 'a7', grade: 0, look, parents: [{ id: 'g3', grade: 2, sample: true, look }, { id: 'a2', grade: 4, characterId: 'serin', look }] }, { id: 'a8', grade: 1, look }];
  const h = treeHtml(kid);
  expect(h).toContain(genericName('a7'));
  expect(h).toContain('표본');
  expect(h).toContain('세린');
  expect(h.match(/기록 없음/g)).toHaveLength(2);
});

test('신발 칸(계획 10): 지금 신발, 신발마다 값·효과 버튼, 신은 것과 자금 모자란 것은 누를 수 없음', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 0, genome: randomGenome(makeRng(3)), origin: 'gacha' });
  s.funds = 1000;
  expect(gearHtml(s, a)).toContain('신발 없음');
  a.gear = 'spikes';
  const h = gearHtml(s, a);
  expect(h).toContain('지금: 스파이크');
  expect(h).toMatch(/data-act="gear" data-gear="spikes" disabled/);
  expect(h).toMatch(/data-act="gear" data-gear="grip" >/);
  expect(h).toMatch(/data-act="gear" data-gear="trainer" disabled/); // 1200 > 1000
  expect(h).toContain('코너 레이스 커브에서 덜 느려짐');
});
