# 1단계 계획 1: 규칙 엔진 (등급, 유전, 탄생, 뽑기, 돌파, 저장)

> 에이전트 작업자용: superpowers:subagent-driven-development 또는 superpowers:executing-plans 로 작업 단위마다 진행한다. 단계는 체크 상자(- [ ])로 표시한다.

목표: 화면 없이 돌아가는 게임 규칙 핵심(등급 확률, 멘델식 유전, 탄생과 탄생 천장, 선수·코치 뽑기, 돌파·코인·상점, 저장)을 시험과 함께 만든다.

구조: 화면과 분리된 순수 TypeScript 모듈(src/core). 상태는 하나의 GameState 객체이고, 함수는 성공할 때만 상태를 바꾼다. 난수는 상태 안의 시드 난수(mulberry32)라 저장·재현된다. 데이터 표(유전자 자리, 캐릭터, 코치)는 src/data.

기술: Vite 8, TypeScript, Vitest (다른 취미 게임 fantasy_defense_261216 과 같은 구성). Babylon.js 는 이 계획에서 쓰지 않음.

설계: docs/2026-12-17-gene-league-design.md (선수·코치 세부 docs/2026-12-17-characters-coaches.md). 실행하는 사람은 설계 문서와 이 계획을 같이 읽는다.

## 1단계 전체 계획 나눔 (이 문서는 1번)

1. 규칙 엔진 (이 문서) — 화면 없음, 시험으로 확인.
2. 연구소와 턴: 시즌 24턴, 훈련 5 + 휴식 + 경기 출전, 능력치·체력·컨디션, 코치 칸 3, 성격·특성 효과, 기술 힌트, 목표 경기, 은퇴, 라이벌 연구소 AI, 메뉴 화면(HTML).
3. 경기: 경기 시뮬레이션(능력·적성·작전·특성) + Babylon.js 3D 화면(시험판 src/spike_look 의 중계 감독·느린 화면·컷인 옮기기), 달리기·비행·수영.
4. 그림: 경기용 LPC 합성(실시간), 고유 캐릭터 24명·뽑기 코치 30명 카드(FLUX.2-klein-4B, 개발 때 이 PC), 부위 나누기 자동화(SAM 2.1), 카드 움직임, 만든 사람 화면.
5. 합치기와 배포: 탄생·뽑기 연출, 도감, 상점 화면, GitHub Pages, 링크 모음.

## 전체 제약

- 폰 웹, 서버 없음, 저장은 브라우저 저장소(localStorage). 실제 돈 없음.
- 등급 10단계 이름과 순서: 일반, 고급, 희귀, 영웅, 유니크, 전설, 신화, 초월, 불멸, 기원 (코드에서는 0 ~ 9).
- 탄생 기본 확률(%): 50, 28, 14, 5.5, 2, 0.4, 0.08, 0.015, 0.004, 0.001.
- 뽑기 확률(%, 선수·코치 같음, 신화까지): 45, 28, 16, 7, 3, 0.8, 0.2. 10연차는 희귀(2) 이상 1장 확정. 천장 200회.
- 부모 보정은 유니크(4) 이상 확률에 최대 1.5배.
- 돌파 0 ~ 4돌. 4돌 뒤 중복은 코인. 이미 가진 고유 캐릭터가 또 나오면 선수는 받지 않고 돌파만(은퇴 뒤에도).
- 일반 ~ 영웅 돌파: 같은 등급 선수 1명을 재료로 1돌, 상한 일반·고급 1, 희귀·영웅 2.
- 유전자 사용 횟수: 은퇴 선수 3번, 표본 1번.
- 숨은 유전자까지 모두 보인다. 예상 확률은 정확히 계산한다(돌연변이는 따로 표시).
- 테스트 프로세스는 최대 10개(로컬 PC 코어의 절반). vite.config 의 maxWorkers: 10.
- 문서(md)에는 인라인 코드 서식을 쓰지 않는다. 기법 이름은 줄이지 않는다.

