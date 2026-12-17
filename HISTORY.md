# HISTORY

## 2026-12-16 16:00 선수 그림 비교 시험판

- 한 일: 설계 대화(무엇을 만들지) 뒤, 선수 그림 방식 두 가지를 비교하는 버리는 시험판을 만들어 Claude 아티팩트로 게시.
  - 가. LPC 도트: Universal LPC Spritesheet Character Generator 의 달리기(run) 그림에서 오른쪽 줄만 잘라 색을 입혀 겹침. 초상화는 머리를 키워 씀.
  - 나. 벡터: 몸은 코드로 그리고(뼈대 각도로 달리기), 초상화 얼굴은 DiceBear Lorelei(CC0)에 날개·지느러미를 덧그림.
  - 경기장: Babylon.js 9.40.0, 비스듬한 카메라가 선두를 따라감, 선수 6명, 기술 컷인.
- 데이터: LPC 그림 19장 data/spike_assets/lpc/ (GitHub raw 에서 받음), 출처 data/spike_assets/lpc_credits.csv. LPC 사람 눈 그림은 출처 기록이 없어 빼고 얼굴(neutral) 그림으로 바꿈.
- 뺀 것: rgsdev CC0 벡터 팩은 팔다리 없는 작은 캐릭터라 사람 모습과 맞지 않아 안 씀 (archive/spike_unused/rgs_zip).
- 결과: https://claude.ai/artifact/QspFwQiuVtguCD6tAs7vGN , src/spike_look/look-compare.html
- 링크 모음(links_hub_261216)에 추가, push 80a05f0.

## 2026-12-16 16:30 비교 시험판에 시점 전환 추가

- 한 일: 시점 버튼 5개(비스듬히, 가까이, 옆에서, 위에서, 뒤에서)와 시점별 한 줄 설명 추가. 위에서 보기는 선수 그림이 카메라를 완전히 향하게(BILLBOARDMODE_ALL), 나머지는 세로로 선 채 향하게(BILLBOARDMODE_Y). 시점을 바꾸면 카메라가 바로 그 자리로 감.
- 결과: 같은 주소 https://claude.ai/artifact/QspFwQiuVtguCD6tAs7vGN 에 다시 게시. src/spike_look/look-compare.html

## 2026-12-16 16:50 옆+위 시점, 중계(자동) 추가

- 한 일: 뒤에서 보기는 납작한 그림이 옆으로 걷는 것처럼 보여 어색하다는 의견에 따라 시점 2개 추가.
  - 옆+위: 순수 옆에서 높이 올라가 내려다봄, 선수 그림은 카메라를 완전히 향함(BILLBOARDMODE_ALL).
  - 중계(자동): 선두 진행률로 시점을 고름. 0~12% 위에서, 12~85% 옆+위, 85% 이후 옆에서, 컷인 중 가까이. 카메라 위치·바라보는 점 모두 부드럽게 옮겨 감.
- 결과: 같은 주소 https://claude.ai/artifact/QspFwQiuVtguCD6tAs7vGN (3판)

## 2026-12-16 17:05 카메라가 무리 전체를 담게

- 한 일: 선두가 화면 밖으로 나가는 문제 수정. 카메라 중심을 선두~꼴찌 가운데로, 무리가 벌어지면 (벌어진 폭/2 + 2.5) 이 화면 반폭에 들어오게 최대 3배까지 물러남. 시야를 가로 기준 고정(FOVMODE_HORIZONTAL_FIXED, 1.0 rad)으로 바꿔 폰 세로 화면에서 좌우가 좁아지지 않게 함. 가까이 보기만 선두를 따라감.
- 결과: 같은 주소 https://claude.ai/artifact/QspFwQiuVtguCD6tAs7vGN (4판)

## 2026-12-16 17:40 도트 다듬기, 그룹 중계, 기술 카메라, 느린 화면

