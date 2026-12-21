// 거래 (계획 12, 설계 14 이후): 라이벌 연구소 유전자 사기, 유전자·대기 선수 팔기
import { expect, test } from 'vitest';
import { randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame } from './state';
import { buyOffer, geneSellPrice, marketOffers, OFFER_PRICE, sellGene, sellWaiting, waitingSellPrice } from './trade';

test('오늘의 제안: 3개, 같은 턴이면 같고 다음 턴이면 바뀜, 부르기만 해서는 상태가 안 바뀜, 라이벌 선수 유전자', () => {
  const s = newGame(5);
  const before = JSON.stringify(s);
  const a = marketOffers(s), b = marketOffers(s);
  expect(JSON.stringify(s)).toBe(before);
  expect(a).toHaveLength(3);
  expect(b).toEqual(a);
  const rivalGenomes = s.rivals.flatMap((l) => l.athletes.map((x) => JSON.stringify(x.genome)));
  for (const o of a) {
    expect(rivalGenomes).toContain(JSON.stringify(o.genome));
    expect(o.price).toBe(OFFER_PRICE[o.grade]);
    expect(o.id).toMatch(/^m1-1-\d$/);
  }
  expect(new Set(a.map((o) => o.lab)).size).toBe(3);
  s.turn = 2;
  expect(marketOffers(s).map((o) => o.genome)).not.toEqual(a.map((o) => o.genome));
});

test('사기: 자금이 빠지고 유전자 1회짜리가 생김, 산 제안은 사라지고 다시 못 삼, 자금 부족이면 실패', () => {
  const s = newGame(5);
  s.funds = 10000;
  const o = marketOffers(s)[0];
  const r = buyOffer(s, o.id);
  expect(r.ok).toBe(true);
  expect(s.funds).toBe(10000 - o.price);
  expect(s.genes.at(-1)).toMatchObject({ grade: o.grade, genome: o.genome, usesLeft: 1, source: 'sample', skills: [] });
  expect(marketOffers(s).map((x) => x.id)).not.toContain(o.id);
  expect(buyOffer(s, o.id).ok).toBe(false);
  s.funds = 0;
  expect(buyOffer(s, marketOffers(s)[0].id)).toEqual({ ok: false, reason: '연구소 자금 부족' });
});

test('팔기: 유전자는 등급·남은 횟수만큼, 대기 선수는 등급만큼 자금, 없는 것은 실패', () => {
  const s = newGame(5);
  const f0 = s.funds;
  s.genes.push({ id: 'g1', grade: 2, genome: randomGenome(makeRng(1)), usesLeft: 3, source: 'retired', skills: [] });
  expect(geneSellPrice(s.genes[0])).toBe(450); // 검토: 3회 유전자 = 같은 등급 대기 선수값 (뽑기 → 유전자 → 팔기로 자금 불리기 막음)
  expect(sellGene(s, 'g1').ok).toBe(true);
  expect(s.genes).toHaveLength(0);
  const w = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(2)), origin: 'gacha' });
  s.waiting.push(w);
  expect(waitingSellPrice(w)).toBe(300);
  expect(sellWaiting(s, w.id).ok).toBe(true);
  expect(s.waiting).toHaveLength(0);
  expect(s.funds).toBe(f0 + 450 + 300);
  expect(sellGene(s, 'nope').ok).toBe(false);
  expect(sellWaiting(s, 'nope').ok).toBe(false);
});

test('검토: 고유 캐릭터 대기 선수는 못 팖(다시 못 얻음), 선수 없는 라이벌 연구소는 건너뜀', () => {
  const s = newGame(5);
  const w = makeAthlete(s, { grade: 4, genome: randomGenome(makeRng(3)), origin: 'gacha', characterId: 'serin' });
  s.waiting.push(w);
  expect(sellWaiting(s, w.id)).toEqual({ ok: false, reason: '고유 캐릭터는 팔 수 없어요' });
  expect(s.waiting).toHaveLength(1);
  s.rivals[0].athletes = [];
  s.rivals[1].athletes = [];
  const os = marketOffers(s);
  expect(os.every((o) => o.genome)).toBe(true);
  expect(os.length).toBeLessThanOrEqual(3);
});
