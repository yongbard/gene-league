import { expect, test } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { SKILLS } from '../data/skills';
import { inheritHints, learnSkill, skillCost } from './skills';
import { makeRng } from './rng';
import { makeAthlete, newGame, type GeneRecord } from './state';
import { baseGenome } from './testGenomes';

const general = SKILLS.filter((k) => k.kind === 'general');

function setup() {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 2, genome: baseGenome(), origin: 'gacha' });
  s.athletes.push(a);
  return { s, a };
}

test('힌트 2단계면 비용 -20%, 4단계라도 -30%', () => {
  const { a } = setup();
  const k = general[0];
  a.career.hints[k.id] = 2; expect(skillCost(a, k.id)).toBe(Math.round(k.cost * 0.8));
  a.career.hints[k.id] = 4; expect(skillCost(a, k.id)).toBe(Math.round(k.cost * 0.7));
});

test('점수 부족, 이미 배운 기술, 다른 캐릭터의 고유 기술, 없는 기술 → 거절, 상태 그대로', () => {
  const { s, a } = setup();
  const k = general[0];
  const before = structuredClone(s);
  expect(learnSkill(s, a.id, k.id).ok).toBe(false);
  a.career.skillPoints = 1000;
  expect(learnSkill(s, a.id, 'u:serin').ok).toBe(false);
  expect(learnSkill(s, a.id, 'nope').ok).toBe(false);
  a.career.skills.push(k.id);
  expect(learnSkill(s, a.id, k.id).ok).toBe(false);
  a.career.skills.pop(); a.career.skillPoints = 0;
  expect(s).toEqual(before);
});

test('배우면 점수가 빠지고 skills 에 들어감', () => {
  const { s, a } = setup();
  const k = general[1];
  a.career.skillPoints = 500;
  expect(learnSkill(s, a.id, k.id).ok).toBe(true);
  expect(a.career.skillPoints).toBe(500 - k.cost);
  expect(a.career.skills).toContain(k.id);
});

test('데이터: 일반 20개, 고유 기술은 고유 캐릭터 수만큼, id 겹침 없음', () => {
  expect(general.length).toBe(20);
  expect(SKILLS.filter((k) => k.kind === 'unique').length).toBe(CHARACTERS.length);
  expect(new Set(SKILLS.map((k) => k.id)).size).toBe(SKILLS.length);
  expect(SKILLS.find((k) => k.id === 'u:serin')!.name).toBe('상승 기류');
});

test('inheritHints: 부모 일반 기술 10개면 힌트 약 2개, 고유 기술은 안 넘어감', () => {
  const r = makeRng(5);
  const skills = [...general.slice(0, 10).map((k) => k.id), 'u:serin'];
  const parent = { id: 'g1', grade: 0, genome: baseGenome(), usesLeft: 3, source: 'retired', skills } as GeneRecord;
  let total = 0;
  const { s } = setup();
  for (let i = 0; i < 1000; i++) {
    const a = makeAthlete(s, { grade: 2, genome: baseGenome(), origin: 'gacha' });
    inheritHints(r, a, [parent]);
    expect(a.career.hints['u:serin']).toBeUndefined();
    total += Object.keys(a.career.hints).length;
  }
  expect(total / 1000).toBeGreaterThan(1.8);
  expect(total / 1000).toBeLessThan(2.2);
});
