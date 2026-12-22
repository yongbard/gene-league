import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { baseGenome } from '../core/testGenomes';
import { makeAthlete, newGame, type GameState } from '../core/state';
import { athleteName } from './format';
import { featuredPair, setFeatured } from './featured';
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

test('대표 선수 2명 (12-22 사용자): 처음엔 등급 높은 두 명, 누르면 그 선수가 왼쪽·원래 왼쪽은 오른쪽, 떠나면 다음 높은 등급', () => {
  const s = three(); // 등급 1, 4, 2
  const [a, b, c] = s.athletes;
  expect(featuredPair(s)).toEqual([b, c]);
  setFeatured(a.id, s);
  expect(featuredPair(s)).toEqual([a, b]);
  expect(mem.get('gl-featured')).toBe(`${a.id},${b.id}`);
  const h = labHtml(s);
  expect(h.match(/class="hero-name t"/g)).toHaveLength(2);
  expect(h).toContain(`<div class="hero-name t">${athleteName(a)}</div>`);
  s.waiting.push(...s.athletes.splice(0, 1));
  expect(featuredPair(s)).toEqual([b, c]);
});

test('선수가 한 명이면 대표도 한 명', () => {
  const s = newGame(8);
  s.athletes.push(makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' }));
  expect(featuredPair(s)).toHaveLength(1);
  expect(labHtml(s).match(/class="hero-name t"/g)).toHaveLength(1);
});

test('기기 저장소를 못 써도 대표 선수 고르기는 오류 없이 그 자리에서 유지', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } });
  const s = three();
  expect(() => setFeatured(s.athletes[0].id)).not.toThrow();
  expect(featuredPair(s)[0]).toBe(s.athletes[0]);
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
  expect(h).toContain('href="#menu"');
  expect(h).toContain('href="#missions"');
});
