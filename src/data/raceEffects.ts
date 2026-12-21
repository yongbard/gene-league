// 기술·특성·성격의 경기 효과 (계획 3 시작값 표). 곱하는 값은 배수, skill·secondWind 는 더하는 값
export type Strategy = 'front' | 'stalker' | 'mid' | 'closer';
export type RaceEvent = 'run' | 'swim' | 'fly' | 'hurdle';

export interface SkillRace {
  when: 'start' | 'middle' | 'late' | 'tired' | 'blocked' | 'chased' | 'close' | 'behind' | 'passive';
  from?: number; // 이 위치(p)부터
  event?: RaceEvent; // 이 종목에서만
  speed?: number; // 목표 속도 + m/s
  dur?: number; // 초
  accel?: number; // 가속 배수
  heal?: number; // 최대 체력의 비율만큼 회복
  unblock?: boolean;
  top?: number; // 수동: 최고 속도 배수
  drain?: number; // 수동: 닳는 양 배수
  noise?: number; // 수동: form 흔들림 배수
  hurdle?: number; // 수동: 장애물에서 잃는 속도·걸림 확률 배수
  curve?: number; // 수동: 커브에서 잃는 속도 배수 (계획 8)
}

export interface RaceMod {
  top?: number; late?: number; hpMax?: number; drain?: number; midDrain?: number;
  accel?: number; startAccel?: number; lateAccel?: number; noise?: number; skill?: number;
  blockChance?: number; blockSoft?: boolean; event?: Partial<Record<RaceEvent, number>>;
  cup?: number; behind?: number; secondWind?: number; hurdle?: number;
}

export const SKILL_RACE: Record<string, SkillRace> = {
  startDash: { when: 'start', from: 0, accel: 2.5, dur: 3 },
  straightBurst: { when: 'middle', speed: 0.8, dur: 3 },
  paceKeep: { when: 'passive', drain: 0.9 },
  breathControl: { when: 'tired', heal: 0.12 },
  shoulderPush: { when: 'blocked', unblock: true },
  hillClimb: { when: 'middle', speed: 0.5, dur: 4 },
  lastSpurt: { when: 'late', from: 0.85, speed: 1.2, dur: 4 },
  tenacity: { when: 'chased', speed: 0.6, dur: 3 },
  cornerAccel: { when: 'middle', speed: 0.6, dur: 3 },
  findGap: { when: 'blocked', unblock: true, speed: 0.4, dur: 2 },
  positioning: { when: 'start', accel: 1.5, dur: 4 },
  trackRun: { when: 'passive', event: 'run', top: 1.015 },
  hurdleJump: { when: 'passive', event: 'hurdle', hurdle: 0.5 },
  waveCut: { when: 'passive', event: 'swim', curve: 0.6 }, // 곡선 유지 (원형)
  diveSwim: { when: 'start', event: 'swim', accel: 2, dur: 3 },
  thermalRide: { when: 'passive', event: 'fly', curve: 0.6 }, // 급커브 꺾기 (굽은)
  glide: { when: 'passive', event: 'fly', drain: 0.85 },
  concentration: { when: 'passive', noise: 0.7 },
  clutch: { when: 'close', from: 0.9, speed: 1.0, dur: 3 },
  comeback: { when: 'behind', speed: 1.0, dur: 4 },
};

// 고유 기술(u:): 막판 p 0.7 ~ 0.9 중 정한 지점에서 확률 0.9
export const UNIQUE_RACE = { speed: 1.6, dur: 4, heal: 0.1, chance: 0.9, from: 0.7, to: 0.9 };

// 여기 없는 특성은 경기 효과 없음(육성·일생 쪽)
export const TRAIT_RACE: Record<string, RaceMod> = {
  quickStart: { startAccel: 1.5 }, lightning: { late: 1.02 }, burstStep: { lateAccel: 1.5 },
  longStride: { top: 1.01 }, springTendon: { top: 1.01 }, lightFeet: { drain: 0.97 },
  steadyPace: { midDrain: 0.93 }, endlessHeart: { hpMax: 1.08 }, ironLung: { hpMax: 1.05 },
  deepBreath: { hpMax: 1.04 }, secondWind: { secondWind: 0.15 },
  coolBlood: { noise: 0.8 }, focus: { noise: 0.8 }, clearMind: { skill: 0.05 }, cornerSense: { skill: 0.05 },
  sharpEyes: { blockChance: 0.5 }, thickHide: { blockSoft: true }, ironFrame: { blockSoft: true }, lowCenter: { blockSoft: true, hurdle: 0.8 },
  titanBlood: { accel: 1.08 }, powerKick: { accel: 1.2 }, bigStage: { cup: 1.02 },
  stormBorn: { event: { fly: 1.02 } }, windRider: { event: { fly: 1.03 } }, waterSense: { event: { swim: 1.03 } },
  crowdFuel: { behind: 1.02 },
};

// 성격 경기 효과 중 표로 되는 것 (승부욕·겁쟁이·외골수는 시뮬레이션에서 조건으로)
export const PERSONALITY_RACE: Record<string, RaceMod> = {
  calm: { noise: 0.7, skill: 0.05 },
  moody: { noise: 1.6 },
};

// 성격과 작전 (12-17 사용자 결정: 작전·성격을 잘 맞추면 이기게)
export const PERSONALITY_FIT: Record<string, { good: Strategy[]; bad: Strategy[] }> = {
  competitive: { good: ['front', 'stalker'], bad: ['closer'] },
  calm: { good: ['mid', 'closer'], bad: ['front'] },
  timid: { good: ['front'], bad: ['mid'] },
  diligent: { good: ['stalker'], bad: [] },
  lazy: { good: ['closer'], bad: ['front'] },
  social: { good: ['mid'], bad: [] },
  moody: { good: [], bad: [] },
  stubborn: { good: [], bad: [] },
};

// 작전과 거리
export const DISTANCE_FIT: Record<Strategy, Partial<Record<'short' | 'mile' | 'middle' | 'long', number>>> = {
  front: { short: 1, mile: 1, long: -1 },
  stalker: { mile: 1, middle: 1 },
  mid: { middle: 1, short: -1 },
  closer: { middle: 1, long: 1, short: -1 },
};
