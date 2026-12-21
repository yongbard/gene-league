// 카드 그림 파일 (계획 4 작업 4): src/tools/finish_cards.py 가 만든 것이 명단과 맞는지
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CHARACTERS } from './characters';
import { COACHES } from './coaches';

const DIR = 'src/assets/cards';
const all = [...CHARACTERS, ...COACHES];
const animated = all.filter((c) => c.grade >= 4);

test('고른 번호가 명단(고유 캐릭터 + 코치 30명)과 같고, 모두 카드 그림이 있음', () => {
  const picks = JSON.parse(readFileSync(`${DIR}/picks.json`, 'utf-8'));
  expect(Object.keys(picks).sort()).toEqual(all.map((c) => c.id).sort());
  for (const c of all) for (const f of [c.id, `${c.id}_s`]) expect(existsSync(`${DIR}/${f}.webp`), f).toBe(true);
});

test('유니크 이상은 감은 눈 상자, 날개가 있으면 날개 조각과 축', () => {
  const meta = JSON.parse(readFileSync(`${DIR}/meta.json`, 'utf-8'));
  const in512 = (n: number) => n >= 0 && n <= 512;
  for (const c of animated) {
    const m = meta[c.id];
    const [x, y, w, h] = m.blink;
    expect([x, y, x + w, y + h].every(in512) && w > 0 && h > 0, c.id).toBe(true);
    expect(existsSync(`${DIR}/${c.id}_blink.webp`), c.id).toBe(true);
    if (!c.look.parts.wing) { expect(m.wings, c.id).toBeUndefined(); continue; }
    for (const s of ['L', 'R'] as const) {
      expect(m.wings[s].every(in512), `${c.id} ${s}`).toBe(true);
      expect(existsSync(`${DIR}/${c.id}_wing${s}.webp`), `${c.id} ${s}`).toBe(true);
    }
  }
});
