// 카드 그림 재료 (계획 4 작업 2). ROSTER=1 일 때만 data/cards/roster.json 을 씀 → src/tools/card_refs.py, gen_cards.py
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { describe, roster } from './roster';

const serin = CHARACTERS.find((c) => c.id === 'serin')!;
const c02 = COACHES.find((c) => c.id === 'c02')!;

test('describe: 고유 캐릭터는 모습·장식·날개·표정', () => {
  const d = describe({ kind: 'character', look: serin.look, expression: serin.expression });
  for (const w of ['young woman', 'light skin', 'long messy platinum hair', 'tiara', 'scarf', 'large white feathered wings', 'white t-shirt', 'navy shorts', 'sky sneakers', 'calm smile'])
    expect(d).toContain(w);
  expect(d).not.toContain('_');
});

test('describe: 코치는 중년, 근육, 옛 코치 표정과 한 마디', () => {
  const d = describe({ kind: 'coach', look: c02.look, flavor: c02.flavor });
  for (const w of ['middle-aged man', 'muscular build', 'sleeveless top', 'veteran coach, warm but strict expression, gruff']) expect(d).toContain(w);
});

test('roster: 고유 캐릭터 + 코치 30명, 부품 목록이 비지 않음', () => {
  const r = roster();
  expect(r).toHaveLength(CHARACTERS.length + 30);
  for (const e of r) expect(e.layers.length).toBeGreaterThan(5);
  expect(r.find((e) => e.id === 'niel')!.layers.map((l) => l[0])).toEqual(expect.arrayContaining(['acc_hornsbg', 'acc_hornsfg', 'acc_shades', 'wing_bg', 'fin']));
});

test.skipIf(!process.env.ROSTER)('data/cards/roster.json 쓰기', () => {
  mkdirSync('data/cards', { recursive: true });
  writeFileSync('data/cards/roster.json', JSON.stringify(roster(), null, 1));
});
