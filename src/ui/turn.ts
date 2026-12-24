// 턴 화면 (계획 20): 연구소 두 선수를 나란히, 훈련 칸 코치, 추천대로, 턴 넘기기. 경기 턴은 경기 판(작전·체력 경고·경기 시작)
import { coachesAt } from '../core/coaching';
import type { ExploreResult } from '../core/explore';
import { EVENTS } from '../data/events';
import { lineOf, NEMESIS_LEADER, NEMESIS_LINES } from '../data/nemesis';
import { COACHES } from '../data/coaches';
import { PERSONALITY_NAMES, TRAIT_NAMES } from '../data/loci';
import { TRAIT_RACE } from '../data/raceEffects';
import { LEAGUE_NAMES, leagueRaces, type RaceDef } from '../data/races';
import { SKILLS } from '../data/skills';
import { express } from '../core/genome';
import { entrantOf, fitMark, fitScore, keyStats, score, statWeight, STRATEGIES, strategyOf, type Strategy } from '../core/race';
import { RIVAL_STYLES, rivalEntrants } from '../core/rivals';
import { STATS, type Athlete, type GameState, type Stat } from '../core/state';
import { failChance } from '../core/training';
import { NEMESIS_ID } from '../core/nemesis';
import { endTurn, previewRace, raceToday, resolveEvent, upcomingRace, type Action, type TurnReport } from '../core/turn';
import { commit, esc, getState, register } from './app';
import { athleteCard, defCard } from './card';
import { recordTurn, today } from './missions';
import { icon } from './icons';
import { reveal, sampleReveal } from './reveal';
import { APT_NAMES, athleteName, fieldNote, gradeColor, gradeName, personName, STAT_NAMES, strengthWord, trainPreview } from './format';

let choices: Record<string, Action> = {};
let last: TurnReport | null = null;
let focus: string | undefined; // 훈련 칸을 누르면 이 선수 것
let sheet: 'report' | null = null; // 열린 아래 판 (사건은 있으면 늘 판)
let grew: Record<string, Partial<Record<Stat, number>>> = {}; // 지난 턴에 오른 양: 막대가 차오르는 연출 (다른 손을 대면 지움)
const openPreview = new Set<string>(); // 출전 선수 보기를 펼친 선수

const canAct = (a: Athlete) => a.career.injured === 0;
// 부상이 아닌데 이번 턴 행동을 안 고른 선수 수 (연구소 홈 버튼에도 보임). 경기 턴은 고를 것 없음
export const unchosenCount = (s: GameState): number => (raceToday(s) ? 0 : s.athletes.filter((a) => canAct(a) && !choices[a.id]).length);

const CONDITION = ['최악', '나쁨', '보통', '좋음', '최고'];
const DIST: Record<string, string> = { short: '단거리', mile: '마일', middle: '중거리', long: '장거리' };
const SHORT: Record<Strategy, string> = { front: '선두', stalker: '선행', mid: '중단', closer: '추입' };
const nameOf = personName;

// 능력 등급 글자: 120 마다 한 단계 (보기용), 막대는 다음 글자까지
const LETTERS = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'];
export const statLetter = (v: number): string => LETTERS[Math.max(0, Math.min(7, Math.floor(v / 120)))];
const letterPct = (v: number) => (v >= 840 ? 100 : Math.round((v % 120) / 1.2));

// 추천: 체력이 낮으면 휴식, 아니면 가장 많이 오르는 칸 (같으면 다음 경기에 중요한 능력)
export function recommend(s: GameState, a: Athlete): Action {
  const race = upcomingRace(s);
  // 실패하면 3 ~ 6턴 부상이라 실패 확률이 있으면 쉼. 다음 턴이 경기면 체력 60 은 남김
  if (!canAct(a) || failChance(a) > 0 || (race?.turn === s.turn + 1 && a.career.hp < 60)) return { kind: 'rest' };
  const val = (k: Stat) => trainPreview(s, a, k).gain + (race ? statWeight(race, k) : 0);
  return { kind: 'train', stat: STATS.reduce((best, k) => (val(k) > val(best) ? k : best), STATS[0]) };
}

