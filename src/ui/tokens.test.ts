import { expect, test } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

const files = (dir: string) => readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => `${dir}/${f}`);

// 12-22 사용자 규칙: 색은 src/tokens.css 한 곳. 등급 색 표(format.ts), 아이콘 제 색(icons.ts), 리그 방패 색(hud.ts)만 예외
test('화면 코드에 #색을 직접 쓰지 않음', () => {
  const allowed = ['src/ui/format.ts', 'src/ui/icons.ts', 'src/ui/hud.ts'];
  const bad = files('src/ui').filter((f) => !allowed.includes(f.split('\\').join('/')) && /['"`(:\s]#[0-9a-fA-F]{3,8}\b/.test(readFileSync(f, 'utf-8')));
  expect(bad).toEqual([]);
});

test('색·여백·글자 크기 변수는 tokens.css 에', () => {
  const t = readFileSync('src/tokens.css', 'utf-8');
  for (const v of ['--bg', '--panel', '--line', '--text', '--dim', '--gold', '--danger', '--r-card', '--r-btn', '--gap', '--fs-title', '--font-title', '--font-body']) expect(t, v).toContain(`${v}:`);
  expect(readFileSync('src/style.css', 'utf-8')).not.toMatch(/:root\s*{/);
});

// 시뮬레이션은 시드 난수만 (골든 경기 시험이 바이트 단위로 같아야 함)
test('규칙·데이터·경기 코드에 Math.random, Date.now 없음', () => {
  const bad = ['src/core', 'src/data', 'src/race'].flatMap(files).filter((f) => /Math\.random|Date\.now/.test(readFileSync(f, 'utf-8')));
  expect(bad).toEqual([]);
});

// 계획 18 검토: 아이폰 홈 막대(안전 영역)만큼 하단 메뉴가 높아져도 고정 버튼·알림·마지막 줄이 가리지 않게
test('하단 메뉴 위에 붙는 것들은 안전 영역 높이를 더함', () => {
  const css = readFileSync('src/style.css', 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (sel: string) => css.split('}').map((r) => r.trim()).find((r) => r.startsWith(`${sel} {`)) ?? '';
  expect(rule('.turn-actions')).toMatch(/bottom: calc\([^;]*env\(safe-area-inset-bottom\)/);
  expect(rule('.toast')).toMatch(/bottom: calc\([^;]*env\(safe-area-inset-bottom\)/);
  expect(rule('.screen')).toMatch(/padding: [^;]*env\(safe-area-inset-bottom\)/);
  expect(rule('.hud, .money')).toContain('flex-wrap: wrap');
});