## 시작값으로 정한 숫자 (설계에서 "만드는 사람이 균형"이라 한 것, 이 계획에서 고정)

```
부모 보정 배수     m = 1 + 0.5 x ((엄마 등급 + 아빠 등급) / 2) / 9   (둘 다 기원이면 1.5)
                   유니크 이상 확률에 m 을 곱하고, 늘어난 만큼 일반에서 뺀다
탄생 천장 게이지   40, 80, 120, 160, 200, 250 번 합성 → 유니크, 전설, 신화, 초월, 불멸, 기원 이상 확정
                   확정이 터지면 다음 단계로, 게이지 0. 마지막 단계(기원)는 계속 250 반복
                   자연히 높은 등급이 나와도 게이지는 그대로 (진행이 예측 가능하게)
픽업              뽑은 등급이 픽업 캐릭터 등급이면 50% 로 픽업, 아니면 그 등급에서 고르게
뽑기 비용          1회 100 재화, 10연차 1000 재화
탄생 비용          연구소 자금 200
연구소 칸          5 (설계 3 ~ 5 중 최대, 칸 늘리기는 계획 2), 대기 명단 30
코인 (4돌 뒤 중복, 등급 0 ~ 9)        1, 2, 4, 8, 20, 40, 80, 160, 320, 640
상점 가격 (코인, 신화까지만 팖)        10, 20, 40, 80, 200, 400, 800
돌파 효과 (능력 상한 보너스)          유니크 이상 1돌에 +5%, 일반 ~ 영웅 1돌에 +2.5%
돌연변이           유전자 하나를 물려줄 때 0.5% 로 그 자리 목록에서 무작위(돌연변이 전용 포함)로 바뀜
```

## 유전자 자리 (28개, 설계의 "16개쯤"에서 적성을 따로 두느라 늘림)

```
종족 3      muscle(근육), wing(날개), fin(지느러미+꼬리). 각각 있음(우성) / 없음(열성)
외모 3      hairStyle(13가지), hairColor(26가지), skin(22가지)  — 일반 ~ 영웅 생김새
성격 1      8가지: 승부욕, 침착, 겁쟁이, 노력파, 게으름, 분위기파, 외골수, 사교적
특성 6      자리마다 목록 6개: 우성 특성 2, 열성 특성 3, 돌연변이 전용 1 + "없음"
잠재력 3    더하는 형. 유전자 값 0 ~ 4, 세 자리 합 0 ~ 24
종목 적성 4 run, swim, fly, hurdle. 더하는 형, 두 값 합 0 ~ 8
거리 적성 4 short, mile, middle, long. 더하는 형
작전 적성 4 front(선두형), stalker(선행형), mid(중단형), closer(추입형). 더하는 형
```

- 하나로 정해지는 자리(종족·외모·성격·특성): 우성 유전자가 있으면 그것이, 없으면 열성끼리 중 하나가 드러난다. 둘 다 우성(또는 둘 다 열성)이고 서로 다르면 자리 목록에서 앞에 있는 것이 드러난다.
- 특성 자리에서 "없음"은 열성 특성보다 우성이고 우성 특성보다 열성이다. 그래서 열성 특성은 두 개 다 있어야 드러나고, 하나면 보인자.
- 종족: 드러난 종족 형질이 하나면 heavy / wing / ocean, 둘 이상이면 mix, 없으면 plain(종족 보너스 없음).
- 적성 글자: 점수 = 두 값의 합(0 ~ 8). 종목 적성은 종족이 맞으면 +2(hurdle ↔ 근육, fly ↔ 날개, swim ↔ 지느러미, mix 는 드러난 형질마다), 최대 8. 8 S, 7 A, 6 B, 5 C, 4 D, 3 E, 2 F, 1 이하 G.
- 외모 자리의 우성·열성은 LPC 부품마다 데이터로 정한다(어두운 머리색 우성 같은 현실 느낌이면 충분, 만드는 사람 판단).
- 특성 36개의 이름과 효과 글은 만드는 사람이 쓴다(예: 강철 폐, 출발 반사). 효과 숫자는 계획 2·3 에서 쓴다.

