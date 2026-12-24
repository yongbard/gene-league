// 합성 (계획 2 작업 11, 연출은 계획 5, 계획 23 한 화면): 부모 두 칸 → 예측표(체형·적성·특성·머리색·물려줄 것) → 유전자 격자 → 합성
import { TRAIT_NAMES } from '../data/loci';
import { BIRTH_COST, breed, type BirthOutcome } from '../core/birth';
import { express, predict } from '../core/genome';
import { LEGACY_NAMES } from '../core/legacy';
import type { GameState, GeneRecord } from '../core/state';
import { esc, register } from './app';
import { today } from './missions';
import { record } from '../core/daily';
import { geneCard } from './card';
import { icon } from './icons';
import { birthReveal, reveal } from './reveal';
import { alleleName, APT_NAMES, athleteName, geneName, gradeColor, gradeName, birthPityText, SPECIES_NAMES } from './format';

let sel: string[] = [];
let result: BirthOutcome | null = null;

// 보관함에서 "합성에 쓰기" (계획 19): 그 유전자를 골라 둔 채로 합성 화면
export const preselect = (id: string): void => { sel = [...sel.filter((x) => x !== id), id].slice(-2); result = null; };

const pct = (p: number) => `${Math.round(p * 100)}%`;
const top = (o: Record<string, number>, n: number, name: (k: string) => string) =>
  Object.entries(o).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${name(k)} ${pct(v)}`).join(', ');

function parentSlot(g: GeneRecord | undefined, label: string): string {
  if (!g) return `<div class="parent"><span class="parent-empty">+</span><small>${label}</small></div>`;
  const hidden = express(g.genome).carried.map((k) => TRAIT_NAMES[k]).filter(Boolean).slice(0, 2).join(', ');
  return `<button class="parent on" data-act="sel" data-id="${esc(g.id)}" style="--grade:${gradeColor(g.grade)}">${geneCard(g)}
    <b>${esc(geneName(g))}</b><small>${gradeName(g.grade)}${hidden ? ` · 숨은 ${esc(hidden)}` : ''}</small></button>`;
}

function predictionView(m: GeneRecord, d: GeneRecord): string {
  const p = predict(m.genome, d.genome);
  const apt = (keys: string[]) => keys.map((k) => `<span class="${p.apt[k] >= 0.6 ? 'hi' : p.apt[k] < 0.3 ? 'lo' : ''}">${APT_NAMES[k]}<span class="bar"><i style="width:${pct(p.apt[k])}"></i></span><b>${pct(p.apt[k])}</b></span>`).join('');
  const traits = top(Object.fromEntries(Object.entries(p.traits).map(([k, v]) => [k, v.shown])), 3, (k) => TRAIT_NAMES[k]);
  const legacy = [...new Set([...(m.legacy ?? []), ...(d.legacy ?? [])])];
  return `<div class="predict"><div class="row"><b>아이는 이렇게 나와요</b><span>적성 B 이상일 확률</span></div>
    <div class="apt-grid">${apt(['run', 'swim', 'fly', 'hurdle'])}${apt(['short', 'mile', 'middle', 'long'])}</div>
    <p><small>체형</small>${top(p.species, 3, (k) => SPECIES_NAMES[k as keyof typeof SPECIES_NAMES])}</p>
    ${traits ? `<p><small>특성</small>${traits}</p>` : ''}
    <p><small>머리색</small>${top(p.hair, 3, (k) => alleleName(k, 'hairColor'))}</p>
    ${legacy.length ? `<p><small>물려줄 것</small>${legacy.map((k) => `${LEGACY_NAMES[k]} 50%`).join(' · ')}</p>` : ''}
  </div>`;
}

export function synthHtml(s: GameState): string {
  sel = sel.filter((id) => s.genes.some((g) => g.id === id));
  const [m, d] = sel.map((id) => s.genes.find((g) => g.id === id));
  const born = result?.athlete && (s.athletes.includes(result.athlete) || s.waiting.includes(result.athlete)) ? result.athlete : undefined;
  const grid = s.genes.map((g) => `<button class="box-card${sel.includes(g.id) ? ' on' : ''}" data-act="sel" data-id="${esc(g.id)}" style="--grade:${gradeColor(g.grade)}">${geneCard(g)}
    <span class="box-uses">${g.usesLeft}회</span>${g.legacy?.length ? '<span class="box-legacy">★</span>' : ''}<b>${esc(geneName(g))}</b><small>${gradeName(g.grade)}</small></button>`).join('');
  return `<header class="top"><h1>합성</h1><small class="sub">자금 ${Math.round(s.funds).toLocaleString('en-US')}<br>${birthPityText(s)}</small></header>
    <div class="parents">${parentSlot(m, '엄마 유전자')}<span class="parent-x">${icon('synth')}</span>${parentSlot(d, '아빠 유전자')}</div>
    ${m && d ? predictionView(m, d) : `<p class="sub predict-hint">보관한 유전자 둘을 고르면 아이가 어떻게 나올지 확률로 보여요. 돌연변이는 유전자 하나마다 0.5%.</p>`}
    ${born ? `<a class="notice" href="#athlete/${esc(born.id)}">새 선수 ${esc(athleteName(born))} 보기</a>` : ''}
    <div class="box-grid synth-grid">${grid || '<p class="empty">보관한 유전자가 없어요. 선수가 은퇴하거나 보관함에서 대기 선수를 유전자로 바꾸면 생겨요.</p>'}</div>
    <button class="btn-main" data-act="breed" ${m && d && s.funds >= BIRTH_COST ? '' : 'disabled'}>합성 <small>자금 ${BIRTH_COST}</small></button>`;
}

export function synthAct(s: GameState, act: string, data: DOMStringMap): string | void {
  if (act === 'reset') { sel = []; result = null; } // 시험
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
    void reveal([birthReveal(s, r.value)]);
  }
}

register('synth', { title: '합성', fit: true, render: synthHtml, act: synthAct });
