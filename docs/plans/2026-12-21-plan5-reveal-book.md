# 1단계 계획 5: 뽑기·탄생·표본 연출, 도감, 작은 카드 그림, 가계도, 오늘의 픽업

> 에이전트 작업자용: superpowers:executing-plans 로 작업 단위마다 진행한다. 단계는 체크 상자(- [ ])로 표시한다.

목표: 뽑기·합성·표본 획득 결과를 캡슐(표본은 상자) 빛 색으로 등급을 예고하고 승급하는 연출로 보여 주고, 고유 캐릭터·코치 도감 화면을 만든다. 작은 카드는 작은 그림을 받아 폰 데이터를 줄인다. 선수 상세에 가계도(부모·조부모)를 넣고, 뽑기 픽업은 하루에 한 번 바뀐다(12-21 사용자).

구조: 연출은 3D 없이 DOM·CSS 로 한다(src/ui/reveal.ts 하나). 화면(#app)과 따로 body 위에 덮개를 띄워, 버튼 처리(act)가 상태를 바꾼 뒤 바로 연출을 부른다. 등급 예고 순서와 연출 항목 만들기는 순수 함수라 시험하고, 화면 모습은 Chrome 으로 본다. 도감은 새 화면 src/ui/book.ts. 작은 카드 그림은 finish_cards.py 가 만든다(GPU 안 씀).

기술: Vite + TypeScript + Vitest, 일반 DOM·CSS, conda env pixelgen(Pillow).

설계: docs/2026-12-17-gene-league-design.md 6-2(탄생·뽑기 연출: 캡슐 빛 색으로 등급 예고 회색·초록·파랑·보라·금색·주황·빨강·흰빛·검은 금·무지개, 승급 연출), 9(표본: 상자 열기 연출), 12(화면 흐름: 도감 고유 캐릭터·코치). 계획 1 의 "5. 합치기와 배포" 중 배포·링크 모음·상점 화면은 이미 함. 브랜치 plan5-reveal-book (main 에서).

## 지킬 것

- 등급 색은 src/ui/format.ts gradeColor 그대로(기원은 그라데이션 → 캡슐도 바탕(background)으로 칠해 깨지지 않게).
- 화면 글은 모두 esc (같은 주소에 다른 게임 로그인 정보가 있음). 이름·기술 글은 명단 데이터라도 esc.
- 연출 중 상태는 이미 바뀌어 저장돼 있다(연출은 보여 주기만). 연출을 건너뛰거나 창을 닫아도 결과는 그대로.
- prefers-reduced-motion 이면 빛 깜빡임·흔들림 없이 결과를 바로.
- 자바스크립트 타이머는 연출 덮개가 떠 있을 때만. 덮개가 닫히면 남은 타이머 없음.
- 저장 형식 version 1 그대로. 도감은 charBreak·coachBreak 로 셈. 가계도는 선수·유전자에 선택 값(kin)을 더하고, 없는 옛 저장도 열림. 불러온 저장의 kin 은 모양·글자를 끝까지 확인(가져오기는 믿을 수 없는 입력).
- 첫 화면 JS 가 지금(122 KB)보다 15 KB 넘게 늘지 않는다.
- md 문서에는 인라인 코드·링크 서식을 쓰지 않는다.

## 시작값 (만드는 사람 판단)

```
캡슐 예고 순서     capsuleSteps(grade, roll): 영웅 이하 → [grade]. 유니크 이상 → roll < 0.5 이면 [3, 4, ..., grade] (보라로 떴다가
                  한 단계씩 승급), 아니면 [grade] (처음부터 금빛 이상). roll 은 화면에서 Math.random
빠르기            예고 한 단계 0.45초, 승급 단계마다 흰 번쩍임 0.15초, 캡슐이 열리며 카드로 0.3초. 10연차는 캡슐이 0.12초 간격으로 차례로
순서              덮개: 캡슐 줄(1개 또는 10개, 폰에서 5 x 2) → 모두 열림(작은 카드 + 이름 + 새로!/돌파/코인/연구소·대기 명단)
                  → 유니크 이상이 있으면 하나씩 큰 카드(이름, 등급, 고유 기술 이름) → "확인"으로 닫힘
건너뛰기          덮개 오른쪽 위 "건너뛰기": 캡슐 단계를 끝내고 결과 줄(큰 카드 단계 없음)로. 화면을 누르면 다음 단계로
표본 상자          shape 'box': 같은 흐름, 캡슐 대신 상자(뚜껑이 열림). 표본 등급(일반 ~ 영웅) 색. 카드 자리에 LPC 카드(표본 유전체 모습)
작은 카드 그림      {id}_s.webp 136 x 136 (512 → 136, LANCZOS), 작은 카드는 이것만 쓰고 깜빡임·날개 조각은 안 받음(숨쉬기·반짝이는 그대로)
반짝이            카드마다 시작을 어긋나게(깜빡임과 같은 --delay)
도감 칸           못 가진 것은 실루엣(그림을 검게, 흐리게) + 이름 대신 "???" + 등급만. 가진 것은 카드 + 이름 + 돌파 n돌
오늘의 픽업        픽업 후보 = 뽑기에 나오는 유니크 ~ 신화(선수 21명, 코치 5명), 명단 순서. 오늘 픽업 = 후보[날 번호 % 후보 수],
                  날 번호 = 기기 시각 기준 그날 0시(현지)까지의 날 수. 뽑기 화면에 "오늘의 픽업 · 0시에 바뀜". 픽업 확정 천장(200번째)은 그때의 픽업
가계도            선수 상세 "가계도": 부모 2칸, 조부모 4칸(작은 카드 + 이름 + 등급, 표본은 "표본", 기록 없으면 빈 칸 "기록 없음").
                  저장: 선수 kin = [엄마, 아빠] 노드, 유전자 kin = 그 유전자 노드. 노드 = { id, grade, characterId?, sample?, look, parents? }
                  2대(부모·조부모)까지만 남김. 은퇴하면 선수 노드(자기 부모 포함)를 유전자에, 탄생하면 두 유전자 노드를 아이에
도감 상세          #book/{id}: 큰 카드, 이름, 등급, 종족, 성격, 작전, 대표 특성, 고유 기술과 설명(선수) / 맡은 일·능력, 한 마디(코치),
                  돌파, 얻는 곳(신화 이하 "뽑기·상점·합성", 초월 이상 "합성만"). 못 가진 것은 등급과 얻는 곳만
```

## 실수하기 쉬운 곳

1. 연출 중에 또 누름(10연차 두 번): 덮개가 화면을 다 덮어 아래 버튼이 안 눌림. 덮개가 이미 있으면 reveal 은 새 덮개를 만들지 않고 이전 것을 닫은 뒤 새것으로.
2. 연출 중 주소가 바뀜(뒤로 가기): hashchange 에서 덮개를 닫는다(타이머도 정리).
3. 탄생에서 이미 있는 고유 캐릭터(돌파·코인)는 선수가 생기지 않음: 카드는 명단 카드(defCard), 글은 "돌파!" 또는 "코인".
4. 뽑기 일반 선수(id 없음, athleteId 있음): 선수 카드(athleteCard).
5. 도감에서 못 가진 캐릭터의 이름·기술이 화면 글(HTML)에 새지 않게: 실루엣 카드의 alt 도 "???".

## 검토 때 볼 것 (시험이 직접 다루지 않는 것)

1. 폰 390 폭에서 10연차 캡슐 5 x 2 와 결과 카드가 가로로 넘치지 않음.
2. 기원(그라데이션) 캡슐·상자 색이 깨지지 않음.
3. 연출을 건너뛴 뒤·닫은 뒤 화면 아래(뽑기 결과 줄, 재화)가 이미 맞게 바뀌어 있음.
4. 연출 덮개가 떠 있는 동안 뒤로 가기 → 덮개가 남지 않음.
5. 도감 54칸을 폰에서 내릴 때 받는 그림이 작은 그림(_s)뿐.
6. 자정을 넘겨 화면을 그대로 두면 다음에 그릴 때 픽업이 바뀜(뽑기 버튼을 누르는 순간의 픽업으로 뽑힘).
7. 오래 합성해 유전자·선수가 많아도 저장 크기가 크게 늘지 않음(노드는 2대까지).

---

### 작업 1: 작은 카드 그림과 반짝이 어긋남

파일: src/tools/finish_cards.py (--thumbs: GPU 없이 {id}.webp → {id}_s.webp), src/ui/card.ts, src/style.css, 시험 src/ui/card.test.ts, src/data/cards.test.ts

인터페이스:
- cardSpec(subject, size: 'small' | 'large' = 'large'): 작은 것은 src 가 {id}_s 이고 blink·wings 없음(그림 파일이 없으면 큰 그림으로)
- cardHtml 은 바뀐 cardSpec 을 씀. 반짝이 i 에 style="animation-delay:..." 대신 카드 루트에 --delay, CSS .spark 에 calc 로 더함

- [ ] 시험: cardSpec({ grade: 4, characterId: 'serin', look }, 'small') 의 src 가 'serin_s' 를 담고 blink·wings 없음 / 'large' 는 blink·wings 있음 / cardHtml(세린, 'small') 에 'blink' 글자 없음 / 두 카드(serin, niel)의 --delay 가 다름 / cards.test: 54명 모두 {id}_s.webp 있음
- [ ] 실패 확인 → PYTHONUTF8=1 pixelgen python src/tools/finish_cards.py --thumbs → 구현 → 통과 → 커밋 "작은 카드 그림"

### 작업 2: 연출 항목과 등급 예고 (순수 함수)

파일: 새 src/ui/reveal.ts (이 작업은 순수 함수만), 시험 src/ui/reveal.test.ts

인터페이스:
- type RevealItem = { grade: Grade; shape: 'capsule' | 'box'; card: string (cardHtml 'small' 결과); big?: string (유니크 이상 큰 카드 cardHtml 'large'); name: string; note: string; skill?: string }
- capsuleSteps(grade: Grade, roll: number): Grade[]
- pullReveal(s: GameState, items: PullItem[]): RevealItem[] (gacha 결과 → 항목, note 는 gacha.ts 의 RESULT 글 그대로: 새로! / 돌파 / 코인 / 연구소·대기 명단)
- birthReveal(s: GameState, out: BirthOutcome): RevealItem (선수가 생겼으면 athleteCard, 없으면 defCard, note 는 새로! / 돌파! / 코인)
- sampleReveal(s: GameState, geneId: string): RevealItem | null (shape 'box', 이름 "표본", note 는 "{등급} 표본", 카드는 표본 유전체의 LPC 카드: lookOf 에 { id, genome } 을 선수처럼 넘김)

- [ ] 시험: capsuleSteps(2, 0.1) = [2], capsuleSteps(5, 0.1) = [3, 4, 5], capsuleSteps(5, 0.9) = [5], capsuleSteps(9, 0.0) 은 3 부터 9 까지 7단계 / pullReveal: 세린 새로 → big 있음·skill '상승 기류'·note '새로!', 일반 선수 → big 없음, name 은 '선수 {id}', name·note·skill 은 HTML 이 아닌 글 원문(덮개가 그릴 때 esc) / birthReveal: 돌파 결과는 note '돌파!'·카드는 명단 카드 / sampleReveal: 없는 id → null, 있는 표본 → shape 'box'
- [ ] 실패 확인 → 구현 → 통과 → 커밋 "연출 항목"

### 작업 3: 연출 덮개와 뽑기·합성·표본에 붙이기

파일: src/ui/reveal.ts (reveal 덮개), src/style.css, src/ui/gacha.ts (pull 뒤), src/ui/synth.ts (breed 뒤), src/ui/turn.ts (경기 화면을 다 본 뒤 표본이 있으면), src/ui/app.ts (hashchange 에서 closeReveal)

인터페이스:
- reveal(items: RevealItem[]): Promise<void> (덮개를 body 에 붙이고 시작값대로 진행, 닫히면 끝남. 이미 덮개가 있으면 그것을 닫고 새로)
- closeReveal(): void (덮개와 타이머 정리)

- [ ] 시험(src/ui/turn.test.ts 처럼 node 에서 되는 것만): gacha act 'pull' 이 reveal 을 pullReveal 결과로 부름(vi.mock('./reveal')), synth act 'breed' 가 birthReveal 로 부름, 실패한 뽑기(재화 부족)는 부르지 않음
- [ ] 실패 확인 → 구현 → 통과 → npm run build (첫 화면 JS +15 KB 안)
- [ ] npx vite preview, Claude in Chrome 으로 ?demo=1: 1회·10연차(코치·선수), 건너뛰기, 화면 눌러 넘기기, 합성, 표본(데모에서 경기 우승 → 표본이 나올 때까지 턴 진행 대신 콘솔에서 reveal 직접 불러 상자 모양 확인), 뒤로 가기로 덮개 닫힘, 콘솔 오류 없음. 탭 닫음
- [ ] 커밋 "뽑기·탄생·표본 연출"

### 작업 4: 도감

파일: 새 src/ui/book.ts, src/ui/more.ts (메뉴 "도감"), src/main.ts (import), 시험 src/ui/book.test.ts

인터페이스:
- bookEntries(s: GameState, kind: 'char' | 'coach'): { id: string; grade: Grade; owned: boolean; breakLevel?: number }[] (명단 순서)
- bookHtml(s: GameState, kind, id?: string): string (목록 또는 상세. 화면 register('book') 은 이것을 씀)

- [ ] 시험: 새 게임은 0/24·0/30, charBreak 에 serin 이 있으면 owned·breakLevel / 목록 글에 못 가진 캐릭터의 이름(예 '제네시스')과 기술 이름('최초의 빛')이 없음, '???' 있음 / 상세 #book/serin(가짐)에 '상승 기류'와 기술 설명, #book/u24(못 가짐)에 이름 없음·'합성만' / 코치 상세에 한 마디 대신 맡은 일 글(focusName)
- [ ] 실패 확인 → 구현 → 통과 → Chrome 으로 ?demo=1#book (선수·코치 탭, 상세, 390 폭 가로 넘침 없음, 받은 그림이 _s 뿐)
- [ ] 커밋 "도감"

### 작업 5: 오늘의 픽업

파일: src/core/gacha.ts, src/ui/gacha.ts, 시험 src/core/gacha.test.ts

인터페이스:
- dayNumber(d: Date): number (현지 0시 기준 날 수)
- dailyPickup(kind: 'athlete' | 'coach', day: number): string (id)

- [ ] 시험: 같은 날은 같은 id, 다음 날은 다른 id(후보 2개 이상), 후보 수만큼 지나면 다시 처음, 모든 결과가 등급 4 ~ 6, 코치 후보 5명 / dayNumber 는 같은 날 23:59 와 00:01 이 다르고 같은 날 01:00 과 23:00 이 같음 / pull 이 오늘 픽업 banner 로 성공
- [ ] 실패 확인 → 구현(뽑기 화면 BANNERS 를 오늘 날짜로) → 통과 → 커밋 "오늘의 픽업"

### 작업 6: 가계도

파일: src/core/state.ts (Kin 타입, Athlete.kin?, GeneRecord.kin?), src/core/birth.ts (breed·storeGene 에서 채움), src/core/turn.ts (addSample 노드), src/core/save.ts (kin 확인), src/ui/athlete.ts (가계도 칸), src/style.css, 시험 src/core/birth.test.ts, src/core/save.test.ts, src/ui/format.test.ts 또는 새 src/ui/athlete.test.ts

인터페이스:
- interface Kin { id: string; grade: Grade; characterId?: string; sample?: true; look: Look; parents?: [Kin, Kin] }
- kinOf(a: Athlete): Kin (선수 → 노드, parents 는 a.kin 을 1대만 남겨 붙임), trimKin(k: Kin, depth: number): Kin
- familyTree(a: Athlete): { parents: (Kin | null)[]; grand: (Kin | null)[] } (화면용, 없으면 null)

- [ ] 시험: 은퇴 선수 둘로 합성한 아이 → kin 의 id 가 두 은퇴 선수 id, 손자(그 아이가 은퇴해 다시 합성)의 조부모 4칸이 처음 두 은퇴 선수와 다른 쪽 부모들, 증조부모는 저장 안 됨(깊이 2) / 표본으로 합성 → 그 칸 sample true / 옛 저장(kin 없음)이 그대로 열림, kin 의 look 글자에 '<' 가 있으면 거절, characterId 가 명단에 없으면 거절, 깊이 3 이상이면 거절 / 가계도 html 에 '기록 없음'(옛 선수), 이름 esc
- [ ] 실패 확인 → 구현 → 통과 → Chrome 으로 데모에서 합성 2번 해 손자 선수 상세 가계도(390 폭, 가로 넘침 없음)
- [ ] 커밋 "가계도"

### 작업 7: 기록, 합치기, 배포

파일: README, HISTORY, conversations/{날짜}.md

- [ ] npm test 전체, typecheck, build 통과 → 새 검토자로 브랜치 전체 검토 → 고침 → main 에 합치고 push(이 프로젝트는 묻지 않고 함, 12-21 사용자) → Actions 배포 성공과 사이트에서 새 파일이 열리는지 확인
- [ ] 마지막 답에 사용자가 폰에서 볼 것을 번호 목록(주소·볼 곳·좋은 상태)으로 (12-21 사용자)
