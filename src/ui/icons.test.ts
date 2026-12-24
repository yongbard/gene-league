import { expect, test } from 'vitest';
import { newGame } from '../core/state';
import { FONT_CREDIT } from './credits';
import { moneyBar, navHtml } from './hud';
import { ICON_NAMES, icon } from './icons';

test('아이콘 (12-22 새 단장): 12 x 12칸 도트 SVG(계획 25), 읽기 프로그램은 건너뜀, 색은 글자색', () => {
  expect(ICON_NAMES.length).toBeGreaterThanOrEqual(21);
  for (const n of ICON_NAMES) {
    const h = icon(n);
    expect(h.startsWith('<svg'), n).toBe(true);
    expect(h).toContain('aria-hidden="true"');
    expect(h).toContain('viewBox="0 0 12 12"');
  }
});

test('하단 메뉴 (계획 19): 연구소·훈련·합성·뽑기·보관함, 지금 탭 표시, 빨간 숫자', () => {
  const h = navHtml('turn', { box: 3 });
  expect(h.match(/<svg/g)).toHaveLength(5);
  for (const w of ['연구소', '훈련', '합성', '뽑기', '보관함']) expect(h).toContain(w);
  expect(h).not.toContain('더보기');
  expect(h).toMatch(/href="#turn" class="on"/);
  expect(h).toMatch(/href="#box"[^]*?<em class="dot">3<\/em>/);
  expect(navHtml('lab', { box: 0 })).not.toContain('class="dot"');
});

test('메뉴 화면 (계획 19): 도감·순위·일정·코치·상점·거래소·임무·설정·만든 사람으로 가는 아이콘', async () => {
  const { menuHtml } = await import('./hud');
  const h = menuHtml({ missions: 2 });
  for (const k of ['book', 'league', 'races', 'coaches', 'shop', 'market', 'missions', 'settings', 'credits']) expect(h).toContain(`href="#${k}"`);
  expect(h.match(/<svg/g)!.length).toBeGreaterThanOrEqual(9);
  expect(h).toContain('<em class="dot">2</em>');
});

test('돈 칸: 아이콘과 천 단위 쉼표', () => {
  const s = newGame(1); s.funds = 12345.6; s.gems = 2000; s.coins = 0;
  const h = moneyBar(s);
  expect(h).toContain('12,346');
  expect(h).toContain('2,000');
  expect(h.match(/<svg/g)).toHaveLength(3);
  expect(moneyBar(s, ['gems']).match(/<svg/g)).toHaveLength(1);
});

test('만든 사람: 글꼴 출처', () => {
  for (const w of ['Galmuri', 'OFL']) expect(FONT_CREDIT).toContain(w);
});
