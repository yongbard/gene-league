import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CHARACTERS } from './characters';
import { GEN_CHARACTERS } from './characters_gen';
import { COACHES } from './coaches';
import { lookOf } from '../core/race';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame } from '../core/state';

const count = (gs: number[]) => gs.reduce<Record<number, number>>((m, g) => ({ ...m, [g]: (m[g] ?? 0) + 1 }), {});

// 1단계 24 + 계획 14 12 + 계획 15 자동 명단 44명 묶음(유니크 24 · 전설 13 · 신화 7)
const BATCHES = GEN_CHARACTERS.length / 44;
test('고유 캐릭터: 등급 수(36명 + 44명 묶음), id·이름·기술 이름 겹침 없음, 이름·기술 다 정함', () => {
  expect(Number.isInteger(BATCHES)).toBe(true);
  expect(count(CHARACTERS.map((c) => c.grade))).toEqual({ 4: 18 + 24 * BATCHES, 5: 10 + 13 * BATCHES, 6: 5 + 7 * BATCHES, 7: 1, 8: 1, 9: 1 });
  for (const k of ['id', 'name', 'skill'] as const) expect(new Set(CHARACTERS.map((c) => c[k])).size, k).toBe(CHARACTERS.length);
  for (const c of CHARACTERS) {
    expect(c.name).not.toMatch(/미정/);
    expect(c.skill).not.toMatch(/미정/);
    expect(c.skillText.length).toBeGreaterThan(5);
    expect(c.expression.length).toBeGreaterThan(3);
  }
});

test('코치 30명: 등급 수, 이름 다 정함, 맡은 일은 계획 2 그대로', () => {
  expect(count(COACHES.map((c) => c.grade))).toEqual({ 0: 8, 1: 7, 2: 6, 3: 4, 4: 3, 5: 1, 6: 1 });
  const KINDS = ['training', 'event', 'support'] as const;
  const FOCUS = { training: ['speed', 'stamina', 'power', 'guts', 'wits'], event: ['run', 'swim', 'fly', 'hurdle'], support: ['recovery', 'events'] };
  COACHES.forEach((c, i) => {
    expect(c.name).not.toMatch(/미정/);
    expect(c.kind).toBe(KINDS[i % 3]);
    expect(c.focus).toBe(FOCUS[c.kind][i % FOCUS[c.kind].length]);
  });
});

test('명단 모습의 이름이 모두 LPC 그림·팔레트에 있음, 장식 그림 6장', () => {
  const meta = JSON.parse(readFileSync('src/assets/lpc/meta.json', 'utf-8'));
  for (const { look: l } of [...CHARACTERS, ...COACHES]) {
    expect(meta.src[`hair_${l.hairStyle}`], l.hairStyle).toBeDefined();
    expect(meta.pal.hair[l.hairColor], l.hairColor).toBeDefined();
    expect(meta.pal.body[l.skin], l.skin).toBeDefined();
    for (const c of [l.shirt, l.shorts, l.shoes]) expect(meta.pal.cloth[c], c).toBeDefined();
    if (l.wings) expect(meta.pal.hair[l.wings], l.wings).toBeDefined();
  }
  for (const f of ['acc_bandana', 'acc_tiara', 'acc_hornsbg', 'acc_hornsfg', 'acc_shades', 'acc_scarf']) expect(meta.src[f], f).toBeDefined();
});

test('고유 캐릭터 선수는 유전자 대신 명단 모습(자기 옷, 장식)', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 4, genome: randomGenome(makeRng(3)), characterId: 'serin', origin: 'gacha' });
  const l = lookOf(a, 'me');
  expect(l).toMatchObject({ hairStyle: 'long_messy', hairColor: 'platinum', body: 'female', wing: true, fin: false });
  expect(l.outfit?.shirt).toBe('white');
  expect(l.acc).toContain('tiara');
});
