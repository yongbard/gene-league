// 기술: 일반 20개 + 고유 캐릭터마다 고유 기술 1개 (설계 6-4). 효과 숫자는 계획 3 경기에서
import { CHARACTERS } from './characters';

export type SkillTag = 'speed' | 'stamina' | 'power' | 'guts' | 'wits' | 'run' | 'swim' | 'fly' | 'hurdle' | 'any';
export interface SkillDef { id: string; name: string; cost: number; kind: 'general' | 'unique'; tag: SkillTag; text: string }

const g = (id: string, name: string, tag: SkillTag, cost: number, text: string): SkillDef => ({ id, name, cost, kind: 'general', tag, text });

export const SKILLS: readonly SkillDef[] = [
  g('startDash', '출발 대시', 'speed', 120, '출발 직후 빠르게 앞으로 나간다'),
  g('straightBurst', '직선 가속', 'speed', 160, '긴 직선에서 속도가 오른다'),
  g('paceKeep', '페이스 유지', 'stamina', 140, '중반에 체력이 덜 닳는다'),
  g('breathControl', '숨 고르기', 'stamina', 120, '지친 뒤 조금 회복한다'),
  g('shoulderPush', '몸싸움', 'power', 130, '무리 속에서 밀리지 않는다'),
  g('hillClimb', '오르막 강자', 'power', 140, '오르막·역풍 구간에서 덜 느려진다'),
  g('lastSpurt', '막판 스퍼트', 'guts', 180, '마지막 구간에서 크게 가속한다'),
  g('tenacity', '끈기', 'guts', 130, '추월당할 때 버틴다'),
  g('cornerAccel', '코너 가속', 'wits', 150, '굽은 길에서 속도를 잃지 않는다'),
  g('findGap', '틈 찾기', 'wits', 140, '막혔을 때 빠져나갈 길을 찾는다'),
  g('positioning', '위치 선정', 'wits', 120, '작전에 맞는 자리를 빨리 잡는다'),
  g('trackRun', '트랙 질주', 'run', 150, '스프린트에서 빨라진다'),
  g('hurdleJump', '장애물 넘기', 'hurdle', 140, '허들에서 속도를 덜 잃는다'),
  g('waveCut', '곡선 유지', 'swim', 150, '원형 레이스 커브에서 덜 느려진다'),
  g('diveSwim', '인코스 파고들기', 'swim', 140, '원형 레이스 출발에서 안쪽을 파고든다'),
  g('thermalRide', '급커브 꺾기', 'fly', 150, '코너 레이스 커브에서 덜 느려진다'),
  g('glide', '가벼운 발', 'fly', 140, '코너 레이스에서 체력을 아낀다'),
  g('concentration', '집중', 'any', 120, '컨디션이 나빠도 덜 흔들린다'),
  g('clutch', '승부사', 'any', 180, '결승 앞 접전에서 강해진다'),
  g('comeback', '역전의 기운', 'any', 160, '뒤처져 있을수록 막판에 빨라진다'),
  ...CHARACTERS.map((c): SkillDef => ({ id: `u:${c.id}`, name: c.skill, cost: 0, kind: 'unique', tag: 'any', text: c.skillText })),
];