- 사용자 결정: 그림은 가(도트, LPC), 경기 카메라는 중계(자동). 도트는 "예뻐야 뽑을 맛" → 다듬기.
- 한 일:
  - 도트 색: 밝기 곱하기 대신 LPC 공식 팔레트(6단 명암, ulpc body·hair·cloth)로 정확히 바꿔 칠함. 그림마다 원래 팔레트는 build.py 가 색 맞추기로 자동 판별.
  - 부품 추가: 머리 10가지(pixie, spiked, messy1, curly_short, pigtails, long_messy, idol, bangs, afro, swoop), 운동화(shoes/basic), 민소매(sleeveless1). 날개 색 6가지.
  - 카드·컷인: 머리 잘라 키우기 대신 앞을 보고 달리는 전신(달리기 2번째 줄)을 정수 배로 키움 + 등급 색 배경 + 유니크 이상 도트 반짝이.
  - 중계 감독: 간격 2.2m 로 그룹 나눔. 출발 위에서 → 선두 그룹 5초 / 중위권·후미 2.5초씩 돌아감 → 기술 쓴 선수에게 1.4초 → 결승 직전 선두 그룹 낮은 옆. 장면이 바뀌면 바로 자름. 화면 왼쪽 위에 장면 이름.
  - 느린 화면(0.3배): 유니크 이상 기술 1.3초, 결승 접전(선두 둘 0.6m 안, 결승 4m 전).
  - 판마다 컨디션(0.9 ~ 1.08배)을 줘서 그룹이 갈리게.
- 시험: 헤드리스 Chrome 으로 출발 장면·카드 확인, 중계 감독은 Node 로 따로 돌려 장면 순서 확인.
- 데이터: data/spike_assets/lpc/ 33장, data/spike_assets/lpc_palettes/ (ulpc·lpcr 팔레트, PALETTE_RECOLOR_GUIDE.md)
- 결과: 같은 주소 https://claude.ai/artifact/QspFwQiuVtguCD6tAs7vGN (5판)

## 2026-12-16 18:10 AI 도트 생성 조사·시험

- 한 일: 요즘 도트 생성 기술 조사(PixelLab, Retro Diffusion, Gemini, 공개 LoRA, 정리 도구) 후 무료로 바로 되는 FLUX.2-klein-4B 를 로컬 GPU 로 시험. T1 글만 / T2 LPC 선수 그림 참고. Pixel Snapper 로 진짜 도트 정리.
- 데이터: 기준 LPC 선수 6장 results/pixel_test/refs/, 생성 12장 results/pixel_test/klein/, 정리 12장 results/pixel_test/snapped/
- 모델·설정: black-forest-labs/FLUX.2-klein-4B (Apache 2.0), 4단계, guidance 1.0, 512px, seed 7, 자홍 바탕. conda env pixelgen (torch 2.11 cu128, diffusers 0.44.0.dev0), RTX 5070 Ti 12GB, cpu offload. 모델은 models/hf (16.7GB).
- 문제: Limbicnation/pixel-art-lora 를 붙이면 화면이 검게 깨짐(세기 0.25 이상) → 뺌. 증거 results/pixel_test/klein_debug/. 흰 바탕 지우기가 흰 날개를 지워서 자홍 바탕으로 바꿈.
- 결과: T2 가 같은 선수를 유지하며 가장 예쁨(정면), 옆 달리기 자세는 못 지킴. 한 장 7 ~ 16초. 결론은 경기 선수 = LPC, 카드·컷인 = AI(T2). results/2026-12-16-pixel-gen.md, results/pixel_test/compare.png. 시험판 6판에 "AI 도트 시험" 칸 추가.

## 2026-12-17 AI 카드 그림 방식 결정

- 사용자 결정: AI 도트 시험 중 "B LPC 참고, 정리 전"(T2 512px 원본)이 가장 예쁨 → 카드·컷인 그림 방식으로 채택. Pixel Snapper 정리 단계는 카드에는 안 씀.
- 남은 결정: AI 그림을 어느 선수에게(유니크 이상만 / 전부), 어디서 만들지(호스팅 API + 서버 함수 등).

## 2026-12-17 캐릭터 방식·수 결정

- 사용자 결정: 모바일 RPG 처럼 미리 만든 캐릭터. 제안 2번(일반~영웅 = 유전 LPC 모습, 유니크 이상 = 미리 만든 고유 캐릭터)으로 진행. PC 를 상시 켤 수 없음 → 그림은 개발 때 미리 만들어 배포 파일에 넣음.
- 수: 1단계 24명 → A안 300명 → 이후 B안 500명으로 업데이트.

## 2026-12-17 09:25 유니크 캐릭터 시험

