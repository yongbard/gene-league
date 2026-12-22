// 합성: 유전자 둘 고르기 → 예상 확률 → 탄생 결과 (계획 2 작업 11, 연출은 계획 5)
import { CHARACTERS } from '../data/characters';
import { PERSONALITY_NAMES, TRAIT_NAMES } from '../data/loci';
import { BIRTH_COST, breed, type BirthOutcome } from '../core/birth';
import { express, predict } from '../core/genome';
import type { GameState, GeneRecord } from '../core/state';
import { esc, register } from './app';
import { today } from './missions';
import { record } from '../core/daily';
import { athleteCard, defCard } from './card';
import { birthReveal, reveal } from './reveal';
import { gradeColor, gradeName, pityText, SPECIES_NAMES } from './format';

let sel: string[] = [];

// 보관함에서 "합성에 쓰기" (계획 19): 그 유전자를 골라 둔 채로 합성 화면
export const preselect = (id: string): void => { sel = [...sel.filter((x) => x !== id), id].slice(-2); result = null; };
let result: BirthOutcome | null = null;

const pct = (p: number) => `${Math.round(p * 1000) / 10}%`;

function geneLine(g: GeneRecord, on: boolean): string {
  const p = express(g.genome);
  const who = g.characterId ? CHARACTERS.find((c) => c.id === g.characterId)?.name ?? '' : g.source === 'sample' ? '표본' : '은퇴 선수';
  return `<button class="line" data-act="sel" data-id="${esc(g.id)}" style="${on ? 'border-color:var(--accent)' : ''}">
    <span><span class="grade" style="--grade:${gradeColor(g.grade)}">${gradeName(g.grade)}</span> ${esc(who)}
    <small>${SPECIES_NAMES[p.species]} · ${PERSONALITY_NAMES[p.personality]} · ${p.traits.map((t) => TRAIT_NAMES[t]).join(', ') || '특성 없음'}</small></span>
    <b>${esc(g.usesLeft)}회</b></button>`;
}

function predictionView(s: GameState): string {
  const [m, d] = sel.map((id) => s.genes.find((g) => g.id === id)!);
  const p = predict(m.genome, d.genome);
  const species = Object.entries(p.species).filter(([, v]) => v > 0).map(([k, v]) => `${SPECIES_NAMES[k as keyof typeof SPECIES_NAMES]} ${pct(v)}`).join(' · ');
  const pers = Object.entries(p.personality).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${PERSONALITY_NAMES[k]} ${pct(v)}`).join(' · ');
  const traits = Object.entries(p.traits).sort((a, b) => b[1].shown - a[1].shown || b[1].carried - a[1].carried)
    .map(([k, v]) => `<tr><td>${TRAIT_NAMES[k]}</td><td>${pct(v.shown)}</td><td>${pct(v.carried)}</td></tr>`).join('');
  return `<div class="panel"><b>예상</b>
    <p class="sub">체형: ${species}</p><p class="sub">성격: ${pers}</p>
    ${traits ? `<table><tr><th>특성</th><th>드러남</th><th>지니기만</th></tr>${traits}</table>` : ''}
    <p class="sub">돌연변이는 따로(유전자 하나마다 0.5%). ${pityText(s).birth}</p></div>`;
}

function resultView(s: GameState, r: BirthOutcome): string {
  const ch = r.character ? CHARACTERS.find((c) => c.id === r.character) : undefined;
  return `<div class="panel" style="text-align:center;border:2px solid ${r.grade === 9 ? 'var(--accent)' : gradeColor(r.grade)}">
    <p class="sub">${r.pityHit ? '탄생 천장!' : '탄생'}</p>
    <h1 style="color:${r.grade === 9 ? 'var(--accent)' : gradeColor(r.grade)}">${gradeName(r.grade)}</h1>
    ${r.athlete ? athleteCard(r.athlete, 'large') : defCard(r.character, 'large')}
    ${ch ? `<p><b>${esc(ch.name)}</b></p>` : ''}
    ${r.dup === 'break' ? `<p>이미 있는 캐릭터 → 돌파 ${s.charBreak[r.character!]}돌!</p>` : r.dup === 'coins' ? '<p>이미 다 돌파함 → 코인</p>' : ''}
    ${r.athlete ? `<a class="btn" href="#athlete/${esc(r.athlete.id)}">선수 보기</a>` : ''}</div>`;
}

register('synth', {
  title: '합성',
  render(s: GameState) {
    sel = sel.filter((id) => s.genes.some((g) => g.id === id));
    return `<header class="top"><h1>합성</h1><div class="money"><span>자금 ${Math.round(s.funds)}</span><span>${pityText(s).birth}</span></div></header>
    ${result ? resultView(s, result) : ''}
    <h2>유전자 둘을 고르세요 (${sel.length}/2)</h2>
    ${s.genes.map((g) => geneLine(g, sel.includes(g.id))).join('') || '<p class="empty">보관한 유전자가 없어요. 선수를 은퇴시키거나 대기 명단 선수를 유전자로 바꾸세요.</p>'}
    ${sel.length === 2 ? predictionView(s) : ''}
    <div class="actions"><button class="primary" data-act="breed" ${sel.length === 2 && s.funds >= BIRTH_COST ? '' : 'disabled'}>합성 (자금 ${BIRTH_COST})</button></div>`;
  },
  act(s, act, data) {
    if (act === 'sel') {
      const id = data.id!;
      sel = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id].slice(-2);
      result = null;
    }
    if (act === 'breed') {
      const r = breed(s, sel[0], sel[1]);
      if (!r.ok) return r.reason;
      result = r.value;
      record(s, today(), 'birth');
      window.scrollTo(0, 0);
      void reveal([birthReveal(s, r.value)]);
    }
  },
});
