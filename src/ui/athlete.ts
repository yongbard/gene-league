// 선수 상세: 능력, 적성, 성격·특성, 유전자 표, 기술, 코치 칸, 은퇴 (계획 2 작업 9)
import { LEGACY_NAMES, LEGACY_TEXT, legacyOf } from '../core/legacy';
import { buyGear } from '../core/gear';
import { GEAR } from '../data/gear';
import { SKILLS } from '../data/skills';
import { leagueRaces } from '../data/races';
import { PERSONALITY_NAMES, TRAIT_NAMES } from '../data/loci';
import { PERSONALITY_FIT } from '../data/raceEffects';
import { retire } from '../core/birth';
import { phase, statCap } from '../core/career';
import { coachInfo } from '../core/coaching';
import { express } from '../core/genome';
import { learnSkill, skillCost } from '../core/skills';
import { moveToLab, moveToWaiting, STATS, type Athlete, type GameState, type Kin } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { breakLevelOf } from '../core/training';
import { esc, register } from './app';
import { athleteCard, cardHtml } from './card';
import { APT_NAMES, aptRow, athleteName, focusName, geneRows, genericName, gradeColor, gradeName, SPECIES_NAMES, STAT_NAMES, statLine } from './format';

let confirmRetire = '';

const raceName = (s: GameState, id: string) => { const r = leagueRaces(s.league).find((x) => x.id === id); return r ? `${r.turn}턴 ${r.name}` : id; };

// 성격과 잘 맞는 작전 (계획 3, 경기마다 작전을 고를 때 참고)
function fitText(personality: string): string {
  const f = PERSONALITY_FIT[personality];
  if (!f || (!f.good.length && !f.bad.length)) return ' · 작전 가리지 않음';
  return (f.good.length ? ` · ${f.good.map((k) => APT_NAMES[k]).join('·')}과 잘 맞음` : '') + (f.bad.length ? ` · ${f.bad.map((k) => APT_NAMES[k]).join('·')}과 안 맞음` : '');
}

// 가계도 (계획 5): 위 줄 조부모 4칸, 아래 줄 부모 2칸. 옛 저장·뽑기 선수는 '기록 없음'
const kinName = (k: Kin) => (k.characterId ? CHARACTERS.find((c) => c.id === k.characterId)?.name ?? '' : k.sample ? '표본' : k.id.startsWith('a') ? genericName(k.id) : '은퇴 선수');
const kinCell = (k: Kin | undefined) => (k
  ? `<div class="kin">${cardHtml({ grade: k.grade, characterId: k.characterId, look: k.look, name: kinName(k) }, 'small')}<b>${esc(kinName(k))}</b><small>${gradeName(k.grade)}</small></div>`
  : '<div class="kin none">기록 없음</div>');
export function treeHtml(a: Athlete): string {
  const p = a.kin, g = [p?.[0].parents?.[0], p?.[0].parents?.[1], p?.[1].parents?.[0], p?.[1].parents?.[1]];
  return `<div class="tree"><div class="tree-row">${g.map(kinCell).join('')}</div><div class="tree-row two">${kinCell(p?.[0])}${kinCell(p?.[1])}</div></div>`;
}

// 신발 칸 (계획 10): 연구소 자금으로 사서 바로 신김
export function gearHtml(s: GameState, a: Athlete): string {
  const now = GEAR.find((g) => g.id === a.gear);
  return `<h2>신발</h2><p class="sub">${now ? `지금: ${now.name} · ${now.text}` : '신발 없음'} · 자금 ${s.funds}</p>
    ${GEAR.map((g) => `<button class="line" data-act="gear" data-gear="${g.id}" ${a.gear === g.id || s.funds < g.price ? 'disabled' : ''}>
      <span>${g.name}<small>${g.text}</small></span><b>${g.price}</b></button>`).join('')}`;
}

