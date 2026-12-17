// 유전자 자리 28개 (설계 6-5, 계획 1 "유전자 자리" 표)
// pool 순서가 중요하다: 우성끼리(또는 열성끼리) 다르면 앞에 있는 것이 드러난다
export type LocusKind = 'race' | 'look' | 'personality' | 'trait' | 'additive';

export interface AlleleDef { id: string; dom: boolean; weight: number; mutationOnly?: boolean; value?: number }

export interface LocusDef {
  id: string;
  kind: LocusKind;
  group: 'race' | 'look' | 'personality' | 'trait' | 'potential' | 'event' | 'distance' | 'strategy';
  pool: AlleleDef[];
}

export const TRAIT_NONE = 'none';

const race = (id: string, absent: string): LocusDef => ({
  id, kind: 'race', group: 'race',
  pool: [{ id, dom: true, weight: 1 }, { id: absent, dom: false, weight: 3 }],
});

const look = (id: string, dom: string[], rec: [string, number][]): LocusDef => ({
  id, kind: 'look', group: 'look',
  pool: [...dom.map((a) => ({ id: a, dom: true, weight: 2 })), ...rec.map(([a, w]) => ({ id: a, dom: false, weight: w }))],
});

// 특성 자리: 돌연변이 전용(우성) → 우성 2 → none → 열성 3
const trait = (id: string, mut: string, dom: [string, string], rec: [string, string, string]): LocusDef => ({
  id, kind: 'trait', group: 'trait',
  pool: [
    { id: mut, dom: true, weight: 1, mutationOnly: true },
    ...dom.map((a) => ({ id: a, dom: true, weight: 1 })),
    { id: TRAIT_NONE, dom: true, weight: 6 },
    ...rec.map((a) => ({ id: a, dom: false, weight: 1 })),
  ],
});

// 더하는 자리: 값 0 ~ 4, 가운데가 흔함
const VALUES: AlleleDef[] = [0, 1, 2, 3, 4].map((v) => ({ id: `v${v}`, dom: false, weight: [1, 2, 3, 2, 1][v], value: v }));
const additive = (id: string, group: LocusDef['group']): LocusDef => ({ id, kind: 'additive', group, pool: VALUES });

export const LOCI: readonly LocusDef[] = [
  race('muscle', 'noMuscle'),
  race('wing', 'noWing'),
  race('fin', 'noFin'),
  // 외모: data/spike_assets 의 LPC 머리 모양·공식 팔레트 이름 그대로
  look('hairStyle', ['buzzcut', 'bob', 'pixie', 'spiked', 'messy1', 'curly_short', 'afro'],
    [['long', 1], ['long_messy', 1], ['pigtails', 1], ['idol', 1], ['bangs', 1], ['swoop', 1]]),
  look('hairColor', ['black', 'raven', 'dark_brown', 'chestnut', 'dark_gray', 'light_brown'],
    ['orange', 'ash', 'platinum', 'white', 'gray', 'blonde', 'sandy', 'strawberry', 'gold', 'ginger', 'carrot', 'redhead',
      'red', 'rose', 'pink', 'purple', 'violet', 'navy', 'blue', 'green'].map((c) => [c, 1] as [string, number])),
  look('skin', ['light', 'amber', 'olive', 'taupe', 'bronze', 'brown', 'black'],
    [['blue', 0.5], ['bright_green', 0.3], ['dark_green', 0.3], ['green', 0.3], ['lavender', 0.5], ['pale_green', 0.3],
      ['fur_black', 0.2], ['fur_brown', 0.2], ['fur_copper', 0.2], ['fur_gold', 0.2], ['fur_grey', 0.2], ['fur_tan', 0.2],
      ['fur_white', 0.2], ['zombie', 0.1], ['zombie_green', 0.1]]),
  {
    id: 'personality', kind: 'personality', group: 'personality',
    pool: [
      ...['competitive', 'calm', 'diligent', 'social'].map((id) => ({ id, dom: true, weight: 1 })),
      ...['timid', 'lazy', 'moody', 'stubborn'].map((id) => ({ id, dom: false, weight: 1 })),
    ],
  },
  trait('trait1', 'endlessHeart', ['secondWind', 'steadyPace'], ['ironLung', 'deepBreath', 'coolBlood']),
  trait('trait2', 'lightning', ['quickStart', 'longStride'], ['burstStep', 'lightFeet', 'sharpEyes']),
  trait('trait3', 'titanBlood', ['ironFrame', 'powerKick'], ['thickHide', 'springTendon', 'lowCenter']),
  trait('trait4', 'prodigy', ['bigStage', 'cornerSense'], ['focus', 'clearMind', 'lateBloomer']),
  trait('trait5', 'ageless', ['quickRecovery', 'sturdy'], ['longPrime', 'painTolerance', 'growthSpurt']),
  trait('trait6', 'stormBorn', ['windRider', 'waterSense'], ['rainLover', 'crowdFuel', 'nightOwl']),
  additive('potential1', 'potential'),
  additive('potential2', 'potential'),
  additive('potential3', 'potential'),
  ...['run', 'swim', 'fly', 'hurdle'].map((e) => additive(`apt_${e}`, 'event')),
  ...['short', 'mile', 'middle', 'long'].map((e) => additive(`apt_${e}`, 'distance')),
  ...['front', 'stalker', 'mid', 'closer'].map((e) => additive(`apt_${e}`, 'strategy')),
];

export const PERSONALITY_NAMES: Record<string, string> = {
  competitive: '승부욕', calm: '침착', diligent: '노력파', social: '사교적',
  timid: '겁쟁이', lazy: '게으름', moody: '분위기파', stubborn: '외골수',
};

export const TRAIT_NAMES: Record<string, string> = {
  endlessHeart: '끝없는 심장', secondWind: '두 번째 호흡', steadyPace: '일정한 보폭', ironLung: '강철 폐', deepBreath: '깊은 숨', coolBlood: '차가운 피',
  lightning: '번개 다리', quickStart: '출발 반사', longStride: '긴 보폭', burstStep: '순간 가속', lightFeet: '가벼운 발', sharpEyes: '매의 눈',
  titanBlood: '거인의 피', ironFrame: '강철 골격', powerKick: '힘찬 박차', thickHide: '두꺼운 피부', springTendon: '용수철 힘줄', lowCenter: '낮은 무게중심',
  prodigy: '천재', bigStage: '큰 무대 체질', cornerSense: '코너 감각', focus: '몰입', clearMind: '맑은 정신', lateBloomer: '늦게 피는 꽃',
  ageless: '늙지 않는 몸', quickRecovery: '빠른 회복', sturdy: '튼튼함', longPrime: '긴 전성기', painTolerance: '통증 내성', growthSpurt: '성장 폭발',
  stormBorn: '폭풍의 아이', windRider: '바람 타기', waterSense: '물 감각', rainLover: '비를 좋아함', crowdFuel: '함성의 힘', nightOwl: '밤의 선수',
};
