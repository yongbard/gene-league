import { expect, test } from 'vitest';
import { randomGenome } from '../core/genome';
import { makeRng } from '../core/rng';
import { makeAthlete, newGame } from '../core/state';
import { marketOffers } from '../core/trade';
import { marketHtml } from './market';

test('거래소 화면(계획 12): 제안 3개(연구소·체형·값·사기 버튼), 유전자·대기 선수 팔기 버튼과 값, 누르기 전 확인', () => {
  const s = newGame(5);
  s.genes.push({ id: 'g1', grade: 2, genome: randomGenome(makeRng(1)), usesLeft: 3, source: 'retired', skills: [] });
  const w = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'gacha' });
  s.waiting.push(w);
  const h = marketHtml(s);
  for (const o of marketOffers(s)) {
    expect(h).toContain(o.lab);
    expect(h).toContain(`data-act="buyOffer" data-id="${o.id}"`);
  }
  expect(h).toMatch(/형/); // 체형
  expect(h).toContain('data-act="sellGene" data-id="g1"');
  expect(h).toContain('900');
  expect(h).toContain(`data-act="sellWaiting" data-id="${w.id}"`);
  expect(h).toContain('300');
  expect(marketHtml(s, 'g1')).toContain('정말 팔까요');
});

test('유전자 요약: 가장 좋은 트랙 적성은 S 가 A 보다 앞 (글자 순서가 아니라 배수)', async () => {
  const { geneSummary } = await import('./market');
  const { baseGenome } = await import('../core/testGenomes');
  const { LOCI } = await import('../data/loci');
  const g = baseGenome();
  const top = LOCI.find((l) => l.id === 'apt_fly')!, al = top.pool.reduce((b, p) => ((p.value ?? 0) > (b.value ?? 0) ? p : b));
  g.apt_fly = [{ id: al.id, dom: al.dom }, { id: al.id, dom: al.dom }];
  expect(geneSummary(g)).toContain('코너');
});
