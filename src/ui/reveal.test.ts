import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyCharacter } from '../core/birth';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { bigHtml, birthReveal, capsuleSteps, pullReveal, RESULT, revealHtml, sampleReveal } from './reveal';
import { genericName } from './format';

test('캡슐 예고: 영웅 이하는 그 색만, 유니크 이상은 반쯤 보라에서 한 단계씩 승급', () => {
  expect(capsuleSteps(2, 0.1)).toEqual([2]);
  expect(capsuleSteps(5, 0.1)).toEqual([3, 4, 5]);
  expect(capsuleSteps(5, 0.9)).toEqual([5]);
  expect(capsuleSteps(9, 0)).toEqual([3, 4, 5, 6, 7, 8, 9]);
});

test('pullReveal: 고유 캐릭터는 큰 카드·기술 이름, 일반 선수는 작은 카드만, 글은 원문', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'gacha' });
  s.waiting.push(a);
  s.charBreak.serin = 0;
  const [u, n] = pullReveal(s, [{ grade: 4, id: 'serin', result: 'new', pity: false }, { grade: 1, result: 'athlete', athleteId: a.id, pity: false }]);
  expect(u).toMatchObject({ grade: 4, shape: 'capsule', name: '세린', note: 'NEW', skill: '상승 기류' });
  expect(u.big).toContain('gcard large');
  expect(n).toMatchObject({ grade: 1, name: genericName(a.id), note: '대기실로' });
  s.athletes.push(...s.waiting.splice(0));
  expect(pullReveal(s, [{ grade: 1, result: 'athlete', athleteId: a.id, pity: false }])[0].note).toBe('연구소 합류');
  expect(n.big).toBeUndefined();
});

test('birthReveal: 이미 있는 캐릭터는 돌파!·명단 카드, 새 선수는 선수 카드', () => {
  const s = newGame(1);
  expect(birthReveal(s, { grade: 4, character: 'serin', dup: 'break', pityHit: false })).toMatchObject({ note: '돌파 +1', name: '세린' });
  const serin = CHARACTERS.find((c) => c.id === 'serin')!;
  const a = makeAthlete(s, { grade: 4, genome: applyCharacter(randomGenome(makeRng(3)), serin), characterId: 'serin', origin: 'birth' });
  const r = birthReveal(s, { grade: 4, character: 'serin', athlete: a, pityHit: true });
  expect(r).toMatchObject({ note: 'NEW', name: '세린', skill: '상승 기류' });
  expect(birthReveal(s, { grade: 9, character: 'u24', dup: 'coins', pityHit: false }).note).toBe('코인으로');
});

test('sampleReveal: 상자 모양, 없는 유전자는 null', () => {
  const s = newGame(1);
  s.genes.push({ id: 'g9', grade: 2, genome: randomGenome(makeRng(4)), usesLeft: 1, source: 'sample', skills: [] });
  expect(sampleReveal(s, 'g9')).toMatchObject({ shape: 'box', grade: 2, name: '표본', note: '희귀 표본' });
  expect(sampleReveal(s, 'nope')).toBeNull();
});

test('연출 덮개 CSS: 짧은 폰에서 위가 잘리지 않고, 360 폭에서 10연차 5칸, 기원도 빛·글 색', () => {
  const css = readFileSync('src/style.css', 'utf-8');
  const rule = (sel: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).find((r) => r.startsWith(`${sel} {`)) ?? '';
  expect(rule('.rvl')).toContain('justify-content: safe center');
  const pad = Number(/padding: \d+px (\d+)px/.exec(rule('.rvl'))![1]), gap = Number(/gap: (\d+)px/.exec(rule('.rvl-grid.many'))![1]);
  const w = Number(/width: (\d+)px/.exec(rule('.rvl-grid.many .rvl-card'))![1]);
  expect(5 * w + 4 * gap + 2 * pad).toBeLessThanOrEqual(360);
  expect(rule('.rvl-back')).toContain('var(--c');
  expect(rule('.rvl-big strong')).toContain('var(--g');
});

test('뽑기 결과 글 (계획 18): NEW, 돌파 +1, 코인으로', () => {
  expect(RESULT).toMatchObject({ new: 'NEW', break: '돌파 +1', coins: '코인으로' });
});

test('유니크 이상 등장 화면: 무대 효과, 큰 카드, 이름, 대표 기술 띠 (글은 esc)', () => {
  const s = newGame(1);
  s.charBreak.serin = 0;
  const [u] = pullReveal(s, [{ grade: 4, id: 'serin', result: 'new', pity: false }]);
  const h = bigHtml(u);
  expect(h).toContain('class="stage-fx big"');
  expect(h).toContain('gcard large');
  expect(h).toContain('세린');
  expect(h).toContain('상승 기류');
  expect(bigHtml({ ...u, name: '<b>' })).not.toContain('<b>');
});

test('카드 뒷면 연출 (계획 19, 사용자: 도형 캡슐은 AI 같음): 장마다 뒷면과 앞면, 캡슐 없음, 글은 esc', () => {
  const s = newGame(1);
  s.charBreak.serin = 0;
  const items = pullReveal(s, [{ grade: 4, id: 'serin', result: 'new', pity: false }, { grade: 4, id: 'serin', result: 'break', pity: false }]);
  const h = revealHtml(items);
  expect(h.match(/class="rvl-back"/g)).toHaveLength(2);
  expect(h.match(/class="rvl-card /g)).toHaveLength(2);
  expect(h).not.toContain('data-act'); // 앱 전체 버튼 처리로 화면이 다시 그려지지 않게
  expect(h).toContain('모두 뒤집기');
  expect(h).not.toContain('rvl-cap');
  expect(revealHtml([{ ...items[0], name: '<i>' }])).not.toContain('<i>');
});

test('검토(계획 23): 물려받은 것·새 돌연변이는 따로 적혀 보통 등급 카드 앞면에도 보이고, NEW 표시는 그대로', () => {
  const s = newGame(1);
  const a = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(3)), origin: 'birth' });
  a.legacy = ['champ'];
  const it = birthReveal(s, { grade: 1, athlete: a, pityHit: false, found: ['x'] });
  expect(it.note).toBe('NEW');
  expect(it.extra).toBe('물려받음: 우승 혈통 · 새 돌연변이 발견!');
  const h = revealHtml([it]);
  expect(h).toContain('>NEW<');
  expect(h).toContain('물려받음: 우승 혈통');
});
