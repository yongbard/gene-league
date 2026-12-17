# 1단계 계획 2: 연구소와 턴 (훈련, 코치, 기술, 경기 결과, 라이벌, 시즌, 메뉴 화면)

> 에이전트 작업자용: superpowers:subagent-driven-development 또는 superpowers:executing-plans 로 작업 단위마다 진행한다. 단계는 체크 상자(- [ ])로 표시한다.

목표: 계획 1 규칙 엔진 위에 한 시즌(24턴)을 실제로 돌릴 수 있는 육성 규칙과 폰 세로 메뉴 화면을 만든다. 이 계획이 끝나면 폰 브라우저에서 뽑기 → 훈련 → 경기(결과 글) → 은퇴 → 합성까지 한 바퀴를 할 수 있다.

구조: 규칙은 계속 src/core 의 순수 함수(시험 있음). 화면은 src/ui 의 일반 DOM(템플릿 문자열), 화면에 보일 글을 만드는 부분만 src/ui/format.ts 로 떼어 시험. 경기는 이 계획에서는 숫자로만 순위를 정하는 간단판(resolveRace)이고, 계획 3 이 같은 인터페이스로 시뮬레이션 + 3D 화면으로 바꾼다. 상태가 바뀔 때마다 자동 저장.

기술: 계획 1 과 같음 (Vite 8, TypeScript, Vitest). 화면 확인은 Microsoft Edge 헤드리스 스크린숏(390 x 844).

설계: docs/2026-12-17-gene-league-design.md (6-4 능력과 특성, 6-6 일생과 육성, 7 코치, 9 표본, 12 화면 흐름). 계획 1: docs/plans/2026-12-17-plan1-core-rules.md.

## 전체 제약

- 계획 1 의 전체 제약을 그대로 따른다(등급·확률·돌파·저장 등).
- 시즌 24턴, 기력·하루 제한 없음. 선수 3 ~ 5명(연구소 칸 5)이 한 달력을 같이 쓰고 한 턴에 모두 행동.
- 턴마다 선수별 행동: 훈련 5(속도, 지구력, 힘, 근성, 판단) 중 하나, 휴식, 경기 출전.
- 커리어 6 ~ 10시즌: 신인 → 성장기 → 전성기 → 하락기 → 은퇴. 은퇴하면 유전자 + 같은 등급 코치(계획 1 retire).
- 코치 칸 3, 같은 코치를 두 선수에게 동시에 못 붙임. 친밀도가 오르면 공명 훈련.
- 표본: 대회 우승 낮은 확률, 라이벌 도전전(에이스를 이기면 낮은 확률로 그 에이스 표본).
- 화면은 폰 세로(아이폰 13, 390 x 844 기준), 가로 넘침 없음, 좌우 여백 16px. 글은 한국어.
- 저장 형식이 바뀌어도 version 은 1 로 둔다(아직 배포한 적 없음). 대신 save.ts 검사를 새 필드까지 늘린다.

## 시작값으로 정한 숫자 (설계에서 만드는 사람 판단인 것)

