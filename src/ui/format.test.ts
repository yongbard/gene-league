import { expect, test } from 'vitest';
import { express } from '../core/genome';
import { makeAthlete, newGame } from '../core/state';
import { baseGenome, carrierOf } from '../core/testGenomes';
import { aptRow, geneRows, gradeColor, gradeName, statLine } from './format';

test('gradeName 10개, gradeColor 는 모두 값이 있음', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => gradeName(g as never))).toEqual(['일반', '고급', '희귀', '영웅', '유니크', '전설', '신화', '초월', '불멸', '기원']);
  for (let g = 0; g < 10; g++) expect(gradeColor(g as never).length).toBeGreaterThan(3);
});

test('geneRows: 28줄, 보인자 특성 자리는 드러난 것이 "없음", 지닌 특성은 한국어 이름', () => {
  const rows = geneRows(carrierOf('ironLung'));
  expect(rows.length).toBe(28);
  const t = rows.find((r) => r.a === '강철 폐' || r.b === '강철 폐')!;
  expect(t.shown).toBe('없음');
  expect(t.locus).toBe('특성 1');
  expect(rows.find((r) => r.locus === '성격')!.shown).toBe('승부욕');
});

test('aptRow: 종목·거리·작전 세 줄, 한국어 이름', () => {
  const rows = aptRow(express(baseGenome()));
  expect(rows.map((r) => r.group)).toEqual(['종목', '거리', '작전']);
  expect(rows[0].items.map(([n]) => n)).toEqual(['달리기', '수영', '비행', '장애물']);
  expect(rows[2].items.map(([n]) => n)).toEqual(['선두형', '선행형', '중단형', '추입형']);
});

test('statLine: 한국어 이름, 정수 값, 상한 대비 %', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 0, genome: baseGenome(), origin: 'gacha' });
  a.career.stats.speed = 150.6;
  expect(statLine(a, 'speed', 600)).toEqual({ label: '속도', value: 151, pct: 25.1 });
});