- 한 일: 미리 만드는 고유 캐릭터 3명(도르간 유니크·고중력, 세린 유니크·저중력, 니엘 전설·날개+해양 혼혈)을 LPC 부품 + 장식으로 경기 모습을 정하고, 그 LPC 정면을 참고로 FLUX.2-klein-4B 카드 그림 후보 4장씩(seed 1 ~ 4).
- 데이터: LPC 장식 6종 추가 data/spike_assets/lpc/acc_*.png (bandana, tiara, horns_short bg·fg, shades, scarf), 출처 확인됨.
- 결과: 같은 캐릭터를 4번 그려도 거의 같게 나옴(얼굴·옷·장식 유지), 등급 효과(유니크 금빛 반짝이, 전설 불꽃)도 들어감. 한 장 약 8 ~ 10초. 바탕은 HSV 색조로 자홍만 지움(빛 테두리에 분홍기 조금 남음). results/pixel_test/uniques.png, results/pixel_test/uniques/. 시험판 7판에 "유니크 캐릭터 시험" 칸 추가.
- 실수: 수정 스크립트가 실패한 뒤에도 명령이 이어져 모델을 기본 캐시로 다시 받기 시작함 → 멈추고 받던 260MB 지움. gen_uniques.py 에 --sheet(모델 없이 비교표만) 추가.
- 코드: src/pixel_test/gen_uniques.py, make_refs.py 에 장식 칸·혼혈(mix) 추가.

## 2026-12-17 09:45 유니크 카드 그림 다시 (선명하게)

- 사용자 의견: 유니크 시험 그림이 지난 B 보다 별로, B 가 가장 선명.
- 원인: 글에 등급 효과(금빛 빛무리·반짝이·불꽃)·"카드용·영웅 자세"를 넣어 그림이 흐려짐 + 비교표를 부드럽게 줄임(LANCZOS).
- 한 일: 글을 지난 B 와 똑같이(효과 빼고), 비교표는 512 → 256 픽셀 그대로 줄임. 등급 효과는 그림에 굽지 않고 게임 화면에서 코드로 뒤에 깔기로.
- 결과: B 처럼 선명한 2 ~ 3등신. results/pixel_test/uniques.png (첫 시도는 results/pixel_test/uniques_v1/). 시험판 8판.

## 2026-12-17 10:30 카드 움직임 시험 (세린, Live2D 방식)

- 한 일: 세린 카드(results/pixel_test/uniques/serin_card1.png)를 SAM 2.1 (facebook/sam2.1-hiera-large, Apache 2.0, 점 지정)로 왼·오른 날개, 옆머리로 나누고, FLUX.2-klein 으로 같은 그림의 감은 눈을 만들어 눈 주변만 잘라 깜빡임 조각으로 씀. 시험판에서 코드로 움직임: 날개 어깨 축 ±5도 퍼덕임, 숨쉬기(발 기준 세로 1.2%), 옆머리 아래로 갈수록 흔들림(최대 3.5px), 3.2초마다 깜빡임, 유니크 금빛 맥박 + 반짝이. 켜기/끄기 버튼.
- 모델: SAM 3 은 승인제(facebook/sam3 403)라 못 씀 → SAM 2.1 + 점. 자동화 때 SAM 3 승인 받으면 글("wings", "hair")로 나누기 가능.
- 문제와 수정: 첫 머리카락 점이 셔츠·얼굴을 잡음 → 점 다시 찍음. 날개 축이 날개 아래 끝에 잡힘 → 날개 위 45% 에서 몸 쪽 끝으로. 머리카락 영역에 목도리·티아라가 섞임 → 얼굴 양옆·200px 아래만 흔듦. torchvision 설치(pixelgen, 0.26.0+cu128).
- 결과: results/pixel_test/anim_serin/ (레이어 webp·meta.json·parts_check.png·closed_full.png), src/pixel_test/anim_serin.py. 시험판 9판 "카드 움직임 시험".

## 2026-12-17 10:50 카드 움직임: 날개 테두리 고침

- 사용자 의견: "다 좋은데 날개 테두리가 보임".
- 원인: SAM 마스크가 날개 가장자리 선을 조금 빠뜨려 그 선이 몸 레이어에 남음(날개가 움직이면 제자리에 남아 보임) + 바깥 1픽셀이 자홍과 섞여 분홍 테두리.
- 한 일: 날개 마스크를 4픽셀 넓혀 선까지 날개에 붙임(머리카락 제외), 그림 바깥 1픽셀 깎음. anim_serin.py 의 grow().
- 결과: 몸 레이어에 날개 선 안 남음. 시험판 10판.

## 2026-12-17 선수·코치 정리

- 한 일: 대화에서 정한 선수(탄생 확률, 등급, 생김새, 고유 캐릭터 수, 일생)와 코치(종류, 구성, 뽑기 확률, 돌파, 천장, 은퇴 코치), 아직 정하지 않은 것 7가지를 한 문서로 정리
- 데이터: 대화 기록, LPC 팔레트 수(몸 22, 머리 26, 옷 24, 눈 8), LPC 머리 모양 87가지(data/spike_assets/lpc_tree.txt)
- 결과: docs/2026-12-17-characters-coaches.md

