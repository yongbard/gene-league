import { expect, test } from 'vitest';
import { applyCharacter } from '../core/birth';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { birthReveal, capsuleSteps, pullReveal, sampleReveal } from './reveal';

test('캡슐 예고: 영웅 이하는 그 색만, 유니크 이상은 반쯤 보라에서 한 단계씩 승급', () => {
  expect(capsuleSteps(2, 0.1)).toEqual([2]);
  expect(capsuleSteps(5, 0.1)).toEqual([3, 4, 5]);
  expect(capsuleSteps(5, 0.9)).toEqual([5]);
  expect(capsuleSteps(9, 0)).toEqual([3, 4, 5, 6, 7, 8, 9]);
});

test('pullReveal: 고유 캐릭터는 큰 카드·기술 이름, 일반 선수는 작은 카드만, 글은 원문', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'gacha' });
  s.waiting.push(a);
  s.charBreak.serin = 0;
  const [u, n] = pullReveal(s, [{ grade: 4, id: 'serin', result: 'new', pity: false }, { grade: 1, result: 'athlete', athleteId: a.id, pity: false }]);
  expect(u).toMatchObject({ grade: 4, shape: 'capsule', name: '세린', note: '새로!', skill: '상승 기류' });
  expect(u.big).toContain('gcard large');
  expect(n).toMatchObject({ grade: 1, name: `선수 ${a.id}`, note: '연구소·대기 명단' });
  expect(n.big).toBeUndefined();
});

test('birthReveal: 이미 있는 캐릭터는 돌파!·명단 카드, 새 선수는 선수 카드', () => {
  const s = newGame(1);
  expect(birthReveal(s, { grade: 4, character: 'serin', dup: 'break', pityHit: false })).toMatchObject({ note: '돌파!', name: '세린' });
  const serin = CHARACTERS.find((c) => c.id === 'serin')!;
  const a = makeAthlete(s, { grade: 4, genome: applyCharacter(randomGenome(makeRng(3)), serin), characterId: 'serin', origin: 'birth' });
  const r = birthReveal(s, { grade: 4, character: 'serin', athlete: a, pityHit: true });
  expect(r).toMatchObject({ note: '새로!', name: '세린', skill: '상승 기류' });
  expect(birthReveal(s, { grade: 9, character: 'u24', dup: 'coins', pityHit: false }).note).toBe('코인');
});

test('sampleReveal: 상자 모양, 없는 유전자는 null', () => {
  const s = newGame(1);
  s.genes.push({ id: 'g9', grade: 2, genome: randomGenome(makeRng(4)), usesLeft: 1, source: 'sample', skills: [] });
  expect(sampleReveal(s, 'g9')).toMatchObject({ shape: 'box', grade: 2, name: '표본', note: '희귀 표본' });
  expect(sampleReveal(s, 'nope')).toBeNull();
});