function nextRaceHtml(s: GameState): string {
  const r = upcomingRace(s);
  if (!r) return '<div class="next-strip"><small>이번 시즌 경기는 끝났어요</small></div>';
  const when = r.turn === s.turn ? '<b class="now">이번 턴 경기!</b>' : r.turn === s.turn + 1 ? '<b class="now soon">다음 턴 경기!</b>' : `다음 경기까지 ${r.turn - s.turn}턴`;
  return `<div class="next-strip"><small>${when} ${r.kind === 'cup' ? '컵 대회' : '정규전'}, ${DIST[r.distance]}</small>
    <b class="t">${esc(r.name)}</b><small class="key">중요 ${keyStats(r).map((k) => `<b>${STAT_NAMES[k]}</b>`).join(' ')}</small></div>`;
}

const CHOICE_WORD = (c: Action | undefined): string => (!c ? '훈련을 골라 주세요' : c.kind === 'train' ? `${STAT_NAMES[c.stat]} 훈련` : c.kind === 'rest' ? '휴식' : '경기');

function column(s: GameState, a: Athlete, on: boolean): string {
  const c = a.career, g = grew[a.id] ?? {};
  const lines = STATS.map((k) => {
    const v = Math.round(c.stats[k]), up = g[k], from = up ? v - up : v;
    const rank = up && statLetter(from) !== statLetter(v) ? `<em class="rankup">${STAT_NAMES[k]} ${statLetter(from)} → ${statLetter(v)}</em>` : '';
    return `<div class="sline${up ? ' grow' : ''}${rank ? ' up' : ''}" style="--from:${up && !rank ? letterPct(from) : 0}%;--to:${letterPct(v)}%"><small>${STAT_NAMES[k]}</small><i>${statLetter(v)}</i><b class="t">${v}</b>${up ? `<span class="plus">+${Math.round(up)}</span>` : ''}<span class="sbar"><u></u></span>${rank}</div>`;
  }).join('');
  const state = c.injured ? `<span class="pick-state hurt">부상 ${c.injured}턴</span>` : raceToday(s) ? '<span class="pick-state done">출전</span>'
    : `<span class="pick-state${choices[a.id] ? ' done' : ''}">${CHOICE_WORD(choices[a.id])}</span>`;
  return `<div class="duo-col${on ? ' on' : ''}" data-act="focus" data-athlete="${esc(a.id)}">
    <div class="duo-art">${athleteCard(a, 'large')}${state}</div><div class="duo-id"><span class="grade" style="--grade:${gradeColor(a.grade)}">${gradeName(a.grade)}</span>
      <b class="t">${esc(athleteName(a))}</b><small>컨디션 ${CONDITION[c.condition]}, ${c.season}/${c.length}시즌</small></div>
    <div class="hpline"><small>체력 ${Math.round(c.hp)}</small><span class="energy-bar"><i style="width:${c.hp}%"></i></span></div>
    ${lines}</div>`;
}

// 코치 얼굴: 뽑기 코치는 그 그림, 은퇴 코치는 선수 시절 그림, 없으면 첫 글자
function coachFace(s: GameState, id: string): string {
  const r = s.retiredCoaches.find((x) => x.id === id);
  const art = COACHES.some((k) => k.id === id) ? defCard(id, 'small') : defCard(r?.characterId, 'small');
  return `<span class="coach-face">${art || esc((COACHES.find((k) => k.id === id)?.name ?? '코')[0])}</span>`;
}

