import { beforeEach, expect, test, vi } from 'vitest';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame, type GameState } from '../core/state';
import { boxAct, boxHtml } from './genes';
import { newBoxCount } from './seen';

beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }); });

function stocked(): GameState {
  const s = newGame(3);
  s.waiting.push(makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(1)), origin: 'gacha' }), makeAthlete(s, { grade: 3, genome: randomGenome(makeRng(2)), origin: 'gacha' }));
  s.genes.push({ id: 'g1', grade: 2, genome: randomGenome(makeRng(3)), usesLeft: 3, source: 'retired', skills: [] },
    { id: 'g2', grade: 0, genome: randomGenome(makeRng(4)), usesLeft: 1, source: 'sample', skills: [] });
  boxAct(s, 'reset', {});
  return s;
}

test('보관함 (계획 19): 대기 선수 / 유전자 탭과 카드 격자, 처음엔 대기 선수', () => {
  const s = stocked();
  const h = boxHtml(s);
  expect(h).toContain('대기 선수');
  expect(h).toContain('유전자');
  expect(h.match(/class="box-card/g)).toHaveLength(2);
  boxAct(s, 'tab', { tab: 'genes' });
  expect(boxHtml(s).match(/class="box-card/g)).toHaveLength(2);
  boxAct(s, 'filter', { filter: 'sample' });
  expect(boxHtml(s).match(/class="box-card/g)).toHaveLength(1);
});

test('보관함: 고르면 아래 판에 할 일 (대기 선수는 연구소로·유전자로, 유전자는 합성에 쓰기)', () => {
  const s = stocked();
  boxAct(s, 'sel', { id: s.waiting[1].id });
  let h = boxHtml(s);
  expect(h).toContain('class="sheet');
  expect(h).toContain('data-act="toLab"');
  expect(h).toContain('data-act="toGene"');
  expect(h).toContain('data-act="unsel"');
  boxAct(s, 'unsel', {});
  expect(boxHtml(s)).not.toContain('class="sheet');
  boxAct(s, 'tab', { tab: 'genes' });
  boxAct(s, 'sel', { id: 'g1' });
  h = boxHtml(s);
  expect(h).toContain('data-act="useSynth"');
});

test('보관함을 열면 빨간 숫자가 0', () => {
  const s = stocked();
  expect(newBoxCount(s)).toBe(4);
  boxHtml(s);
  expect(newBoxCount(s)).toBe(0);
});
