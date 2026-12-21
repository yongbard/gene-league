// 탐험 (계획 11, 설계 14 이후): 훈련·경기 대신 한 턴 동안 나가서 보상 하나. 체력 -20
import { SKILLS } from '../data/skills';
import { statCap } from './career';
import { randomGenome } from './genome';
import { rand, randInt } from './rng';
import { addHint, MAX_HINT } from './skills';
import { newId, STATS, type Athlete, type GameState, type Stat } from './state';
import { breakLevelOf } from './training';

export const EXPLORE_HP = 20;
const PLACES = ['뒷산 오솔길', '버려진 경기장', '바닷가 모래밭', '도시 계단', '옛 훈련소', '새벽 시장', '숲속 트랙'];

export interface ExploreResult {
  athleteId: string; place: string;
  kind: 'funds' | 'gems' | 'hint' | 'stat' | 'sample';
  amount?: number; skillId?: string; stat?: Stat; sample?: string;
}

// 보상: 자금 35%, 재화 25%, 기술 힌트 20%(배울 기술이 없으면 자금), 능력 15%, 표본 유전자 5%
export function explore(s: GameState, a: Athlete): ExploreResult {
  const c = a.career;
  c.hp = Math.max(0, c.hp - EXPLORE_HP);
  const base = { athleteId: a.id, place: PLACES[randInt(s.rng, PLACES.length)] };
  const roll = rand(s.rng);
  const funds = () => { const amount = 150 + 50 * randInt(s.rng, 5); s.funds += amount; return { ...base, kind: 'funds' as const, amount }; };
  if (roll < 0.35) return funds();
  // 재화는 적게 (검토: 낮은 리그에서 경기보다 낫지 않게)
  if (roll < 0.6) { const amount = 10 + 5 * randInt(s.rng, 5); s.gems += amount; return { ...base, kind: 'gems', amount }; }
  if (roll < 0.8) {
    const ks = SKILLS.filter((k) => k.kind === 'general' && !c.skills.includes(k.id) && (c.hints[k.id] ?? 0) < MAX_HINT);
    if (!ks.length) return funds();
    const skillId = ks[randInt(s.rng, ks.length)].id;
    addHint(a, skillId);
    return { ...base, kind: 'hint', skillId };
  }
  if (roll < 0.95) {
    const stat = STATS[randInt(s.rng, STATS.length)], amount = 4 + randInt(s.rng, 5);
    c.stats[stat] = Math.min(statCap(a, breakLevelOf(s, a)), c.stats[stat] + amount);
    return { ...base, kind: 'stat', stat, amount };
  }
  const sample = newId(s, 'g');
  s.genes.push({ id: sample, grade: randInt(s.rng, 2) as 0 | 1, genome: randomGenome(s.rng), usesLeft: 1, source: 'sample', skills: [] });
  return { ...base, kind: 'sample', sample };
}
