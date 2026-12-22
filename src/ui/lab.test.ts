import { expect, test } from 'vitest';
import { baseGenome } from '../core/testGenomes';
import { makeAthlete, newGame, type GameState } from '../core/state';
import { athleteName } from './format';
import { labHtml, nextRace } from './lab';

function two(): GameState {
  const s = newGame(5);
  for (const g of [1, 4]) s.athletes.push(makeAthlete(s, { grade: g as never, genome: baseGenome(), origin: 'birth' }));
  return s;
}

// 계획 20: 연구소 2칸이 곧 대표 2명 (고르기 없음)
test('연구소 두 선수가 무대에, 연구소 순서대로', () => {
  const s = two();
  const h = labHtml(s);
  expect(h.match(/class="hero-name t"/g)).toHaveLength(2);
  expect(h.indexOf(athleteName(s.athletes[0]))).toBeLessThan(h.indexOf(athleteName(s.athletes[1])));
});

test('선수가 한 명이면 대표도 한 명', () => {
  const s = newGame(8);
  s.athletes.push(makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' }));
  expect(labHtml(s).match(/class="hero-name t"/g)).toHaveLength(1);
});

test('경기 턴이면 주 버튼이 경기하러 가기', () => {
  const s = two();
  s.turn = 3;
  expect(labHtml(s)).toContain('경기하러 가기');
});

test('선수 0명: 빈 무대와 뽑기로 가는 주 버튼', () => {
  const h = labHtml(newGame(6));
  expect(h).toContain('뽑기로 첫 선수 데려오기');
  expect(h).toContain('href="#gacha"');
});

test('다음 경기: 루키 리그 1턴이면 첫 정규전(3턴)까지 2턴, 그 턴이면 0', () => {
  const s = newGame(7);
  expect(nextRace(s)).toMatchObject({ inTurns: 2, kind: 'league' });
  s.turn = 3;
  expect(nextRace(s)!.inTurns).toBe(0);
  s.turn = 24;
  expect(nextRace(s)).toMatchObject({ name: '제네시스 컵', inTurns: 0 });
});

test('홈 글: 화살표 없음, 선수 줄 없음, 훈련하러 가기', () => {
  const h = labHtml(two());
  expect(h).not.toContain('→');
  expect(h).not.toContain('data-act="feature"');
  expect(h).toContain('훈련하러 가기');
  expect(h).toContain('class="stage-fx"');
  expect(h).toContain('href="#menu"');
  expect(h).toContain('href="#missions"');
});
