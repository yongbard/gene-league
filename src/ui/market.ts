// 거래소 (계획 12): 라이벌 연구소 유전자 사기(턴마다 바뀜), 유전자·대기 선수 팔기(두 번 눌러 확인)
import { CHARACTERS } from '../data/characters';
import { express, type Genome } from '../core/genome';
import { APT_MULT } from '../core/race';
import type { GameState } from '../core/state';
import { buyOffer, geneSellPrice, marketOffers, sellGene, sellWaiting, waitingSellPrice } from '../core/trade';
import { esc, register } from './app';
import { APT_NAMES, athleteName, gradeColor, gradeName, SPECIES_NAMES } from './format';

let confirmSell = '';

// 체형과 가장 좋은 트랙 적성 (예: 파워형 · 허들 A)
export function geneSummary(g: Genome): string {
  const p = express(g);
  const best = (['run', 'swim', 'fly', 'hurdle'] as const).reduce((b, k) => (APT_MULT[p.aptitude[k]] > APT_MULT[p.aptitude[b]] ? k : b), 'run' as 'run' | 'swim' | 'fly' | 'hurdle');
  return `${SPECIES_NAMES[p.species]} · ${APT_NAMES[best]} ${p.aptitude[best]}`;
}
const grade = (g: number) => `<span class="grade" style="--grade:${gradeColor(g as never)}">${gradeName(g as never)}</span>`;
const sellBtn = (act: string, id: string, price: number) =>
  `<button class="btn-sub" data-act="${act}" data-id="${esc(id)}">${confirmSellText(id)}<small>자금 +${price}</small></button>`;
const confirmSellText = (id: string) => (confirmSell === id ? '정말 팔까요? 한 번 더' : '팔기');

export function marketHtml(s: GameState, confirm = confirmSell): string {
  confirmSell = confirm;
  const offers = marketOffers(s).map((o) => `<button class="line" data-act="buyOffer" data-id="${esc(o.id)}" ${s.funds < o.price ? 'disabled' : ''}>
    <span>${grade(o.grade)} ${esc(o.lab)} 유전자<small>${geneSummary(o.genome)} · 1회</small></span><b>${o.price}</b></button>`).join('');
  const genes = s.genes.map((g) => `<div class="line"><span>${grade(g.grade)} ${esc(g.characterId ? CHARACTERS.find((c) => c.id === g.characterId)?.name : g.source === 'sample' ? '표본' : '은퇴 선수')}
    <small>${geneSummary(g.genome)} · ${esc(g.usesLeft)}회</small></span>${sellBtn('sellGene', g.id, geneSellPrice(g))}</div>`).join('');
  const waiting = s.waiting.map((w) => `<div class="line"><span>${grade(w.grade)} ${esc(athleteName(w))}<small>${geneSummary(w.genome)}</small></span>${w.characterId ? '<small>고유 캐릭터는 못 팖</small>' : sellBtn('sellWaiting', w.id, waitingSellPrice(w))}</div>`).join('');
  return `<header class="top"><a class="back" href="#menu">← 메뉴</a><h1>거래소</h1><div class="money"><span>자금 ${Math.round(s.funds)}</span></div></header>
    <h2>라이벌 연구소 유전자</h2><p class="sub">턴마다 바뀌어요. 산 유전자는 보관함에 1회짜리로 들어가요.</p>${offers || `<p class="empty">${s.rivals.length ? '이번 턴은 다 팔렸어요' : '제안이 없어요'}</p>`}
    <h2>유전자 팔기</h2>${genes || '<p class="empty">비어 있어요</p>'}
    <h2>대기 선수 팔기</h2>${waiting || '<p class="empty">비어 있어요</p>'}`;
}

register('market', {
  title: '거래소',
  render: (s) => marketHtml(s),
  act(s, act, data) {
    const id = data.id!;
    if (act === 'buyOffer') { confirmSell = ''; const r = buyOffer(s, id); return r.ok ? '샀어요. 보관함에 들어갔어요' : r.reason; }
    if (act !== 'sellGene' && act !== 'sellWaiting') return;
    if (confirmSell !== id) { confirmSell = id; return; }
    confirmSell = '';
    const r = act === 'sellGene' ? sellGene(s, id) : sellWaiting(s, id);
    return r.ok ? `팔았어요 (자금 +${r.value})` : r.reason;
  },
});
