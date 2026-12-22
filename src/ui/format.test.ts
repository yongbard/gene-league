import { expect, test } from 'vitest';
import { express } from '../core/genome';
import { makeAthlete, newGame } from '../core/state';
import { baseGenome, carrierOf } from '../core/testGenomes';
import { CHARACTERS } from '../data/characters';
import { LOCI } from '../data/loci';
import { alleleName, athleteName, aptRow, fieldNote, geneRows, genericName, gradeColor, gradeName, personName, statLine, strengthWord } from './format';
import { retire } from '../core/birth';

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
  expect(rows[0].items.map(([n]) => n)).toEqual(['스프린트', '원형', '코너', '허들']);
  expect(rows[2].items.map(([n]) => n)).toEqual(['선두형', '선행형', '중단형', '추입형']);
});

test('statLine: 한국어 이름, 정수 값, 상한 대비 %', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 0, genome: baseGenome(), origin: 'gacha' });
  a.career.stats.speed = 150.6;
  expect(statLine(a, 'speed', 600)).toEqual({ label: '속도', value: 151, pct: 25.1 });
});

test('trainPreview: 실제 훈련 증가량·실패 확률과 같음', async () => {
  const { trainPreview } = await import('./format');
  const { train, failChance } = await import('../core/training');
  const { trainingBonus } = await import('../core/coaching');
  const s = newGame(3);
  const a = makeAthlete(s, { grade: 5, genome: baseGenome(), origin: 'gacha' });
  a.career.length = 10; a.career.condition = 3; a.career.hp = 40;
  s.athletes.push(a);
  const pv = trainPreview(s, a, 'guts');
  expect(pv.fail).toBe(Math.round(failChance(a) * 100));
  for (let seed = 1; seed < 50; seed++) {
    const t = structuredClone(s); t.rng.s = seed;
    const b = t.athletes[0];
    const o = train(t, b, 'guts', trainingBonus(t, b, 'guts'));
    if (o.failed) continue;
    expect(pv.gain).toBe(Math.round(o.gains.guts!));
    expect(pv.sub).toBe(Math.round(o.gains.speed!));
    return;
  }
});

test('pityText: 뽑기 천장 글과 탄생 천장 남은 횟수', async () => {
  const { pityText } = await import('./format');
  const s = newGame(1);
  s.pity.athlete = 37; s.pity.birthGauge = 17;
  expect(pityText(s)).toEqual({ athlete: '픽업 확정까지 163번', coach: '픽업 확정까지 200번', birth: '유니크 이상 확정까지 3번' });
  s.pity.birthStep = 5; s.pity.birthGauge = 0;
  expect(pityText(s).birth).toBe('기원 이상 확정까지 80번');
});

test('strengthWord: 1.15 / 1.05 / 0.95 경계', () => {
  expect([1.2, 1.15, 1.1, 1.05, 1, 0.95, 0.9].map(strengthWord)).toEqual(['훨씬 셈', '훨씬 셈', '셈', '셈', '비슷', '비슷', '약함']);
});

test('fieldNote: 선두 다툼, 혼잡, 둘 다, 없음', () => {
  expect(fieldNote({ front: 3, stalker: 1, mid: 0, closer: 0 })).toBe('선두 다툼 예상');
  expect(fieldNote({ front: 1, stalker: 1, mid: 2, closer: 2 })).toBe('혼잡 예상');
  expect(fieldNote({ front: 3, stalker: 0, mid: 3, closer: 3 })).toBe('선두 다툼 예상 · 혼잡 예상');
  expect(fieldNote({ front: 1, stalker: 2, mid: 1, closer: 0 })).toBe('');
  expect(fieldNote({ front: 0, stalker: 0, mid: 2, closer: 2 })).toBe(''); // 4명은 혼잡 아님
});

test('personName: 은퇴한 내 선수도 이름으로 (마지막 경기 화면·결과)', () => {
  const s = newGame(2);
  const a = makeAthlete(s, { grade: 4, genome: baseGenome(), characterId: 'serin', origin: 'gacha' });
  const b = makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' });
  s.athletes.push(a, b);
  expect(personName(s, a.id)).toBe('세린');
  retire(s, a.id); retire(s, b.id);
  expect(personName(s, a.id)).toBe('세린');
  expect(personName(s, b.id)).toBe(genericName(b.id));
  expect(personName(s, s.rivals[0].ace.id)).toBe(`${s.rivals[0].name} ${s.rivals[0].ace.aceName}`);
  expect(personName(s, 'zzz')).toBe('다른 연구소 선수');
});

test('일반 선수 이름 (12-22 사용자: "선수 a26" 대신): id 마다 늘 같은 세 글자 한글, 고유 캐릭터 이름과 안 겹침', () => {
  expect(genericName('a26')).toBe(genericName('a26'));
  const names = Array.from({ length: 1000 }, (_, i) => genericName(`a${i}`));
  for (const n of names) expect(n).toMatch(/^[가-힣]{3}$/);
  expect(new Set(names).size).toBeGreaterThan(600);
  const taken = new Set(CHARACTERS.map((c) => c.name));
  expect(names.filter((n) => taken.has(n))).toEqual([]);
  const s = newGame(3);
  const a = makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' });
  expect(athleteName(a)).toBe(genericName(a.id));
  const lab = s.rivals[0];
  expect(personName(s, lab.athletes[0].id)).toBe(`${lab.name} ${genericName(lab.athletes[0].id)}`);
});

test('유전자 표에 영어 내부 이름이 안 나옴 (afro, gold, bronze …)', () => {
  for (const l of LOCI) for (const p of l.pool) expect(alleleName(p.id, l.id), `${l.id}:${p.id}`).not.toMatch(/[a-z_]{3,}/);
  for (const r of geneRows(baseGenome())) expect(r.locus).not.toMatch(/[a-z_]{3,}/);
});