```
능력치 상한     기본(등급 0 ~ 9) 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500
                x (1 + 0.5 x 잠재력/24) x (1 + 돌파 보너스)
처음 능력치     상한의 15% (다섯 능력 같게), 체력 100, 컨디션 2(보통)
커리어 길이     6 + randInt(5) 시즌. 긴 전성기 특성 +1, 늙지 않는 몸 특성이면 10 (최대 10)
단계            t = (시즌-1)/길이:  < 0.1 신인, < 0.35 성장기, < 0.75 전성기, 나머지 하락기
                성장 배수 신인 1.0, 성장기 1.2, 전성기 1.0, 하락기 0.5 / 경기 배수 전성기 1.05, 하락기 0.97, 그 외 1.0
훈련            주 능력 +10, 딸린 능력 +3 (속도→힘, 지구력→근성, 힘→지구력, 근성→속도, 판단→속도)
                x (1 + 코치 보너스 합) x 컨디션 배수 x 성장 배수 x 성격(노력파 1.15, 게으름 0.9) x 슬럼프 0.8
                체력 -20 (판단 -5). 기술 점수 +5
훈련 실패       체력 50 미만이면 (50 - 체력) x 1.5 % . 게으름 x1.5, 튼튼함 특성 x0.5
                실패: 주 능력 -5, 부상 2턴(훈련·경기 불가, 자동 휴식)
휴식            체력 +50 (게으름 x1.3, 빠른 회복 특성 +20), 최대 100. 30% 로 컨디션 +1
컨디션          0 ~ 4 (최악, 나쁨, 보통, 좋음, 최고), 배수 0.8, 0.9, 1.0, 1.1, 1.2
                턴마다 10% (분위기파 30%) 로 무작위 ±1
코치 보너스     훈련형: 맡은 능력 훈련에 0.1 + 0.05 x 등급 + 0.05 x 돌파
                종목형: 맡은 종목 경기 점수 x (1 + 0.02 + 0.005 x 등급)
                지원형: recovery 는 휴식 +10, events 는 사건 확률 +10%p
                은퇴 선수 코치: 은퇴할 때 가장 높던 능력을 맡는 훈련형, 돌파 0
친밀도          그 코치가 맡은 능력을 훈련하면 +5 (사교적 x1.5), 0 ~ 100. 80 이상이면 그 코치 보너스 x1.5 (공명 훈련)
                같이 훈련할 때 20% 로 코치 사건: 그 코치 종류에 맞는 일반 기술 힌트 +1
기술            일반 기술 20개(이름·비용·효과 %), 고유 기술은 고유 캐릭터마다 1개(처음부터 배움)
                힌트 1단계마다 비용 -10%, 최대 3단계. 기술 하나마다 경기 점수 +1%(고유 기술 +3%) — 계획 3 에서 진짜 효과로
                탄생할 때 부모 유전자 주인이 배웠던 기술마다 20% 로 힌트 1 (인자 계승)
경기(간단판)    점수 = 능력 가중합 x 적성 배수(종목·거리·작전) x 컨디션 x 경기 배수 x 코치·기술 배수 x 무작위(평균 1, 표준편차 0.05)
                가중치 short: 속도 .4 힘 .3 판단 .1 지구력 .1 근성 .1 / mile: .35 .25 .15 .15 .1
                middle: .25 .15 .2 .25 .15 / long: .2 .1 .2 .35 .15
                적성 배수 S 1.1, A 1.05, B 1.0, C 0.9, D 0.8, E 0.7, F 0.6, G 0.5 (작전은 그 선수의 가장 좋은 작전 적성)
                경기 출전 체력 -30, 기술 점수 +10 (우승 +30), 1 ~ 3등 컨디션 +1, 8등 아래 -1
대회            시즌마다 14개 (data/races.ts), 등급 open / G3 / G2 / G1, 출전 조건 능력 합
상금(자금)      1 ~ 5등 300, 150, 100, 60, 30 x (open 1, G3 1.5, G2 2.5, G1 4)
상금(재화)      우승만 open 20, G3 50, G2 100, G1 200
표본            우승하면 open 0%, G3 2%, G2 4%, G1 8% 로 무작위 유전체 표본(그 대회 등급대)
                라이벌 도전전에서 에이스를 이기면 15% 로 그 에이스 표본
연구소 지원금    턴마다 자금 +40, 시즌이 끝나면 재화 +300
목표 경기       시즌 시작에 선수마다 하나: 신인 "아무 경기 5등 안", 성장기 "G3 이상 3등 안",
                전성기 "G2 이상 우승", 하락기 "아무 경기 3등 안". 못 하면 다음 시즌 슬럼프(성장 x0.8)
사건            턴마다 선수별 15% 로 선택지 사건 하나(사건 데이터 8개), 고를 때까지 다음 턴을 못 넘김
라이벌 연구소    5곳(1 ~ 5단계), 곳마다 선수 4명 + 에이스 1명. 선수 등급은 탄생 확률, 에이스는 단계에 따라 희귀 ~ 전설
                턴마다 가장 좋은 적성에 맞춰 자동 훈련, 경기마다 출전 조건이 맞는 선수가 나옴
                시즌 끝에 커리어가 끝난 선수는 새 선수로 바뀜
```

12-17 사용자 조정(자동 플레이 뒤): 훈련 +10·+3 → +30·+9, 라이벌 시작 능력 최대 90% → 60%, 턴 자금 40 → 100, 탄생 천장 40·80·120·160·200·250 → 20·30·40·50·60·80.

## 실수하기 쉬운 곳 (각각 해당 작업에 시험)