## 실수하기 쉬운 곳 (각각 해당 작업에 시험이 있다)

1. 깨진 저장이나 옛 버전 저장: 게임이 멈추지 않고 새 게임으로 시작, 깨진 원문은 따로 보관 (작업 8).
2. 재화·자금이 모자라거나 대기 명단이 넘칠 때: 상태가 하나도 바뀌지 않고 이유를 돌려줌 (작업 6, 7).
3. 같은 유전자를 엄마·아빠 둘 다로 고르거나, 사용 횟수 0 인 유전자로 합성: 거절 (작업 6).
4. 한 등급의 고유 캐릭터를 다 갖고 다 돌파한 뒤 또 나올 때: 코인으로 바뀌고 무한 반복이나 빈 목록 오류 없음 (작업 5, 7).
5. 10연차 도중 천장이 차거나 확정 칸과 겹칠 때: 순서가 정해져 있고 확률 표와 어긋나지 않음 (작업 7).

---

### 작업 1: 프로젝트 뼈대와 시드 난수

파일
- 만들기: package.json, tsconfig.json, vite.config.ts, .gitignore, src/index.html(빈 페이지, 제목 "유전자 리그"), src/main.ts(빈 파일), src/core/rng.ts, src/core/rng.test.ts

인터페이스
- 내놓음: Rng 타입 { s: number }, makeRng(seed: number): Rng, rand(r: Rng): number (0 이상 1 미만), pick<T>(r: Rng, table: readonly (readonly [T, number])[]): T, randInt(r: Rng, n: number): number (0 ~ n-1)

- [ ] 1단계: package.json, tsconfig.json, vite.config.ts 를 fantasy_defense_261216 과 같게 만든다(이름 gene-league, scripts dev/build/typecheck/test, phaser 의존성 없음). .gitignore: node_modules/, dist/, /data/, models/, logs/, conversations/raw/, archive/, results/, repos/, __pycache__/
- [ ] 2단계: npm install 후 git init, 기본 브랜치 main
- [ ] 3단계: rng.ts 는 fantasy_defense_261216/src/core/rng.ts 의 makeRng, rand, pick 을 그대로 가져오고 randInt 를 더한다
- [ ] 4단계: 시험 작성

```ts
test('같은 시드는 같은 수열', () => {
  const a = makeRng(7), b = makeRng(7);
  expect([rand(a), rand(a), rand(a)]).toEqual([rand(b), rand(b), rand(b)]);
});
test('randInt 범위', () => {
  const r = makeRng(1);
  for (let i = 0; i < 1000; i++) { const x = randInt(r, 5); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(5); }
});
```

- [ ] 5단계: npm test 와 npm run typecheck 통과 확인
- [ ] 6단계: 커밋 "뼈대와 시드 난수"

### 작업 2: 등급 표와 등급 굴리기

파일
- 만들기: src/core/grades.ts, src/core/grades.test.ts

인터페이스
- 씀: 작업 1 의 Rng, pick
- 내놓음: type Grade = 0|1|2|3|4|5|6|7|8|9; GRADE_NAMES: readonly string[] (10개); BIRTH_RATES: readonly number[] (10개, %); GACHA_RATES: readonly number[] (7개, %); UNIQUE_MIN = 4; GACHA_MAX = 6; parentMultiplier(a: Grade, b: Grade): number; birthRates(a: Grade, b: Grade): number[] (10개, 합 100); rollBirthGrade(r: Rng, a: Grade, b: Grade, atLeast?: Grade): Grade; rollGachaGrade(r: Rng, atLeast?: Grade): Grade

