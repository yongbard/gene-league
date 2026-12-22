// 턴 화면: 선수마다 행동 고르기 → 턴 넘기기 → 결과, 선택지 사건 (계획 2 작업 10)
import { EXPLORE_HP, type ExploreResult } from '../core/explore';
import { EVENTS } from '../data/events';
import { PERSONALITY_NAMES, TRAIT_NAMES } from '../data/loci';
import { TRAIT_RACE } from '../data/raceEffects';
import { LEAGUE_NAMES, leagueRaces } from '../data/races';
import { SKILLS } from '../data/skills';
import { express } from '../core/genome';
import { entrantOf, fitMark, fitScore, score, STRATEGIES, strategyOf, type Strategy } from '../core/race';
import { RIVAL_STYLES, rivalEntrants } from '../core/rivals';
import { STATS, type Athlete, type GameState, type Stat } from '../core/state';
import { availableRaces, endTurn, resolveEvent, type Action, type TurnReport } from '../core/turn';
import { esc, getState, register } from './app';
import { athleteCard } from './card';
import { recordTurn, today } from './missions';
import { icon } from './icons';
import { reveal, sampleReveal } from './reveal';
import { APT_NAMES, athleteName, fieldNote, gradeColor, gradeName, personName, STAT_NAMES, strengthWord, trainPreview } from './format';

let choices: Record<string, Action> = {};
let last: TurnReport | null = null;
let focus: string | undefined; // 지금 보는 선수 (계획 18: 한 명씩)
const openPreview = new Set<string>(); // 출전 선수 보기를 펼친 선수

// 부상이 아닌데 이번 턴 행동을 안 고른 선수 수 (연구소 홈 버튼에도 보임)
export const unchosenCount = (s: GameState): number => s.athletes.filter((a) => a.career.injured === 0 && !choices[a.id]).length;

const CONDITION = ['최악', '나쁨', '보통', '좋음', '최고'];
const DIST: Record<string, string> = { short: '단거리', mile: '마일', middle: '중거리', long: '장거리' };

const nameOf = personName;

const same = (a: Action | undefined, b: Action) => JSON.stringify(a) === JSON.stringify(b);
const sameRace = (a: Action | undefined, b: Action) => a?.kind === 'race' && b.kind === 'race' && a.raceId === b.raceId;
const SHORT: Record<Strategy, string> = { front: '선두', stalker: '선행', mid: '중단', closer: '추입' };
const pickedStrategy = (a: Athlete, race: { id: string }) => {
  const c = choices[a.id];
  return c?.kind === 'race' && c.raceId === race.id ? c.strategy : undefined;
};

// 경기를 고른 선수: 작전 고르기(맞춤 ◎○△) + 출전 선수 미리보기 (12-17 사용자 결정: 상대를 보고 매판 전략)
function raceView(s: GameState, a: Athlete): string {
  const act = choices[a.id];
  if (act?.kind !== 'race') return '';
  const race = leagueRaces(s.league).find((r) => r.id === act.raceId);
  if (!race) return '';
  const p = express(a.genome);
  const mine = s.athletes.filter((x) => { const c = choices[x.id]; return c?.kind === 'race' && c.raceId === race.id; });
  const others = rivalEntrants(s, race);
  const counts: Record<Strategy, number> = { front: 0, stalker: 0, mid: 0, closer: 0 };
  for (const x of mine) counts[pickedStrategy(x, race) ?? strategyOf(x, race)]++;
  for (const e of others) counts[e.strategy]++;
  const me = score(entrantOf(s, a, race), race);
  const row = (name: string, grade: number, st: Strategy, personality: string, apt: Record<string, string>, traits: string[], skills: number, word: string) =>
    `<p class="sub"><span class="grade" style="--grade:${gradeColor(grade as never)}">${gradeName(grade as never)}</span> <b>${esc(name)}</b>
      · ${APT_NAMES[st]} · ${PERSONALITY_NAMES[personality] ?? ''} · ${APT_NAMES[race.event]} ${race.event === 'mixed' ? apt.run + apt.swim + apt.fly : apt[race.event]} ${DIST[race.distance]} ${apt[race.distance]}
      ${traits.filter((k) => TRAIT_RACE[k]).map((k) => `· ${TRAIT_NAMES[k]}`).join(' ')} · 기술 ${skills}${word ? ` · <b>${word}</b>` : ''}</p>`;
  const open = openPreview.has(a.id);
  const note = fieldNote(counts);
  return `<div class="seg">${STRATEGIES.map((k) => {
    const f = fitScore(p.aptitude, p.personality, k, race.distance);
    return `<button class="${act.strategy === k ? 'on' : ''}" data-act="strategy" data-athlete="${esc(a.id)}" data-strategy="${k}">${APT_NAMES[k]}<small>${fitMark(f)}</small></button>`;
  }).join('')}</div>
  <p class="sub">${STRATEGIES.map((k) => `${SHORT[k]} ${counts[k]}`).join(' · ')}${note ? ` · <b>${note}</b>` : ''}</p>
  <button class="link" data-act="preview" data-athlete="${esc(a.id)}">출전 선수 ${open ? '접기' : `보기 (${others.length + mine.length}명)`}</button>
  ${open ? [
    ...mine.filter((x) => x !== a).map((x) => { const q = express(x.genome); return row(athleteName(x), x.grade, pickedStrategy(x, race) ?? strategyOf(x, race), q.personality, q.aptitude, q.traits, x.career.skills.length, '우리 연구소'); }),
    ...others.map((e) => row(raceLabel(s, e.id, e.owner), e.grade, e.strategy, e.personality, e.aptitude, e.traits, e.skills.length, strengthWord(score(e, race) / me))),
  ].join('') : ''}`;
}