function trainControls(s: GameState, f: Athlete): string {
  const attrs = (act: Action) => `data-act="pick" data-athlete="${esc(f.id)}" data-action='${esc(JSON.stringify(act))}'`;
  const marks = (pred: (c: Action | undefined) => boolean) => s.athletes.filter((a) => pred(choices[a.id]))
    .map((a) => `<span class="who-dot${a === f ? ' me' : ''}">${esc(athleteName(a)[0])}</span>`).join('');
  const facil = STATS.map((k) => {
    const p = trainPreview(s, f, k), act: Action = { kind: 'train', stat: k }, here = coachesAt(s, k);
    const picked = (c: Action | undefined) => c?.kind === 'train' && c.stat === k;
    return `<button class="facil${picked(choices[f.id]) ? ' on' : ''}${here.length >= 2 ? ' hot' : ''}" ${attrs(act)}>
      <span class="coaches">${here.map((c) => coachFace(s, c.id)).join('')}</span>${icon(k)}<b>${STAT_NAMES[k]}</b><span class="gain t">+${p.gain}</span>
      ${p.fail ? `<small class="fail">실패 ${p.fail}%</small>` : ''}<span class="who-dots">${marks(picked)}</span></button>`;
  }).join('');
  const rest: Action = { kind: 'rest' };
  return `<div class="facil-row">${facil}</div>
    <div class="act-row two"><button class="act${choices[f.id]?.kind === 'rest' ? ' on' : ''}" ${attrs(rest)}>${icon('rest')}휴식<small>+50</small><span class="who-dots">${marks((c) => c?.kind === 'rest')}</span></button>
      <button class="act" data-act="recommend">${icon('train')}추천대로 고르기</button></div>`;
}

const pickedStrategy = (a: Athlete, race: RaceDef): Strategy => {
  const c = choices[a.id];
  return (c?.kind === 'race' && c.raceId === race.id && c.strategy) || strategyOf(a, race);
};

function raceLabel(s: GameState, id: string, owner: string): string {
  if (owner.startsWith('guest')) return `${LEAGUE_NAMES[Number(owner.slice(5))]} 선수`;
  return RIVAL_STYLES[owner] ? `${nameOf(s, id)} (${RIVAL_STYLES[owner].short})` : nameOf(s, id);
}

// 경기 턴 (계획 25 배치): 경기 이름, 숙적과 마주 선 우리 선수, 선수마다 작전(맞춤 ◎○△)과 체력 경고, 상대 보기 (12-17 사용자 결정: 상대를 보고 매판 전략)
function raceControls(s: GameState, race: RaceDef): string {
  const mine = s.athletes.filter(canAct), others = rivalEntrants(s, race);
  const counts: Record<Strategy, number> = { front: 0, stalker: 0, mid: 0, closer: 0 };
  for (const x of mine) counts[pickedStrategy(x, race)]++;
  for (const e of others) counts[e.strategy]++;
  const note = fieldNote(counts);
  const rows = mine.map((a) => {
    const p = express(a.genome), st = pickedStrategy(a, race), hp = Math.round(a.career.hp);
    return `<div class="prep-row"><div class="who">${athleteCard(a, 'small')}<div><b>${esc(athleteName(a))}</b> <span class="grade" style="--grade:${gradeColor(a.grade)}">${gradeName(a.grade)}</span>
      ${hp < 70 ? `<small class="warn">체력 ${hp} · 막판에 처질 수 있음</small>` : `<small>체력 ${hp}, 컨디션 ${CONDITION[a.career.condition]}</small>`}</div></div>
      <div class="seg">${STRATEGIES.map((k) => `<button class="${st === k ? 'on' : ''}" data-act="strategy" data-athlete="${esc(a.id)}" data-strategy="${k}">${APT_NAMES[k]}<small>${fitMark(fitScore(p.aptitude, p.personality, k, race.distance))}</small></button>`).join('')}</div></div>`;
  }).join('');
  const open = openPreview.has('field');
  const me = mine[0] ? score(entrantOf(s, mine[0], race), race) : 1;
  const row = (name: string, grade: number, st: Strategy, personality: string, apt: Record<string, string>, traits: string[], word: string) =>
    `<p class="sub"><span class="grade" style="--grade:${gradeColor(grade as never)}">${gradeName(grade as never)}</span> <b>${esc(name)}</b>
      · ${APT_NAMES[st]} · ${PERSONALITY_NAMES[personality] ?? ''} · ${APT_NAMES[race.event]} ${race.event === 'mixed' ? apt.run + apt.swim + apt.fly : apt[race.event]} ${DIST[race.distance]} ${apt[race.distance]}
      ${traits.filter((k) => TRAIT_RACE[k]).map((k) => `· ${TRAIT_NAMES[k]}`).join(' ')}${word ? ` · <b>${word}</b>` : ''}</p>`;
  const face = mine[0] ?? s.athletes[0];
  return `<div class="prep-head">이번 턴 경기, ${race.kind === 'cup' ? '컵 대회' : '정규전'} ${DIST[race.distance]}<b class="t">${esc(race.name)}</b><small>중요한 능력 ${keyStats(race).map((k) => STAT_NAMES[k]).join(', ')}</small></div>
    <section class="versus"><div>${athleteCard(face, 'large')}</div><div>${defCard(NEMESIS_LEADER.characterId, 'large')}</div><b>대결</b></section>
    ${nemesisBubble(s, lineOf(NEMESIS_LINES.race, s.season, s.turn))}
    <div class="prep-rows">${rows || '<p class="sub">다친 선수는 이번 경기를 쉬어요</p>'}</div>
    <div class="well field"><span>${note || STRATEGIES.map((k) => `${SHORT[k]} ${counts[k]}`).join(', ')}</span><button class="link" data-act="preview">상대 ${others.length}명 보기</button></div>
    ${open ? `<div class="sheet"><div class="sheet-head"><b class="t">상대 선수</b><button class="btn-sub" data-act="preview">닫기</button></div>
      <p class="sub">${STRATEGIES.map((k) => `${APT_NAMES[k]} ${counts[k]}명`).join(', ')}</p>${others.map((e) => row(raceLabel(s, e.id, e.owner), e.grade, e.strategy, e.personality, e.aptitude, e.traits, strengthWord(score(e, race) / me))).join('')}</div>` : ''}`;
}

