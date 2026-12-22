// 탄생(합성), 탄생 천장, 은퇴 (설계 6-1, 6-2, 6-3, 8)
import { inheritLegacy, legacyOf } from './legacy';
import { CHARACTERS, type CharacterDef } from '../data/characters';
import { addDuplicate } from './breakthrough';
import { express, inherit, type Genome, type Species } from './genome';
import { LOCI } from '../data/loci';
import { lookOf } from './race';
import { rollBirthGrade, UNIQUE_MIN, type Grade } from './grades';
import { pick, type Rng } from './rng';
import { inheritHints } from './skills';
import { freeSeats, makeAthlete, newId, placeAthlete, STATS, type Athlete, type GameState, type GeneRecord, type Kin, type Result } from './state';

export const BIRTH_COST = 600; // 12-17 사용자 조정: 200 → 600 (상금이 들어오면 한 시즌 합성이 너무 많았음)
export const RETIRED_USES = 3;
export const BIRTH_PITY: readonly { at: number; grade: Grade }[] = [
  // 12-17 사용자 조정: 40·80·120·160·200·250 → 20·30·40·50·60·80 (기원까지 280번)
  { at: 20, grade: 4 }, { at: 30, grade: 5 }, { at: 40, grade: 6 }, { at: 50, grade: 7 }, { at: 60, grade: 8 }, { at: 80, grade: 9 },
];

export interface BirthOutcome { grade: Grade; character?: string; dup?: 'break' | 'coins'; athlete?: Athlete; pityHit: boolean; found?: string[] }

// 대표 성격·특성을 두 유전자 모두 그 값으로: 하나만 바꾸면 목록 앞쪽 우성에 가려질 수 있음. 종족 부위도 명단 모습대로
export function applyCharacter(g: Genome, c: CharacterDef): Genome {
  const out = structuredClone(g);
  for (const part of ['muscle', 'wing', 'fin'] as const) {
    const a = LOCI.find((l) => l.id === part)!.pool.find((x) => x.dom === c.look.parts[part])!;
    out[part] = [{ id: a.id, dom: a.dom }, { id: a.id, dom: a.dom }];
  }
  out.personality = [{ id: c.personality, dom: true }, { id: c.personality, dom: true }];
  out[c.signatureTraitLocus] = [{ id: c.signatureTrait, dom: true }, { id: c.signatureTrait, dom: true }];
  return out;
}

// 가계도 (계획 5): 노드는 자기와 부모까지만 → 아이에게는 부모·조부모
const strip = ({ parents: _, ...k }: Kin): Kin => k;
export function kinOf(a: Athlete): Kin {
  return {
    id: a.id, grade: a.grade, ...(a.characterId && { characterId: a.characterId }), look: lookOf(a, 'me'),
    ...(a.kin && { parents: [strip(a.kin[0]), strip(a.kin[1])] as [Kin, Kin] }),
  };
}
// 표본·옛 저장의 유전자는 노드가 없어 유전체로 만듦
const geneKin = (g: GeneRecord): Kin => g.kin ?? {
  id: g.id, grade: g.grade, ...(g.characterId && { characterId: g.characterId }), ...(g.source === 'sample' && { sample: true as const }),
  look: lookOf({ id: g.id, genome: g.genome, characterId: g.characterId } as Athlete, 'me'),
};

export function pickCharacter(r: Rng, grade: Grade, species: Species): CharacterDef {
  return pick(r, CHARACTERS.filter((c) => c.grade === grade).map((c) => [c, c.species === species ? 3 : 1] as const));
}