## 2026-12-17 선수·코치 정리 고침 (선수 뽑기, 돌파, 코인)

- 한 일: 사용자 결정(선수 뽑기 추가, 부모 보정 작게, 뽑기 코치 캐릭터, 중복 돌파 + 코인·천장 게이지)을 정리 문서와 README 에 반영, 세부는 제안으로 표시
- 결과: docs/2026-12-17-characters-coaches.md (1, 3-1, 3-2, 3-4, 3-7 새로, 4-1, 4-4, 6)

## 2026-12-17 일반~영웅 돌파 추가

- 한 일: 정리 문서 제안 확정 표시, 일반~영웅 돌파(상한 낮게) 반영
- 결과: docs/2026-12-17-characters-coaches.md 3-7, 6

## 2026-12-17 설계 문서 초안

- 한 일: 설계 대화 전체(세 기둥, 세계관, 선수·코치, 돌파, 표본, 특성·작전, 경기, 그림 제작, 기술, 단계)를 설계 문서로 씀. 다른 에이전트(만드는 사람 입장)에게 빈 곳 검토를 맡김
- 결과: docs/2026-12-17-gene-league-design.md

## 2026-12-17 설계 문서 검토 반영

- 한 일: 다른 에이전트(만드는 사람 입장) 검토 질문 4개를 사용자에게 묻고 답(1가 2나 3나 4다)과 작은 판단들을 설계 문서·선수 코치 정리에 반영
- 결과: docs/2026-12-17-gene-league-design.md (6-1, 6-2, 6-3, 6-5, 8, 15), docs/2026-12-17-characters-coaches.md (3-7, 6)

## 2026-12-17 유전 방식 추가

- 한 일: 사용자 요청으로 멘델식 유전(자리마다 유전자 2개, 우성·열성·보인자, 합산형 적성·잠재력, 돌연변이, 숨은 유전자 다 보임)을 설계 문서에 추가. 6-5 유전 방식 새로, 일생은 6-6 으로
- 결과: docs/2026-12-17-gene-league-design.md

## 2026-12-17 1단계 계획 1 (규칙 엔진)

- 한 일: 설계 문서 확인 뒤 1단계를 계획 5개(규칙 엔진, 연구소와 턴, 경기, 그림, 합치기·배포)로 나누고 계획 1 작성. 작업 8개(뼈대·난수, 등급, 유전자 자리·발현, 유전·예측, 데이터·상태·돌파, 탄생·천장·은퇴, 뽑기·상점, 저장). 구성은 fantasy_defense_261216 과 같은 Vite 8 + TypeScript + Vitest
- 시작값 숫자(부모 보정 식, 탄생 천장 40/80/120/160/200/250, 비용, 코인, 상점 가격, 유전자 자리 28개)를 계획에 고정
- 결과: docs/plans/2026-12-17-plan1-core-rules.md

## 2026-12-17 계획 1 규칙 엔진 구현

- 한 일: docs/plans/2026-12-17-plan1-core-rules.md 작업 8개를 시험 먼저 방식으로 구현. git 레포 시작(main 에 빈 시작 커밋, 작업은 브랜치 plan1-core-rules)
  - 등급 확률과 부모 보정, 유전자 자리 28개와 드러나는 모습, 유전과 예상 확률, 고유 24명·코치 30명 자리 데이터, 돌파·코인, 탄생과 탄생 천장, 은퇴, 선수·코치 뽑기와 상점, 저장
- 설정: Vite 8, TypeScript, Vitest (maxWorkers 10)
- 결과: src/core/*.ts, src/data/*.ts, 시험 58개 통과, npm run build 통과
- 계획과 다르게 정한 것(작은 것)은 HISTORY 대신 대화 기록과 마지막 보고에 정리

## 2026-12-17 1단계 계획 2 (연구소와 턴)

- 한 일: 계획 2 작성. 작업 11개(선수 성장 상태, 훈련·휴식, 코치 칸·친밀도, 기술·힌트, 대회 일정과 경기 간단판, 라이벌 연구소, 턴·사건·시즌, 자동 플레이 확인, 화면 3묶음). 훈련·커리어·상금·목표 등 시작값 숫자를 계획에 고정
- 결과: docs/plans/2026-12-17-plan2-lab-turns.md