// 숙적 말풍선 (계획 24): 얼굴, 말, 전적
export function nemesisBubble(s: GameState, line: string): string {
  const n = s.nemesis ?? { w: 0, l: 0 };
  return `<div class="nemesis"><span class="nemesis-face">${defCard(NEMESIS_LEADER.characterId, 'small')}</span>
    <p><small>${esc(NEMESIS_LEADER.title)} ${esc(NEMESIS_LEADER.name)}</small>"${esc(line)}"<em>숙적 전적 ${n.w}승 ${n.l}패</em></p></div>`;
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
export const pickChoice = (prev: Action | undefined, next: Action): Action =>
  (prev?.kind === 'race' && next.kind === 'race' && prev.raceId === next.raceId ? prev : next);

// ?demo=1#watch: 데모 상태로 스프린트·원형·코너·허들 정규전과 복합(제네시스 컵)을 한 번씩 돌려 바로 봄 (저장 안 함)
export function demoWatch(s: GameState): void {
  const races: TurnReport['races'] = [];
  const all = leagueRaces(s.league);
  const defs = (['run', 'swim', 'fly', 'hurdle', 'mixed'] as const).map((ev) => all.find((r) => r.event === ev)).filter((r): r is RaceDef => !!r);
  for (const r of defs) {
    s.turn = r.turn;
    s.pending = [];
    for (const a of s.athletes) { a.career.hp = 100; a.career.injured = 0; }
    // 컷인을 보려고 데모 선수에게 기술을 줌
    s.athletes.forEach((a, i) => { a.career.skills = [...new Set([...a.career.skills, ['lastSpurt', 'startDash', 'straightBurst', 'clutch', 'comeback'][i % 5], ...(i === 0 ? ['u:serin'] : [])])]; });
    const res = endTurn(s, {});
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

// 막대로 보이는 훈련 결과는 빼고, 글로 알릴 것만 (실패, 경기, 탐험, 힌트, 시즌 끝)
function reportView(s: GameState, r: TurnReport): string {
  const parts: string[] = [];
  for (const t of r.trained) if (t.outcome.failed) parts.push(`${esc(nameOf(s, t.athleteId))}: 훈련 실패! 부상 ${t.outcome.injured ?? 0}턴`);
  for (const race of r.races) {
    const label = (id: string) => race.labels[id] || nameOf(s, id);
    parts.push(`<b>${esc(race.name)}</b> <button class="link" data-act="replay" data-race="${esc(race.raceId)}">다시 보기</button> — ${race.order.slice(0, 5).map((id, i) => `${i + 1}. ${esc(label(id))}`).join(' · ')}`);
    if (race.nemesis) parts.push(race.nemesis === 'win' ? `<b>숙적 ${esc(NEMESIS_LEADER.name)}의 연구소를 앞섰어요!</b>` : `숙적 ${esc(NEMESIS_LEADER.name)}의 연구소에 졌어요`);
    for (const m of race.mine) parts.push(`${esc(nameOf(s, m.athleteId))} ${m.place}등 · 자금 +${m.funds}${m.gems ? ` · 재화 +${m.gems}` : ''}${m.sample ? ' · 표본 획득!' : ''}`);
  }
  for (const h of r.hints) parts.push(`${esc(nameOf(s, h.athleteId))}: 코치에게서 "${esc(SKILLS.find((k) => k.id === h.skillId)?.name)}" 힌트`);
  if (r.seasonEnd) {
    for (const t of r.seasonEnd.targets) parts.push(`${esc(nameOf(s, t.athleteId))}: 목표 ${t.met ? '달성!' : '실패… 다음 시즌은 슬럼프'}`);
    for (const id of r.seasonEnd.retired) parts.push(`${esc(nameOf(s, id))} 은퇴! 유전자와 코치를 남겼어요${s.hall?.some((h) => h.id === id) ? ' · <a href="#hall">명예의 전당</a>에 올랐어요' : ''}`);
  }
  for (const e of r.explores) parts.push(`${esc(nameOf(s, e.athleteId))}: 시즌 사이 ${esc(e.place)} 탐험에서 ${exploreText(e)}`);
  const list = parts.length ? `<div class="panel">${parts.map((p) => `<p class="sub">${p}</p>`).join('')}</div>` : '';
  return r.seasonEnd ? seasonView(s, r.seasonEnd) + list : list;
}

// 시즌 결과 (계획 24): 승격·잔류·강등 큰 글(강등은 크게 붉게), 순위표, 숙적 말
function seasonView(s: GameState, e: NonNullable<TurnReport['seasonEnd']>): string {
  const lg = e.league, kind = lg.to > lg.from ? 'up' : lg.to < lg.from ? 'down' : 'stay';
  const word = { up: `${LEAGUE_NAMES[lg.to]} 승격!`, down: `${LEAGUE_NAMES[lg.to]}로 강등`, stay: `${LEAGUE_NAMES[lg.to]} 잔류` }[kind];
  const name = (k: string) => (k === 'me' ? '우리 연구소' : s.rivals.find((l) => l.id === k)?.name ?? '');
  const theirRank = e.table.findIndex(([k]) => k === NEMESIS_ID) + 1, myRank = e.table.findIndex(([k]) => k === 'me') + 1;
  return `<div class="season-end ${kind}"><small>시즌 ${s.season - 1} 결과 · ${lg.rank}위</small><strong class="t">${word}</strong><span>재화 +${e.gems}</span></div>
    <table class="season-table">${e.table.map(([k, v], i) => `<tr class="${k === 'me' ? 'me' : ''}"><td>${i + 1}</td><td>${esc(name(k))}${k === NEMESIS_ID ? ' <small>숙적</small>' : ''}</td><td>${v}점</td></tr>`).join('')}</table>
    ${theirRank ? nemesisBubble(s, lineOf(theirRank < myRank ? NEMESIS_LINES.won : NEMESIS_LINES.season, s.season, s.turn)) : ''}`;
}

const focusedOf = (s: GameState): Athlete | undefined =>
  s.athletes.find((a) => a.id === focus && canAct(a)) ?? s.athletes.find((a) => canAct(a) && !choices[a.id]) ?? s.athletes.find(canAct);

export function turnHtml(s: GameState): string {
  const race = raceToday(s), f = focusedOf(s), missing = unchosenCount(s);
  const head = `<div class="tr-head"><div class="turnbox"><b class="t">${s.turn}</b><small>/ 24턴</small></div>${nextRaceHtml(s)}</div>`;
  if (!s.athletes.length) {
    return `${head}<p class="empty">연구소에 선수가 없어요. 턴만 넘어가요.<br><a class="btn-sub" href="#gacha">뽑기로 선수 데려오기</a></p>
      <button class="btn-main" data-act="end">턴 넘기기</button>`;
  }
  const duo = `<section class="duo${s.athletes.length > 1 ? '' : ' one'}">${s.athletes.map((a) => column(s, a, !race && a === f)).join('')}</section>`;
  const controls = race ? raceControls(s, race) : f ? trainControls(s, f) : '<div class="facil-row hurt"><p class="sub">모두 다쳐서 이번 턴은 쉬어요</p></div>';
  const who = f && missing ? s.athletes.find((a) => canAct(a) && !choices[a.id]) : undefined;
  const main = race && !s.athletes.some(canAct) ? `<button class="btn-main" data-act="end" ${s.pending.length ? 'disabled' : ''}>턴 넘기기 <small>모두 다쳐서 이번 경기는 쉬어요</small></button>`
    : race ? `<button class="btn-main" data-act="end" ${s.pending.length ? 'disabled' : ''}>경기 시작 <small>${esc(race.name)}</small></button>`
    : who ? `<button class="btn-main" data-act="nextWho" disabled>턴 넘기기 <small>${esc(athleteName(who))} 훈련을 골라 주세요</small></button>`
    : `<button class="btn-main" data-act="end" ${s.pending.length ? 'disabled' : ''}>턴 넘기기</button>`;
  const sheets = s.pending.length ? `<div class="sheet">${eventsView(s)}</div>`
    : sheet === 'report' && last ? `<div class="sheet"><div class="sheet-head"><b class="t">${last.seasonEnd ? '시즌 결과' : '지난 턴 결과'}</b><button class="btn-sub" data-act="closeSheet">닫기</button></div>${reportView(s, last)}</div>` : '';
  return `${race ? '' : head + duo}${controls}${main}
    ${last && sheet !== 'report' && reportView(s, last) ? '<button class="link last-report" data-act="openReport">지난 턴 결과 보기</button>' : ''}${sheets}`;
}

export function turnAct(s: GameState, act: string, data: DOMStringMap): string | void {
  grew = {};
  if (act === 'reset') { choices = {}; focus = undefined; last = null; sheet = null; openPreview.clear(); } // 새 게임·시험
  if (act === 'focus') focus = data.athlete;
  if (act === 'openReport') sheet = 'report';
  if (act === 'closeSheet') sheet = null;
  if (act === 'pick') {
    const id = data.athlete!;
    choices[id] = pickChoice(choices[id], JSON.parse(data.action!));
    focus = s.athletes.find((a) => a.id !== id && canAct(a) && !choices[a.id])?.id ?? id; // 다음 안 고른 선수로
  }
  if (act === 'recommend') for (const a of s.athletes) if (canAct(a)) choices[a.id] = recommend(s, a);
  if (act === 'strategy') {
    const race = raceToday(s);
    if (race) choices[data.athlete!] = { kind: 'race', raceId: race.id, strategy: data.strategy as Strategy };
  }
  if (act === 'preview' && !openPreview.delete('field')) openPreview.add('field');
  if (act === 'replay' && last) void play(last.races.filter((r) => r.raceId === data.race));
  if (act === 'event') { const r = resolveEvent(s, data.athlete!, Number(data.opt) as 0 | 1); if (!r.ok) return r.reason; }
  if (act === 'end') {
    const race = raceToday(s);
    if (race) return startRace(s, race);
    // 불러오기 등으로 턴이 바뀌어 남은 경기 선택은 버림
    const r = endTurn(s, Object.fromEntries(Object.entries(choices).filter(([, c]) => c.kind !== 'race')));
    if (!r.ok) return r.reason;
    afterTurn(s, r.value);
    void play(last!.races).then(() => revealSamples(s));
    const next = upcomingRace(s);
    if (next?.turn === s.turn + 1) return `다음 턴은 ${next.name} 경기! 체력을 챙겨 두세요`;
    if (next?.turn === s.turn) return `이번 턴은 ${next.name}! 작전을 골라 주세요`;
  }
}

// 턴이 넘어간 뒤: 결과 판, 막대 연출, 임무 기록
function afterTurn(s: GameState, r: TurnReport): void {
  last = r;
  recordTurn(s, today(), last);
  for (const t of last.trained) if (!t.outcome.failed) grew[t.athleteId] = t.outcome.gains;
  choices = {};
  focus = undefined;
  sheet = reportView(s, last) ? 'report' : null; // 훈련만 한 턴은 막대로 보여 줌
  openPreview.clear();
}

const revealSamples = (s: GameState) => {
  const boxes = last ? reportSamples(last).map((id) => sampleReveal(s, id)).filter((x) => x !== null) : [];
  if (boxes.length) void reveal(boxes);
};

// 경기 (계획 21): "경기 시작"을 누르면 고른 작전을 저장에 적어 두고(앱을 닫아도 스퍼트 없이 결과), 경기 화면에서 스퍼트를 받은 뒤 턴을 넘김
const liveActions = (s: GameState): Record<string, Action> => {
  const race = raceToday(s);
  return race && s.raceLive ? Object.fromEntries(Object.entries(s.raceLive.strategies).map(([id, strategy]) => [id, { kind: 'race', raceId: race.id, strategy }])) : {};
};
const liveNow = (s: GameState) => s.raceLive?.season === s.season && s.raceLive.turn === s.turn;

function startRace(s: GameState, race: RaceDef): string | void {
  if (s.pending.length) return '먼저 사건을 골라야 함';
  if (playing && liveNow(s)) return; // 검토: 경기 화면을 받는 동안 두 번 누름
  const runners = s.athletes.filter(canAct);
  s.raceLive = { season: s.season, turn: s.turn, strategies: Object.fromEntries(runners.map((a) => [a.id, pickedStrategy(a, race)])) };
  if (!runners.length) return finishRace(s); // 모두 다쳐 볼 경기가 없음
  void runLive(s);
}

async function runLive(s: GameState): Promise<void> {
  const first = previewRace(s, liveActions(s), {});
  if (first) {
    playing = true;
    try {
      const { watch } = await import('../race/viewer');
      await watch([first], (id) => nameOf(s, id), { ids: Object.keys(s.raceLive?.strategies ?? {}), spurt: (id, t) => liveSpurt(s, id, t) });
    } catch {
      // 검토: 경기 화면 조각을 못 받거나(배포 뒤 옛 탭) 그리다 멈추면 화면 없이 결과
    } finally {
      playing = false;
    }
  }
  finishRace(s);
  if (getState() === s) commit(); // 시험에서는 앱 상태가 없음
  revealSamples(s);
}

// 경기 중 스퍼트 버튼: 그 스퍼트까지 넣어 다시 계산한 경기 (누른 시각 전까지는 같음). 한 선수는 한 번.
// 누른 스퍼트는 진행 중 경기에 저장 (검토: 앱을 닫았다 열어 무리한 스퍼트를 무르지 못하게)
export function liveSpurt(s: GameState, id: string, t: number): TurnReport['races'][number] | null {
  const live = s.raceLive;
  if (!live || live.spurts?.[id] !== undefined) return null;
  live.spurts = { ...live.spurts, [id]: t };
  if (getState() === s) commit();
  return previewRace(s, liveActions(s), live.spurts);
}

// 경기 화면이 끝나면(또는 다시 열었을 때) 실제로 턴을 넘김
export function finishRace(s: GameState): string | void {
  const live = s.raceLive;
  if (!live) return;
  const actions = liveActions(s);
  delete s.raceLive;
  if (live.season !== s.season || live.turn !== s.turn) return;
  const r = endTurn(s, actions, live.spurts ?? {});
  if (!r.ok) return r.reason;
  afterTurn(s, r.value);
}

// 앱을 다시 열었을 때 끝나지 않은 경기: 같은 턴이면 그때까지 누른 스퍼트로 결과. 턴을 넘겼으면 true
export function resumeRace(s: GameState): boolean {
  if (!s.raceLive) return false;
  const turn = s.turn;
  finishRace(s);
  return s.turn !== turn;
}

register('turn', { title: '훈련', fit: true, render: turnHtml, act: turnAct });