function raceLabel(s: GameState, id: string, owner: string): string {
  if (owner.startsWith('guest')) return `${LEAGUE_NAMES[Number(owner.slice(5))]} 선수`;
  return RIVAL_STYLES[owner] ? `${nameOf(s, id)} (${RIVAL_STYLES[owner].short})` : nameOf(s, id);
}

// 경기 화면은 따로 떨어진 조각(Babylon)이라 볼 때만 받음. 조각을 받는 동안 다시 보기를 눌러도 두 번 돌지 않게
let playing = false;
export async function play(races: TurnReport['races']): Promise<void> {
  if (!races.length || playing) return;
  playing = true;
  try {
    const { watch } = await import('../race/viewer');
    const s = getState();
    await watch(races, (id) => nameOf(s, id));
  } finally {
    playing = false;
  }
}

// 같은 경기를 다시 눌러도 고른 작전은 그대로
export const pickChoice = (prev: Action | undefined, next: Action): Action => (sameRace(prev, next) ? prev! : next);

// ?demo=1#watch: 데모 상태로 스프린트·원형·코너·허들 정규전과 복합(제네시스 컵)을 한 번씩 돌려 바로 봄 (저장 안 함). 경기마다 내 선수 1명(6명 경기)
export function demoWatch(s: GameState): void {
  const races: TurnReport['races'] = [];
  const all = leagueRaces(s.league);
  for (const [k, r] of [...all.slice(0, 4), all.find((x) => x.event === 'mixed')!].entries()) { // 스프린트·원형·코너·허들·복합
    s.turn = r.turn;
    s.pending = [];
    for (const a of s.athletes) { a.career.hp = 100; a.career.injured = 0; }
    // 컷인을 보려고 데모 선수에게 기술을 줌
    s.athletes.forEach((a, i) => { a.career.skills = [...new Set([...a.career.skills, ['lastSpurt', 'startDash', 'straightBurst', 'clutch', 'comeback'][i % 5], ...(i === 0 ? ['u:serin'] : [])])]; });
    const a = s.athletes[k % s.athletes.length];
    const res = endTurn(s, Object.fromEntries(s.athletes.map((x) => [x.id, (x === a ? { kind: 'race', raceId: r.id } : { kind: 'rest' }) as Action])));
    if (res.ok) races.push(...res.value.races);
  }
  s.pending = [];
  last = { trained: [], races, hints: [], events: [], explores: [] };
  void play(races);
}

function eventsView(s: GameState): string {
  return s.pending.map((p) => {
    const ev = EVENTS.find((e) => e.id === p.eventId)!;
    const a = s.athletes.find((x) => x.id === p.athleteId);
    return `<div class="panel"><b>${esc(a ? athleteName(a) : '')}</b><p>${esc(ev.text)}</p><div class="seg">
      ${ev.options.map((o, i) => `<button data-act="event" data-athlete="${esc(p.athleteId)}" data-opt="${i}">${esc(o.label)}</button>`).join('')}</div></div>`;
  }).join('');
}

