// 유니크 이상 고유 캐릭터 (설계 6-3). 36명: 유니크 18, 전설 10, 신화 5, 초월·불멸·기원 1씩 (1단계 24 + 계획 14 12명)
// 명단: docs/2026-12-17-roster.md (계획 4). 모습은 LPC 부품·공식 팔레트 이름, 카드 그림과 경기에서 같은 모습
import type { Grade } from '../core/grades';
import type { Species } from '../core/genome';
import { GEN_CHARACTERS } from './characters_gen';
import { LOCI } from './loci';

export type Acc = 'bandana' | 'tiara' | 'horns' | 'shades' | 'scarf';
export interface CharLook {
  female: boolean;
  parts: { muscle: boolean; wing: boolean; fin: boolean };
  skin: string; hairStyle: string; hairColor: string;
  top: 'shirt' | 'tank'; shirt: string; shorts: string; shoes: string;
  wings?: string;
  acc: Acc[];
}

export interface CharacterDef {
  id: string;
  name: string;
  grade: Grade;
  species: Species;
  personality: string;
  strategy: 'front' | 'stalker' | 'mid' | 'closer';
  signatureTrait: string;
  signatureTraitLocus: string;
  skill: string;
  skillText: string;
  look: CharLook;
  expression: string; // 카드 그림 글(영어)
}

export const speciesOf = (p: CharLook['parts']): Species => {
  const n = Number(p.muscle) + Number(p.wing) + Number(p.fin);
  return n > 1 ? 'mix' : p.muscle ? 'heavy' : p.wing ? 'wing' : p.fin ? 'ocean' : 'plain';
};

// "성별 부위 피부 머리모양 머리색 윗옷 윗옷색 바지 신발 날개색 장식" — 부위 m 근육 w 날개 f 지느러미, 없으면 -
function look(s: string): CharLook {
  const [sex, parts, skin, hairStyle, hairColor, top, shirt, shorts, shoes, wings, acc] = s.split(' ');
  return {
    female: sex === 'f', parts: { muscle: parts.includes('m'), wing: parts.includes('w'), fin: parts.includes('f') },
    skin, hairStyle, hairColor, top: top as CharLook['top'], shirt, shorts, shoes,
    ...(wings !== '-' && { wings }), acc: acc === '-' ? [] : (acc.split(',') as Acc[]),
  };
}

const ch = (id: string, name: string, grade: Grade, personality: string, strategy: CharacterDef['strategy'], signatureTrait: string,
  skill: string, skillText: string, lookText: string, expression: string): CharacterDef => {
  const l = look(lookText);
  return {
    id, name, grade, species: speciesOf(l.parts), personality, strategy, signatureTrait,
    signatureTraitLocus: LOCI.find((x) => x.pool.some((a) => a.id === signatureTrait))!.id, skill, skillText, look: l, expression,
  };
};

