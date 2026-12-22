// 유전체와 드러나는 모습 (설계 6-5)
import { LOCI, TRAIT_NONE, type AlleleDef, type LocusDef } from '../data/loci';
import { pick, rand, randInt, type Rng } from './rng';

export interface Allele { id: string; dom: boolean }
export type Genome = Record<string, [Allele, Allele]>;
export type Species = 'heavy' | 'wing' | 'ocean' | 'mix' | 'plain';
export type AptLetter = 'S' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export interface Phenotype {
  race: { muscle: boolean; wing: boolean; fin: boolean };
  species: Species;
  look: { hairStyle: string; hairColor: string; skin: string };
  personality: string;
  traits: string[];
  carried: string[];
  aptitude: Record<string, AptLetter>;
  potential: number;
}

const LOCUS = new Map(LOCI.map((l) => [l.id, l]));
const RACE_EVENT: Record<string, string> = { muscle: 'hurdle', wing: 'fly', fin: 'swim' };

const toAllele = (a: AlleleDef): Allele => ({ id: a.id, dom: a.dom });

function pickAllele(r: Rng, l: LocusDef): Allele {
  return toAllele(pick(r, l.pool.filter((a) => !a.mutationOnly).map((a) => [a, a.weight] as const)));
}

// 종족 자리는 종족을 먼저 고르고 맞춰 채운다(무작위로 두면 혼혈·종족 없음이 너무 많음)
export function randomGenome(r: Rng): Genome {
  const g: Genome = {};
  for (const l of LOCI) g[l.id] = [pickAllele(r, l), pickAllele(r, l)];
  const races = ['muscle', 'wing', 'fin'];
  const species = pick(r, [['heavy', 3], ['wing', 3], ['ocean', 3], ['mix', 1]] as const);
  const skip = randInt(r, 3); // 혼혈: 셋 중 하나만 뺌 (filter 안에서 뽑으면 자리마다 새로 뽑혀 개수가 흔들림)
  const shown = species === 'mix' ? races.filter((_, i) => i !== skip) : [races[['heavy', 'wing', 'ocean'].indexOf(species)]];
  for (const id of races) {
    const l = LOCUS.get(id)!;
    const present = toAllele(l.pool.find((a) => a.dom)!), absent = toAllele(l.pool.find((a) => !a.dom)!);
    g[id] = shown.includes(id) ? [present, pickAllele(r, l)] : [absent, absent];
  }
  return g;
}

// 자리 하나에서 드러나는 유전자: 우성이 이기고, 우성끼리(열성끼리) 다르면 목록에서 앞의 것
function shownId(l: LocusDef, [a, b]: [Allele, Allele]): string {
  if (a.id === b.id) return a.id;
  if (a.dom !== b.dom) return a.dom ? a.id : b.id;
  const ia = l.pool.findIndex((p) => p.id === a.id), ib = l.pool.findIndex((p) => p.id === b.id);
  return ia <= ib ? a.id : b.id;
}

const valueOf = (l: LocusDef, id: string) => l.pool.find((p) => p.id === id)?.value ?? 0;

export function aptLetter(score: number): AptLetter {
  return score >= 8 ? 'S' : score <= 1 ? 'G' : (['F', 'E', 'D', 'C', 'B', 'A'] as const)[score - 2];
}

export function express(g: Genome): Phenotype {
  const shown = (id: string) => shownId(LOCUS.get(id)!, g[id]);
  const race = { muscle: shown('muscle') === 'muscle', wing: shown('wing') === 'wing', fin: shown('fin') === 'fin' };
  const n = Number(race.muscle) + Number(race.wing) + Number(race.fin);
  const species: Species = n > 1 ? 'mix' : race.muscle ? 'heavy' : race.wing ? 'wing' : race.fin ? 'ocean' : 'plain';

  const traits: string[] = [], carried: string[] = [];
  const aptitude: Record<string, AptLetter> = {};
  let potential = 0;
  for (const l of LOCI) {
    const pair = g[l.id];
    if (l.kind === 'trait') {
      const s = shownId(l, pair);
      if (s !== TRAIT_NONE) traits.push(s);
      for (const a of pair) if (a.id !== s && a.id !== TRAIT_NONE && !carried.includes(a.id)) carried.push(a.id);
    } else if (l.kind === 'additive') {
      const sum = valueOf(l, pair[0].id) + valueOf(l, pair[1].id);
      if (l.group === 'potential') { potential += sum; continue; }
      const key = l.id.slice(4); // apt_run → run
      // 체형 적성 +2. 부위 없는 스피드형(plain)은 스프린트 (계획 13: 이름과 맞춤)
      const bonus = Object.entries(RACE_EVENT).some(([rc, ev]) => ev === key && race[rc as keyof typeof race]) || (n === 0 && key === 'run') ? 2 : 0;
      aptitude[key] = aptLetter(Math.min(8, sum + bonus));
    }
  }
  return {
    race, species,
    look: { hairStyle: shown('hairStyle'), hairColor: shown('hairColor'), skin: shown('skin') },
    personality: shown('personality'),
    traits, carried, aptitude, potential,
  };
}

