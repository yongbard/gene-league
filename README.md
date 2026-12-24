# gene_league_261216 (가칭 유전자 리그)

- JIRA: 없음 (취미)
- 목적: 사람 모습의 선수를 키우고, 은퇴한 선수의 유전자를 합쳐 다음 세대를 만드는 폰 웹 육성 게임. 세 기둥은 뽑기의 짜릿함, 유전 육성, 경기의 짜릿함.

## 현재 상태

- 2026-12-17 설계 문서 초안 docs/2026-12-17-gene-league-design.md (12-17 사용자 확인). 1단계를 계획 5개로 나눔. 계획 1(규칙 엔진: 등급, 유전, 탄생·천장, 뽑기·상점, 돌파, 저장) 구현 완료, 시험 62개 통과(main, 화면 없음, 원격 레포 없음). 계획 2(연구소와 턴) 구현: 시즌 24턴·훈련·코치·기술·경기(숫자 간단판)·라이벌·사건·은퇴 규칙과 폰 메뉴 화면 11개, 시험 126개(브랜치 plan2-lab-turns). 12-17 균형 조정(훈련 x3, 라이벌 60%, 턴 자금 100, 탄생 천장 20 ~ 80)과 리그 5단계·승강(1위 승격·6위 강등)·컵 대회·선수별 대회 목표(계획 2b docs/plans/2026-12-17-plan2b-leagues.md) 넣음. 합성 비용 600(12-17). 자동 플레이 30시즌 우승 89, 탄생 시즌 4 ~ 15번, 기원 천장 25시즌, 28시즌에 1부. main 에 합침. 그림은 도트(LPC), 경기 카메라는 중계(자동)로 정함.
- 2026-12-17 계획 3(경기 시뮬레이션과 3D 중계, docs/plans/2026-12-17-plan3-race.md) 구현. 경기는 0.1초 단위 시뮬레이션(능력은 출전 평균 대비, 작전 4개·막판 스퍼트·선두 다툼·혼잡·막힘·기술·특성·성격). 사용자 결정: 능력 10% 가 너무 유리하지 않게(6명 중 우승 약 35%), 작전·성격 맞춤과 상대 작전 읽기가 이기게, 경기마다 작전을 고름(◎○△), 출전 선수 미리보기. 3D 화면(Babylon.js, 경기 볼 때만 받음): 달리기·수영·비행 코스, LPC 선수 그림, 중계 카메라, 컷인(고유 기술은 띠와 느린 화면), 사진 판정, 실황, 응원 줄, 우승 연출, 결과, 다시 보기. 자동 플레이 30시즌 우승 56, 15시즌에 1부. 검토 반영(재생 겹침, 은퇴 선수 이름 등). 라이벌 연구소 성향(앞에서 끔·적성대로·뒤에서 노림·가운데서 버팀·앞 무리 따름, 사용자 결정): 자동 플레이 우승 59. 시험 189개. main 에 합침.
- 2026-12-17 배포: https://yongbard.github.io/gene-league/ (레포 https://github.com/yongbard/gene-league, main 에 push 하면 GitHub Actions 가 시험·빌드 뒤 Pages 에 올림). 더보기 → 만든 사람 화면(LPC 출처, Babylon.js). 경기 데모는 주소 뒤 ?demo=1#watch
- 2026-12-21 계획 4(그림, docs/plans/2026-12-17-plan4-art.md, 브랜치 plan4-art) 구현: 고유 캐릭터 24명·코치 30명 명단(docs/2026-12-17-roster.md), 고유 캐릭터는 경기에서도 자기 옷·장식. 카드 그림 54장(FLUX.2-klein-4B 후보 4장씩, 사용자가 고르기 전이라 임시 번호), 유니크 이상 29장은 깜빡임·숨쉬기·날개(CSS). 일반 선수는 LPC 카드. 만든 사람 화면에 카드 그림 출처. 시험 208개. 12-21 main 합침·배포
- 2026-12-21 계획 5(docs/plans/2026-12-21-plan5-reveal-book.md): 뽑기·탄생·표본 연출(캡슐 빛 색 예고, 유니크 이상 절반은 보라에서 승급, 10연차 5 x 2, 큰 카드, 건너뛰기), 도감(더보기 → 도감, 못 가진 것은 실루엣·???), 작은 카드 그림(_s 136px, 54장 508KB), 가계도(선수 상세, 부모·조부모), 오늘의 픽업(하루에 한 번, 현지 0시). 시험 227개, 12-21 main 합침·배포
- 2026-12-21 계획 6(docs/plans/2026-12-21-plan6-hurdle.md): 네 번째 종목 장애물. 정규전 달리기 3·수영 3·비행 2·장애물 2, 100m 마다 장애물(넘을 때 속도 조금, 낮은 확률로 걸려 크게), 장애물 넘기 기술·낮은 무게중심 특성, 3D 장애물·뜀·넘어짐, 내 선수 걸림 실황. 고중력 종족이 자기 종목을 가짐. 자동 플레이 30시즌 우승 70. 12-21 main 합침·배포
- 2026-12-21 계획 7(docs/plans/2026-12-21-plan7-mixed.md): 혼합 코스. 시즌 마지막 제네시스 컵(장거리)이 달리기 → 수영 → 비행 3구간, 구간마다 그 종목 적성으로 속도. 3D 트랙 → 물 → 잔디 위 고리 문, 실황 "수영 구간!" "비행 구간!"
- 2026-12-21 계획 8(docs/plans/2026-12-21-plan8-tracks.md): 모든 경기를 트랙에서(물·하늘 없음). 종목 대신 경기장 모양: 직선(기본 종족), 원형(해양), 굽은(날개), 장애물(고중력), 혼합. 원형·굽은은 3D 트랙이 실제로 휘고 커브에서 적성만큼 감속. 저장 호환으로 내부 id 는 run·swim·fly 그대로
- 2026-12-21 ~ 12-22 계획 9 ~ 15(docs/plans/2026-12-21-plan9 ~ plan15): 6명 경기, 경기장 이름(스프린트·원형·코너·허들·복합), 체형 이름, 도감 기술 탭, 신발, 탐험, 거래소, 고유 캐릭터 300명(직접 만든 36명 + src/tools/gen_roster.py 가 만든 264명, 카드 그림은 src/tools/run_batches.ps1 로 묶음마다 자동 생성 후 사람이 고름). 이번 버전은 혼자 하는 판(대전 없음)
- 2026-12-22 계획 18(docs/plans/2026-12-22-plan18-ui1.md): 화면 새 단장 1차. 어두운 무대 + 등급 빛줄기·입자(src/ui/stage.ts), 글꼴 Black Han Sans·Gowun Dodum, 디자인 값 src/tokens.css, 아이콘 src/ui/icons.ts, 연구소·훈련·뽑기와 뽑기 연출. 2차(선수·합성·경기·시즌 끝)는 사용자 확인 뒤
- 2026-12-22 계획 19(docs/plans/2026-12-22-plan19-ui2.md): 스크롤 없는 한 화면, 대표 2명, 카드 뒷면 뽑기, 보관함 탭(#box), 메뉴 화면(#menu), 일일·주간 임무·7일 출석(src/core/daily.ts), 처음 안내, 연출 설정. 픽업 30%
- 2026-12-22 대규모 패치 검토 docs/2026-12-22-big-patch-review.md (사용자 답과 계획 20 ~ 24 순서). 계획 20(docs/plans/2026-12-22-plan20-training-frame.md): 연구소 2칸, 3턴마다 반드시 나가는 경기(정규 6 + 컵 2), 체력이 경기 지구력 게이지에(0 이면 0.7배), 훈련 칸 코치 배치(저장 선택 칸 board), 두 선수 한 화면 훈련·추천대로·막대·승급 연출, 탐험은 시즌이 바뀔 때 자동 한 번, 부상 3 ~ 6턴, 선수 생활 3 ~ 5시즌. 계획 21(경기 예고·출전표·스퍼트 버튼, 저장 선택 칸 raceLive), 22(큰 경기장·낮·노을·밤·속도감), 23(물려줄 것 src/core/legacy.ts·적성 예측표·돌연변이 발견·합성 한 화면), 24(숙적 src/core/nemesis.ts·시즌 결과·명예의 전당 #hall). 다음: 업적·도감 수집 보상·연구소 레벨, 기능 단계적 열림
- 2026-12-24 계획 25(docs/plans/2026-12-24-plan25-pixel-ui.md): 화면 전체를 도트로 다시 입힘. 1 도트 = 2px, 화면 색 22개 + 등급 색 10개, 질감 5가지(철판·배번 천·전광판·트랙·금색 판), 글꼴 갈무리(OFL, src/assets/fonts), 카드 그림 330장을 128칸 32색으로, 경기 화면도 2px 도트에 경사 관중석·구름. 재미를 키우는 방향은 docs/2026-12-24-fun-directions.md (사용자 답 기다림)
- 비교 시험판: https://claude.ai/artifact/QspFwQiuVtguCD6tAs7vGN (버리는 시험, 비공개 아티팩트)

## 지금까지 정한 것 (사용자 결정)

- 세계관: 먼 미래 스포츠 리그. 선수는 연구소에서 유전자를 합쳐 태어남. 종족은 환경에 맞춰 갈라진 인류(고중력, 저중력·날개, 해양).
- 운영: 작은 연구소, 연구소 선수 2명(12-22 사용자: 훈련은 2명, 나머지는 보관함 대기). 라이벌 연구소는 AI.
- 육성: 우마무스메식 턴제 훈련, 코치 카드, 인자 계승, 기술 습득, 적성, 목표 경기, 선택지 사건. 단 선수는 평생 커리어(신인 → 전성기 → 은퇴, 12-22 부터 3~5시즌), 은퇴하면 유전자 보관 + 코치 카드가 됨.
- 선수 등급 10단계: 일반, 고급, 희귀, 영웅, 유니크, 전설, 신화, 초월, 불멸, 기원. 위로 갈수록 거의 안 나옴(기원 기본 0.001%). 유니크부터 고유 기술·고유 외형.
- 뽑기: 게임 안 재화만. 코치 뽑기(코치도 같은 10단계 이름, 뽑기로는 신화까지, 천장 200회). 8~10단계 코치는 그 등급 선수를 은퇴시켜야 얻음.
- 뽑기 추가(12-17): 선수 뽑기도 있음(탄생과 둘 다). 부모 등급 보정은 작게. 뽑기 코치도 미리 만든 캐릭터. 같은 캐릭터(선수·코치)가 또 나오면 0~4돌 돌파, 다 돌파하면 코인 → 상점에서 원하는 캐릭터 구매 + 천장 게이지. 일반~영웅도 돌파(상한 낮게). 세부는 docs/2026-12-17-characters-coaches.md (12-17 확인).
- 유전 표본: 뽑기 아님. 대회 우승 보상, 라이벌 도전전(나중엔 탐험·업적).
- 선수 탄생 = 뽑기 연출(빛 색으로 등급 예고).
- 경기 화면: 입체 트랙 + 납작한 선수 그림(한 방향). 카메라는 중계(자동): 그룹별로 돌아가며, 기술 쓴 선수에게, 유니크 이상 기술·결승 접전은 느린 화면. 뒤에서 보는 시점은 안 씀.
- 그림: 도트(LPC 부품 + 공식 팔레트). 카드·컷인은 정면 전신을 키움. "예뻐야 뽑을 맛" — 더 다듬어야 함.
- 카드 움직임(12-17): 유니크 카드는 부위(날개·옆머리)를 나누고 감은 눈 그림을 더해 코드로 움직임(Live2D 방식), 등급 빛·반짝이도 코드. 세린 시험 사용자 확인.
- AI 도트 시험(12-16): FLUX.2-klein-4B 로 LPC 선수 그림을 참고해 다시 그리면 같은 선수를 지키며 훨씬 예쁨. 경기 선수 = LPC, 카드·컷인 = AI 그림 제안. 사용자 평가(12-17): "B LPC 참고, 정리 전이 제일 예쁨" → 카드는 B 를 Pixel Snapper 없이 512px 그대로. 어느 선수에게·어디서 만들지는 결정 대기. results/2026-12-16-pixel-gen.md
- 캐릭터(12-17): 일반~영웅은 유전으로 LPC 부품이 섞인 모습(정해진 캐릭터 없음). 유니크 이상은 미리 만든 고유 캐릭터(이름·AI 카드 그림·고유 기술·경기용 LPC 모습 고정, 또 나오면 돌파). 부모 유전자가 어떤 유니크가 나올지에 영향. 그림은 개발 때 이 PC 에서 미리 만들어 게임 파일에 넣음(서버 없음, PC 상시 켜기 불가).
- 캐릭터 수: 1단계 24명(유니크 12, 전설 6, 신화 3, 초월·불멸·기원 1씩) → A안 300명(150/80/40/20/8/2) → 이후 B안 500명(250/130/70/30/15/5)으로 업데이트. 시즌마다 30 ~ 50명씩 추가.
- 설계 질문 답(12-17): 기력·하루 제한 없음(한 시즌 24턴 약 20분), 탄생 천장(유니크 이상 확정 → 전설 이상 … 기원까지 한 단계씩), 이미 가진 고유 캐릭터가 또 나오면 돌파만, 카드 그림은 시험 B 그대로, 유전은 자리마다 유전자 2개(우성·열성·보인자·돌연변이, 다 보임). docs/2026-12-17-gene-league-design.md 15번
- 리그(12-17): 루키 → 3부 → 2부 → 1부 → 챔피언스, 시즌 12경기(정규 10 + 컵 2), 1위 승격·6위 강등, 라이벌 세기는 리그에 묶임, 선수마다 이름 있는 대회 목표. 설계 10-3
- 개발 순서: 세 기둥 먼저, 나머지(탐험, 장비, 거래, 승강제, 다른 사람과 겨루기)는 뒤에 일반 수준으로.

## 폴더 구조

```
gene_league_261216/
├── README.md
├── HISTORY.md
├── package.json, tsconfig.json, vite.config.ts   Vite 8 + TypeScript + Vitest (root 는 src)
├── src/index.html, src/main.ts, src/style.css   게임 페이지 (폰 세로 메뉴 화면)
├── src/core/            규칙 엔진 (화면 없음, 파일마다 .test.ts 시험)
│   ├── rng.ts               시드 난수 (상태와 함께 저장)
│   ├── grades.ts            등급 10단계, 탄생·뽑기 확률, 부모 보정
│   ├── genome.ts            유전체, 드러나는 모습(express), 유전(inherit), 예상 확률(predict)
│   ├── state.ts             GameState, 새 게임, 연구소 칸·대기 명단
│   ├── breakthrough.ts      중복 → 돌파 → 코인, 일반 ~ 영웅 돌파
│   ├── birth.ts             합성(탄생), 탄생 천장, 은퇴, 유전자로 바꾸기
│   ├── gacha.ts             선수·코치 뽑기(10연차 확정, 픽업, 천장), 코인 상점
│   ├── save.ts              저장·불러오기·내보내기
│   ├── career.ts            능력 상한, 커리어 단계(신인 ~ 하락기)
│   ├── training.ts          훈련·휴식·체력·컨디션·부상
│   ├── legacy.ts            물려줄 것(은퇴 성적 → 아이)
│   ├── nemesis.ts           숙적 연구소 전적·세기
│   ├── coaching.ts          코치 칸 3, 턴마다 훈련 칸 코치 배치(boardOf), 코치 효과, 친밀도·코치 사건
│   ├── skills.ts            기술 배우기, 힌트, 부모 기술 힌트
│   ├── race.ts              경기 출전 정보(작전·성격·특성·기술·모습), 맞춤 점수, 세기 추정(score), 상금
│   ├── sim.ts               경기 시뮬레이션(0.1초 단위, 재생 기록), 보정값 BALANCE
│   ├── rivals.ts            라이벌 연구소 5곳과 에이스 (리그 능력 합 범위, 기술), 컵 손님(시즌·경기마다 정해짐), 출전 미리보기
│   ├── turn.ts              턴 진행(경기 턴은 모두 출전), 선택지 사건, 리그 점수, 시즌 끝(목표·은퇴·승강·탐험), 대회 목표 고르기
│   └── testGenomes.ts       시험용 유전체
├── src/data/            loci.ts (유전자 자리 28개, 특성 36개 이름), characters.ts (고유 24명: 이름·성격·작전·기술·모습), coaches.ts (뽑기 코치 30명: 이름·모습 규칙), cards.test.ts·roster.test.ts (카드 그림 파일·명단 시험), skills.ts (기술 20 + 고유), raceEffects.ts (기술·특성·성격 경기 효과, 성격·거리와 작전 맞춤), races.ts (리그 5단계 일정, 3턴마다 경기), events.ts (사건 8)
├── src/race/            경기 화면: viewer.ts (덮개·재생·컷인·결과), scene.ts (Babylon.js 코스 3종·선수 판·시점), director.ts (중계 카메라), commentary.ts (실황), playback.ts (보간·빠르기), sprites.ts (LPC 부품 겹치기·다시 칠하기)
├── src/assets/lpc/      경기 선수 그림 39장(2줄만, 장식 6장 포함), meta.json (공식 팔레트·원래 팔레트), credits.json (출처)
├── src/assets/cards/    카드 그림 webp (고유 300 + 코치 30, 128칸 32색, 얼굴 {id}_h 48칸, 유니크 이상은 감은 눈 _blink·날개 내린 장 _flap), meta.json (감은 눈 상자), picks.json (고른 후보 번호)
├── src/assets/ui/       화면 질감·틀·배경 그림 (src/tools/pixel_ui.py 가 만듦)
├── src/assets/fonts/    갈무리 글꼴 3개(글자 줄인 것)와 라이선스
├── src/ui/              화면: pixel.ts (도트 키우기·테두리), app.ts (틀·저장), format.ts (글, 시험), card.ts (카드 그림·LPC 카드·CSS 움직임), reveal.ts (뽑기·탄생·표본 연출), book.ts (도감), lab, athlete, turn, races, league, synth, genes(보관함), gacha, shop, coaches, settings, menu, missions, hall(명예의 전당), credits (만든 사람)
├── .github/workflows/pages.yml   main push → 시험·빌드 → GitHub Pages
├── src/tools/           sim.test.ts (SIM=1 자동 플레이), tune.test.ts (TUNE= 경기 보정 찾기 → logs/tune.txt), shot.mjs (폰 크기 스크린숏, logs/shots/, 헤드리스라 경기 3D 화면은 안 찍힘), lpc_pack.py (경기 그림 묶기), roster.ts·roster.test.ts (ROSTER=1 카드 재료 → data/cards/roster.json), card_refs.py (참고 그림), gen_cards.py (카드 후보·비교표), finish_cards.py (감은 눈·날개 조각 만들기, 512 크기 옛 형식), pixel_cards.py (카드를 128칸 도트로), pixel_ui.py (화면 질감·틀), shots.mjs (여러 화면을 한 장에), live_shot.mjs (실제 시간으로 누르며 찍기, 3D 경기도 찍힘)
├── src/spike_look/      선수 그림 비교 시험판
│   ├── look.template.html   시험판 원본 (Babylon.js 3D 트랙, 도트/벡터 선수)
│   ├── build.py             LPC 그림을 data: 주소로 넣고 출처를 채워 look-compare.html 을 만듦
│   └── look-compare.html    게시한 결과 페이지
├── src/pixel_test/      AI 도트 생성 시험 (make_refs.py 기준 그림, gen_klein.py 생성, compare.py 정리·비교표)
├── models/hf/           FLUX.2-klein-4B 등 모델 (HF_HOME, 약 16.7GB)
├── results/             2026-12-16-pixel-gen.md (AI 도트 시험 결과), pixel_test/ (그림들), cards/ (참고 그림 refs/, 후보 cand/, 비교표 sheet_1 ~ 5.png, finish_sheet.png)
├── logs/                실행 로그
├── data/spike_assets/   LPC 달리기 그림 33장(lpc/), 공식 팔레트(lpc_palettes/), 출처 목록(lpc_credits.csv), 파일 목록(lpc_tree.txt)
├── docs/                2026-12-17-gene-league-design.md (설계 문서, 12-17 확인), 2026-12-17-characters-coaches.md (선수·코치 정리), plans/ (구현 계획)
├── conversations/       대화 기록
├── archive/cards_512/    예전 512 크기 카드 그림 (git 에 안 올라감)
└── archive/spike_unused/  안 쓰게 된 재료 (출처 기록 없는 LPC 눈 그림, rgsdev 벡터 팩)
```

## 실행

게임 (Node.js):

```
npm install
npm test             시험
npm run typecheck
npm run dev          개발 서버
npm run build && npx vite preview    빌드 확인 (주소 뒤 ?demo=1 이면 시험용 상태, 저장 안 함)
SIM=1 npx vitest run src/tools/sim.test.ts    30시즌 자동 플레이 → logs/sim-{날짜}.txt
node src/tools/shot.mjs lab turn synth    preview 가 떠 있을 때 폰 크기 스크린숏
node src/tools/shots.mjs 390x844 이름 "?demo=1#lab" "?demo=1#turn"    여러 화면을 한 장에
node src/tools/live_shot.mjs 이름 "?demo=1&turn=3&go=1#turn" 390x844 3000 "6000:.rv-spurt button"    실제 시간으로 누르며 찍기
TUNE='[{"b":{"speedExp":0.07}}]' npx vitest run src/tools/tune.test.ts    경기 보정 지표 → logs/tune.txt
```

경기 화면 확인: preview 주소 뒤 ?demo=1#watch (달리기·수영·비행 경기를 바로 재생)

경기 선수 그림 다시 묶기 (conda env pixelgen, Pillow):

```
PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/lpc_pack.py
```

그림 비교 시험판:

```
PYTHONUTF8=1 C:\Users\USER\anaconda3\python.exe src/spike_look/build.py
```

(conda base 의 python, Pillow 필요. 결과 src/spike_look/look-compare.html 을 아티팩트로 게시)

카드 그림 만들기 (conda env pixelgen, 로컬 GPU, 하나씩 BelowNormal):

```
ROSTER=1 npx vitest run src/tools/roster.test.ts    명단 → data/cards/roster.json
PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/card_refs.py    참고 그림
HF_HOME=models/hf HF_HUB_OFFLINE=1 PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/gen_cards.py    후보 4장씩(이미 있으면 건너뜀) + 비교표
(사용자가 고른 번호 → src/assets/cards/picks.json)
HF_HOME=models/hf HF_HUB_OFFLINE=1 PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/tools/finish_cards.py    감은 눈·날개 (512 옛 형식을 src/assets/cards 에 쓰므로, 새 캐릭터를 더할 때는 저장 위치부터 고쳐야 함)
PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\audio_1\python.exe src/tools/pixel_cards.py    128칸 도트로 (약 1분)
PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\audio_1\python.exe src/tools/pixel_ui.py    화면 질감·틀
```

AI 도트 시험 (conda env pixelgen, 로컬 GPU):

```
HF_HOME=models/hf PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/pixel_test/gen_klein.py
PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\pixelgen\python.exe src/pixel_test/compare.py
```

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\gene_league_261216
- 서버: 없음
- 원격 레포: https://github.com/yongbard/gene-league (공개), 배포 https://yongbard.github.io/gene-league/
