// 유니크 이상 고유 캐릭터 (설계 6-3). 1단계 24명: 유니크 12, 전설 6, 신화 3, 초월·불멸·기원 1씩
// 그림 시험에서 만든 도르간·세린·니엘 외 21명은 자리만 잡아 둠 (이름·그림·기술은 계획 4)
import type { Grade } from '../core/grades';
import type { Species } from '../core/genome';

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
}

const SPECIES: Species[] = ['heavy', 'wing', 'ocean', 'mix'];
const PERSONALITY = ['competitive', 'calm', 'diligent', 'social', 'timid', 'lazy', 'moody', 'stubborn'];
const STRATEGY: CharacterDef['strategy'][] = ['front', 'stalker', 'mid', 'closer'];
const SIGNATURE: [string, string][] = [
  ['trait1', 'secondWind'], ['trait2', 'quickStart'], ['trait3', 'ironFrame'], ['trait4', 'bigStage'], ['trait5', 'quickRecovery'], ['trait6', 'windRider'],
  ['trait1', 'ironLung'], ['trait2', 'burstStep'], ['trait3', 'springTendon'], ['trait4', 'focus'], ['trait5', 'longPrime'], ['trait6', 'crowdFuel'],
];

const placeholder = (n: number, grade: Grade): CharacterDef => {
  const [locus, trait] = SIGNATURE[n % SIGNATURE.length];
  const id = `u${String(n).padStart(2, '0')}`;
  return {
    id, name: `미정 ${id.slice(1)}`, grade, species: SPECIES[n % 4], personality: PERSONALITY[n % 8], strategy: STRATEGY[n % 4],
    signatureTrait: trait, signatureTraitLocus: locus, skill: '미정',
  };
};

const GRADE_OF = (n: number): Grade => (n <= 13 ? 4 : n <= 18 ? 5 : n <= 21 ? 6 : n === 22 ? 7 : n === 23 ? 8 : 9);

export const CHARACTERS: readonly CharacterDef[] = [
  { id: 'dorgan', name: '도르간', grade: 4, species: 'heavy', personality: 'competitive', strategy: 'stalker',
    signatureTrait: 'powerKick', signatureTraitLocus: 'trait3', skill: '중력 해방' },
  { id: 'serin', name: '세린', grade: 4, species: 'wing', personality: 'calm', strategy: 'closer',
    signatureTrait: 'windRider', signatureTraitLocus: 'trait6', skill: '상승 기류' },
  { id: 'niel', name: '니엘', grade: 5, species: 'mix', personality: 'stubborn', strategy: 'mid',
    signatureTrait: 'waterSense', signatureTraitLocus: 'trait6', skill: '폭풍 활공' },
  ...Array.from({ length: 21 }, (_, i) => i + 4).map((n) => placeholder(n, GRADE_OF(n))),
];
