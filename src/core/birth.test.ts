import { expect, test } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { applyCharacter, breed, retire, toGene } from './birth';
import { express, randomGenome } from './genome';
import { makeRng } from './rng';
import { makeAthlete, newGame, type GameState, type GeneRecord } from './state';
import type { Grade } from './grades';
import { LOCI } from '../data/loci';

function gene(s: GameState, usesLeft = 3, source: GeneRecord['source'] = 'retired', grade: Grade = 0): GeneRecord {
  const g: GeneRecord = { id: `g${s.nextId++}`, grade, genome: randomGenome(makeRng(s.nextId)), usesLeft, source, skills: ['lastSpurt'] };
  s.genes.push(g);
  return g;
}

test('같은 유전자를 둘 다로 → 거절, 상태 그대로', () => {
  const s = newGame(1); const a = gene(s); gene(s);
  const before = structuredClone(s);
  expect(breed(s, a.id, a.id).ok).toBe(false);
  expect(s).toEqual(before);
});

test('자금 부족 → 거절, 상태 그대로', () => {
  const s = newGame(1); const a = gene(s), b = gene(s);
  s.funds = 599;
  const before = structuredClone(s);
  expect(breed(s, a.id, b.id).ok).toBe(false);
  expect(s).toEqual(before);
});

test('없는 유전자, 연구소·대기 명단이 꽉 참 → 거절', () => {
  const s = newGame(1); const a = gene(s), b = gene(s);
  expect(breed(s, a.id, 'nope').ok).toBe(false);
  const r = makeRng(1);
  for (let i = 0; i < 35; i++) (i < 5 ? s.athletes : s.waiting).push(makeAthlete(s, { grade: 0, genome: randomGenome(r), origin: 'gacha' }));
  const before = structuredClone(s);
  expect(breed(s, a.id, b.id).ok).toBe(false);
  expect(s).toEqual(before);
});

test('성공: 자금 600 빠지고 선수가 연구소에, 부모 기록', () => {
  const s = newGame(1); const a = gene(s), b = gene(s);
  const res = breed(s, a.id, b.id);
  expect(res.ok).toBe(true);
  expect(s.funds).toBe(400);
  if (res.ok && res.value.athlete) {
    expect(s.athletes).toContain(res.value.athlete);
    expect(res.value.athlete.parents).toEqual([a.id, b.id]);
    expect(res.value.athlete.origin).toBe('birth');
  }
});

test('사용 횟수: 은퇴 유전자 3번 쓰면 사라짐, 표본은 1번', () => {
  const s = newGame(1); s.funds = 1e6;
  const a = gene(s, 3), smp = gene(s, 1, 'sample'), b = gene(s, 3);
  expect(breed(s, a.id, smp.id).ok).toBe(true);
  expect(s.genes.find((g) => g.id === smp.id)).toBeUndefined();
  expect(a.usesLeft).toBe(2);
  breed(s, a.id, b.id); breed(s, a.id, b.id);
  expect(s.genes.find((g) => g.id === a.id)).toBeUndefined();
  expect(breed(s, a.id, b.id).ok).toBe(false);
});

test('천장: 20번째 합성은 유니크 이상, 다음 단계는 그 뒤 30번째에 전설 이상', () => {
  const s = newGame(2); s.funds = 1e9;
  const a = gene(s, 1e6), b = gene(s, 1e6);
  const outs = [];
  for (let i = 0; i < 50; i++) {
    const r = breed(s, a.id, b.id);
    expect(r.ok).toBe(true);
    if (r.ok) outs.push(r.value);
    s.athletes = []; s.waiting = []; s.charBreak = {};
  }
  expect(outs[19].pityHit).toBe(true);
  expect(outs[19].grade).toBeGreaterThanOrEqual(4);
  expect(outs.slice(0, 19).every((o) => !o.pityHit)).toBe(true);
  expect(outs[49].pityHit).toBe(true);
  expect(outs[49].grade).toBeGreaterThanOrEqual(5);
  expect(s.pity).toMatchObject({ birthStep: 2, birthGauge: 0 });
});

test('이미 가진 고유 캐릭터가 나오면 선수 없이 돌파', () => {
  const s = newGame(3); s.funds = 1e9;
  const a = gene(s, 1e6), b = gene(s, 1e6);
  for (const c of CHARACTERS) s.charBreak[c.id] = 0;
  s.pity.birthGauge = 19; // 다음 합성이 유니크 이상 확정
  const r = breed(s, a.id, b.id);
  expect(r.ok).toBe(true);
  if (r.ok) {
    expect(r.value.athlete).toBeUndefined();
    expect(r.value.dup).toBe('break');
    expect(s.charBreak[r.value.character!]).toBe(1);
  }
  expect(s.athletes.length).toBe(0);
});

test('applyCharacter: 세린이면 침착과 바람 타기가 드러남', () => {
  const serin = CHARACTERS.find((c) => c.id === 'serin')!;
  const r = makeRng(4);
  for (let i = 0; i < 50; i++) {
    const p = express(applyCharacter(randomGenome(r), serin));
    expect(p.personality).toBe('calm');
    expect(p.traits).toContain('windRider');
  }
});

test('retire: 선수가 빠지고 유전자(usesLeft 3, 같은 등급)와 은퇴 코치(같은 등급)가 생김', () => {
  const s = newGame(5);
  const a1 = makeAthlete(s, { grade: 3, genome: randomGenome(makeRng(5)), origin: 'gacha' });
  s.athletes.push(a1);
  const r = retire(s, a1.id);
  expect(r.ok).toBe(true);
  expect(s.athletes.length).toBe(0);
  expect(s.genes[0]).toMatchObject({ grade: 3, usesLeft: 3, source: 'retired' });
  expect(s.retiredCoaches[0]).toMatchObject({ grade: 3, athleteId: a1.id });
  expect(retire(s, a1.id).ok).toBe(false);
});

