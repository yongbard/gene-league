// 시험에서만 쓰는 유전체 만들기
import { LOCI, TRAIT_NONE } from '../data/loci';
import type { Genome } from './genome';

// 시험용: 모든 자리를 드러나는 것이 없는 상태로 채움 (특성 none, 종족 없음, 값 0)
export function baseGenome(): Genome {
  const g: Genome = {};
  for (const l of LOCI) {
    const a = l.kind === 'trait' ? l.pool.find((p) => p.id === TRAIT_NONE)!
      : l.kind === 'race' ? l.pool.find((p) => !p.dom)!
      : l.kind === 'additive' ? l.pool.find((p) => p.value === 0)!
      : l.pool[0];
    g[l.id] = [{ id: a.id, dom: a.dom }, { id: a.id, dom: a.dom }];
  }
  return g;
}

// trait1 자리에 열성 특성 하나만 지닌 보인자
export function carrierOf(traitId: string): Genome {
  const g = baseGenome();
  const l = LOCI.find((x) => x.kind === 'trait' && x.pool.some((p) => p.id === traitId))!;
  g[l.id] = [{ id: traitId, dom: false }, { id: TRAIT_NONE, dom: true }];
  return g;
}

export function wingHomo(): Genome {
  const g = baseGenome();
  g.wing = [{ id: 'wing', dom: true }, { id: 'wing', dom: true }];
  return g;
}