1. 부상 중인 선수, 체력 0 근처 선수, 출전 조건이 안 맞는 경기를 고른 행동: 턴이 거절되고 상태가 그대로 (작업 7).
2. 사건이 남아 있는데 턴을 넘기려 함, 연구소가 비어 있음: 거절 또는 빈 턴이 멈추지 않음 (작업 7).
3. 코치를 두 선수에게, 없는 코치를, 은퇴한 선수의 칸에 남은 코치: 거절하거나 자동으로 비움 (작업 3, 7).
4. 시즌 마지막 턴에 커리어가 끝나는 선수가 경기 중이거나 사건이 남아 있음: 시즌 정리 순서가 정해져 있음 (작업 7).
5. 폰 화면에서 긴 이름·특성 목록·유전자 표가 가로로 넘침: 줄바꿈되고 가로 스크롤 없음 (작업 9 스크린숏).

---

### 작업 1: 선수 성장 상태와 선수 만들기 함수

파일
- 수정: src/core/state.ts, src/core/birth.ts, src/core/gacha.ts, src/core/save.ts, src/core/breakthrough.test.ts, src/core/birth.test.ts, src/core/gacha.test.ts (선수 객체를 직접 만드는 곳을 makeAthlete 로)
- 만들기: src/core/career.ts, src/core/career.test.ts

인터페이스
- 씀: 계획 1 의 Grade, Genome, express, breakBonus, Rng
- 내놓음:
  - state.ts: type Stat = 'speed'|'stamina'|'power'|'guts'|'wits'; STATS: readonly Stat[]; interface Career { stats: Record<Stat, number>; hp: number; condition: number; season: number; length: number; injured: number; skills: string[]; hints: Record<string, number>; skillPoints: number; coaches: (string|null)[]; friendship: Record<string, number>; slump: boolean; target: Target | null; wins: number; races: number }; interface Target { tier: 'any'|'G3'|'G2'; place: number; met: boolean }; Athlete 에 career: Career 추가; makeAthlete(s: GameState, a: { grade: Grade; genome: Genome; characterId?: string; origin: 'gacha'|'birth'; parents?: [string, string] }): Athlete (id 붙이고 career 를 시작값으로); GameState 에 season: number, turn: number, pending: { athleteId: string; eventId: string }[] 추가 (newGame: 시즌 1, 턴 1)
  - career.ts: BASE_CAP: readonly number[]; statCap(a: Athlete, breakLevel: number): number; phase(a: Athlete): '신인'|'성장기'|'전성기'|'하락기'; growthMult(a: Athlete): number; raceMult(a: Athlete): number; careerLength(r: Rng, genome: Genome): number
- makeAthlete 의 첫 능력치는 statCap(돌파 0) 의 15%. 고유 캐릭터는 처음부터 고유 기술 id 'u:' + characterId 를 배운 상태.

- [ ] 1단계: 시험 작성

```ts
test('처음 능력치는 상한의 15%, 체력 100, 컨디션 2', () => {
  const s = newGame(1); const a = makeAthlete(s, { grade: 4, genome: g, origin: 'gacha' });   // g: 잠재력 12 인 시험 유전체
  expect(statCap(a, 0)).toBe(1000 * 1.25);
  expect(a.career.stats.speed).toBeCloseTo(1250 * 0.15);
  expect(a.career).toMatchObject({ hp: 100, condition: 2, season: 1, coaches: [null, null, null] });
});
test('단계: 길이 8 이면 시즌 1 신인, 2 ~ 3 성장기, 4 ~ 6 전성기, 7 ~ 8 하락기', () => {});
test('커리어 길이 6 ~ 10, 늙지 않는 몸이면 10', () => {});
test('고유 캐릭터는 고유 기술을 배운 채로', () => { /* characterId 'serin' → skills 에 'u:serin' */ });
test('기존 계획 1 시험이 모두 통과 (makeAthlete 로 바꾼 뒤)', () => {});
```

- [ ] 2단계: 시험 실패 확인 (npx vitest run src/core/career.test.ts)
- [ ] 3단계: 구현. birth.ts·gacha.ts 의 선수 만들기를 makeAthlete 로, save.ts 검사에 career 의 숫자·배열 필드와 season·turn·pending 추가
- [ ] 4단계: npm test 전체 통과, npm run typecheck
- [ ] 5단계: 커밋 "선수 성장 상태"