- [ ] 1단계: 시험 작성

```ts
test('표 합은 100', () => {
  expect(sum(BIRTH_RATES)).toBeCloseTo(100, 9);
  expect(sum(GACHA_RATES)).toBeCloseTo(100, 9);
});
test('부모 보정: 일반끼리 1배, 기원끼리 1.5배', () => {
  expect(parentMultiplier(0, 0)).toBe(1);
  expect(parentMultiplier(9, 9)).toBe(1.5);
});
test('기원 부모: 유니크 3%, 일반 48.75%, 합 100', () => {
  const t = birthRates(9, 9);
  expect(t[4]).toBeCloseTo(3, 9);
  expect(t[0]).toBeCloseTo(48.75, 9);
  expect(sum(t)).toBeCloseTo(100, 9);
});
test('뽑기는 신화를 넘지 않음', () => {
  const r = makeRng(3);
  for (let i = 0; i < 100000; i++) expect(rollGachaGrade(r)).toBeLessThanOrEqual(6);
});
test('atLeast 아래로 안 나옴', () => {
  const r = makeRng(4);
  for (let i = 0; i < 10000; i++) expect(rollGachaGrade(r, 2)).toBeGreaterThanOrEqual(2);
});
test('탄생 분포가 표와 맞음 (20만 번, 일반 50% ± 0.5)', () => {
  const r = makeRng(5); let n = 0;
  for (let i = 0; i < 200000; i++) if (rollBirthGrade(r, 0, 0) === 0) n++;
  expect(n / 200000).toBeGreaterThan(0.495); expect(n / 200000).toBeLessThan(0.505);
});
```

- [ ] 2단계: 시험 실패 확인 (npx vitest run src/core/grades.test.ts)
- [ ] 3단계: 구현. atLeast 는 그 아래 등급 확률을 0 으로 두고 다시 비율을 맞춘 표에서 고른다
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "등급 표와 등급 굴리기"

### 작업 3: 유전자 자리 데이터와 드러나는 모습

파일
- 만들기: src/data/loci.ts, src/core/genome.ts, src/core/genome.test.ts

인터페이스
- 씀: Rng, pick
- 내놓음:
  - src/data/loci.ts: type LocusKind = 'race'|'look'|'personality'|'trait'|'additive'; interface AlleleDef { id: string; dom: boolean; weight: number; mutationOnly?: boolean; value?: number }; interface LocusDef { id: string; kind: LocusKind; group: 'race'|'look'|'personality'|'trait'|'potential'|'event'|'distance'|'strategy'; pool: AlleleDef[] }; LOCI: readonly LocusDef[] (28개, 위 표대로); TRAIT_NONE = 'none'
  - src/core/genome.ts: interface Allele { id: string; dom: boolean }; type Genome = Record<string, [Allele, Allele]>; type Species = 'heavy'|'wing'|'ocean'|'mix'|'plain'; type AptLetter = 'S'|'A'|'B'|'C'|'D'|'E'|'F'|'G'; interface Phenotype { race: { muscle: boolean; wing: boolean; fin: boolean }; species: Species; look: { hairStyle: string; hairColor: string; skin: string }; personality: string; traits: string[]; carried: string[]; aptitude: Record<string, AptLetter>; potential: number }; randomGenome(r: Rng): Genome (돌연변이 전용 제외, weight 로 고름); express(g: Genome): Phenotype; aptLetter(score: number): AptLetter

- [ ] 1단계: 시험 작성 (시험 안에서 작은 Genome 을 직접 만들어 씀; 자리 id 는 위 표의 영어 이름, 특성 자리는 trait1 ~ trait6, 잠재력 potential1 ~ potential3, 적성은 apt_run 처럼 apt_ + 이름)

