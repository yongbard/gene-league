// 숙적 연구소 얼굴과 말 (계획 24). 연구소는 src/core/nemesis.ts (lab5 오로라 유전체 재단)
export const NEMESIS_LEADER = { characterId: 'u09', name: '가렉', title: '오로라 유전체 재단 소장' };
export const NEMESIS_LINES = {
  race: ['오늘은 봐주지 않는다.', '스퍼트 타이밍, 잘 맞춰 보라고.', '우리 선수 뒤꿈치만 보게 될 거다.', '그 연구소 유전자, 아직 멀었어.'],
  won: ['역시 아직 멀었군.', '다음에도 결과는 같을 거다.', '유전자는 거짓말을 안 하지.'], // 숙적이 이겼을 때
  lost: ['…운이 좋았을 뿐이야.', '다음엔 에이스를 내보낸다.', '흥, 이번 한 번이다.'], // 내가 이겼을 때
  season: ['다음 시즌엔 더 강한 선수로 온다.', '이번 시즌은 여기까지. 다음엔 안 봐줘.'],
};
// 같은 시즌·턴이면 같은 말 (규칙 난수를 쓰지 않음)
export const lineOf = (list: string[], season: number, turn: number): string => list[(season * 31 + turn) % list.length];