export const CHARACTERS: readonly CharacterDef[] = [
  ch('dorgan', '도르간', 4, 'competitive', 'stalker', 'powerKick', '중력 해방', '무게를 벗어던지듯 막판에 치고 나간다', 'm m bronze spiked redhead tank black red white - bandana', 'confident grin'),
  ch('serin', '세린', 4, 'calm', 'closer', 'windRider', '상승 기류', '기류를 타고 뒤에서 솟아오른다', 'f w light long_messy platinum shirt white navy sky white tiara,scarf', 'calm smile'),
  ch('u04', '카라', 4, 'competitive', 'front', 'quickStart', '물보라 스타트', '출발하자마자 물보라를 일으키며 튀어 나간다', 'f f blue bob navy tank teal black white - -', 'fierce determined eyes'),
  ch('u05', '바론', 4, 'stubborn', 'front', 'ironFrame', '철벽 질주', '몸싸움에서 밀리지 않고 그대로 뚫고 간다', 'm m brown buzzcut black tank maroon charcoal black - shades', 'stoic serious face'),
  ch('u06', '리아', 4, 'social', 'mid', 'cornerSense', '바람길 찾기', '무리 사이 바람길을 찾아 빠져나간다', 'f w amber pixie pink shirt sky white pink pink -', 'bright cheerful smile'),
  ch('u07', '토마', 4, 'diligent', 'stalker', 'steadyPace', '한결 페이스', '끝까지 같은 걸음으로 지치지 않는다', 'm - light curly_short chestnut shirt green navy white - bandana', 'earnest focused look'),
  ch('u08', '미오', 4, 'calm', 'closer', 'waterSense', '조류 타기', '물살을 읽고 마지막에 조류를 탄다', 'f f pale_green long_messy blue shirt white teal sky - scarf', 'gentle serene expression'),
  ch('u09', '가렉', 4, 'competitive', 'stalker', 'springTendon', '용수철 도약', '막판에 용수철처럼 튀어 오른다', 'm m taupe spiked ginger tank orange black yellow - bandana', 'wild toothy grin'),
  ch('u10', '하나', 4, 'lazy', 'closer', 'quickRecovery', '느긋한 역전', '쉬엄쉬엄 가다가 마지막에 뒤집는다', 'f - olive bangs black shirt lavender gray white - shades', 'sleepy relaxed smile'),
  ch('u11', '쥬드', 4, 'timid', 'front', 'lightFeet', '깃털 걸음', '깃털처럼 가볍게 앞서 간다', 'm w bronze messy1 white shirt yellow slate white white -', 'shy nervous look'),
  ch('u12', '오렌', 4, 'moody', 'mid', 'crowdFuel', '함성 폭발', '함성이 커질수록 빨라진다', 'm wf lavender afro purple tank black purple red ash horns', 'dramatic expression'),
  ch('u13', '세나', 4, 'diligent', 'stalker', 'sturdy', '흔들림 없는 근성', '추월당해도 물러서지 않는다', 'f m black idol red tank red white black - -', 'confident smirk'),
  ch('niel', '니엘', 5, 'stubborn', 'mid', 'waterSense', '폭풍 활공', '폭풍을 타고 무리 위를 넘어 활공한다', 'm wf blue pigtails white tank teal black yellow blue horns,shades', 'cool aloof look'),
  ch('u14', '아스트라', 5, 'competitive', 'front', 'burstStep', '유성 낙하', '하늘에서 떨어지는 유성처럼 내리꽂는다', 'f w light long gold shirt white yellow white gold tiara', 'radiant proud smile'),
  ch('u15', '볼칸', 5, 'stubborn', 'stalker', 'thickHide', '용암 돌진', '달아오른 몸으로 앞을 밀어붙인다', 'm m brown spiked carrot tank red black black - horns', 'fiery glare'),
  ch('u16', '네레아', 5, 'calm', 'closer', 'deepBreath', '심해의 숨', '깊은 숨 하나로 마지막까지 버틴다', 'f f lavender long navy shirt teal navy white - tiara', 'mysterious calm gaze'),
  ch('u17', '카이엔', 5, 'competitive', 'mid', 'focus', '집중 영역', '결승 앞에서 모든 소리가 사라진다', 'm - light swoop raven shirt black white red - shades', 'cool composed look'),
  ch('u18', '피오', 5, 'social', 'stalker', 'rainLover', '무지개 활강', '비가 그치듯 무지개를 그리며 활강한다', 'f wf pale_green pigtails rose shirt pink sky white rose -', 'playful wink'),
  ch('u19', '라그나', 6, 'competitive', 'front', 'titanBlood', '거인의 진격', '땅을 울리며 처음부터 끝까지 앞에 선다', 'm m taupe long_messy white tank black maroon black - horns,bandana', 'imposing fierce stare'),
  ch('u20', '실피아', 6, 'calm', 'closer', 'stormBorn', '폭풍의 눈', '폭풍 한가운데서 고요히 기회를 기다린다', 'f w light long white shirt sky white sky blue tiara,scarf', 'ethereal calm smile'),
  ch('u21', '마루', 6, 'diligent', 'mid', 'endlessHeart', '끝없는 파도', '파도처럼 지치지 않고 밀려온다', 'm f blue bob green shirt navy teal white - scarf', 'gentle determined smile'),
  ch('u22', '에테르', 7, 'moody', 'mid', 'prodigy', '천재의 직감', '누구보다 먼저 승부처를 안다', 'f mwf lavender idol violet shirt purple black white violet tiara,shades', 'mysterious knowing smile'),
  ch('u23', '오르도', 8, 'stubborn', 'stalker', 'ageless', '불멸의 심장', '몇 번을 지쳐도 다시 뛴다', 'm mw black long white tank yellow black yellow gold horns', 'ancient stern face'),
  ch('u24', '제네시스', 9, 'calm', 'closer', 'lightning', '최초의 빛', '모든 유전자의 시작, 마지막 순간 빛이 된다', 'f mwf light long gold shirt white white white gold tiara,scarf', 'serene divine smile'),
  // 계획 14 (12-21 사용자 "알아서 전체적으로"): 트랙 경기에 맞춘 12명 더. 유니크 6, 전설 4, 신화 2
  ch('u25', '레온', 4, 'competitive', 'front', 'longStride', '스타트 블록', '총소리와 함께 블록을 박차고 나간다', 'm - light swoop ginger shirt red black white - -', 'eager confident grin'),
  ch('u26', '유리', 4, 'calm', 'stalker', 'ironLung', '곡선의 여왕', '원형 커브를 한 번도 흔들리지 않고 돈다', 'f f pale_green long navy shirt sky navy white - -', 'calm confident smile'),
  ch('u27', '타오', 4, 'social', 'mid', 'sharpEyes', '칼날 코너', '코너 안쪽을 칼처럼 베어 들어간다', 'm w amber messy1 black shirt orange black orange ash bandana', 'sharp playful grin'),
  ch('u28', '보라', 4, 'diligent', 'stalker', 'lowCenter', '허들 리듬', '세 걸음마다 허들을 넘는 리듬을 지킨다', 'f m brown bob violet tank purple black white - bandana', 'focused determined look'),
  ch('u29', '진', 4, 'timid', 'closer', 'secondWind', '숨은 추격자', '아무도 모르게 뒤에서 거리를 좁힌다', 'm - olive bangs chestnut shirt gray charcoal black - scarf', 'quiet shy smile'),
  ch('u30', '한별', 4, 'moody', 'front', 'quickStart', '별똥 스타트', '출발선에서 별똥별처럼 튀어 나간다', 'f w light pigtails gold shirt yellow white yellow gold -', 'excited sparkling eyes'),
  ch('u31', '카산', 5, 'stubborn', 'front', 'painTolerance', '철인 레이스', '몇 바퀴를 돌아도 속도가 떨어지지 않는다', 'm mf blue buzzcut black tank teal charcoal black - shades', 'unshakable stern face'),
  ch('u32', '세라', 5, 'competitive', 'closer', 'bigStage', '피날레', '관중 함성이 가장 클 때 결승선을 가른다', 'f - light long_messy rose shirt white red red - tiara', 'proud dazzling smile'),
  ch('u33', '루크', 5, 'calm', 'mid', 'clearMind', '흐름 설계', '레이스 전체를 머릿속에 그리고 뛴다', 'm w light swoop platinum shirt navy white navy white shades', 'calm analytical gaze'),
  ch('u34', '미르', 5, 'social', 'stalker', 'longPrime', '한 바퀴 더', '다들 지칠 때 한 바퀴 더 뛸 힘이 남아 있다', 'f f pale_green pixie blue shirt teal sky white - scarf', 'cheerful gentle smile'),
  ch('u35', '아론', 6, 'competitive', 'front', 'lightning', '번개 질주', '트랙 위에 번개 자국을 남긴다', 'm mw bronze long_messy white tank black yellow white gold horns', 'fierce electric glare'),
  ch('u36', '이브', 6, 'calm', 'closer', 'coolBlood', '완벽한 레이스', '처음부터 끝까지 한 치의 낭비도 없다', 'f wf lavender long white shirt purple white lavender violet tiara', 'serene perfect smile'),
  // 계획 15: 300명까지 자동 명단(src/tools/gen_roster.py), 44명씩 묶음으로 더함
  ...GEN_CHARACTERS.map(([id, name, grade, ...rest]) => ch(id, name, grade as Grade, ...(rest as [string, CharacterDef['strategy'], string, string, string, string, string]))),
];
