// 도감 (계획 5, 설계 12): 고유 캐릭터 24명, 뽑기 코치 30명. 못 가진 것은 실루엣과 등급만 (이름·기술은 숨김)
import { GACHA_MAX, type Grade } from '../core/grades';
import { lookFromChar } from '../core/race';
import type { GameState } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { PERSONALITY_NAMES, TRAIT_NAMES } from '../data/loci';
import { esc, register } from './app';
import { cardHtml } from './card';
import { APT_NAMES, focusName, gradeName, SPECIES_NAMES } from './format';

type Kind = 'char' | 'coach';
const KIND_NAMES: Record<string, string> = { training: '훈련형', event: '종목형', support: '지원형' };
const defs = (kind: Kind) => (kind === 'char' ? CHARACTERS : COACHES);

export function bookEntries(s: GameState, kind: Kind): { id: string; grade: Grade; owned: boolean; breakLevel?: number }[] {
  const owned = kind === 'char' ? s.charBreak : s.coachBreak;
  return defs(kind).map((d) => ({ id: d.id, grade: d.grade, owned: d.id in owned, ...(d.id in owned && { breakLevel: owned[d.id] }) }));
}

const card = (kind: Kind, id: string, owned: boolean, size: 'small' | 'large') => {
  const d = defs(kind).find((x) => x.id === id)!;
  const subject = { grade: d.grade, look: lookFromChar(d.look, ''), name: owned ? d.name : '???', ...(kind === 'char' ? { characterId: id } : { coachId: id }) };
  return `<div class="${owned ? '' : 'locked'}">${cardHtml(subject, size)}</div>`;
};

function detail(s: GameState, kind: Kind, id: string): string {
  const e = bookEntries(s, kind).find((x) => x.id === id)!;
  const where = kind === 'coach' ? '뽑기·상점' : e.grade <= GACHA_MAX ? '뽑기·상점·합성' : '합성만';
  const head = `<header class="top"><a class="back" href="#book${kind === 'coach' ? '/coach' : ''}">← 도감</a></header>${card(kind, id, e.owned, 'large')}`;
  if (!e.owned) return `${head}<h1>??? <span class="grade" style="--grade:var(--line)">${gradeName(e.grade)}</span></h1><p class="sub">얻는 곳: ${where}</p>`;
  const title = (name: string) => `<h1>${esc(name)} <span class="grade">${gradeName(e.grade)}</span></h1>`;
  if (kind === 'coach') {
    const c = COACHES.find((x) => x.id === id)!;
    return `${head}${title(c.name)}<p>${KIND_NAMES[c.kind]} · ${esc(focusName(c.focus))} · ${SPECIES_NAMES[c.species]}</p><p class="sub">돌파 ${e.breakLevel}돌 · 얻는 곳: ${where}</p>`;
  }
  const c = CHARACTERS.find((x) => x.id === id)!;
  return `${head}${title(c.name)}
    <p>${SPECIES_NAMES[c.species]} · ${PERSONALITY_NAMES[c.personality]} · ${APT_NAMES[c.strategy]} · ${TRAIT_NAMES[c.signatureTrait]}</p>
    <div class="panel"><b>${esc(c.skill)}</b><p class="sub">${esc(c.skillText)}</p></div>
    <p class="sub">돌파 ${e.breakLevel}돌 · 얻는 곳: ${where}</p>`;
}

export function bookHtml(s: GameState, kind: Kind, id?: string): string {
  if (id) return detail(s, kind, id);
  const es = bookEntries(s, kind);
  return `<header class="top"><a class="back" href="#more">← 더보기</a><h1>도감</h1></header>
    <div class="seg"><a class="btn ${kind === 'char' ? 'primary' : ''}" href="#book">선수</a><a class="btn ${kind === 'coach' ? 'primary' : ''}" href="#book/coach">코치</a></div>
    <p class="sub">${es.filter((e) => e.owned).length} / ${es.length}</p>
    <div class="book">${es.map((e) => `<a href="#book/${esc(e.id)}">${card(kind, e.id, e.owned, 'small')}
      <b>${e.owned ? esc(defs(kind).find((d) => d.id === e.id)!.name) : '???'}</b><small>${gradeName(e.grade)}${e.owned ? ` · ${e.breakLevel}돌` : ''}</small></a>`).join('')}</div>`;
}

register('book', {
  title: '도감',
  render(s, arg) {
    if (arg === 'coach') return bookHtml(s, 'coach');
    if (COACHES.some((c) => c.id === arg)) return bookHtml(s, 'coach', arg);
    return bookHtml(s, 'char', CHARACTERS.some((c) => c.id === arg) ? arg : undefined);
  },
});