// 이번 턴에 얻은 표본: 경기 우승·라이벌 도전전과 탐험 (계획 13)
export const reportSamples = (r: TurnReport): string[] => [
  ...r.races.flatMap((x) => x.mine.flatMap((m) => (m.sample ? [m.sample] : []))),
  ...r.explores.flatMap((e) => (e.sample ? [e.sample] : [])),
];

export function exploreText(e: ExploreResult): string {
  if (e.kind === 'funds') return `자금 +${e.amount}`;
  if (e.kind === 'gems') return `재화 +${e.amount}`;
  if (e.kind === 'hint') return `"${esc(SKILLS.find((k) => k.id === e.skillId)?.name ?? '')}" 힌트`;
  if (e.kind === 'stat') return `${STAT_NAMES[e.stat!]} +${e.amount}`;
  return '표본 유전자 발견!';
}

function reportView(s: GameState, r: TurnReport): string {
  const parts: string[] = [];
  for (const t of r.trained) {
    const g = Object.entries(t.outcome.gains).map(([k, v]) => `${STAT_NAMES[k as Stat]} ${v! >= 0 ? '+' : ''}${Math.round(v!)}`).join(', ');
    parts.push(`${esc(nameOf(s, t.athleteId))}: ${t.outcome.failed ? '훈련 실패! 부상 2턴 · ' : ''}${g}`);
  }
  for (const race of r.races) {
    const label = (id: string) => race.labels[id] || nameOf(s, id);
    parts.push(`<b>${esc(race.name)}</b> <button class="link" data-act="replay" data-race="${esc(race.raceId)}">다시 보기</button> — ${race.order.slice(0, 5).map((id, i) => `${i + 1}. ${esc(label(id))}`).join(' · ')}`);
    for (const m of race.mine) parts.push(`${esc(nameOf(s, m.athleteId))} ${m.place}등 · 자금 +${m.funds}${m.gems ? ` · 재화 +${m.gems}` : ''}${m.sample ? ' · 표본 획득!' : ''}`);
  }
  for (const e of r.explores) parts.push(`${esc(nameOf(s, e.athleteId))}: ${esc(e.place)} 탐험에서 ${exploreText(e)}`);
  for (const h of r.hints) parts.push(`${esc(nameOf(s, h.athleteId))}: 코치에게서 "${esc(SKILLS.find((k) => k.id === h.skillId)?.name)}" 힌트`);
  if (r.seasonEnd) {
    const lg = r.seasonEnd.league;
    parts.push(`<b>시즌 끝</b> · 리그 ${lg.rank}위 · ${lg.to > lg.from ? `${LEAGUE_NAMES[lg.to]} 승격!` : lg.to < lg.from ? `${LEAGUE_NAMES[lg.to]} 강등` : `${LEAGUE_NAMES[lg.to]} 잔류`} · 재화 +${r.seasonEnd.gems}`);
    for (const t of r.seasonEnd.targets) parts.push(`${esc(nameOf(s, t.athleteId))}: 목표 ${t.met ? '달성!' : '실패… 다음 시즌은 슬럼프'}`);
    for (const id of r.seasonEnd.retired) parts.push(`${esc(nameOf(s, id))} 은퇴! 유전자와 코치를 남겼어요`);
  }
  return parts.length ? `<div class="panel"><b>지난 턴 결과</b>${parts.map((p) => `<p class="sub">${p}</p>`).join('')}</div>` : '';
}

// 계획 18·19: 선수 한 명씩, 한 화면(위 턴·체력 → 선수 줄 → 큰 선수 → 능력 5칸 → 훈련 5개 → 휴식·탐험·경기 → 주 버튼). 경기·사건·지난 결과는 아래 판
const canAct = (a: Athlete) => a.career.injured === 0;
const focusedOf = (s: GameState): Athlete | undefined =>
  s.athletes.find((a) => a.id === focus) ?? s.athletes.find((a) => canAct(a) && !choices[a.id]) ?? s.athletes[0];
let sheet: 'race' | 'report' | null = null; // 열린 아래 판 (사건은 있으면 늘 판)

const CHOICE_WORD = (c: Action | undefined): string =>
  !c ? '' : c.kind === 'train' ? STAT_NAMES[c.stat] : c.kind === 'rest' ? '휴식' : c.kind === 'explore' ? '탐험' : '경기';
