// 라이벌 연구소 5곳 (설계 10-3, 계획 2b). 라이벌 세기는 리그 능력 합 범위에 묶임, 훈련 계산은 안 함
import { LEAGUE_COUNT, type RaceDef } from '../data/races';
import { SKILLS } from '../data/skills';
import { randomGenome } from './genome';
import { rollBirthGrade, type Grade } from './grades';
import { entrantOf, fitScore, score, STRATEGIES, type Entrant, type Strategy } from './race';
import { express } from './genome';
import { makeRng, rand, randInt } from './rng';
import { makeAthlete, STATS, type Athlete, type GameState } from './state';
import { driftCondition } from './training';
import { nemesisBoost } from './nemesis';

export interface RivalLab { id: string; name: string; tier: 1 | 2 | 3 | 4 | 5; athletes: Athlete[]; ace: Athlete & { aceName: string } }

// 리그마다 라이벌 능력 합 범위 [아래, 위]. 에이스는 위 x 1.1
export const LEAGUE_BANDS: readonly [number, number][] = [[600, 1300], [1200, 2000], [1800, 2800], [2600, 3600], [3400, 4600]];
const LAB_NAMES = ['새벽 연구소', '청동 유전 연구소', '심해 생명 연구소', '궤도 스포츠 과학원', '오로라 유전체 재단'];
const ACE_NAMES = ['카이로', '마레나', '보르크', '시엘라', '타르곤', '이브릭', '노아렌', '헬리오', '루멘', '베가', '오르카', '제피르'];
const ACE_GRADE: Grade[] = [2, 3, 3, 4, 5];

const total = (a: Athlete) => STATS.reduce((x, k) => x + a.career.stats[k], 0);

// 능력 합을 target 으로 맞춤 (능력마다 ±15% 흔들어 모양을 다르게)
function setTotal(s: GameState, a: Athlete, target: number): void {
  const w = STATS.map(() => 0.85 + 0.3 * rand(s.rng));
  const sum = w.reduce((x, y) => x + y, 0);
  STATS.forEach((k, i) => { a.career.stats[k] = (target * w[i]) / sum; });
}

// 연구소 성향 (12-17 사용자 결정 가): 작전을 맞춤 점수 + 성향 점수로 골라 연구소마다 버릇이 생김. 성향은 연구소 id 로 정해져 저장이 안 바뀜
export const RIVAL_STYLES: Record<string, { name: string; short: string; bonus: Partial<Record<Strategy, number>> }> = {
  lab1: { name: '앞에서 끄는 연구소', short: '앞에서 끔', bonus: { front: 3, stalker: 1 } },
  lab2: { name: '적성대로 하는 연구소', short: '적성대로', bonus: {} },
  lab3: { name: '뒤에서 노리는 연구소', short: '뒤에서 노림', bonus: { closer: 3, mid: 1 } },
  lab4: { name: '가운데서 버티는 연구소', short: '가운데서 버팀', bonus: { mid: 3, stalker: 1 } },
  lab5: { name: '앞 무리를 따르는 연구소', short: '앞 무리 따름', bonus: { stalker: 3, front: 1 } },
};
const STYLE_IDS = Object.keys(RIVAL_STYLES);

function rivalStrategy(a: Athlete, race: RaceDef, style: string): Strategy {
  const p = express(a.genome), bonus = RIVAL_STYLES[style]?.bonus ?? {};
  // 같으면 성향이 더 좋아하는 작전
  const v = (k: Strategy) => fitScore(p.aptitude, p.personality, k, race.distance) + (bonus[k] ?? 0);
  return [...STRATEGIES].sort((x, y) => v(y) - v(x) || (bonus[y] ?? 0) - (bonus[x] ?? 0))[0];
}

// 라이벌 기술: 일반 기술 중 n 개 (겹치지 않게). 컷인·볼거리 (계획 3)
const GENERAL = SKILLS.filter((k) => k.kind === 'general').map((k) => k.id);
function rivalSkills(s: GameState, n: number): string[] {
  const pool = [...GENERAL], out: string[] = [];
  for (let i = 0; i < n; i++) out.push(pool.splice(randInt(s.rng, pool.length), 1)[0]);
  return out;
}

function rivalAthlete(s: GameState, league: number, pos: number, grade: Grade = Math.min(3, rollBirthGrade(s.rng, 0, 0)) as Grade): Athlete {
  const a = makeAthlete(s, { grade, genome: randomGenome(s.rng), origin: 'birth' });
  a.career.skills = rivalSkills(s, Math.min(3, league));
  a.career.season = 1 + randInt(s.rng, a.career.length);
  const [lo, hi] = LEAGUE_BANDS[league];
  setTotal(s, a, lo + (hi - lo) * Math.min(1, pos));
  return a;
}

// 지금 리그 에이스와 겹치지 않는 이름
function aceName(s: GameState, taken: string[]): string {
  const free = ACE_NAMES.filter((n) => !taken.includes(n));
  return free[randInt(s.rng, free.length)];
}

