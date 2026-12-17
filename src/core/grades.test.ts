import { expect, test } from 'vitest';
import { makeRng } from './rng';
import { BIRTH_RATES, GACHA_RATES, GRADE_NAMES, birthRates, parentMultiplier, rollBirthGrade, rollGachaGrade } from './grades';

const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

test('등급 이름 10개, 순서', () => {
  expect(GRADE_NAMES).toEqual(['일반', '고급', '희귀', '영웅', '유니크', '전설', '신화', '초월', '불멸', '기원']);
});

test('표 합은 100', () => {
  expect(sum(BIRTH_RATES)).toBeCloseTo(100, 9);
  expect(sum(GACHA_RATES)).toBeCloseTo(100, 9);
});

test('부모 보정: 일반끼리 1배, 기원끼리 1.5배', () => {
  expect(parentMultiplier(0, 0)).toBe(1);
  expect(parentMultiplier(9, 9)).toBe(1.5);
});

test('기원 부모: 유니크 3%, 일반 48.75%, 합 100', () => {
  const t = birthRates(9, 9);
  expect(t[4]).toBeCloseTo(3, 9);
  expect(t[0]).toBeCloseTo(48.75, 9);
  expect(sum(t)).toBeCloseTo(100, 9);
});

test('뽑기는 신화를 넘지 않음', () => {
  const r = makeRng(3);
  for (let i = 0; i < 100000; i++) expect(rollGachaGrade(r)).toBeLessThanOrEqual(6);
});

test('atLeast 아래로 안 나옴', () => {
  const r = makeRng(4);
  for (let i = 0; i < 10000; i++) expect(rollGachaGrade(r, 2)).toBeGreaterThanOrEqual(2);
  for (let i = 0; i < 1000; i++) expect(rollBirthGrade(r, 0, 0, 9)).toBe(9);
});

test('탄생 분포가 표와 맞음 (20만 번, 일반 50% ± 0.5)', () => {
  const r = makeRng(5);
  let n = 0;
  for (let i = 0; i < 200000; i++) if (rollBirthGrade(r, 0, 0) === 0) n++;
  expect(n / 200000).toBeGreaterThan(0.495);
  expect(n / 200000).toBeLessThan(0.505);
});