// 능력 등급 글자: 120 마다 한 단계 (보기용)
const LETTERS = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'];
export const statLetter = (v: number): string => LETTERS[Math.max(0, Math.min(7, Math.floor(v / 120)))];

function pickRow(s: GameState, f: Athlete): string {
  return `<div class="who-row">${s.athletes.map((a) => {
    const state = a.career.injured ? '<span class="pick-state hurt">부상</span>' : choices[a.id] ? `<span class="pick-state done">${CHOICE_WORD(choices[a.id])}</span>` : '';
    return `<button class="who${a === f ? ' on' : ''}" data-act="focus" data-athlete="${esc(a.id)}">${athleteCard(a, 'small')}${state}</button>`;
  }).join('')}<button class="who-rest" data-act="restAll">모두 휴식</button></div>`;
}

function trainee(s: GameState, a: Athlete): string {
  const c = a.career, next = availableRaces(s, a)[0];
  return `<section class="trainee">${athleteCard(a, 'large')}
    <div class="trainee-plate"><span class="grade" style="--grade:${gradeColor(a.grade)}">${gradeName(a.grade)}</span><div class="t trainee-name">${esc(athleteName(a))}</div>
      <div class="sub">${c.injured ? `부상 ${c.injured}턴 · 이번 턴은 쉬어요` : next ? `이번 턴 경기: ${esc(next.name)}` : `${c.season}/${c.length}시즌`}</div></div>
    <span class="cond-chip cond-${c.condition}">컨디션 ${CONDITION[c.condition]}</span></section>
    <div class="stat-row">${STATS.map((k) => { const v = Math.round(c.stats[k]); return `<div class="stat-cell"><small>${STAT_NAMES[k]}</small><b class="t">${v}</b><i>${statLetter(v)}</i></div>`; }).join('')}</div>`;
}

function controls(s: GameState, a: Athlete): string {
  const c = a.career;
  if (c.injured) return '<div class="facil-row hurt"><p class="sub">부상 중엔 훈련할 수 없어요</p></div>';
  const on = (act: Action, raceOnly = false) => ((raceOnly ? sameRace(choices[a.id], act) : same(choices[a.id], act)) ? ' on' : '');
  const attrs = (act: Action) => `data-act="pick" data-athlete="${esc(a.id)}" data-action='${esc(JSON.stringify(act))}'`;
  const facil = STATS.map((k) => {
    const p = trainPreview(s, a, k), act: Action = { kind: 'train', stat: k };
    return `<button class="facil${on(act)}" ${attrs(act)}>${icon(k)}<b>${STAT_NAMES[k]}</b><span class="gain t">+${p.gain}</span>${p.fail ? `<small class="fail">실패 ${p.fail}%</small>` : ''}</button>`;
  }).join('');
  const rest: Action = { kind: 'rest' }, explore: Action = { kind: 'explore' };
  const races = availableRaces(s, a), picked = choices[a.id]?.kind === 'race';
  return `<div class="facil-row">${facil}</div>
    <div class="act-row"><button class="act${on(rest)}" ${attrs(rest)}>${icon('rest')}휴식<small>+50</small></button>
      <button class="act${on(explore)}" ${attrs(explore)} ${c.hp < EXPLORE_HP ? 'disabled' : ''}>${icon('explore')}탐험<small>체력 20</small></button>
      <button class="act race${picked ? ' on' : ''}" data-act="raceSheet" ${races.length ? '' : 'disabled'}>${icon('run')}경기${races.length ? `<small>${races.length}개</small>` : ''}</button></div>`;
}

function raceSheet(s: GameState, a: Athlete): string {
  const attrs = (act: Action) => `data-act="pick" data-athlete="${esc(a.id)}" data-action='${esc(JSON.stringify(act))}'`;
  const list = availableRaces(s, a).map((r) => {
    const act: Action = { kind: 'race', raceId: r.id, strategy: strategyOf(a, r) };
    return `<button class="train race${sameRace(choices[a.id], act) ? ' on' : ''}" ${attrs(act)}>${icon(r.event)}<b>${esc(r.name)}</b><small>${r.kind === 'cup' ? '컵 대회' : '정규전'} · ${DIST[r.distance]}</small></button>`;
  }).join('');
  return `<div class="sheet"><div class="sheet-head"><b class="t">${esc(athleteName(a))} 경기 고르기</b><button class="btn-sub" data-act="closeSheet">확인</button></div>${list}${raceView(s, a)}</div>`;
}

