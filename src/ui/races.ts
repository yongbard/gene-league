// 경기 일정: 이번 시즌 14개 (계획 2 작업 10)
import { leagueRaces, LEAGUE_NAMES } from '../data/races';
import type { GameState } from '../core/state';
import { esc, register } from './app';
import { APT_NAMES } from './format';

const DIST: Record<string, string> = { short: '단거리', mile: '마일', middle: '중거리', long: '장거리' };

register('races', {
  title: '경기 일정',
  render: (s: GameState) => `
    <header class="top"><a class="back" href="#more">← 더보기</a><h1>시즌 ${s.season} · ${LEAGUE_NAMES[s.league]} 일정</h1></header>
    ${leagueRaces(s.league).map((r) => `<div class="line" style="${r.turn < s.turn ? 'opacity:.45' : r.turn === s.turn ? 'border-color:var(--accent)' : ''}">
      <span><b>${r.turn}턴</b> ${esc(r.name)}${r.rivalChallenge ? ' <i class="hint">라이벌 도전전</i>' : ''}
      <small>${APT_NAMES[r.event]} · ${DIST[r.distance]}</small></span><b>${r.kind === 'cup' ? '컵' : '정규'}</b></div>`).join('')}`,
});