register('athlete', {
  title: '선수',
  render(s: GameState, id: string) {
    const a = [...s.athletes, ...s.waiting].find((x) => x.id === id);
    if (!a) return '<p class="empty">선수를 찾을 수 없어요.</p><a class="link" href="#lab">연구소로</a>';
    const inLab = s.athletes.includes(a);
    const p = express(a.genome);
    const c = a.career;
    const cap = statCap(a, breakLevelOf(s, a));
    const learnable = SKILLS.filter((k) => k.kind === 'general' && !c.skills.includes(k.id))
      .sort((x, y) => (c.hints[y.id] ?? 0) - (c.hints[x.id] ?? 0) || skillCost(a, x.id) - skillCost(a, y.id));
    return `
    <header class="top" style="--grade:${gradeColor(a.grade)}">
      <a class="back" href="#lab">← 연구소</a>
      ${athleteCard(a, 'large')}
      <h1>${esc(athleteName(a))} <span class="grade">${gradeName(a.grade)}</span></h1>
      <div class="sub">${SPECIES_NAMES[p.species]} · ${phase(a)} · ${c.season}/${c.length}시즌 · 체력 ${Math.round(c.hp)} · 우승 ${c.wins}/${c.races}${inLab ? '' : ' · 대기 명단'}</div>
      ${a.legacy?.length ? `<div class="sub">물려받은 것: ${a.legacy.map((k) => `${LEGACY_NAMES[k]}(${LEGACY_TEXT[k]})`).join(' · ')}</div>` : ''}
      ${legacyOf(a).length ? `<div class="sub">은퇴하면 남길 것: ${legacyOf(a).map((k) => LEGACY_NAMES[k]).join(' · ')}</div>` : ''}
      ${c.target ? `<div class="sub">이번 시즌 목표: ${esc(raceName(s, c.target.raceId))} ${c.target.place === 1 ? '우승' : esc(c.target.place) + '등 안'} ${c.target.met ? '✔' : ''}</div>` : ''}
    </header>
    <h2>능력</h2>
    ${STATS.map((k) => { const l = statLine(a, k, cap); return `<div class="stat"><span>${l.label}</span><div class="bar"><i style="width:${Math.min(100, l.pct)}%"></i></div><b>${l.value}</b></div>`; }).join('')}
    <p class="sub">상한 ${Math.round(cap)} · 잠재력 ${p.potential}/24</p>
    <h2>적성</h2>
    <table class="apt">${aptRow(p).map((r) => `<tr><th>${r.group}</th>${r.items.map(([n, v]) => `<td>${n}<b class="apt-${v}">${v}</b></td>`).join('')}</tr>`).join('')}</table>
    <h2>성격 · 특성</h2>
    <p>성격 <b>${PERSONALITY_NAMES[p.personality]}</b>${fitText(p.personality)}</p>
    <p>드러난 특성: ${p.traits.map((t) => `<span class="chip">${TRAIT_NAMES[t]}</span>`).join('') || '없음'}</p>
    <p>지니기만 한 특성: ${p.carried.map((t) => `<span class="chip dim">${TRAIT_NAMES[t]}</span>`).join('') || '없음'}</p>
    <h2>가계도</h2>
    ${treeHtml(a)}
    <h2>유전자</h2>
    <table class="genes"><tr><th>자리</th><th>엄마</th><th>아빠</th><th>드러남</th></tr>
      ${geneRows(a.genome).map((r) => `<tr><td>${esc(r.locus)}</td><td class="${r.domA ? 'dom' : ''}">${esc(r.a)}</td><td class="${r.domB ? 'dom' : ''}">${esc(r.b)}</td><td>${esc(r.shown)}</td></tr>`).join('')}
    </table>
    <p class="sub">굵은 글씨 = 우성</p>
    <h2>기술 (점수 ${c.skillPoints})</h2>
    <p>${c.skills.map((k) => `<span class="chip">${esc(SKILLS.find((x) => x.id === k)?.name ?? k)}</span>`).join('') || '아직 없음'}</p>
    ${inLab ? learnable.slice(0, 8).map((k) => `<button class="line" data-act="learn" data-skill="${k.id}" ${c.skillPoints < skillCost(a, k.id) ? 'disabled' : ''}>
      <span>${esc(k.name)}${c.hints[k.id] ? ` <i class="hint">힌트 ${c.hints[k.id]}</i>` : ''}<small>${esc(k.text)}</small></span><b>${skillCost(a, k.id)}</b></button>`).join('') : ''}
    ${inLab ? `<h2>코치</h2>${c.coaches.map((id, i) => { const ci = id ? coachInfo(s, id) : null; return `<a class="line" href="#coaches/${esc(a.id)}">칸 ${i + 1}: ${ci ? `${gradeName(ci.grade)} ${esc(focusName(ci.focus))} · 친밀도 ${Math.round(c.friendship[ci.id] ?? 0)}` : '비어 있음'}</a>`; }).join('')}` : ''}
    ${inLab ? gearHtml(s, a) : ''}
    <div class="actions">
      ${inLab ? '<button data-act="toWaiting">대기 명단으로</button>' : '<button data-act="toLab">연구소로</button>'}
      ${inLab ? `<button class="danger" data-act="retire">${confirmRetire === a.id ? '정말 은퇴할까요? 신발도 사라져요. 한 번 더' : '은퇴'}</button>` : ''}
    </div>
    <p class="sub">${STATS.map((k) => `${STAT_NAMES[k]} ${Math.round(c.stats[k])}`).join(' · ')}</p>`;
  },
  act(s, act, data, id) {
    if (act !== 'retire') confirmRetire = '';
    if (act === 'gear') { const r = buyGear(s, id, data.gear!); return r.ok ? '신발을 신겼어요' : r.reason; }
    if (act === 'learn') { const r = learnSkill(s, id, data.skill!); return r.ok ? '기술을 배웠어요' : r.reason; }
    if (act === 'toWaiting') { const r = moveToWaiting(s, id); return r.ok ? '대기 명단으로 옮겼어요' : r.reason; }
    if (act === 'toLab') { const r = moveToLab(s, id); return r.ok ? '연구소로 옮겼어요' : r.reason; }
    if (act === 'retire') {
      if (confirmRetire !== id) { confirmRetire = id; return; }
      confirmRetire = '';
      const r = retire(s, id);
      if (!r.ok) return r.reason;
      location.hash = '#box';
      return '은퇴했어요. 유전자와 코치가 생겼어요';
    }
  },
});
