# gene_league_261216 규칙

- 규칙·데이터·경기 코드(src/core, src/data, src/race)는 시드 난수(Rng)만 쓴다. Math.random, Date.now 금지 (골든 경기 시험이 바이트 단위로 같아야 함). 시험 src/ui/tokens.test.ts 가 막는다.
- 색·여백·글자 크기·둥근 모서리는 src/tokens.css 의 CSS 변수만 쓴다. 화면 코드(src/ui/*.ts)에 #색을 직접 쓰지 않는다 (예외: 등급 색 format.ts, 아이콘 제 색 icons.ts, 리그 방패 색 hud.ts). 같은 시험이 막는다.
- 화면 함수는 HTML 글만 돌려주고, 버튼 처리는 app.ts 의 data-act 위임 한 곳에서 한다.
- 고친 뒤에는 npx vitest run 전체를 돌려 기존 시험이 모두 통과하는지 보고, 안 쓰게 된 함수·주석을 지운다.
