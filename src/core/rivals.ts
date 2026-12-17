// 라이벌 연구소 5곳 (설계 5, 9 라이벌 도전전, 계획 2 시작값). 라이벌 선수는 고유 캐릭터가 아님
import type { RaceDef } from '../data/races';
import { statCap } from './career';
import { randomGenome } from './genome';
import { rollBirthGrade, type Grade } from './grades';
import { entrantOf, score, type Entrant } from './race';
import { randInt } from './rng';
import { makeAthlete, STATS, type Athlete, type GameState } from './state';
import { driftCondition, rest, train } from './training';

export interface RivalLab { id: string; name: string; tier: 1 | 2 | 3 | 4 | 5; athletes: Athlete[]; ace: Athlete & { aceName: string } }

const LAB_NAMES = ['새벽 연구소', '청동 유전 연구소', '심해 생명 연구소', '궤도 스포츠 과학원', '오로라 유전체 재단'];
const ACE_NAMES = ['카이로', '마레나', '보르크', '시엘라', '타르곤', '이브릭', '노아렌', '헬리오', '루멘', '베가', '오르카', '제피르'];
const ACE_GRADE: Grade[] = [2, 3, 3, 4, 5];

// 시즌 중간쯤의 선수처럼 미리 키워 둠 (단계가 높을수록 더)
function rivalAthlete(s: GameState, grade: Grade, tier: number, fresh: boolean): Athlete {
  const a = makeAthlete(s, { grade, genome: randomGenome(s.rng), origin: 'birth' });
  a.career.season = fresh ? 1 : 1 + randInt(s.rng, a.career.length);
  const share = Math.min(0.6, 0.15 + 0.12 * (a.career.season - 1) + 0.03 * tier); // 12-17 사용자 조정: 최대 90% → 60%
  for (const k of STATS) a.career.stats[k] = statCap(a, 0) * share;
  return a;
}

const normalGrade = (s: GameState): Grade => Math.min(3, rollBirthGrade(s.rng, 0, 0)) as Grade;

function makeAce(s: GameState, tier: number, fresh: boolean): RivalLab['ace'] {
  return Object.assign(rivalAthlete(s, ACE_GRADE[tier - 1], tier, fresh), { aceName: ACE_NAMES[randInt(s.rng, ACE_NAMES.length)] });
}

export function newRivals(s: GameState): RivalLab[] {
  return LAB_NAMES.map((name, i) => {
    const tier = (i + 1) as RivalLab['tier'];
    return { id: `lab${tier}`, name, tier, athletes: Array.from({ length: 4 }, () => rivalAthlete(s, normalGrade(s), tier, false)), ace: makeAce(s, tier, false) };
  });
}

// 체력이 낮으면 쉬고, 아니면 능력을 돌아가며 훈련 (단계가 높을수록 코치 보너스 큼)
export function rivalTurn(s: GameState): void {
  for (const lab of s.rivals) {
    [...lab.athletes, lab.ace].forEach((a, i) => {
      const wasInjured = a.career.injured > 0; // 이번 턴에 다친 선수는 2턴 그대로 (내 선수와 같게)
      if (a.career.hp < 40 || wasInjured) rest(s, a, 0);
      else train(s, a, STATS[(s.turn + i) % STATS.length], 0.1 * lab.tier);
      driftCondition(s, a);
      if (wasInjured) a.career.injured--;
    });
  }
}

const total = (a: Athlete) => STATS.reduce((x, k) => x + a.career.stats[k], 0);

export function rivalEntrants(s: GameState, race: RaceDef): Entrant[] {
  return s.rivals.flatMap((lab) => {
    const ok = (a: Athlete) => total(a) >= race.minTotal && a.career.hp >= 30 && a.career.injured === 0;
    const best = lab.athletes.filter(ok).map((a) => entrantOf(s, a, race, lab.id)).sort((x, y) => score(y, race) - score(x, race));
    if (race.rivalChallenge && ok(lab.ace)) return [entrantOf(s, lab.ace, race, lab.id), ...best.slice(0, 1)];
    return best.slice(0, 2);
  });
}

export function rivalSeasonEnd(s: GameState): void {
  for (const lab of s.rivals) {
    lab.athletes = lab.athletes.map((a) => (a.career.season >= a.career.length ? rivalAthlete(s, normalGrade(s), lab.tier, true) : (a.career.season++, a)));
    if (lab.ace.career.season >= lab.ace.career.length) lab.ace = makeAce(s, lab.tier, true);
    else lab.ace.career.season++;
  }
}
