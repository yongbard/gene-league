// 선택지 사건 8개 (설계 6-6: 성격에 따라 반응이 다름). personalityBonus 는 그 성격일 때 효과 배수
import type { Stat } from '../core/state';

export interface EventOption {
  label: string;
  effect: { stat?: Stat; amount?: number; hp?: number; condition?: number; skillPoints?: number };
  personalityBonus?: Record<string, number>;
}
export interface EventDef { id: string; text: string; options: [EventOption, EventOption] }

export const EVENTS: readonly EventDef[] = [
  { id: 'rainyRun', text: '비가 쏟아진다. 그래도 뛰러 나갈까?', options: [
    { label: '빗속을 달린다', effect: { stat: 'guts', amount: 15, hp: -10 }, personalityBonus: { competitive: 1.5, lazy: 0.5 } },
    { label: '실내에서 쉰다', effect: { hp: 20 }, personalityBonus: { lazy: 1.5 } }] },
  { id: 'fanLetter', text: '팬레터가 한 아름 도착했다.', options: [
    { label: '하나하나 읽는다', effect: { condition: 1, skillPoints: 10 }, personalityBonus: { social: 2 } },
    { label: '훈련에 집중한다', effect: { stat: 'wits', amount: 10 }, personalityBonus: { stubborn: 1.5 } }] },
  { id: 'labTour', text: '다른 연구소 견학 초대를 받았다.', options: [
    { label: '견학 간다', effect: { skillPoints: 25 }, personalityBonus: { social: 1.5, timid: 0.5 } },
    { label: '혼자 연습한다', effect: { stat: 'speed', amount: 10 }, personalityBonus: { diligent: 1.5 } }] },
  { id: 'nightmare', text: '경기에서 지는 악몽을 꿨다.', options: [
    { label: '털어 버린다', effect: { condition: 1 }, personalityBonus: { calm: 2 } },
    { label: '더 연습한다', effect: { stat: 'stamina', amount: 12, hp: -15 }, personalityBonus: { diligent: 1.5, timid: 1.3 } }] },
  { id: 'rivalTaunt', text: '라이벌 연구소 선수가 도발해 왔다.', options: [
    { label: '받아친다', effect: { stat: 'power', amount: 15, condition: 1 }, personalityBonus: { competitive: 1.6, timid: 0.3 } },
    { label: '무시한다', effect: { stat: 'wits', amount: 8 }, personalityBonus: { calm: 1.5 } }] },
  { id: 'newShoes', text: '새 운동화가 도착했다.', options: [
    { label: '바로 신고 뛴다', effect: { stat: 'speed', amount: 12, hp: -10 } },
    { label: '천천히 길들인다', effect: { condition: 1, hp: 10 }, personalityBonus: { calm: 1.5 } }] },
  { id: 'moodSwing', text: '오늘은 왠지 기분이 들쭉날쭉하다.', options: [
    { label: '산책을 한다', effect: { condition: 1, hp: 10 }, personalityBonus: { moody: 2 } },
    { label: '억지로 훈련한다', effect: { stat: 'guts', amount: 10, condition: -1 }, personalityBonus: { stubborn: 1.5 } }] },
  { id: 'oldCoach', text: '은퇴한 선배가 조언을 해 주겠다고 한다.', options: [
    { label: '귀 기울인다', effect: { skillPoints: 30 }, personalityBonus: { diligent: 1.3, stubborn: 0.5 } },
    { label: '내 방식대로 한다', effect: { stat: 'power', amount: 10 }, personalityBonus: { stubborn: 1.5 } }] },
];
