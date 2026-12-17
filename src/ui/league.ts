// 리그 순위표 (계획 2b 작업 4)
import { LEAGUE_NAMES } from '../data/races';
import type { GameState } from '../core/state';
import { esc, register } from './app';

register('league', {
  title: '리그',
  render(s: GameState) {
    const name = (k: string) => (k === 'me' ? '내 연구소' : s.rivals.find((l) => l.id === k)?.name ?? k);
    const rows = Object.entries(s.standings).sort((a, b) => b[1] - a[1] || (a[0] === 'me' ? 1 : b[0] === 'me' ? -1 : 0));
    const last = rows.length;
    return `<header class="top"><a class="back" href="#lab">← 연구소</a><h1>${LEAGUE_NAMES[s.league]}</h1>
      <div class="sub">시즌 ${s.season} · ${s.turn}/24턴 · 1위 승격, ${last}위 강등</div></header>
      <table><tr><th style="width:3em">순위</th><th>연구소</th><th style="width:4em">점수</th></tr>
      ${rows.map(([k, v], i) => `<tr style="${k === 'me' ? 'color:var(--accent);font-weight:700' : ''}"><td>${i + 1}${i === 0 && s.league < LEAGUE_NAMES.length - 1 ? ' ▲' : i === last - 1 && s.league > 0 ? ' ▼' : ''}</td><td>${esc(name(k))}</td><td>${esc(v)}</td></tr>`).join('')}
      </table>
      <p class="sub">정규전 1 ~ 7등에 10, 7, 5, 4, 3, 2, 1점. 연구소마다 가장 잘한 2명만 셉니다. 컵 대회는 점수 없음.</p>
      <h2>라이벌 에이스</h2>
      ${s.rivals.map((l) => `<div class="line"><span>${esc(l.ace.aceName)}<small>${esc(l.name)}</small></span></div>`).join('')}`;
  },
});
