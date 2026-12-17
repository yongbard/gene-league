// 턴 화면: 선수마다 행동 고르기 → 턴 넘기기 → 결과, 선택지 사건 (계획 2 작업 10)
import { EVENTS } from '../data/events';
import { LEAGUE_NAMES, leagueRaces } from '../data/races';
import { SKILLS } from '../data/skills';
import { STATS, type GameState, type Stat } from '../core/state';
import { availableRaces, endTurn, resolveEvent, type Action, type TurnReport } from '../core/turn';
import { esc, register } from './app';
import { APT_NAMES, athleteName, STAT_NAMES, trainPreview } from './format';

let choices: Record<string, Action> = {};
let last: TurnReport | null = null;

const CONDITION = ['최악', '나쁨', '보통', '좋음', '최고'];
const DIST: Record<string, string> = { short: '단거리', mile: '마일', middle: '중거리', long: '장거리' };

function nameOf(s: GameState, id: string): string {
  const mine = [...s.athletes, ...s.waiting].find((a) => a.id === id);
  if (mine) return athleteName(mine);
  for (const lab of s.rivals) {
    if (lab.ace.id === id) return `${lab.name} ${lab.ace.aceName}`;
    if (lab.athletes.some((a) => a.id === id)) return `${lab.name} 선수`;
  }
  return '은퇴한 선수';
}

const same = (a: Action | undefined, b: Action) => JSON.stringify(a) === JSON.stringify(b);

function eventsView(s: GameState): string {
  return s.pending.map((p) => {
    const ev = EVENTS.find((e) => e.id === p.eventId)!;
    const a = s.athletes.find((x) => x.id === p.athleteId);
    return `<div class="panel"><b>${esc(a ? athleteName(a) : '')}</b><p>${esc(ev.text)}</p><div class="seg">
      ${ev.options.map((o, i) => `<button data-act="event" data-athlete="${esc(p.athleteId)}" data-opt="${i}">${esc(o.label)}</button>`).join('')}</div></div>`;
  }).join('');
}

function reportView(s: GameState, r: TurnReport): string {
  const parts: string[] = [];
  for (const t of r.trained) {
    const g = Object.entries(t.outcome.gains).map(([k, v]) => `${STAT_NAMES[k as Stat]} ${v! >= 0 ? '+' : ''}${Math.round(v!)}`).join(', ');
    parts.push(`${esc(nameOf(s, t.athleteId))}: ${t.outcome.failed ? '훈련 실패, 부상 2턴 · ' : ''}${g}`);
  }
  for (const race of r.races) {
    const def = leagueRaces(s.league).find((x) => x.id === race.raceId)!;
    parts.push(`<b>${esc(def.name)}</b> — ${race.order.slice(0, 5).map((id, i) => `${i + 1}. ${esc(nameOf(s, id))}`).join(' · ')}`);
    for (const m of race.mine) parts.push(`${esc(nameOf(s, m.athleteId))} ${m.place}등 · 자금 +${m.funds}${m.gems ? ` · 재화 +${m.gems}` : ''}${m.sample ? ' · 표본 획득!' : ''}`);
  }
  for (const h of r.hints) parts.push(`${esc(nameOf(s, h.athleteId))}: 코치에게서 "${esc(SKILLS.find((k) => k.id === h.skillId)?.name)}" 힌트`);
  if (r.seasonEnd) {
    const lg = r.seasonEnd.league;
    parts.push(`<b>시즌 끝</b> · 리그 ${lg.rank}위 · ${lg.to > lg.from ? `${LEAGUE_NAMES[lg.to]} 승격!` : lg.to < lg.from ? `${LEAGUE_NAMES[lg.to]} 강등` : `${LEAGUE_NAMES[lg.to]} 잔류`} · 재화 +${r.seasonEnd.gems}`);
    for (const t of r.seasonEnd.targets) parts.push(`${esc(nameOf(s, t.athleteId))}: 목표 ${t.met ? '달성' : '실패 → 다음 시즌 슬럼프'}`);
    for (const id of r.seasonEnd.retired) parts.push(`${esc(nameOf(s, id))} 은퇴 → 유전자와 코치가 생김`);
  }
  return parts.length ? `<div class="panel"><b>지난 턴 결과</b>${parts.map((p) => `<p class="sub">${p}</p>`).join('')}</div>` : '';
}

register('turn', {
  title: '턴',
  render(s: GameState) {
    const missing = s.athletes.filter((a) => a.career.injured === 0 && !choices[a.id]).length;
    return `
    <header class="top"><h1>시즌 ${s.season} · ${s.turn}/24턴</h1><div class="money"><span>자금 ${Math.round(s.funds)}</span><span>재화 ${s.gems}</span></div></header>
    ${eventsView(s)}
    ${last ? reportView(s, last) : ''}
    ${s.athletes.map((a) => {
      const c = a.career;
      const head = `<div class="row"><b>${esc(athleteName(a))}</b><span class="sub">체력 ${Math.round(c.hp)} · ${CONDITION[c.condition]}</span></div>`;
      if (c.injured) return `<div class="panel">${head}<p class="sub">부상 ${c.injured}턴 — 자동 휴식</p></div>`;
      const btn = (act: Action, label: string, small = '', disabled = false) =>
        `<button class="${same(choices[a.id], act) ? 'on' : ''}" data-act="pick" data-athlete="${esc(a.id)}" data-action='${esc(JSON.stringify(act))}' ${disabled ? 'disabled' : ''}>${label}${small ? `<small>${small}</small>` : ''}</button>`;
      const races = availableRaces(s, a);
      return `<div class="panel">${head}<div class="seg">
        ${STATS.map((k) => { const p = trainPreview(s, a, k); return btn({ kind: 'train', stat: k }, STAT_NAMES[k], `+${p.gain}${p.fail ? ` · 실패 ${p.fail}%` : ''}`); }).join('')}
        ${btn({ kind: 'rest' }, '휴식', '체력 +50')}
        ${races.map((r) => btn({ kind: 'race', raceId: r.id }, esc(r.name), `${r.kind === 'cup' ? '컵' : '정규'} · ${APT_NAMES[r.event]} ${DIST[r.distance]}`)).join('')}
      </div></div>`;
    }).join('') || '<p class="empty">연구소에 선수가 없어요. 턴만 넘어가요.</p>'}
    <div class="actions">
      <button data-act="restAll">고르지 않은 선수 휴식</button>
      <button class="primary" data-act="end" ${s.pending.length || missing ? 'disabled' : ''}>턴 넘기기${missing ? ` (${missing}명 남음)` : ''}</button>
    </div>`;
  },
  act(s, act, data) {
    if (act === 'pick') choices[data.athlete!] = JSON.parse(data.action!);
    if (act === 'restAll') for (const a of s.athletes) if (!choices[a.id]) choices[a.id] = { kind: 'rest' };
    if (act === 'event') { const r = resolveEvent(s, data.athlete!, Number(data.opt) as 0 | 1); if (!r.ok) return r.reason; }
    if (act === 'end') {
      const r = endTurn(s, choices);
      if (!r.ok) return r.reason;
      last = r.value;
      choices = {};
      window.scrollTo(0, 0);
    }
  },
});
