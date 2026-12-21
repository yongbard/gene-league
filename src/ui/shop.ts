// 코인 상점: 신화까지 고유 캐릭터·코치 (계획 2 작업 11)
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { MAX_BREAK } from '../core/breakthrough';
import { buy, SHOP_PRICE } from '../core/gacha';
import { GACHA_MAX } from '../core/grades';
import type { GameState } from '../core/state';
import { esc, register } from './app';
import { defCard } from './card';
import { focusName, gradeColor, gradeName } from './format';

register('shop', {
  title: '상점',
  render(s: GameState) {
    const item = (kind: 'char' | 'coach', d: { id: string; name: string; grade: number }, sub: string) => {
      const lv = (kind === 'char' ? s.charBreak : s.coachBreak)[d.id];
      const price = SHOP_PRICE[d.grade];
      return `<button class="line" data-act="buy" data-kind="${kind}" data-id="${esc(d.id)}" ${lv === MAX_BREAK || s.coins < price ? 'disabled' : ''}>
        ${defCard(d.id, 'small')}<span style="flex:1"><span class="grade" style="--grade:${gradeColor(d.grade as never)}">${gradeName(d.grade as never)}</span> ${esc(d.name)}
        <small>${sub} · ${lv === undefined ? '없음' : `${esc(lv)}돌`}</small></span><b>${price}</b></button>`;
    };
    return `<header class="top"><a class="back" href="#more">← 더보기</a><h1>코인 상점</h1><div class="money"><span>코인 ${s.coins}</span></div></header>
      <p class="sub">다 돌파한 캐릭터가 또 나오면 코인이 생겨요. 초월 이상은 합성으로만 얻어요.</p>
      <h2>선수</h2>${CHARACTERS.filter((c) => c.grade <= GACHA_MAX).sort((a, b) => a.grade - b.grade).map((c) => item('char', c, '고유 캐릭터')).join('')}
      <h2>코치</h2>${COACHES.map((c) => item('coach', c, focusName(c.focus))).join('')}`;
  },
  act(s, act, data) {
    if (act !== 'buy') return;
    const r = buy(s, data.kind as 'char' | 'coach', data.id!);
    if (!r.ok) return r.reason;
    return r.value === 'new' ? '새로 얻었어요' : r.value === 'break' ? '돌파했어요' : '코인으로 바뀌었어요';
  },
});