```ts
test('우성 하나면 드러남, 열성은 둘 다 있어야', () => {
  const g = baseGenome();                                  // 시험용: 모든 자리를 "없음"/값 0 으로 채움
  g.wing = [{ id: 'wing', dom: true }, { id: 'noWing', dom: false }];
  expect(express(g).race.wing).toBe(true);
  g.trait1 = [{ id: 'ironLung', dom: false }, { id: 'none', dom: true }];
  expect(express(g).traits).not.toContain('ironLung');
  expect(express(g).carried).toContain('ironLung');
  g.trait1 = [{ id: 'ironLung', dom: false }, { id: 'ironLung', dom: false }];
  expect(express(g).traits).toContain('ironLung');
});
test('종족: 둘이면 mix, 없으면 plain', () => { /* wing+fin 우성 → 'mix', 모두 없음 → 'plain' */ });
test('적성: 날개면 fly +2, 8 에서 멈춤', () => { /* apt_fly 값 3+2 에 wing 우성 → 7 → 'A'; 값 4+4 에 wing → 8(넘지 않음) → 'S'; wing 없이 3+2 → 'C' */ });
test('aptLetter 경계', () => {
  expect([8, 7, 6, 5, 4, 3, 2, 1, 0].map(aptLetter)).toEqual(['S', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'G']);
});
test('LOCI 는 28자리, 특성 자리마다 우성 2·열성 3·돌연변이 전용 1 + none', () => { /* 개수 확인 */ });
test('randomGenome 은 돌연변이 전용을 안 냄', () => { /* 1000번 만들어 mutationOnly id 가 없는지 */ });
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: loci.ts 데이터 작성(특성 36개 이름 포함, 외모 목록은 data/spike_assets 의 LPC 머리 모양 13가지·팔레트 이름과 같은 id), genome.ts 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "유전자 자리와 드러나는 모습"

### 작업 4: 유전과 예상 확률

파일
- 수정: src/core/genome.ts
- 만들기: src/core/inherit.test.ts

인터페이스
- 씀: 작업 3 전부
- 내놓음: MUTATION_RATE = 0.005; inherit(r: Rng, mom: Genome, dad: Genome, mutationRate?: number): Genome; interface Prediction { traits: Record<string, { shown: number; carried: number }>; personality: Record<string, number>; species: Record<Species, number> }; predict(mom: Genome, dad: Genome): Prediction (돌연변이 빼고 정확한 값, 0 ~ 1)

predict 는 자리마다 부모 각각 2개 중 하나씩 고르는 4가지 경우를 모두 센다. species 는 종족 3자리가 서로 독립이라 4 x 4 x 4 = 64 경우를 센다.

- [ ] 1단계: 시험 작성

```ts
test('보인자 x 보인자 → 드러남 25%, 보인자 50%', () => {
  const p = predict(carrierOf('ironLung'), carrierOf('ironLung'));
  expect(p.traits.ironLung).toEqual({ shown: 0.25, carried: 0.5 });
});
test('날개 동형 우성 x 없음 → 날개 100%(wing)', () => { expect(predict(wingHomo(), plain()).species.wing).toBe(1); });
test('inherit 은 자리마다 부모 각자 것 중 하나', () => {
  const r = makeRng(9); const c = inherit(r, momG, dadG, 0);
  for (const id of Object.keys(c)) { expect(momG[id]).toContainEqual(c[id][0]); expect(dadG[id]).toContainEqual(c[id][1]); }
});
test('inherit 실제 빈도가 predict 와 맞음 (2만 번, ±1%)', () => { /* ironLung shown 비율 ≈ 0.25 */ });
test('돌연변이 0.5%: 100만 개 유전자 중 0.4 ~ 0.6% 바뀜', () => { /* mutationRate 기본값 */ });
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현 (돌연변이: 물려줄 유전자 하나마다 mutationRate 확률로 그 자리 pool 에서 weight 로 다시 고름, 돌연변이 전용 포함)
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "유전과 예상 확률"

