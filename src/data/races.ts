// 한 시즌 대회 일정 14개 (계획 2 시작값). 출전 조건은 능력 합
export interface RaceDef {
  id: string;
  name: string;
  turn: number;
  event: 'run' | 'swim' | 'fly';
  distance: 'short' | 'mile' | 'middle' | 'long';
  tier: 'open' | 'G3' | 'G2' | 'G1';
  minTotal: number;
  rivalChallenge?: boolean;
}

const MIN = { open: 0, G3: 900, G2: 1500, G1: 2200 } as const;
const r = (id: string, name: string, turn: number, event: RaceDef['event'], distance: RaceDef['distance'], tier: RaceDef['tier'], rivalChallenge?: boolean): RaceDef =>
  ({ id, name, turn, event, distance, tier, minTotal: MIN[tier], ...(rivalChallenge ? { rivalChallenge } : {}) });

export const RACES: readonly RaceDef[] = [
  r('rookieDash', '신인 질주전', 3, 'run', 'short', 'open'),
  r('harborSwim', '항구 수영전', 5, 'swim', 'mile', 'open'),
  r('skyOpen', '하늘 개막전', 7, 'fly', 'middle', 'open'),
  r('valleyCup', '계곡 컵', 8, 'run', 'mile', 'G3'),
  r('reefRelay', '산호초 단거리', 10, 'swim', 'short', 'open'),
  r('cloudCup', '구름 컵', 12, 'fly', 'short', 'G3'),
  r('dustTrail', '먼지 길 오픈', 13, 'run', 'long', 'open'),
  r('rivalSpring', '봄 라이벌 도전전', 14, 'run', 'middle', 'G2', true),
  r('tideCup', '조류 컵', 16, 'swim', 'middle', 'G3'),
  r('stormStakes', '폭풍 대상', 18, 'fly', 'long', 'G2'),
  r('ridgeCup', '능선 컵', 19, 'run', 'middle', 'G3'),
  r('rivalAutumn', '가을 라이벌 도전전', 21, 'swim', 'long', 'G2', true),
  r('orbitalGP', '궤도 그랑프리', 22, 'fly', 'mile', 'G1'),
  r('genesisCup', '제네시스 컵', 24, 'run', 'long', 'G1'),
];
