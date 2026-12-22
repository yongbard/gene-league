// 리그 5단계와 시즌 일정 (설계 10-3, 계획 2b). 리그마다 정규전 6 + 컵 대회 2, 3턴마다 (계획 20: 경기는 반드시 나감)
export interface RaceDef {
  id: string;
  name: string;
  turn: number;
  // 계획 8: 모두 트랙. run = 스프린트(직선), swim = 원형, fly = 코너, hurdle = 허들 (저장 호환으로 id 는 그대로). mixed = 복합: 직선 → 원형 → 코너
  event: 'run' | 'swim' | 'fly' | 'hurdle' | 'mixed';
  distance: 'short' | 'mile' | 'middle' | 'long';
  kind: 'league' | 'cup';
  league: number; // 0 루키 ~ 4 챔피언스
  rivalChallenge?: boolean;
}

export const LEAGUE_NAMES = ['루키 리그', '3부 리그', '2부 리그', '1부 리그', '챔피언스 리그'] as const;
export const LEAGUE_COUNT = LEAGUE_NAMES.length;

const EVENTS: RaceDef['event'][] = ['run', 'hurdle', 'swim', 'fly', 'run', 'hurdle']; // 정규전 스프린트 2, 허들 2, 원형 1, 코너 1 (컵이 코너·복합)
const DISTANCES: RaceDef['distance'][] = ['short', 'mile', 'middle', 'long'];
// 경기장 이름 (12-21 사용자: 지명이 이상함 → 경기장)
const PLACES = ['센트럴', '리버사이드', '노스필드', '선라이즈', '그린파크', '스톤힐', '레드클레이', '실버레인', '스카이라인', '하이랜드'];
const KIND_WORD = { run: '스프린트', swim: '원형 레이스', fly: '코너 레이스', hurdle: '허들 레이스', mixed: '복합 레이스' } as const;
const LEAGUE_TURNS = [3, 6, 9, 15, 18, 21];

export function leagueRaces(league: number): RaceDef[] {
  const races: RaceDef[] = LEAGUE_TURNS.map((turn, i) => {
    const event = EVENTS[i];
    const challenge = turn === 9 || turn === 18;
    return {
      id: `L${league}-${turn}`, name: challenge ? `${PLACES[i]} 라이벌 도전전` : `${PLACES[i]} ${KIND_WORD[event]}`,
      turn, event, distance: DISTANCES[(i + league) % 4], kind: 'league', league, ...(challenge ? { rivalChallenge: true } : {}),
    };
  });
  races.push(
    { id: `C${league}-12`, name: '여름 오픈 컵', turn: 12, event: 'fly', distance: 'mile', kind: 'cup', league },
    { id: `C${league}-24`, name: '제네시스 컵', turn: 24, event: 'mixed', distance: 'long', kind: 'cup', league },
  );
  return races;
}
