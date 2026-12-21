import { expect, test } from 'vitest';
import { newGame } from '../core/state';
import { bookEntries, bookHtml } from './book';

test('도감 칸: 새 게임은 아무것도 없음, 가진 것은 돌파와 함께', () => {
  const s = newGame(1);
  expect(bookEntries(s, 'char').filter((e) => e.owned)).toHaveLength(0);
  expect(bookEntries(s, 'char')).toHaveLength(24);
  expect(bookEntries(s, 'coach')).toHaveLength(30);
  s.charBreak.serin = 2;
  expect(bookEntries(s, 'char').find((e) => e.id === 'serin')).toMatchObject({ owned: true, breakLevel: 2 });
});

test('도감 목록: 못 가진 캐릭터의 이름·기술이 새지 않음', () => {
  const s = newGame(1);
  s.charBreak.serin = 0;
  const h = bookHtml(s, 'char');
  expect(h).toContain('세린');
  expect(h).toContain('???');
  expect(h).not.toContain('제네시스');
  expect(h).not.toContain('최초의 빛');
  expect(h).toContain('1 / 24');
});

test('도감 상세: 가진 캐릭터는 기술과 설명, 못 가진 것은 등급과 얻는 곳만, 코치는 맡은 일', () => {
  const s = newGame(1);
  s.charBreak.serin = 1;
  s.coachBreak.c02 = 0;
  const serin = bookHtml(s, 'char', 'serin');
  expect(serin).toContain('상승 기류');
  expect(serin).toContain('기류를 타고 뒤에서 솟아오른다');
  const u24 = bookHtml(s, 'char', 'u24');
  expect(u24).not.toContain('제네시스');
  expect(u24).toContain('합성만');
  expect(bookHtml(s, 'char', 'u04')).toContain('뽑기·상점·합성');
  expect(bookHtml(s, 'coach', 'c02')).toContain('원형');
  expect(bookHtml(s, 'coach', 'c02')).toContain('파워형'); // 체형 (12-21 사용자: 종족 이름 대신)
});
