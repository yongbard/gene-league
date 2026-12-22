// 보관함 (계획 2 작업 11, 계획 19 새 단장): 탭(대기 선수 / 유전자) + 거르기 + 카드 격자, 고르면 아래 판에 할 일
import { CHARACTERS } from '../data/characters';
import { TRAIT_NAMES } from '../data/loci';
import { toGene } from '../core/birth';
import { lowBreak, lowBreakCap } from '../core/breakthrough';
import { express } from '../core/genome';
import { UNIQUE_MIN } from '../core/grades';
import { lookOf } from '../core/race';
import { LAB_SLOTS, moveToLab, swapIn, WAITING_MAX, type Athlete, type GameState, type GeneRecord } from '../core/state';
import { esc, register } from './app';
import { athleteCard, cardHtml } from './card';
import { athleteName, genericName, gradeColor, gradeName, SPECIES_NAMES } from './format';
import { markBoxSeen } from './seen';
import { preselect } from './synth';

let tab: 'waiting' | 'genes' = 'waiting';
let filter: 'all' | 'rare' | 'sample' = 'all';
let selected: string | undefined;
const CLOSE = '<button class="sheet-x" data-act="unsel" aria-label="닫기">×</button>';

const geneName = (g: GeneRecord) =>
  g.characterId ? CHARACTERS.find((c) => c.id === g.characterId)?.name ?? '' : g.source === 'sample' ? '표본' : g.kin ? genericName(g.kin.id) : '은퇴 선수';
const geneCard = (g: GeneRecord) => cardHtml({ grade: g.grade, characterId: g.characterId, look: lookOf({ id: g.id, genome: g.genome } as Athlete, 'me') }, 'small');

const cell = (id: string, card: string, name: string, grade: number, corner: string) =>
  `<button class="box-card${selected === id ? ' on' : ''}" data-act="sel" data-id="${esc(id)}" style="--grade:${gradeColor(grade as never)}">${card}
    ${corner ? `<span class="box-uses">${corner}</span>` : ''}<b>${esc(name)}</b><small>${gradeName(grade as never)}</small></button>`;

function waitingSheet(s: GameState, w: Athlete): string {
  const targets = s.athletes.filter((a) => a.grade === w.grade && a.grade < UNIQUE_MIN && !a.characterId && a.lowBreak < lowBreakCap(a.grade));
  const p = express(w.genome);
  const traits = p.traits.map((k) => TRAIT_NAMES[k]).filter(Boolean).slice(0, 2).join(', ') || '특성 없음';
  return `<div class="sheet box-sheet">${CLOSE}<div class="row">${athleteCard(w, 'small')}<div style="flex:1"><b class="t">${esc(athleteName(w))}</b>
    <small class="sub">${gradeName(w.grade)} · ${SPECIES_NAMES[p.species]} · ${esc(traits)}</small></div></div>
    <div class="sheet-btns"><a class="btn-sub" href="#athlete/${esc(w.id)}">자세히</a><button class="btn-sub" data-act="toGene" data-id="${esc(w.id)}">유전자로</button>${s.athletes.length < LAB_SLOTS ? `<button class="btn-main" data-act="toLab" data-id="${esc(w.id)}">연구소로</button>` : ''}</div>
    ${s.athletes.length >= LAB_SLOTS ? s.athletes.map((a) => `<button class="btn-sub" data-act="swapIn" data-id="${esc(w.id)}" data-out="${esc(a.id)}">${esc(athleteName(a))} 대신 연구소로</button>`).join('') : ''}
    ${targets.map((t) => `<button class="btn-sub" data-act="break" data-id="${esc(w.id)}" data-target="${esc(t.id)}">${esc(athleteName(t))} 돌파 재료로 쓰기</button>`).join('')}</div>`;
}