test('toGene: 대기 명단 선수를 유전자로, 연구소 선수는 안 됨', () => {
  const s = newGame(6);
  const w1 = makeAthlete(s, { grade: 1, genome: randomGenome(makeRng(6)), origin: 'gacha' });
  s.waiting.push(w1);
  expect(toGene(s, w1.id).ok).toBe(true);
  expect(s.waiting.length).toBe(0);
  expect(s.genes[0]).toMatchObject({ grade: 1, usesLeft: 3 });
  expect(s.retiredCoaches.length).toBe(0);
});

test('탄생: 부모가 배운 기술이 힌트로 넘어옴 (부모 둘 다 막판 스퍼트 → 약 36%)', () => {
  const s = newGame(7); s.funds = 1e9;
  const a = gene(s, 1e6), b = gene(s, 1e6);
  let hit = 0, n = 0;
  for (let i = 0; i < 500; i++) {
    const r = breed(s, a.id, b.id);
    if (r.ok && r.value.athlete) { n++; if (r.value.athlete.career.hints.lastSpurt) hit++; }
    s.athletes = []; s.waiting = []; s.charBreak = {};
  }
  expect(hit / n).toBeGreaterThan(0.28);
  expect(hit / n).toBeLessThan(0.44);
});

test('applyCharacter: 종족 자리도 캐릭터에 맞춤', () => {
  const r = makeRng(5);
  const of = (id: string) => CHARACTERS.find((c) => c.id === id)!;
  for (let i = 0; i < 30; i++) {
    expect(express(applyCharacter(randomGenome(r), of('serin'))).race).toEqual({ muscle: false, wing: true, fin: false });
    expect(express(applyCharacter(randomGenome(r), of('dorgan'))).race).toEqual({ muscle: true, wing: false, fin: false });
    expect(express(applyCharacter(randomGenome(r), of('niel'))).race).toEqual({ muscle: false, wing: true, fin: true });
  }
});

// 가계도: 은퇴 선수 둘 → 아이, 그 아이가 은퇴해 또 합성하면 손자에게 조부모까지
function retiredGene(s: GameState, grade: Grade = 0): { gene: GeneRecord; athleteId: string } {
  const a = makeAthlete(s, { grade, genome: randomGenome(makeRng(s.nextId)), origin: 'gacha' });
  s.athletes.push(a);
  const r = retire(s, a.id);
  return { gene: r.ok ? r.value : null!, athleteId: a.id };
}

test('가계도: 아이는 부모, 손자는 조부모까지(증조부모는 남기지 않음)', () => {
  const s = newGame(7);
  s.funds = 1e6;
  const [m, d, x] = [retiredGene(s), retiredGene(s), retiredGene(s)];
  const child = breed(s, m.gene.id, d.gene.id);
  const kid = child.ok ? child.value.athlete! : null!;
  expect(kid.kin!.map((k) => k.id)).toEqual([m.athleteId, d.athleteId]);
  s.athletes = s.athletes.filter((a) => a !== kid); s.waiting = s.waiting.filter((a) => a !== kid);
  s.athletes.push(kid);
  const kidGene = retire(s, kid.id);
  const g2 = breed(s, kidGene.ok ? kidGene.value.id : '', x.gene.id);
  const grandkid = g2.ok ? g2.value.athlete! : null!;
  expect(grandkid.kin![0].id).toBe(kid.id);
  expect(grandkid.kin![0].parents!.map((k) => k.id)).toEqual([m.athleteId, d.athleteId]);
  expect(grandkid.kin![0].parents![0].parents).toBeUndefined();
  expect(grandkid.kin![1].parents).toBeUndefined(); // 뽑기 선수는 부모 없음
});

test('가계도: 표본으로 합성하면 그 칸은 표본', () => {
  const s = newGame(8);
  s.funds = 1e6;
  const m = retiredGene(s);
  s.genes.push({ id: 'g900', grade: 1, genome: randomGenome(makeRng(9)), usesLeft: 1, source: 'sample', skills: [] });
  const r = breed(s, m.gene.id, 'g900');
  const kid = r.ok ? r.value.athlete! : null!;
  expect(kid.kin![1]).toMatchObject({ sample: true, grade: 1 });
});

test('계획 23: 돌연변이 전용 유전자가 처음 나오면 발견 기록에 남고 결과에 담김, 두 번째는 아님', () => {
  const s = newGame(6);
  s.funds = 1e6;
  const l = LOCI.find((x) => x.pool.some((a) => a.mutationOnly))!, mid = l.pool.find((a) => a.mutationOnly)!.id;
  const g = (id: string): GeneRecord => { const genome = randomGenome(makeRng(id.length)); genome[l.id] = [{ id: mid, dom: true }, { id: mid, dom: true }]; return { id, grade: 0, genome, usesLeft: 3, source: 'retired', skills: [] }; };
  s.genes.push(g('ga'), g('gb'));
  const r1 = breed(s, 'ga', 'gb');
  expect(r1.ok && r1.value.found).toContain(mid);
  expect(s.found).toContain(mid);
  const r2 = breed(s, 'ga', 'gb');
  expect(r2.ok && (r2.value.found ?? [])).not.toContain(mid);
});
