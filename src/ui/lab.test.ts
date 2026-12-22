import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { baseGenome } from '../core/testGenomes';
import { makeAthlete, newGame, type GameState } from '../core/state';
import { athleteName } from './format';
import { featuredAthlete, setFeatured } from './featured';
import { labHtml, nextRace } from './lab';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) });
  setFeatured('');
});
afterEach(() => vi.unstubAllGlobals());

function three(): GameState {
  const s = newGame(5);
  for (const g of [1, 4, 2]) s.athletes.push(makeAthlete(s, { grade: g as never, genome: baseGenome(), origin: 'birth' }));
  return s;
}

test('대표 선수 (12-22 설계 11번): 처음엔 가장 높은 등급, 고르면 그 선수, 떠나면 다시 가장 높은 등급', () => {
  const s = three();
  expect(featuredAthlete(s)).toBe(s.athletes[1]);
  setFeatured(s.athletes[2].id);
  expect(featuredAthlete(s)).toBe(s.athletes[2]);
  expect(labHtml(s)).toContain(`<div class="hero-name t">${athleteName(s.athletes[2])}</div>`);
  expect(mem.get('gl-featured')).toBe(s.athletes[2].id);
  s.waiting.push(...s.athletes.splice(2, 1));
  expect(featuredAthlete(s)).toBe(s.athletes[1]);
});

test('기기 저장소를 못 써도 대표 선수 고르기는 오류 없이 그 자리에서 유지', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } });
  const s = three();
  expect(() => setFeatured(s.athletes[0].id)).not.toThrow();
  expect(featuredAthlete(s)).toBe(s.athletes[0]);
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

test('홈 글: 화살표 없음, 선수 줄에 대표 고르기 버튼, 훈련하러 가기', () => {
  const h = labHtml(three());
  expect(h).not.toContain('→');
  expect(h.match(/data-act="feature"/g)).toHaveLength(3);
  expect(h).toContain('훈련하러 가기');
  expect(h).toContain('class="stage-fx"');
});
