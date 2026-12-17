// 유전자 보관함과 대기 명단 (계획 2 작업 11)
import { CHARACTERS } from '../data/characters';
import { toGene } from '../core/birth';
import { lowBreak, lowBreakCap } from '../core/breakthrough';
import { express } from '../core/genome';
import { UNIQUE_MIN } from '../core/grades';
import { moveToLab, type GameState } from '../core/state';
import { esc, register } from './app';
import { athleteName, gradeColor, gradeName, SPECIES_NAMES } from './format';

register('genes', {
  title: '보관함',
  render(s: GameState) {
    const waiting = s.waiting.map((w) => {
      const targets = s.athletes.filter((a) => a.grade === w.grade && a.grade < UNIQUE_MIN && !a.characterId && a.lowBreak < lowBreakCap(a.grade));
      return `<div class="panel"><div class="row"><a href="#athlete/${esc(w.id)}"><b>${esc(athleteName(w))}</b></a>
        <span class="grade" style="--grade:${gradeColor(w.grade)}">${gradeName(w.grade)}</span></div>
        <p class="sub">${SPECIES_NAMES[express(w.genome).species]}</p>
        <div class="seg"><button data-act="toLab" data-id="${esc(w.id)}">연구소로</button><button data-act="toGene" data-id="${esc(w.id)}">유전자로</button>
        ${targets.map((t) => `<button data-act="break" data-id="${esc(w.id)}" data-target="${esc(t.id)}">${esc(athleteName(t))} 돌파 재료</button>`).join('')}</div></div>`;
    }).join('');
    const genes = s.genes.map((g) => `<div class="line"><span><span class="grade" style="--grade:${gradeColor(g.grade)}">${gradeName(g.grade)}</span>
      ${esc(g.characterId ? CHARACTERS.find((c) => c.id === g.characterId)?.name : g.source === 'sample' ? '표본' : '은퇴 선수')}
      <small>${SPECIES_NAMES[express(g.genome).species]} · 기술 ${g.skills.length}개</small></span><b>${esc(g.usesLeft)}회</b></div>`).join('');
    return `<header class="top"><a class="back" href="#more">← 더보기</a><h1>보관함</h1></header>
      <h2>대기 명단 ${s.waiting.length}명</h2>${waiting || '<p class="empty">비어 있어요</p>'}
      <h2>유전자 ${s.genes.length}개</h2>${genes || '<p class="empty">비어 있어요</p>'}`;
  },
  act(s, act, data) {
    const r = act === 'toLab' ? moveToLab(s, data.id!) : act === 'toGene' ? toGene(s, data.id!) : act === 'break' ? lowBreak(s, data.target!, data.id!) : null;
    if (r && !r.ok) return r.reason;
    if (act === 'break') return '돌파했어요';
  },
});