export const MUTATION_RATE = 0.005;

function passOn(r: Rng, l: LocusDef, pair: [Allele, Allele], mutationRate: number): Allele {
  if (rand(r) < mutationRate) return toAllele(pick(r, l.pool.map((a) => [a, a.weight] as const)));
  return pair[randInt(r, 2)];
}

export function inherit(r: Rng, mom: Genome, dad: Genome, mutationRate = MUTATION_RATE): Genome {
  const g: Genome = {};
  for (const l of LOCI) g[l.id] = [passOn(r, l, mom[l.id], mutationRate), passOn(r, l, dad[l.id], mutationRate)];
  return g;
}

export interface Prediction {
  traits: Record<string, { shown: number; carried: number }>;
  personality: Record<string, number>;
  species: Record<Species, number>;
  apt: Record<string, number>; // 적성이 B 이상일 확률 (계획 23)
  hair: Record<string, number>; // 머리색 확률 (계획 23)
}

// 자리마다 엄마 2개 x 아빠 2개 = 4가지 경우를 센다 (돌연변이 빼고)
const combos = (m: [Allele, Allele], d: [Allele, Allele]): [Allele, Allele][] => [[m[0], d[0]], [m[0], d[1]], [m[1], d[0]], [m[1], d[1]]];

export function predict(mom: Genome, dad: Genome): Prediction {
  const traits: Prediction['traits'] = {};
  const personality: Record<string, number> = {};
  for (const l of LOCI) {
    for (const pair of combos(mom[l.id], dad[l.id])) {
      const s = shownId(l, pair);
      if (l.kind === 'personality') personality[s] = (personality[s] ?? 0) + 0.25;
      if (l.kind !== 'trait') continue;
      const hit = (id: string, k: 'shown' | 'carried') => { (traits[id] ??= { shown: 0, carried: 0 })[k] += 0.25; };
      if (s !== TRAIT_NONE) hit(s, 'shown');
      const other = pair[0].id === s ? pair[1].id : pair[0].id;
      if (other !== s && other !== TRAIT_NONE) hit(other, 'carried');
    }
  }
  // 종족 3자리는 서로 독립: 4 x 4 x 4 = 64 경우
  const species: Record<Species, number> = { heavy: 0, wing: 0, ocean: 0, mix: 0, plain: 0 };
  const shownBy = (id: string) => combos(mom[id], dad[id]).map((p) => shownId(LOCUS.get(id)!, p) === id);
  for (const m of shownBy('muscle')) for (const w of shownBy('wing')) for (const f of shownBy('fin')) {
    const n = Number(m) + Number(w) + Number(f);
    species[n > 1 ? 'mix' : m ? 'heavy' : w ? 'wing' : f ? 'ocean' : 'plain'] += 1 / 64;
  }
  // 적성 (계획 23): 더하는 자리 4가지 x 체형 보너스(+2)가 붙을 확률. 체형 자리와는 서로 독립
  const pShown = (id: string) => shownBy(id).filter(Boolean).length / 4;
  const bonusP: Record<string, number> = { hurdle: pShown('muscle'), fly: pShown('wing'), swim: pShown('fin'), run: (1 - pShown('muscle')) * (1 - pShown('wing')) * (1 - pShown('fin')) };
  const apt: Record<string, number> = {};
  for (const l of LOCI.filter((x) => x.kind === 'additive' && x.group !== 'potential')) {
    const key = l.id.slice(4), b = bonusP[key] ?? 0;
    apt[key] = combos(mom[l.id], dad[l.id]).reduce((sum, [x, y]) => {
      const v = valueOf(l, x.id) + valueOf(l, y.id);
      return sum + 0.25 * (b * Number(v + 2 >= 6) + (1 - b) * Number(v >= 6));
    }, 0);
  }
  const hair: Record<string, number> = {};
  for (const pair of combos(mom.hairColor, dad.hairColor)) { const id = shownId(LOCUS.get('hairColor')!, pair); hair[id] = (hair[id] ?? 0) + 0.25; }
  return { traits, personality, species, apt, hair };
}