### 작업 5: 캐릭터·코치 데이터, 게임 상태, 돌파와 코인

파일
- 만들기: src/data/characters.ts, src/data/coaches.ts, src/core/state.ts, src/core/breakthrough.ts, src/core/breakthrough.test.ts

인터페이스
- 씀: Grade, Genome, Rng, makeRng
- 내놓음:
  - src/data/characters.ts: interface CharacterDef { id: string; name: string; grade: Grade; species: Species; personality: string; strategy: 'front'|'stalker'|'mid'|'closer'; signatureTrait: string; signatureTraitLocus: string; skill: string }; CHARACTERS: readonly CharacterDef[] (24명: 유니크 12, 전설 6, 신화 3, 초월·불멸·기원 1씩). 시험에서 만든 3명(도르간 유니크 heavy, 세린 유니크 wing 침착·closer·상승 기류, 니엘 전설 mix)은 그대로, 나머지 21명은 id u04 처럼 두고 이름은 "미정 04"(계획 4 에서 채움)
  - src/data/coaches.ts: interface CoachDef { id: string; name: string; grade: Grade; kind: 'training'|'event'|'support'; focus: string }; COACHES (30명: 일반 8, 고급 7, 희귀 6, 영웅 4, 유니크 3, 전설 1, 신화 1, 이름 "미정 코치 01" 식)
  - src/core/state.ts: interface Athlete { id: string; grade: Grade; genome: Genome; characterId?: string; lowBreak: number; origin: 'gacha'|'birth'; parents?: [string, string] }; interface GeneRecord { id: string; grade: Grade; genome: Genome; usesLeft: number; source: 'retired'|'sample'; characterId?: string }; interface RetiredCoach { id: string; grade: Grade; athleteId: string; characterId?: string }; interface GameState { version: 1; rng: Rng; gems: number; funds: number; coins: number; nextId: number; athletes: Athlete[]; waiting: Athlete[]; genes: GeneRecord[]; charBreak: Record<string, number>; coachBreak: Record<string, number>; retiredCoaches: RetiredCoach[]; pity: { athlete: number; coach: number; birthStep: number; birthGauge: number } }; LAB_SLOTS = 5; WAITING_MAX = 30; newGame(seed: number): GameState (재화 3000, 자금 1000, 나머지 비어 있음); newId(s: GameState, prefix: string): string; type Result<T> = { ok: true; value: T } | { ok: false; reason: string }
  - src/core/breakthrough.ts: MAX_BREAK = 4; COIN_BY_GRADE: readonly number[] (10개); addDuplicate(s: GameState, kind: 'char'|'coach', id: string, grade: Grade): 'new'|'break'|'coins' (없으면 0돌로 얻음, 있으면 +1, 4돌이면 코인); lowBreakCap(g: Grade): number (0·1 → 1, 2·3 → 2, 4 이상 → 0); lowBreak(s: GameState, athleteId: string, materialId: string): Result<number>; breakBonus(grade: Grade, level: number): number (유니크 이상 0.05 x 돌, 아래 0.025 x 돌)

- [ ] 1단계: 시험 작성

