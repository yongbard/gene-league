// 코치 배치: 선수별 칸 3개에 넣고 빼기 (계획 2 작업 11)
import { COACHES } from '../data/coaches';
import { assignCoach, coachInfo } from '../core/coaching';
import type { GameState } from '../core/state';
import { esc, register } from './app';
import { defCard } from './card';
import { athleteName, focusName, gradeColor, gradeName } from './format';

const KIND: Record<string, string> = { training: '훈련형', event: '종목형', support: '지원형' };

function owned(s: GameState) {
  return [...Object.keys(s.coachBreak), ...s.retiredCoaches.map((c) => c.id)].map((id) => coachInfo(s, id)!).filter(Boolean);
}

function coachName(s: GameState, id: string): string {
  const d = COACHES.find((c) => c.id === id);
  if (d) return d.name;
  const r = s.retiredCoaches.find((c) => c.id === id)!;
  return `은퇴 코치 ${r.athleteId}`;
}

register('coaches', {
  title: '코치',
  render(s: GameState, arg: string) {
    const a = s.athletes.find((x) => x.id === arg) ?? s.athletes[0];
    if (!a) return '<header class="top"><a class="back" href="#more">← 더보기</a><h1>코치 배치</h1></header><p class="empty">연구소에 선수가 없어요.</p>';
    const holder = (id: string) => s.athletes.find((x) => x.career.coaches.includes(id));
    return `<header class="top"><a class="back" href="#more">← 더보기</a><h1>코치 배치</h1></header>
    <div class="seg">${s.athletes.map((x) => `<a class="btn ${x === a ? 'primary' : ''}" href="#coaches/${esc(x.id)}">${esc(athleteName(x))}</a>`).join('')}</div>
    <h2>${esc(athleteName(a))}의 칸</h2>
    ${a.career.coaches.map((id, i) => `<div class="line"><span>칸 ${i + 1}: ${id ? `${esc(coachName(s, id))} <small>친밀도 ${Math.round(a.career.friendship[id] ?? 0)}${(a.career.friendship[id] ?? 0) >= 80 ? ' · 공명' : ''}</small>` : '비어 있음'}</span>
      ${id ? `<button class="btn" data-act="clear" data-slot="${i}">빼기</button>` : ''}</div>`).join('')}
    <h2>가진 코치 ${owned(s).length}명</h2>
    ${owned(s).map((c) => { const h = holder(c.id); return `<button class="line" data-act="put" data-id="${esc(c.id)}" ${h ? 'disabled' : ''}>
      ${defCard(c.id, 'small')}<span style="flex:1"><span class="grade" style="--grade:${gradeColor(c.grade)}">${gradeName(c.grade)}</span> ${esc(coachName(s, c.id))}
      <small>${KIND[c.kind]} · ${esc(focusName(c.focus))} · ${esc(c.breakLevel)}돌${h ? ` · ${esc(athleteName(h))} 담당` : ''}</small></span></button>`; }).join('') || '<p class="empty">코치가 없어요. 코치 뽑기나 은퇴로 얻어요.</p>'}`;
  },
  act(s, act, data, arg) {
    const a = s.athletes.find((x) => x.id === arg) ?? s.athletes[0];
    if (!a) return;
    if (act === 'clear') assignCoach(s, a.id, Number(data.slot) as 0 | 1 | 2, null);
    if (act === 'put') {
      const slot = a.career.coaches.indexOf(null);
      if (slot < 0) return '칸이 꽉 찼어요. 먼저 하나를 빼세요';
      const r = assignCoach(s, a.id, slot as 0 | 1 | 2, data.id!);
      if (!r.ok) return r.reason;
    }
  },
});