function makeAce(s: GameState, league: number, tier: number, taken: string[]): RivalLab['ace'] {
  const a = rivalAthlete(s, league, 1, ACE_GRADE[tier - 1]);
  setTotal(s, a, LEAGUE_BANDS[league][1] * 1.1 * (tier === 5 ? nemesisBoost(s) : 1)); // 숙적 에이스는 내가 이긴 만큼 (계획 24)
  a.career.skills = rivalSkills(s, 2 + Math.min(2, league));
  return Object.assign(a, { aceName: aceName(s, taken) });
}

// 시즌 초 자리: 범위의 0 ~ 70% (연구소 단계가 높을수록 조금 위)
const startPos = (s: GameState, tier: number) => 0.7 * rand(s.rng) + 0.05 * (tier - 1);

export function newRivals(s: GameState): RivalLab[] {
  const labs: RivalLab[] = [];
  LAB_NAMES.forEach((name, i) => {
    const tier = (i + 1) as RivalLab['tier'];
    const athletes = Array.from({ length: 4 }, () => rivalAthlete(s, s.league, startPos(s, tier)));
    labs.push({ id: `lab${tier}`, name, tier, athletes, ace: makeAce(s, s.league, tier, labs.map((l) => l.ace.aceName)) });
  });
  return labs;
}

// 라이벌은 체력·컨디션만 계산하고, 능력 합은 턴마다 범위의 1% 씩 범위 위까지 오름 (에이스는 그대로)
export function rivalTurn(s: GameState): void {
  const [lo, hi] = LEAGUE_BANDS[s.league];
  for (const lab of s.rivals) {
    for (const a of [...lab.athletes, lab.ace]) {
      a.career.hp = Math.min(100, a.career.hp + 50); // 휴식처럼 컨디션을 올리지는 않음 (올리면 최고로 쏠림)
      driftCondition(s, a);
      if (a === lab.ace) continue;
      const t = total(a);
      if (t < hi) { const k = Math.min(hi, t + 0.01 * (hi - lo)) / t; for (const st of STATS) a.career.stats[st] *= k; }
    }
  }
}

// 컵 대회 손님: 다른 리그 2곳에서 1명씩 그 리그 범위로 (저장 안 함). 미리보기와 실제가 같게 시즌·경기 id 로 정한 씨앗을 쓰고,
// s 는 바꾸지 않음(얕은 복사본의 rng·nextId 만 씀)
export function cupGuests(s: GameState, race: RaceDef): Entrant[] {
  let seed = 0;
  for (const ch of `${s.season}:${race.id}`) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const g: GameState = { ...s, rng: makeRng(seed), nextId: 0 };
  const out: Entrant[] = [];
  // 손님 2명 (경기 인원을 줄임): 가장 가까운 다른 리그 1명 + 가장 높은 리그 1명(없거나 겹치면 다음으로 가까운 리그)
  const others = Array.from({ length: LEAGUE_COUNT }, (_, l) => l).filter((l) => l !== s.league).sort((a, b) => Math.abs(a - s.league) - Math.abs(b - s.league) || a - b);
  const top = LEAGUE_COUNT - 1;
  const near = [others[0], top !== s.league && top !== others[0] ? top : others[1]];
  for (const l of near) {
    const a = rivalAthlete(g, l, 0.4 + 0.6 * rand(g.rng));
    a.id = `g${s.season}-${race.id}-${out.length}`;
    out.push(entrantOf(g, a, race, `guest${l}`, rivalStrategy(a, race, STYLE_IDS[(out.length + Math.abs(seed)) % STYLE_IDS.length]))); // 손님은 성향을 돌아가며 (경기마다 시작이 다름)
  }
  return out;
}

export function rivalEntrants(s: GameState, race: RaceDef): Entrant[] {
  const own = s.rivals.flatMap((lab) => {
    const ok = (a: Athlete) => a.career.hp >= 30 && a.career.injured === 0;
    const ent = (a: Athlete) => entrantOf(s, a, race, lab.id, rivalStrategy(a, race, lab.id));
    const best = lab.athletes.filter(ok).map(ent).sort((x, y) => score(y, race) - score(x, race));
    // 곳마다 1명 (12-21 사용자: 경기는 6명 정도로). 도전전에는 에이스
    if (race.rivalChallenge && ok(lab.ace)) return [ent(lab.ace)];
    return best.slice(0, 1);
  });
  return race.kind === 'cup' ? [...own, ...cupGuests(s, race)] : own;
}

export function rivalSeasonEnd(s: GameState): void {
  for (const lab of s.rivals) {
    lab.athletes = lab.athletes.map((a) => (a.career.season >= a.career.length ? rivalAthlete(s, s.league, 0.5 * rand(s.rng)) : (a.career.season++, a)));
    if (lab.ace.career.season >= lab.ace.career.length) lab.ace = makeAce(s, s.league, lab.tier, s.rivals.map((l) => l.ace.aceName));
    else lab.ace.career.season++;
  }
}