```ts
test('처음 → new, 다음 네 번 → break(1~4), 다섯 번째 → coins', () => {
  const s = newGame(1);
  expect(addDuplicate(s, 'char', 'serin', 4)).toBe('new');
  for (let i = 1; i <= 4; i++) { expect(addDuplicate(s, 'char', 'serin', 4)).toBe('break'); expect(s.charBreak.serin).toBe(i); }
  expect(addDuplicate(s, 'char', 'serin', 4)).toBe('coins'); expect(s.coins).toBe(20);
});
test('일반 ~ 영웅 돌파: 같은 등급 재료만, 상한에서 멈춤, 재료는 사라짐', () => {
  /* 고급 선수 a, 고급 재료 m1, m2: 첫 번째 ok(1) 이고 m1 없어짐, 두 번째 ok:false (상한 1), 희귀 재료는 ok:false 이고 상태 그대로 */
});
test('고유 캐릭터 선수는 lowBreak 불가', () => { /* characterId 있는 선수 → ok:false */ });
test('breakBonus', () => { expect(breakBonus(4, 4)).toBeCloseTo(0.2); expect(breakBonus(1, 1)).toBeCloseTo(0.025); });
test('데이터: 고유 24명(12/6/3/1/1/1), 코치 30명, id 겹침 없음, 등급 4 ~ 9 마다 1명 이상', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "캐릭터·코치 데이터, 상태, 돌파"

### 작업 6: 탄생, 탄생 천장, 은퇴

파일
- 만들기: src/core/birth.ts, src/core/birth.test.ts

인터페이스
- 씀: 작업 2 ~ 5 전부
- 내놓음: BIRTH_COST = 200; BIRTH_PITY: readonly { at: number; grade: Grade }[] (40/4, 80/5, 120/6, 160/7, 200/8, 250/9); retire(s: GameState, athleteId: string): Result<GeneRecord> (선수를 빼고 유전자 usesLeft 3 으로 보관, RetiredCoach 하나 추가); toGene(s: GameState, waitingId: string): Result<GeneRecord> (대기 명단의 선수를 유전자로); applyCharacter(g: Genome, c: CharacterDef): Genome (성격 자리와 대표 특성 자리의 첫 유전자를 그 캐릭터 값의 우성으로 바꿈); pickCharacter(r: Rng, grade: Grade, species: Species): CharacterDef (탄생용: 같은 종족이면 무게 3, 아니면 1); interface BirthOutcome { grade: Grade; character?: string; dup?: 'break'|'coins'; athlete?: Athlete; pityHit: boolean }; breed(s: GameState, momGeneId: string, dadGeneId: string): Result<BirthOutcome>

breed 순서: 확인(두 id 다름, 둘 다 있음, usesLeft > 0, 자금 200 이상, 연구소 칸 또는 대기 명단 자리) → 자금 빼기, 두 유전자 usesLeft 1씩 빼기(0 이 되면 목록에서 지움) → 천장 게이지 +1, 게이지가 현재 단계 at 에 닿으면 atLeast = 그 단계 grade 로 굴리고 단계 +1(마지막 단계면 그대로), 게이지 0 → rollBirthGrade(부모 등급, atLeast) → inherit → 등급 4 이상이면 pickCharacter(드러난 종족) + applyCharacter, 이미 가진 캐릭터면 addDuplicate 만 하고 선수 없음 → 아니면 선수를 연구소(칸이 차면 대기 명단)에.

- [ ] 1단계: 시험 작성

```ts
test('같은 유전자를 둘 다로 → 거절, 상태 그대로', () => { const before = structuredClone(s); expect(breed(s, 'g1', 'g1').ok).toBe(false); expect(s).toEqual(before); });
test('자금 부족 → 거절, 상태 그대로', () => {});
test('사용 횟수: 은퇴 유전자 3번 쓰면 사라짐, 표본은 1번', () => {});
test('천장: 40번째 합성은 유니크 이상, 다음 단계는 전설 이상(80번 뒤)', () => { /* 자금·유전자 충분히 주고 반복 */ });
test('이미 가진 고유 캐릭터가 나오면 선수 없이 돌파', () => { /* charBreak 에 미리 넣고, 그 캐릭터만 나오게 rng 고정 또는 pickCharacter 를 한 명 등급으로 */ });
test('applyCharacter: 세린이면 성격 침착이 드러남', () => {});
test('retire: 선수가 빠지고 유전자(usesLeft 3)와 은퇴 코치(같은 등급)가 생김', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "탄생, 탄생 천장, 은퇴"

### 작업 7: 선수·코치 뽑기와 상점

파일
- 만들기: src/core/gacha.ts, src/core/gacha.test.ts

인터페이스
- 씀: 작업 2 ~ 6 전부
- 내놓음: PULL_COST = 100; PITY_MAX = 200; SHOP_PRICE: readonly number[] (7개, 등급 0 ~ 6); interface Banner { kind: 'athlete'|'coach'; pickupId: string }; interface PullItem { grade: Grade; id?: string; result: 'new'|'break'|'coins'|'athlete'; athleteId?: string; pity: boolean }; pull(s: GameState, b: Banner, count: 1|10): Result<PullItem[]>; buy(s: GameState, kind: 'char'|'coach', id: string): Result<'new'|'break'|'coins'>

pull 순서: 확인(재화 count x 100, 선수 뽑기면 대기 명단에 count 자리가 남는지 — 최악의 경우를 기준으로 미리 확인) → 재화 빼기 → 한 장씩: 천장 +1, 200 이면 픽업 캐릭터 확정(게이지 0) → 아니면 10연차의 마지막 장이고 앞 9장이 모두 고급 이하면 rollGachaGrade(atLeast 2), 아니면 rollGachaGrade() → 등급 4 이상이면 픽업 등급일 때 50% 픽업, 아니면 그 등급에서 고르게 → addDuplicate. 선수 뽑기 등급 3 이하면 randomGenome 선수를 만들어 연구소(칸이 차면 대기 명단)에. 코치 뽑기는 모든 등급에서 COACHES 중 그 등급으로 고르고 addDuplicate.

- [ ] 1단계: 시험 작성

```ts
test('재화 부족 → 거절, 상태 그대로', () => {});
test('대기 명단이 넘칠 10연차 → 거절, 상태 그대로', () => {});
test('10연차에 희귀 이상 1장 이상 (1000번)', () => {});
test('200번째 뽑기는 픽업 확정, 게이지 0', () => {});
test('뽑기 분포가 표와 맞음 (코치 10만 번 1회씩, 일반 45% ± 0.5)', () => {});
test('한 등급 캐릭터를 모두 4돌로 만든 뒤 뽑으면 코인', () => {});
test('상점: 코인 부족 거절, 초월 이상은 팔지 않음, 사면 addDuplicate 결과', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인
- [ ] 5단계: 커밋 "선수·코치 뽑기와 상점"

### 작업 8: 저장, 불러오기, 내보내기

파일
- 만들기: src/core/save.ts, src/core/save.test.ts

인터페이스
- 씀: GameState, newGame
- 내놓음: SAVE_KEY = 'geneLeague.save.v1'; BROKEN_KEY = 'geneLeague.save.broken'; interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }; save(st: Store, s: GameState): boolean; load(st: Store): GameState | null (없거나 깨졌으면 null, 깨진 원문은 BROKEN_KEY 에 보관); exportSave(s: GameState): string (base64 JSON); importSave(text: string): GameState | null

저장소 접근은 모두 try/catch (사파리 개인 창 등에서 예외). 검사: version === 1, 배열·숫자 필드 타입, rng.s 숫자.

- [ ] 1단계: 시험 작성

```ts
test('저장 → 불러오기 하면 같은 상태, 같은 다음 난수', () => {});
test('깨진 JSON → null, 원문은 BROKEN_KEY 에', () => {});
test('version 2 → null', () => {});
test('setItem 이 예외를 던져도 save 는 false 를 돌려주고 멈추지 않음', () => {});
test('exportSave → importSave 왕복, 아무 글이나 넣으면 null', () => {});
```

- [ ] 2단계: 시험 실패 확인
- [ ] 3단계: 구현
- [ ] 4단계: 시험 통과 확인, npm run typecheck, npm run build 통과
- [ ] 5단계: README 의 폴더 구조·실행(npm install, npm test, npm run dev)·현재 상태, HISTORY 에 이번 작업을 적는다
- [ ] 6단계: 커밋 "저장과 불러오기"
