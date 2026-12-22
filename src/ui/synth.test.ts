// 계획 23: 합성 화면 한 화면 (부모 두 칸, 예측표, 유전자 격자)
import { expect, test } from 'vitest';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { newGame } from '../core/state';
import { synthAct, synthHtml } from './synth';

function stocked() {
  const s = newGame(2);
  s.genes.push({ id: 'g1', grade: 1, genome: randomGenome(makeRng(1)), usesLeft: 3, source: 'retired', skills: [], legacy: ['grow:speed'] },
    { id: 'g2', grade: 0, genome: randomGenome(makeRng(2)), usesLeft: 1, source: 'sample', skills: [] },
    { id: 'g3', grade: 2, genome: randomGenome(makeRng(3)), usesLeft: 2, source: 'retired', skills: [] });
  synthAct(s, 'reset', {});
  return s;
}

test('부모 두 칸과 유전자 격자, 둘 고르기 전엔 합성 버튼이 꺼짐', () => {
  const s = stocked();
  const h = synthHtml(s);
  expect(h.match(/class="parent( on)?"/g)).toHaveLength(2);
  expect(h.match(/class="box-card/g)).toHaveLength(3);
  expect(h).toMatch(/data-act="breed"[^>]*disabled/);
});

test('둘 고르면 예측표: 체형, 적성 B 이상 확률(트랙 4·거리 4), 머리색, 물려줄 것', () => {
  const s = stocked();
  synthAct(s, 'sel', { id: 'g1' });
  synthAct(s, 'sel', { id: 'g3' });
  const h = synthHtml(s);
  expect(h).toContain('적성 B 이상');
  for (const k of ['스프린트', '원형', '코너', '허들', '단거리', '마일', '중거리', '장거리']) expect(h).toContain(k);
  expect(h).toContain('머리색');
  expect(h).toContain('속도 성장 50%');
  expect(h).not.toMatch(/data-act="breed"[^>]*disabled/);
});

test('고른 부모 칸을 누르면 빠짐', () => {
  const s = stocked();
  synthAct(s, 'sel', { id: 'g1' });
  synthAct(s, 'sel', { id: 'g1' });
  expect(synthHtml(s)).not.toContain('class="parent on');
});