### 작업 2: 훈련, 휴식, 체력, 컨디션, 부상

파일
- 만들기: src/core/training.ts, src/core/training.test.ts

인터페이스
- 씀: 작업 1, express(성격·특성)
- 내놓음: CONDITION_MULT: readonly number[]; SUB_STAT: Record<Stat, Stat>; interface TrainOutcome { gains: Partial<Record<Stat, number>>; failed: boolean; hpAfter: number }; failChance(a: Athlete): number (0 ~ 1); train(s: GameState, a: Athlete, stat: Stat, coachBonus: number): TrainOutcome; rest(s: GameState, a: Athlete, recoveryBonus: number): void; driftCondition(s: GameState, a: Athlete): void
- 능력치는 statCap 을 넘지 않는다. coachBonus 는 작업 3 이 계산해 넘김(여기서는 숫자로만 받음).

- [ ] 1단계: 시험 작성

```ts
test('보통 컨디션·신인·코치 없음: 속도 +10, 힘 +3, 체력 -20, 기술 점수 +5', () => {});
test('노력파 x1.15, 게으름 x0.9, 컨디션 최고 x1.2, 코치 보너스 0.3 이면 x1.3', () => {});
test('상한을 넘지 않음', () => {});
test('failChance: 체력 50 이상 0, 체력 30 이면 0.3, 게으름 0.45, 튼튼함 0.15', () => {});
test('실패하면 주 능력 -5, 부상 2턴, 능력 증가 없음', () => { /* 체력 0, 실패 확률 0.75 → 시드로 실패 사례 */ });
test('휴식: 체력 +50, 빠른 회복 +20, 최대 100', () => {});
test('판단 훈련은 체력 -5', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "훈련과 휴식"

### 작업 3: 코치 칸과 친밀도

파일
- 만들기: src/core/coaching.ts, src/core/coaching.test.ts
- 수정: src/core/state.ts (RetiredCoach 에 focus: Stat 추가), src/core/birth.ts (retire 가 가장 높은 능력을 focus 로, 은퇴 선수 칸의 코치 비움은 자연히 — 선수가 사라짐)

인터페이스
- 씀: COACHES, CoachDef, RetiredCoach, 작업 1 ~ 2
- 내놓음: interface CoachInfo { id: string; grade: Grade; kind: 'training'|'event'|'support'; focus: string; breakLevel: number }; coachInfo(s: GameState, id: string): CoachInfo | null (뽑기 코치는 가졌을 때만, 은퇴 코치는 retiredCoaches 에서); assignCoach(s: GameState, athleteId: string, slot: 0|1|2, coachId: string|null): Result<void>; trainingBonus(s: GameState, a: Athlete, stat: Stat): number (공명 x1.5 포함); recoveryBonus(s, a): number; eventCoachMult(s, a, event: string): number; afterTraining(s: GameState, a: Athlete, stat: Stat): string[] (친밀도 올리고, 코치 사건으로 얻은 힌트 기술 id 목록)

- [ ] 1단계: 시험 작성

```ts
test('같은 코치를 두 선수에게 → 거절, 상태 그대로', () => {});
test('없는 코치, 갖지 않은 뽑기 코치 → 거절', () => {});
test('훈련형 영웅(3) 1돌 코치가 속도 훈련에 0.1 + 0.15 + 0.05 = 0.3', () => {});
test('친밀도 80 이상이면 그 코치 보너스 x1.5', () => {});
test('사교적이면 친밀도 +7.5', () => {});
test('은퇴하면 가장 높던 능력을 맡는 훈련형 코치가 생김', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "코치 칸과 친밀도"

### 작업 4: 기술과 힌트

파일
- 만들기: src/data/skills.ts, src/core/skills.ts, src/core/skills.test.ts
- 수정: src/core/birth.ts (탄생할 때 부모 기술 힌트), src/core/state.ts (GeneRecord 에 skills: string[] 추가, retire·toGene 이 선수 기술을 담음)

인터페이스
- 씀: 작업 1, CHARACTERS
- 내놓음:
  - skills.ts(data): interface SkillDef { id: string; name: string; cost: number; kind: 'general'|'unique'; tag: 'speed'|'stamina'|'power'|'guts'|'wits'|'run'|'swim'|'fly'|'any'; text: string }; SKILLS: readonly SkillDef[] (일반 20개 — 예: 막판 스퍼트, 코너 가속, 출발 대시, 페이스 유지, 물살 가르기, 상승 기류 타기 … — + 고유 캐릭터마다 'u:' + id, 이름은 CharacterDef.skill)
  - skills.ts(core): skillCost(a: Athlete, id: string): number (힌트 단계마다 -10%, 최대 -30%, 반올림); learnSkill(s: GameState, athleteId: string, skillId: string): Result<void>; inheritHints(r: Rng, child: Athlete, parents: GeneRecord[]): void (부모 기술마다 20%)

- [ ] 1단계: 시험 작성

```ts
test('힌트 2단계면 비용 -20%, 4단계라도 -30%', () => {});
test('점수 부족, 이미 배운 기술, 다른 캐릭터의 고유 기술 → 거절, 상태 그대로', () => {});
test('배우면 점수가 빠지고 skills 에 들어감', () => {});
test('데이터: 일반 20개, 고유 기술은 고유 캐릭터 수만큼, id 겹침 없음', () => {});
test('inheritHints: 부모 기술 10개면 힌트 약 2개 (1000번 평균 1.8 ~ 2.2)', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "기술과 힌트"

### 작업 5: 대회 일정과 경기 결과(간단판)

파일
- 만들기: src/data/races.ts, src/core/race.ts, src/core/race.test.ts

인터페이스
- 씀: 작업 1 ~ 4, express(적성), CONDITION_MULT
- 내놓음:
  - races.ts: interface RaceDef { id: string; name: string; turn: number; event: 'run'|'swim'|'fly'; distance: 'short'|'mile'|'middle'|'long'; tier: 'open'|'G3'|'G2'|'G1'; minTotal: number; rivalChallenge?: boolean }; RACES: readonly RaceDef[] (14개: 턴 3 ~ 24 사이, 세 종목 고르게, open 5 · G3 4 · G2 3 · G1 2, 라이벌 도전전 2개는 tier G2)
  - race.ts: interface Entrant { id: string; owner: 'me' | string; stats: Record<Stat, number>; aptitude: Record<string, AptLetter>; condition: number; raceMult: number; extraMult: number; skillCount: number; uniqueSkills: number }; entrantOf(s: GameState, a: Athlete, race: RaceDef): Entrant; score(e: Entrant, race: RaceDef): number (무작위 빼고); resolveRace(r: Rng, race: RaceDef, entrants: Entrant[]): { order: string[]; scores: Record<string, number> }; prize(race: RaceDef, place: number): { funds: number; gems: number }; SAMPLE_CHANCE: Record<RaceDef['tier'], number>
- 계획 3 은 resolveRace 를 같은 입력·출력으로 바꾼다(순위 + 경기 재생 정보 추가).

- [ ] 1단계: 시험 작성

```ts
test('적성 S 는 B 보다 점수 x1.1', () => {});
test('short 는 속도 가중치 0.4', () => { /* 속도만 100 인 선수의 short 점수 = 40 (다른 배수 1) */ });
test('resolveRace: 점수 차가 크면 거의 늘 이김 (1000번 중 990번 이상)', () => {});
test('prize: G1 우승 자금 1200 재화 200, 6등 0', () => {});
test('데이터: 14개, 턴 3 ~ 24, open 5·G3 4·G2 3·G1 2, 라이벌 도전전 2', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "대회 일정과 경기 결과(간단판)"

### 작업 6: 라이벌 연구소

파일
- 만들기: src/core/rivals.ts, src/core/rivals.test.ts
- 수정: src/core/state.ts (GameState 에 rivals: RivalLab[], newGame 이 만듦), src/core/save.ts (검사)

인터페이스
- 씀: randomGenome, rollBirthGrade, makeAthlete 와 같은 career 시작값(라이벌 선수도 Athlete 형태), statCap, train
- 내놓음: interface RivalLab { id: string; name: string; tier: 1|2|3|4|5; athletes: Athlete[]; ace: Athlete & { aceName: string } }; newRivals(r: Rng): RivalLab[] (5곳, 이름은 만드는 사람이 지음); rivalTurn(s: GameState): void (모든 라이벌 선수가 가장 좋은 종목 적성에 맞는 능력 훈련, 체력이 낮으면 휴식); rivalEntrants(s: GameState, race: RaceDef): Entrant[] (출전 조건이 맞는 선수만, 곳마다 최대 2명, 라이벌 도전전이면 에이스 포함); rivalSeasonEnd(s: GameState): void
- 라이벌 선수는 고유 캐릭터가 아니다(characterId 없음). 에이스 등급: 1 ~ 5단계에 희귀, 영웅, 영웅, 유니크, 전설.

- [ ] 1단계: 시험 작성

```ts
test('newRivals: 5곳, 곳마다 4명 + 에이스, 고유 캐릭터 없음', () => {});
test('rivalTurn 한 번이면 라이벌 선수 능력 합이 오름', () => {});
test('rivalEntrants: 출전 조건 미달은 안 나옴, 도전전에는 에이스', () => {});
test('rivalSeasonEnd: 커리어 끝난 선수가 새 선수로', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "라이벌 연구소"

### 작업 7: 턴 진행, 사건, 시즌 끝

파일
- 만들기: src/data/events.ts, src/core/turn.ts, src/core/turn.test.ts

인터페이스
- 씀: 작업 1 ~ 6, retire, 계획 1 의 상태
- 내놓음:
  - events.ts: interface EventOption { label: string; effect: { stat?: Stat; amount?: number; hp?: number; condition?: number; skillPoints?: number }; personalityBonus?: Record<string, number> }; interface EventDef { id: string; text: string; options: [EventOption, EventOption] }; EVENTS: readonly EventDef[] (8개)
  - turn.ts: type Action = { kind: 'train'; stat: Stat } | { kind: 'rest' } | { kind: 'race'; raceId: string }; availableRaces(s: GameState, a: Athlete): RaceDef[] (이번 턴, 능력 합이 조건 이상, 부상 아님, 체력 30 이상); interface TurnReport { trained: { athleteId: string; outcome: TrainOutcome }[]; races: { raceId: string; order: string[]; mine: { athleteId: string; place: number; funds: number; gems: number; sample?: string }[] }[]; hints: { athleteId: string; skillId: string }[]; events: { athleteId: string; eventId: string }[]; seasonEnd?: { retired: string[]; targets: { athleteId: string; met: boolean }[]; gems: number } }; endTurn(s: GameState, actions: Record<string, Action>): Result<TurnReport>; resolveEvent(s: GameState, athleteId: string, option: 0|1): Result<void>; setTargets(s: GameState): void
- endTurn 순서: 확인(pending 사건 없음, 연구소 선수마다 행동 있음 — 부상 선수는 무엇을 넣어도 휴식 처리, 경기는 availableRaces 안(체력 30 이상 포함), 부상 선수는 행동이 없어도 됨) → 행동 적용(훈련 → 코치 afterTraining / 휴식 / 경기는 같은 경기에 나간 내 선수끼리 묶어 라이벌과 한 번에 resolveRace) → 상금·표본·목표 기록 → rivalTurn → 컨디션 흔들기, 부상 턴 -1 → 사건 굴리기(pending) → 자금 +40 → 턴 +1 → 턴 25 가 되면 시즌 끝: 목표 판정(슬럼프), 커리어 끝난 선수 retire, 시즌 +1, 턴 1, rivalSeasonEnd, 재화 +300, setTargets.
- 거절할 때는 상태가 하나도 바뀌지 않는다. 연구소가 비어 있으면 행동 없이 턴만 넘어간다.

- [ ] 1단계: 시험 작성

```ts
test('부상 선수는 훈련을 넣어도 휴식', () => {});
test('출전 조건이 안 맞는 경기, 이번 턴이 아닌 경기 → 거절, 상태 그대로', () => {});
test('사건이 남아 있으면 거절, resolveEvent 뒤에는 진행', () => {});
test('행동이 빠진 선수가 있으면 거절', () => {});
test('연구소가 비어 있어도 턴이 넘어감', () => {});
test('경기: 내 선수 둘이 같은 경기에 나가면 한 번에 계산되고 둘 다 순위가 있음', () => {});
test('턴 24 를 넘기면 시즌 끝: 시즌 +1, 턴 1, 재화 +300, 커리어 끝난 선수 은퇴 → 유전자·코치', () => {});
test('목표 못 하면 다음 시즌 슬럼프', () => {});
test('자금 턴마다 +40', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "턴 진행과 시즌"

### 작업 8: 자동 플레이로 숫자 확인

파일
- 만들기: src/tools/sim.test.ts

인터페이스
- 씀: 작업 1 ~ 7, pull, breed, retire

평소 npm test 에서는 건너뛴다(test.skipIf(!process.env.SIM)). 간단한 방침으로 30시즌을 자동으로 돈다: 체력 40 미만이면 휴식, 아니면 출전 가능한 가장 높은 등급 경기, 없으면 가장 좋은 종목에 맞는 능력 훈련. 재화 1000 이상이면 선수 10연차(연구소·대기 명단이 차면 대기 명단 선수를 유전자로), 유전자 둘 이상·자금 200 이상이면 가장 높은 등급 둘로 합성. 시즌마다 한 줄: 탄생 수, 뽑기 수, 우승 수, 자금, 재화, 최고 등급, 탄생 천장 단계.

- [ ] 1단계: sim.test.ts 작성. 결과는 logs/sim-{날짜}.txt 에도 씀. 시험 하나: 30시즌 동안 예외 없이 돌고 상태가 save.ts 검사를 통과
- [ ] 2단계: SIM=1 npx vitest run src/tools/sim.test.ts 실행, 통과 확인
- [ ] 3단계: 결과 요약(한 시즌 탄생 수, 기원 천장까지 몇 시즌인지)을 HISTORY 에 적는다. 숫자는 바꾸지 않는다(바꿀지는 사용자가 정함)
- [ ] 4단계: 커밋 "자동 플레이 확인"

### 작업 9: 화면 뼈대, 연구소 화면, 선수 상세, 스크린숏 도구

파일
- 만들기: src/ui/app.ts (상태 보관, 해시 주소로 화면 바꾸기, 바뀔 때마다 save), src/ui/format.ts, src/ui/format.test.ts, src/ui/lab.ts, src/ui/athlete.ts, src/style.css, src/tools/shot.mjs
- 수정: src/main.ts, src/index.html

인터페이스
- 씀: 모든 core, save(localStorage), load, newGame
- 내놓음: format.ts: gradeName(g: Grade): string; gradeColor(g: Grade): string (탄생 빛 색: 회색, 초록, 파랑, 보라, 금색, 주황, 빨강, 흰빛, 검은 금, 무지개는 그라데이션); statLine(a: Athlete, stat: Stat, cap: number): { label: string; value: number; pct: number }; aptRow(p: Phenotype): { group: string; items: [string, AptLetter][] }[]; geneRows(g: Genome): { locus: string; group: string; a: string; b: string; shown: string; domA: boolean; domB: boolean }[] (한국어 이름: 특성은 TRAIT_NAMES, 성격 PERSONALITY_NAMES, 종족·외모·적성은 format.ts 의 표); app.ts: route(hash: string): void, getState(): GameState, commit(): void (저장 + 다시 그림)
- 화면: 연구소(#lab) — 시즌·턴, 자금·재화·코인, 선수 카드 목록(등급 색 테두리, 이름(고유 캐릭터는 이름, 아니면 "선수 a12"), 종족, 단계, 체력 막대), 아래 탭(연구소, 턴, 합성, 뽑기, 더보기). 선수 상세(#athlete/{id}) — 능력 막대 5개, 적성 표, 성격·특성(드러난 것과 지니기만 한 것 구분), 유전자 표(자리마다 두 유전자, 우성 굵게, 드러난 것 표시), 기술(배우기 버튼), 코치 칸 3, 은퇴 버튼.
- 그림은 아직 없음(계획 4). 카드 자리에는 등급 색 사각형과 종족 글자.
- ?demo=1 이면 시드 고정 새 게임에 뽑기 10연차와 유전자 4개를 넣은 상태로 시작(스크린숏용, 저장 안 함).
- shot.mjs: npx vite preview 가 떠 있는 상태에서 Microsoft Edge 헤드리스로 주어진 해시들을 390 x 844 로 찍어 logs/shots/ 에 저장.

```
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --disable-gpu --window-size=390,844 --screenshot=logs/shots/lab.png "http://localhost:4173/?demo=1#lab"
```

- [ ] 1단계: format.test.ts 작성 (gradeName 10개, geneRows 가 28줄이고 보인자 특성 자리에서 shown 이 '없음', aptRow 가 종목·거리·작전 세 줄)
- [ ] 2단계: 실패 확인
- [ ] 3단계: format.ts, app.ts, lab.ts, athlete.ts, style.css, shot.mjs 구현
- [ ] 4단계: npm test, npm run typecheck, npm run build 통과
- [ ] 5단계: npx vite preview 띄우고 shot.mjs 로 #lab, #athlete/{첫 선수} 를 찍어 직접 본다. 확인: 가로 넘침 없음(유전자 표는 칸 안에서 줄바꿈), 글자 겹침 없음
- [ ] 6단계: 커밋 "화면 뼈대, 연구소, 선수 상세"

### 작업 10: 턴 화면, 경기 일정, 사건

파일
- 만들기: src/ui/turn.ts, src/ui/races.ts

인터페이스
- 씀: endTurn, availableRaces, resolveEvent, RACES, format.ts

- 턴(#turn): 선수마다 한 줄 — 행동 고르기(훈련 5 버튼 / 휴식 / 이번 턴 출전 가능한 경기), 훈련 버튼에 예상 증가량과 실패 확률(failChance), 부상 선수는 "부상(남은 턴)" 으로 막음. 맨 아래 "턴 넘기기". 넘기면 결과 화면: 훈련 증가, 경기 순위(내 선수 강조, 상금·표본), 얻은 힌트, 시즌 끝 요약. 사건이 생기면 결과 화면에서 바로 사건 카드(선택지 2개)를 보여 주고 다 고를 때까지 다음 턴 버튼을 막음.
- 경기 일정(#races): 이번 시즌 14개 — 턴, 이름, 종목·거리·등급, 출전 조건, 지난 결과.

- [ ] 1단계: format.ts 에 trainPreview(s, a, stat): { gain: number; fail: number } 추가 시험 먼저 (training 계산과 같은 값)
- [ ] 2단계: 실패 확인 → 구현 → 통과
- [ ] 3단계: turn.ts, races.ts 구현
- [ ] 4단계: npm test, typecheck, build. 스크린숏 #turn, #races
- [ ] 5단계: 커밋 "턴 화면과 경기 일정"

### 작업 11: 합성, 보관함, 뽑기, 상점, 코치 배치, 설정

파일
- 만들기: src/ui/synth.ts, src/ui/genes.ts, src/ui/gacha.ts, src/ui/shop.ts, src/ui/coaches.ts, src/ui/settings.ts

인터페이스
- 씀: breed, predict, pull, buy, assignCoach, toGene, lowBreak, exportSave, importSave

- 합성(#synth): 유전자 둘 고르기(등급·남은 횟수 표시) → 예상 확률(predict: 종족, 성격, 특성마다 드러남·보인자 %) + 탄생 천장 게이지(다음 확정 등급과 남은 횟수) → "합성" → 결과(등급 이름을 등급 색으로 크게, 고유 캐릭터면 이름, 중복이면 "돌파!" 또는 코인). 연출은 계획 5.
- 보관함(#genes): 유전자 목록, 대기 명단(유전자로 바꾸기, 일반 ~ 영웅 돌파 재료로 쓰기).
- 뽑기(#gacha): 선수 / 코치 탭, 픽업 이름, 1회·10연차, 천장 게이지(200 중 몇), 확률표 보기(등급별 %). 결과 목록(등급 색, 새로·돌파·코인).
- 상점(#shop): 코인으로 살 수 있는 캐릭터·코치(신화까지), 가격, 이미 4돌이면 막음.
- 코치(#coaches): 가진 코치 목록(뽑기 코치 + 은퇴 코치), 선수별 칸 3에 넣고 빼기, 친밀도.
- 설정(#settings, 더보기 안): 내보내기(글 복사), 가져오기(붙여 넣기, 실패하면 이유), 새 게임(확인 두 번).
- 픽업은 이 계획에서는 고정: 선수 세린, 코치는 유니크 이상 첫 코치.

- [ ] 1단계: format.ts 에 pityText(s): { athlete: string; coach: string; birth: string } 시험 먼저 (예: "천장 37 / 200", "유니크 이상 확정까지 3번")
- [ ] 2단계: 실패 확인 → 구현 → 통과
- [ ] 3단계: 화면 6개 구현
- [ ] 4단계: npm test, typecheck, build. 스크린숏 #synth, #genes, #gacha, #shop, #coaches, #settings
- [ ] 5단계: README(폴더 구조, 실행, 현재 상태)와 HISTORY 를 고친다
- [ ] 6단계: 커밋 "합성, 보관함, 뽑기, 상점, 코치, 설정"
