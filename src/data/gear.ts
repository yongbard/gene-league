// 신발 (계획 10, 설계 14 이후: 장비). 연구소 자금으로 사서 선수 한 명에게 신김. 효과는 수동 기술과 같은 꼴
import type { SkillRace } from './raceEffects';

export interface GearDef { id: string; name: string; price: number; text: string; race: SkillRace }

export const GEAR: readonly GearDef[] = [
  { id: 'spikes', name: '스파이크', price: 800, text: '스프린트에서 최고 속도 +0.7%', race: { when: 'passive', event: 'run', top: 1.007 } },
  { id: 'cushion', name: '쿠션화', price: 800, text: '원형 레이스에서 체력이 20% 덜 닳음', race: { when: 'passive', event: 'swim', drain: 0.8 } },
  { id: 'grip', name: '그립화', price: 800, text: '코너 레이스 커브에서 덜 느려짐', race: { when: 'passive', event: 'fly', curve: 0.65 } },
  { id: 'hurdler', name: '허들화', price: 800, text: '허들에서 잃는 속도·걸림 절반', race: { when: 'passive', event: 'hurdle', hurdle: 0.5 } },
  { id: 'trainer', name: '올라운드화', price: 1500, text: '모든 경기 최고 속도 +0.5%', race: { when: 'passive', top: 1.005 } },
];
