// 화면에 보일 글 만들기 (시험 있음). DOM 을 만지지 않는다
import { CHARACTERS } from '../data/characters';
import { LOCI, PERSONALITY_NAMES, TRAIT_NAMES } from '../data/loci';
import type { AptLetter, Genome, Phenotype } from '../core/genome';
import { GRADE_NAMES, type Grade } from '../core/grades';
import type { Athlete, GameState, Stat } from '../core/state';
import type { Strategy } from '../core/race';
import { statCap } from '../core/career';
import { BIRTH_PITY } from '../core/birth';
import { PITY_MAX } from '../core/gacha';
import { trainingBonus } from '../core/coaching';
import { breakLevelOf, failChance, SUB_STAT, TRAIN_MAIN, TRAIN_SUB, trainMult } from '../core/training';

export const STAT_NAMES: Record<Stat, string> = { speed: '속도', stamina: '지구력', power: '힘', guts: '근성', wits: '판단' };
// 체형 (12-21 사용자: 종족 이름 대신 강한 트랙에 맞춘 이름). 파워 = 허들, 기교 = 코너, 지구력 = 원형, 스피드 = 스프린트
export const SPECIES_NAMES = { heavy: '파워형', wing: '기교형', ocean: '지구력형', mix: '만능형', plain: '스피드형' } as const;
export const APT_NAMES: Record<string, string> = {
  run: '스프린트', swim: '원형', fly: '코너', hurdle: '허들', mixed: '복합', short: '단거리', mile: '마일', middle: '중거리', long: '장거리',
  front: '선두형', stalker: '선행형', mid: '중단형', closer: '추입형',
};
const COLORS = ['#9aa0a6', '#4caf50', '#3b82f6', '#a855f7', '#f2b544', '#f07b2e', '#e5484d', '#f4f4f5', '#b8962e',
  'linear-gradient(90deg,#f87171,#fbbf24,#34d399,#60a5fa,#a78bfa)'];

export const gradeName = (g: Grade): string => GRADE_NAMES[g];
export const gradeColor = (g: Grade): string => COLORS[g];

export function athleteName(a: Athlete): string {
  return a.characterId ? (CHARACTERS.find((c) => c.id === a.characterId)?.name ?? a.characterId) : `선수 ${a.id}`;
}

// id 로 이름: 내 선수(연구소·대기), 은퇴한 내 선수(코치 기록), 라이벌. 시즌 끝에 은퇴한 선수도 마지막 경기 화면에 이름이 나오게
export function personName(s: GameState, id: string): string {
  const mine = [...s.athletes, ...s.waiting].find((a) => a.id === id);
  if (mine) return athleteName(mine);
  const gone = s.retiredCoaches.find((c) => c.athleteId === id);
  if (gone) return gone.characterId ? (CHARACTERS.find((c) => c.id === gone.characterId)?.name ?? gone.characterId) : `선수 ${id}`;
  for (const lab of s.rivals) {
    if (lab.ace.id === id) return `${lab.name} ${lab.ace.aceName}`;
    if (lab.athletes.some((a) => a.id === id)) return `${lab.name} 선수`;
  }
  return '다른 연구소 선수';
}

export function statLine(a: Athlete, stat: Stat, cap: number): { label: string; value: number; pct: number } {
  const v = a.career.stats[stat];
  return { label: STAT_NAMES[stat], value: Math.round(v), pct: Math.round((v / cap) * 1000) / 10 };
}

export function aptRow(p: Phenotype): { group: string; items: [string, AptLetter][] }[] {
  const g = (group: string, keys: string[]) => ({ group, items: keys.map((k) => [APT_NAMES[k], p.aptitude[k]] as [string, AptLetter]) });
  return [g('종목', ['run', 'swim', 'fly', 'hurdle']), g('거리', ['short', 'mile', 'middle', 'long']), g('작전', ['front', 'stalker', 'mid', 'closer'])];
}