export function breed(s: GameState, momGeneId: string, dadGeneId: string): Result<BirthOutcome> {
  const mom = s.genes.find((g) => g.id === momGeneId), dad = s.genes.find((g) => g.id === dadGeneId);
  if (!mom || !dad || mom === dad) return { ok: false, reason: '서로 다른 유전자 둘을 골라야 함' };
  if (mom.usesLeft <= 0 || dad.usesLeft <= 0) return { ok: false, reason: '다 쓴 유전자' };
  if (s.funds < BIRTH_COST) return { ok: false, reason: '연구소 자금 부족' };
  if (freeSeats(s) < 1) return { ok: false, reason: '연구소와 대기 명단이 꽉 참' };

  s.funds -= BIRTH_COST;
  for (const g of [mom, dad]) g.usesLeft--;
  s.genes = s.genes.filter((g) => g.usesLeft > 0);

  const step = BIRTH_PITY[s.pity.birthStep];
  const pityHit = ++s.pity.birthGauge >= step.at;
  if (pityHit) {
    s.pity.birthGauge = 0;
    s.pity.birthStep = Math.min(s.pity.birthStep + 1, BIRTH_PITY.length - 1);
  }
  const grade = rollBirthGrade(s.rng, mom.grade, dad.grade, pityHit ? step.grade : undefined);
  let genome = inherit(s.rng, mom.genome, dad.genome);
  const out: BirthOutcome = { grade, pityHit };

  if (grade >= UNIQUE_MIN) {
    const c = pickCharacter(s.rng, grade, express(genome).species);
    out.character = c.id;
    if (c.id in s.charBreak) {
      out.dup = addDuplicate(s, 'char', c.id, grade) as 'break' | 'coins';
      return { ok: true, value: out };
    }
    addDuplicate(s, 'char', c.id, grade);
    genome = applyCharacter(genome, c);
  }
  // 돌연변이 전용 유전자를 처음 보면 발견 기록 (계획 23)
  const found = LOCI.flatMap((l) => genome[l.id].filter((x) => l.pool.find((p) => p.id === x.id)?.mutationOnly).map((x) => x.id));
  const fresh = [...new Set(found)].filter((id) => !(s.found ?? []).includes(id));
  if (fresh.length) { s.found = [...(s.found ?? []), ...fresh]; out.found = fresh; }
  out.athlete = makeAthlete(s, { grade, genome, characterId: out.character, origin: 'birth', parents: [mom.id, dad.id] });
  out.athlete.kin = [geneKin(mom), geneKin(dad)];
  inheritHints(s.rng, out.athlete, [mom, dad]);
  const legacy = inheritLegacy(s.rng, mom.legacy ?? [], dad.legacy ?? []);
  if (legacy.length) out.athlete.legacy = legacy;
  placeAthlete(s, out.athlete);
  return { ok: true, value: out };
}

function storeGene(s: GameState, a: Athlete): GeneRecord {
  const legacy = legacyOf(a);
  const g: GeneRecord = { id: newId(s, 'g'), grade: a.grade, genome: a.genome, usesLeft: RETIRED_USES, source: 'retired', characterId: a.characterId, skills: a.career.skills, kin: kinOf(a), ...(legacy.length && { legacy }) };
  s.genes.push(g);
  return g;
}

// 은퇴: 연구소 선수 → 유전자 보관 + 같은 등급 은퇴 코치
export function retire(s: GameState, athleteId: string): Result<GeneRecord> {
  const a = s.athletes.find((x) => x.id === athleteId);
  if (!a) return { ok: false, reason: '연구소에 없는 선수' };
  s.athletes = s.athletes.filter((x) => x !== a);
  s.pending = s.pending.filter((p) => p.athleteId !== a.id); // 남은 사건이 있으면 턴이 영영 막힘
  const focus = STATS.reduce((best, k) => (a.career.stats[k] > a.career.stats[best] ? k : best), STATS[0]);
  s.retiredCoaches.push({ id: newId(s, 'rc'), grade: a.grade, athleteId: a.id, characterId: a.characterId, focus });
  // 명예의 전당 (계획 24): 경기에 나간 적 있는 선수만, 우승 많은 순 60명
  if (a.career.races > 0) {
    const legacy = legacyOf(a);
    s.hall = [...(s.hall ?? []), { id: a.id, grade: a.grade, ...(a.characterId && { characterId: a.characterId }), look: lookOf(a, 'me'), wins: a.career.wins, races: a.career.races,
      seasons: a.career.season, season: s.season, ...(legacy.length && { legacy }) }].sort((x, y) => y.wins - x.wins || y.races - x.races).slice(0, 60);
  }
  return { ok: true, value: storeGene(s, a) };
}

// 대기 명단의 선수를 뛰지 않고 바로 유전자로
export function toGene(s: GameState, waitingId: string): Result<GeneRecord> {
  const a = s.waiting.find((x) => x.id === waitingId);
  if (!a) return { ok: false, reason: '대기 명단에 없는 선수' };
  s.waiting = s.waiting.filter((x) => x !== a);
  return { ok: true, value: storeGene(s, a) };
}
