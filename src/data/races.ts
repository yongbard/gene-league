// 리그 5단계와 시즌 일정 (설계 10-3, 계획 2b). 리그마다 정규전 10 + 컵 대회 2
export interface RaceDef {
  id: string;
  name: string;
  turn: number;
  // 계획 8: 모두 트랙. run = 직선, swim = 원형, fly = 굽은 트랙 (저장 호환으로 id 는 그대로). mixed: 직선 → 원형 → 굽은
  event: 'run' | 'swim' | 'fly' | 'hurdle' | 'mixed';
  distance: 'short' | 'mile' | 'middle' | 'long';
  kind: 'league' | 'cup';
  league: number; // 0 루키 ~ 4 챔피언스
  rivalChallenge?: boolean;
}

export const LEAGUE_NAMES = ['루키 리그', '3부 리그', '2부 리그', '1부 리그', '챔피언스 리그'] as const;
export const LEAGUE_COUNT = LEAGUE_NAMES.length;

const EVENTS: RaceDef['event'][] = ['run', 'swim', 'fly', 'hurdle']; // 정규전 직선 3, 원형 3, 굽은 2, 장애물 2
const DISTANCES: RaceDef['distance'][] = ['short', 'mile', 'middle', 'long'];
const PLACES = ['새벽', '항구', '구름', '계곡', '산호초', '먼지 길', '능선', '조류', '폭풍', '궤도'];
const KIND_WORD = { run: '직선전', swim: '원형전', fly: '굽은전', hurdle: '장애물전', mixed: '혼합전' } as const;
const LEAGUE_TURNS = [3, 5, 7, 9, 11, 13, 15, 17, 19, 21];

export function leagueRaces(league: number): RaceDef[] {
  const races: RaceDef[] = LEAGUE_TURNS.map((turn, i) => {
    const event = EVENTS[i % 4];
    const challenge = turn === 9 || turn === 19;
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
