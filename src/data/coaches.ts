// 뽑기 코치 30명 (설계 7): 일반 8, 고급 7, 희귀 6, 영웅 4, 유니크 3, 전설 1, 신화 1
// 은퇴한 옛 스타 (docs/2026-12-17-roster.md). 맡은 일은 계획 2 순서 그대로, 모습은 id 숫자로 정한 규칙 (계획 4 시작값)
import type { Grade } from '../core/grades';
import type { Species } from '../core/genome';
import type { CharLook } from './characters';

export interface CoachDef {
  id: string; name: string; grade: Grade; kind: 'training' | 'event' | 'support'; focus: string;
  female: boolean; species: Species; flavor: string; look: CharLook;
}

const COUNTS = [8, 7, 6, 4, 3, 1, 1];
const KINDS: CoachDef['kind'][] = ['training', 'event', 'support'];
const FOCUS: Record<CoachDef['kind'], string[]> = {
  training: ['speed', 'stamina', 'power', 'guts', 'wits'],
  event: ['run', 'swim', 'fly', 'hurdle'],
  support: ['recovery', 'events'],
};

// 이름, 성별, 종족, 한 마디(카드 그림 글)
const ROSTER: [string, 'f' | 'm', Species, string][] = [
  ['마농', 'f', 'plain', 'cheerful'], ['테오', 'm', 'heavy', 'gruff'], ['루비', 'f', 'ocean', 'kind'], ['한스', 'm', 'plain', 'strict'],
  ['키라', 'f', 'wing', 'lively'], ['도윤', 'm', 'plain', 'calm'], ['엘사', 'f', 'ocean', 'patient'], ['브루노', 'm', 'heavy', 'loud'],
  ['소냐', 'f', 'wing', 'sharp'], ['그레타', 'f', 'heavy', 'tough'], ['레온', 'm', 'plain', 'proud'], ['미카', 'f', 'ocean', 'gentle'],
  ['아델', 'm', 'wing', 'thoughtful'], ['호세', 'm', 'heavy', 'jolly'], ['유나', 'f', 'plain', 'focused'],
  ['베릭', 'm', 'heavy', 'stern'], ['카밀라', 'f', 'wing', 'elegant'], ['오스카', 'm', 'ocean', 'wise'], ['나디아', 'f', 'plain', 'fierce'],
  ['이반', 'm', 'wing', 'quiet'], ['셀레네', 'f', 'ocean', 'mysterious'],
  ['타리크', 'm', 'heavy', 'commanding'], ['아이리스', 'f', 'wing', 'graceful'], ['고든', 'm', 'plain', 'legendary veteran'], ['모아나', 'f', 'ocean', 'serene'],
  ['발렌시아', 'f', 'mix', 'regal'], ['크로노', 'm', 'plain', 'timeless'], ['하이델', 'm', 'heavy', 'battle-scarred'],
  ['아르테미아', 'f', 'wing', 'radiant'], ['솔라리스', 'm', 'mix', 'blazing'],
];

const HAIRS = ['buzzcut', 'bob', 'pixie', 'spiked', 'messy1', 'curly_short', 'afro', 'long', 'long_messy', 'pigtails', 'idol', 'bangs', 'swoop'];

// 나이 든 느낌: 회색·흰 머리를 많이. 혼혈 코치는 날개·지느러미
function coachLook(n: number, female: boolean, species: Species): CharLook {
  const parts = { muscle: species === 'heavy', wing: species === 'wing' || species === 'mix', fin: species === 'ocean' || species === 'mix' };
  return {
    female, parts, hairStyle: HAIRS[n % 13], hairColor: ['gray', 'white', 'dark_gray', 'ash', 'black', 'chestnut'][n % 6],
    skin: parts.fin ? ['blue', 'pale_green', 'lavender', 'green'][n % 4] : ['light', 'amber', 'olive', 'taupe', 'bronze', 'brown', 'black'][n % 7],
    top: parts.muscle ? 'tank' : 'shirt', // LPC 근육 몸은 민소매만 맞음 (선수와 같음)
    shirt: ['red', 'navy', 'forest', 'teal', 'purple', 'maroon', 'slate', 'orange'][n % 8], shorts: 'charcoal', shoes: 'white',
    ...(parts.wing && { wings: ['white', 'ash', 'gold', 'blue'][n % 4] }), acc: [],
  };
}

export const COACHES: readonly CoachDef[] = COUNTS.flatMap((n, grade) => Array.from({ length: n }, () => grade as Grade))
  .map((grade, i) => {
    const kind = KINDS[i % 3], n = i + 1;
    const [name, sex, species, flavor] = ROSTER[i];
    return {
      id: `c${String(n).padStart(2, '0')}`, name, grade, kind, focus: FOCUS[kind][i % FOCUS[kind].length],
      female: sex === 'f', species, flavor, look: coachLook(n, sex === 'f', species),
    };
  });
