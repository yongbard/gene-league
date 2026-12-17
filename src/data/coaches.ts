// 뽑기 코치 30명 (설계 7): 일반 8, 고급 7, 희귀 6, 영웅 4, 유니크 3, 전설 1, 신화 1
// 이름·그림은 계획 4 에서 채움
import type { Grade } from '../core/grades';

export interface CoachDef { id: string; name: string; grade: Grade; kind: 'training' | 'event' | 'support'; focus: string }

const COUNTS = [8, 7, 6, 4, 3, 1, 1];
const KINDS: CoachDef['kind'][] = ['training', 'event', 'support'];
const FOCUS: Record<CoachDef['kind'], string[]> = {
  training: ['speed', 'stamina', 'power', 'guts', 'wits'],
  event: ['run', 'swim', 'fly', 'hurdle'],
  support: ['recovery', 'events'],
};

export const COACHES: readonly CoachDef[] = COUNTS.flatMap((n, grade) => Array.from({ length: n }, () => grade as Grade))
  .map((grade, i) => {
    const kind = KINDS[i % 3];
    const id = `c${String(i + 1).padStart(2, '0')}`;
    return { id, name: `미정 코치 ${id.slice(1)}`, grade, kind, focus: FOCUS[kind][i % FOCUS[kind].length] };
  });
