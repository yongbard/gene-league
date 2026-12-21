// 거래 (계획 12, 설계 14 이후: 거래 일반 수준). 라이벌 연구소가 턴마다 유전자 3개를 내놓고, 연구소 자금으로 삼.
// 유전자·대기 선수는 자금으로 팜. 제안은 (시즌, 턴)으로 정해져 저장하지 않음 — 산 것만 marketBought 에
import type { Grade } from './grades';
import { makeRng, randInt } from './rng';
import { newId, type Athlete, type GameState, type GeneRecord, type Result } from './state';
import type { Genome } from './genome';

export const OFFER_PRICE: Record<Grade, number> = { 0: 400, 1: 800, 2: 1200, 3: 1600, 4: 2000, 5: 2400, 6: 2800, 7: 3200, 8: 3600, 9: 4000 };
export interface Offer { id: string; lab: string; grade: Grade; genome: Genome; price: number }

export function marketOffers(s: GameState): Offer[] {
  let seed = 7;
  for (const ch of `${s.season}:${s.turn}`) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const r = makeRng(seed);
  const labs = s.rivals.filter((l) => l.athletes.length); // 불러온 저장에 선수 없는 연구소가 있어도 깨지지 않게
  const out: Offer[] = [];
  for (let i = 0; i < 3 && labs.length; i++) {
    const lab = labs.splice(randInt(r, labs.length), 1)[0];
    const a = lab.athletes[randInt(r, lab.athletes.length)];
    out.push({ id: `m${s.season}-${s.turn}-${i}`, lab: lab.name, grade: a.grade, genome: structuredClone(a.genome), price: OFFER_PRICE[a.grade] });
  }
  return out.filter((o) => !s.marketBought?.includes(o.id));
}

export function buyOffer(s: GameState, offerId: string): Result<string> {
  const o = marketOffers(s).find((x) => x.id === offerId);
  if (!o) return { ok: false, reason: '없는 제안' };
  if (s.funds < o.price) return { ok: false, reason: '연구소 자금 부족' };
  s.funds -= o.price;
  const id = newId(s, 'g');
  s.genes.push({ id, grade: o.grade, genome: o.genome, usesLeft: 1, source: 'sample', skills: [] });
  // 지난 턴에 산 것은 지움 (제안이 바뀌었으므로)
  s.marketBought = [...(s.marketBought ?? []).filter((x) => x.startsWith(`m${s.season}-${s.turn}-`)), o.id];
  return { ok: true, value: id };
}

// 3회 유전자 = 같은 등급 대기 선수값 (뽑기 → 유전자 → 팔기로 자금을 불리지 못하게, 계획 12 검토)
export const geneSellPrice = (g: GeneRecord): number => 50 * (g.grade + 1) * g.usesLeft;
export const waitingSellPrice = (a: Athlete): number => 150 * (a.grade + 1);

export function sellGene(s: GameState, geneId: string): Result<number> {
  const i = s.genes.findIndex((g) => g.id === geneId);
  if (i < 0) return { ok: false, reason: '없는 유전자' };
  const price = geneSellPrice(s.genes[i]);
  s.genes.splice(i, 1);
  s.funds += price;
  return { ok: true, value: price };
}

export function sellWaiting(s: GameState, athleteId: string): Result<number> {
  const i = s.waiting.findIndex((a) => a.id === athleteId);
  if (i < 0) return { ok: false, reason: '없는 선수' };
  if (s.waiting[i].characterId) return { ok: false, reason: '고유 캐릭터는 팔 수 없어요' }; // 팔면 다시 못 얻음(도감엔 가진 것으로 남음)
  const price = waitingSellPrice(s.waiting[i]);
  s.waiting.splice(i, 1);
  s.funds += price;
  return { ok: true, value: price };
}
