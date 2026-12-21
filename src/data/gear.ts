// 신발 (계획 10, 설계 14 이후: 장비). 연구소 자금으로 사서 선수 한 명에게 신김. 효과는 수동 기술과 같은 꼴
import type { SkillRace } from './raceEffects';

export interface GearDef { id: string; name: string; price: number; text: string; race: SkillRace }

export const GEAR: readonly GearDef[] = [
  { id: 'spikes', name: '스파이크', price: 800, text: '스프린트에서 최고 속도 +2%', race: { when: 'passive', event: 'run', top: 1.02 } },
  { id: 'cushion', name: '쿠션화', price: 800, text: '원형 레이스에서 체력이 10% 덜 닳음', race: { when: 'passive', event: 'swim', drain: 0.9 } },
  { id: 'grip', name: '그립화', price: 800, text: '코너 레이스 커브에서 덜 느려짐', race: { when: 'passive', event: 'fly', curve: 0.75 } },
  { id: 'hurdler', name: '허들화', price: 800, text: '허들에서 잃는 속도·걸림 25% 줄임', race: { when: 'passive', event: 'hurdle', hurdle: 0.75 } },
  { id: 'trainer', name: '올라운드화', price: 1200, text: '모든 경기 최고 속도 +0.8%', race: { when: 'passive', top: 1.008 } },
];