function geneSheet(g: GeneRecord): string {
  const p = express(g.genome);
  return `<div class="sheet box-sheet">${CLOSE}<div class="row">${geneCard(g)}<div style="flex:1"><b class="t">${esc(geneName(g))} 유전자</b>
    <small class="sub">${gradeName(g.grade)} · ${SPECIES_NAMES[p.species]} · 기술 ${g.skills.length}개 · 남은 사용 ${g.usesLeft}회</small></div></div>
    <div class="sheet-btns"><a class="btn-sub" href="#market">거래소에서 팔기</a><button class="btn-main" data-act="useSynth" data-id="${esc(g.id)}">합성에 쓰기</button></div></div>`;
}

export function boxHtml(s: GameState): string {
  markBoxSeen(s);
  const rare = (g: number) => filter !== 'rare' || g >= 2;
  const grid = tab === 'waiting'
    ? s.waiting.filter((w) => rare(w.grade)).map((w) => cell(w.id, athleteCard(w, 'small'), athleteName(w), w.grade, '')).join('')
    : s.genes.filter((g) => rare(g.grade) && (filter !== 'sample' || g.source === 'sample')).map((g) => cell(g.id, geneCard(g), geneName(g), g.grade, `${g.usesLeft}회`)).join('');
  const w = tab === 'waiting' ? s.waiting.find((x) => x.id === selected) : undefined;
  const g = tab === 'genes' ? s.genes.find((x) => x.id === selected) : undefined;
  const filters: [typeof filter, string][] = tab === 'waiting' ? [['all', '전체'], ['rare', '희귀 이상']] : [['all', '전체'], ['rare', '희귀 이상'], ['sample', '표본']];
  const empty = tab === 'waiting' ? '대기 선수가 없어요. 연구소가 꽉 찼을 때 새 선수가 여기로 와요.' : '유전자가 없어요. 선수가 은퇴하거나 대기 선수를 유전자로 바꾸면 생겨요.';
  return `<header class="top"><h1>보관함</h1></header>
    <div class="seg box-tabs"><button class="${tab === 'waiting' ? 'on' : ''}" data-act="tab" data-tab="waiting">대기 선수 <small>${s.waiting.length}/${WAITING_MAX}</small></button>
      <button class="${tab === 'genes' ? 'on' : ''}" data-act="tab" data-tab="genes">유전자 <small>${s.genes.length}</small></button></div>
    <div class="box-filters">${filters.map(([k, t]) => `<button class="chip${filter === k ? ' on' : ''}" data-act="filter" data-filter="${k}">${t}</button>`).join('')}</div>
    <div class="box-grid">${grid || `<p class="empty">${empty}</p>`}</div>
    ${w ? waitingSheet(s, w) : g ? geneSheet(g) : ''}`;
}

export function boxAct(s: GameState, act: string, data: DOMStringMap): string | void {
  if (act === 'reset') { tab = 'waiting'; filter = 'all'; selected = undefined; } // 시험
  if (act === 'tab') { tab = data.tab as typeof tab; filter = 'all'; selected = undefined; }
  if (act === 'filter') filter = data.filter as typeof filter;
  if (act === 'sel') selected = selected === data.id ? undefined : data.id;
  if (act === 'unsel') selected = undefined;
  if (act === 'useSynth') { preselect(data.id!); location.hash = '#synth'; return; }
  const r = act === 'toLab' ? moveToLab(s, data.id!) : act === 'swapIn' ? swapIn(s, data.id!, data.out!) : act === 'toGene' ? toGene(s, data.id!) : act === 'break' ? lowBreak(s, data.target!, data.id!) : null;
  if (r && !r.ok) return r.reason;
  if (r) selected = undefined;
  if (act === 'toLab') return '연구소로 옮겼어요';
  if (act === 'swapIn') return '바꿨어요';
  if (act === 'toGene') return '유전자로 바꿨어요';
  if (act === 'break') return '돌파했어요';
}

register('box', { title: '보관함', fit: true, render: boxHtml, act: boxAct });