const LOCUS_NAMES: Record<string, string> = {
  muscle: '근육형', wing: '날개', fin: '지느러미', hairStyle: '머리 모양', hairColor: '머리색', skin: '피부', personality: '성격',
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`trait${i}`, `특성 ${i}`])),
  ...Object.fromEntries([1, 2, 3].map((i) => [`potential${i}`, `잠재력 ${i}`])),
  ...Object.fromEntries(Object.entries(APT_NAMES).map(([k, v]) => [`apt_${k}`, `${v} 적성`])),
};
const ALLELE_NAMES: Record<string, string> = {
  muscle: '근육', noMuscle: '없음', wing: '날개', noWing: '없음', fin: '지느러미', noFin: '없음', none: '없음',
  ...TRAIT_NAMES, ...PERSONALITY_NAMES, ...Object.fromEntries([0, 1, 2, 3, 4].map((v) => [`v${v}`, String(v)])),
};
const alleleName = (id: string) => ALLELE_NAMES[id] ?? id;

export interface GeneRow { locus: string; group: string; a: string; b: string; shown: string; domA: boolean; domB: boolean }

// 자리마다 두 유전자와 드러난 것 (외모는 LPC 부품 이름 그대로)
export function geneRows(g: Genome): GeneRow[] {
  return LOCI.map((l) => {
    const [a, b] = g[l.id];
    let shown = a.id;
    if (a.id !== b.id) {
      if (a.dom !== b.dom) shown = a.dom ? a.id : b.id;
      else shown = l.pool.findIndex((p) => p.id === a.id) <= l.pool.findIndex((p) => p.id === b.id) ? a.id : b.id;
    }
    const value = l.kind === 'additive' ? String(Number(alleleName(a.id)) + Number(alleleName(b.id))) : alleleName(shown);
    return { locus: LOCUS_NAMES[l.id] ?? l.id, group: l.group, a: alleleName(a.id), b: alleleName(b.id), shown: value, domA: a.dom, domB: b.dom };
  });
}

export const focusName = (f: string): string => (STAT_NAMES as Record<string, string>)[f] ?? APT_NAMES[f] ?? ({ recovery: '회복', events: '사건' } as Record<string, string>)[f] ?? f;

export function trainPreview(s: GameState, a: Athlete, stat: Stat): { gain: number; sub: number; fail: number } {
  const m = trainMult(a, trainingBonus(s, a, stat));
  const cap = statCap(a, breakLevelOf(s, a));
  return {
    gain: Math.round(Math.min(TRAIN_MAIN * m, cap - a.career.stats[stat])),
    sub: Math.round(Math.min(TRAIN_SUB * m, cap - a.career.stats[SUB_STAT[stat]])),
    fail: Math.round(failChance(a) * 100),
  };
}

export function pityText(s: GameState): { athlete: string; coach: string; birth: string } {
  const step = BIRTH_PITY[s.pity.birthStep];
  return {
    athlete: `천장 ${s.pity.athlete} / ${PITY_MAX}`,
    coach: `천장 ${s.pity.coach} / ${PITY_MAX}`,
    birth: `${gradeName(step.grade)} 이상 확정까지 ${step.at - s.pity.birthGauge}번`,
  };
}

// 출전 선수 미리보기 (계획 3): 내 선수와 견준 세기, 작전 분포로 본 판
export function strengthWord(ratio: number): '훨씬 셈' | '셈' | '비슷' | '약함' {
  return ratio >= 1.15 ? '훨씬 셈' : ratio >= 1.05 ? '셈' : ratio >= 0.95 ? '비슷' : '약함';
}

export function fieldNote(counts: Record<Strategy, number>): string {
  const n = counts.front + counts.stalker + counts.mid + counts.closer;
  const notes: string[] = [];
  if (counts.front >= 3) notes.push('선두 다툼 예상');
  if (n >= 5 && (counts.mid + counts.closer) / n >= 0.6) notes.push('혼잡 예상');
  return notes.join(' · ');
}
