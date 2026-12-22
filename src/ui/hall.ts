// 명예의 전당 (계획 24): 은퇴한 선수 기록, 우승 많은 순
import { CHARACTERS } from '../data/characters';
import { LEGACY_NAMES } from '../core/legacy';
import type { GameState, HallEntry } from '../core/state';
import { esc, register } from './app';
import { cardHtml } from './card';
import { genericName, gradeColor, gradeName } from './format';

const hallName = (h: HallEntry) => (h.characterId ? CHARACTERS.find((c) => c.id === h.characterId)?.name ?? '' : genericName(h.id));

export function hallHtml(s: GameState): string {
  const list = s.hall ?? [];
  return `<header class="top"><a class="back" href="#menu">← 메뉴</a><h1>명예의 전당</h1></header>
    ${list.length ? `<div class="hall">${list.map((h, i) => `<div class="hall-row" style="--grade:${gradeColor(h.grade)}"><b class="hall-rank t">${i + 1}</b>
      ${cardHtml({ grade: h.grade, characterId: h.characterId, look: h.look, name: hallName(h) }, 'small')}
      <div><b>${esc(hallName(h))}</b> <span class="grade" style="--grade:${gradeColor(h.grade)}">${gradeName(h.grade)}</span>
        <small>우승 ${h.wins} · 경기 ${h.races} · ${h.seasons}시즌 뛰고 시즌 ${h.season}에 은퇴${h.legacy?.length ? ` · 남긴 것 ${h.legacy.map((k) => LEGACY_NAMES[k]).join(', ')}` : ''}</small></div></div>`).join('')}</div>`
    : '<p class="empty">아직 은퇴한 선수가 없어요. 경기에 나간 선수가 은퇴하면 여기 남아요.</p>'}`;
}

register('hall', { title: '명예의 전당', render: hallHtml });