export function turnHtml(s: GameState): string {
  const missing = unchosenCount(s);
  const f = focusedOf(s);
  const hp = f ? Math.round(f.career.hp) : 0;
  const head = `<div class="tr-head"><div class="turnbox"><b class="t">${s.turn}</b><small>/ 24턴</small></div>
    <div class="energy"><small>${f ? `${esc(athleteName(f))} 체력 ${hp} / 100` : `시즌 ${s.season}`}</small><div class="energy-bar"><i style="width:${hp}%"></i></div></div></div>`;
  if (!f) {
    return `${head}<p class="empty">연구소에 선수가 없어요. 턴만 넘어가요.<br><a class="btn-sub" href="#gacha">뽑기로 선수 데려오기</a></p>
      <button class="btn-main" data-act="end">다음 턴으로</button>`;
  }
  const sheets = s.pending.length ? `<div class="sheet">${eventsView(s)}</div>`
    : sheet === 'race' ? raceSheet(s, f)
    : sheet === 'report' && last ? `<div class="sheet"><div class="sheet-head"><b class="t">지난 턴 결과</b><button class="btn-sub" data-act="closeSheet">닫기</button></div>${reportView(s, last)}</div>` : '';
  return `${head}${pickRow(s, f)}${trainee(s, f)}${controls(s, f)}
    ${missing ? `<button class="btn-main" data-act="nextWho">다음 선수로 <small>아직 ${missing}명 남았어요</small></button>`
      : `<button class="btn-main" data-act="end" ${s.pending.length ? 'disabled' : ''}>다음 턴으로</button>`}
    ${last && sheet !== 'report' ? '<button class="link last-report" data-act="openReport">지난 턴 결과 보기</button>' : ''}
    ${sheets}`;
}

export function turnAct(s: GameState, act: string, data: DOMStringMap): string | void {
  if (act === 'reset') { choices = {}; focus = undefined; last = null; sheet = null; openPreview.clear(); } // 새 게임·시험
  if (act === 'focus') { focus = data.athlete; sheet = null; }
  if (act === 'nextWho') { focus = s.athletes.find((a) => canAct(a) && !choices[a.id])?.id ?? focus; sheet = null; }
  if (act === 'raceSheet') sheet = 'race';
  if (act === 'openReport') sheet = 'report';
  if (act === 'closeSheet') sheet = null;
  if (act === 'pick') {
    const id = data.athlete!, next: Action = JSON.parse(data.action!);
    choices[id] = pickChoice(choices[id], next);
    // 경기는 작전을 골라야 하니 그대로, 나머지는 다음 안 고른 선수로
    if (next.kind !== 'race') { sheet = null; focus = s.athletes.find((a) => a.id !== id && canAct(a) && !choices[a.id])?.id ?? id; }
  }
  if (act === 'strategy') { const c = choices[data.athlete!]; if (c?.kind === 'race') c.strategy = data.strategy as Strategy; }
  if (act === 'preview') { const id = data.athlete!; if (!openPreview.delete(id)) openPreview.add(id); }
  if (act === 'replay' && last) void play(last.races.filter((r) => r.raceId === data.race));
  if (act === 'restAll') for (const a of s.athletes) if (!choices[a.id]) choices[a.id] = { kind: 'rest' };
  if (act === 'event') { const r = resolveEvent(s, data.athlete!, Number(data.opt) as 0 | 1); if (!r.ok) return r.reason; }
  if (act === 'end') {
    const r = endTurn(s, choices);
    if (!r.ok) return r.reason;
    last = r.value;
    recordTurn(s, today(), last);
    choices = {};
    focus = undefined;
    sheet = reportView(s, last) ? 'report' : null; // 휴식만 한 턴은 보여 줄 결과가 없음
    openPreview.clear();
    // 경기를 다 본 뒤 표본 상자
    const boxes = reportSamples(last).map((id) => sampleReveal(s, id)).filter((x) => x !== null);
    void play(last.races).then(() => { if (boxes.length) void reveal(boxes); });
  }
}

register('turn', { title: '훈련', fit: true, render: turnHtml, act: turnAct });
