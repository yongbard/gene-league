// 턴 진행, 선택지 사건, 시즌 끝 (설계 6-6, 9, 계획 2 작업 7)
import { EVENTS } from '../data/events';
import { LEAGUE_COUNT, LEAGUE_NAMES, leagueRaces, type RaceDef } from '../data/races';
import { retire } from './birth';
import { statCap } from './career';
import { afterTraining, boardOf, eventChanceBonus, recoveryBonus, trainingBonus } from './coaching';
import { explore, type ExploreResult } from './explore';
import { express, randomGenome } from './genome';
import type { Grade } from './grades';
import { APT_MULT, entrantOf, eventFit, placeCondition, prize, sampleChance, score, STRATEGIES, type Look, type Strategy } from './race';
import { simulateRace, type Replay } from './sim';
import { rand, randInt } from './rng';
import { newRivals, rivalEntrants, rivalSeasonEnd, rivalTurn } from './rivals';
import { recordNemesis } from './nemesis';
import { newId, resetStandings, STATS, type Athlete, type GameState, type Result, type Stat, type Target } from './state';
import { breakLevelOf, driftCondition, rest, train, type TrainOutcome } from './training';

export const SEASON_TURNS = 24;
export const TURN_FUNDS = 100; // 12-17 사용자 조정: 40 → 100 (한 시즌 합성 12번쯤)
// 탐험은 행동이 아님 (계획 20: 경기 일정 중엔 못 함 → 시즌이 바뀔 때 한 번)
export type Action = { kind: 'train'; stat: Stat } | { kind: 'rest' } | { kind: 'race'; raceId: string; strategy?: Strategy };

// 경기 화면용 (저장 안 함, 계획 3)
export interface RaceShow {
  strategies: Record<string, Strategy>;
  event: RaceDef['event']; distance: RaceDef['distance']; kind: RaceDef['kind'];
  runners: { id: string; grade: Grade; look: Look; skills: string[]; characterId?: string }[];
  replay: Replay;
}

export interface RaceMine { athleteId: string; place: number; funds: number; gems: number; sample?: string }

export interface TurnReport {
  trained: { athleteId: string; outcome: TrainOutcome }[];
  // name·labels 를 담아 둠: 시즌 끝에 리그가 바뀌거나 컵 손님이라도 결과 화면이 이름을 찾을 수 있게 (내 선수 이름표는 빈 글)
  races: { raceId: string; name: string; order: string[]; labels: Record<string, string>; mine: RaceMine[]; show: RaceShow; nemesis?: 'win' | 'lose' }[];
  hints: { athleteId: string; skillId: string }[];
  events: { athleteId: string; eventId: string }[];
  explores: ExploreResult[]; // 탐험 (계획 11). 계획 20 부터 시즌이 바뀔 때만
  seasonEnd?: { retired: string[]; targets: { athleteId: string; met: boolean }[]; gems: number; league: { rank: number; from: number; to: number }; table: [string, number][] };
}

// 이번 턴 경기 (계획 20: 3턴마다, 다치지 않은 선수는 반드시 나감)
export const raceToday = (s: GameState): RaceDef | undefined => leagueRaces(s.league).find((r) => r.turn === s.turn);
// 이번 턴 포함 가장 가까운 경기
export const upcomingRace = (s: GameState): RaceDef | undefined => leagueRaces(s.league).filter((r) => r.turn >= s.turn).sort((a, b) => a.turn - b.turn)[0];

export const LEAGUE_POINTS = [10, 7, 5, 4, 3, 2, 1];

// 목표: 남은 경기(3턴 뒤부터) 중 종목·거리 적성이 가장 맞는 경기, 순위는 지금 세기로 본 예상 순위에서 6턴마다 한 칸 올림
function targetFor(s: GameState, a: Athlete): Target | null {
  const apt = express(a.genome).aptitude;
  const fit = (r: RaceDef) => eventFit(apt, r.event) * APT_MULT[apt[r.distance]];
  const race = leagueRaces(s.league).filter((r) => r.turn >= s.turn + 3)
    .sort((x, y) => fit(y) - fit(x) || y.turn - x.turn)[0];
  if (!race) return null;
  const mine = score(entrantOf(s, a, race), race);
  const rank = 1 + rivalEntrants(s, race).filter((e) => score(e, race) > mine).length;
  return { raceId: race.id, place: Math.max(1, rank - Math.floor((race.turn - s.turn) / 6)), met: false };
}

export function setTargets(s: GameState): void {
  for (const a of s.athletes) a.career.target = targetFor(s, a);
}

// 정규전 연구소 점수: 연구소마다 가장 잘한 1명만 (라이벌은 1명씩 나옴, 계획 9)
function addPoints(s: GameState, order: string[]): void {
  const ownerOf = new Map<string, string>(s.athletes.map((a) => [a.id, 'me']));
  for (const lab of s.rivals) for (const a of [...lab.athletes, lab.ace]) ownerOf.set(a.id, lab.id);
  const counted: Record<string, number> = {};
  order.forEach((id, i) => {
    const o = ownerOf.get(id);
    if (!o || (counted[o] = (counted[o] ?? 0) + 1) > 1) return;
    s.standings[o] = (s.standings[o] ?? 0) + (LEAGUE_POINTS[i] ?? 0);
  });
}

// 순위: 점수가 같으면 라이벌이 앞 (보수적으로)
export function leagueRank(s: GameState): number {
  const mine = s.standings.me ?? 0;
  return 1 + Object.entries(s.standings).filter(([k, v]) => k !== 'me' && v >= mine).length;
}

function addSample(s: GameState, grade: Grade, genome = randomGenome(s.rng)): string {
  const id = newId(s, 'g');
  s.genes.push({ id, grade, genome, usesLeft: 1, source: 'sample', skills: [] });
  return id;
}

function validate(s: GameState, actions: Record<string, Action>): string | null {
  if (s.pending.length) return '먼저 사건을 골라야 함';
  const race = raceToday(s);
  for (const a of s.athletes) {
    if (a.career.injured > 0) continue;
    const act = actions[a.id];
    if (act && !['train', 'rest', 'race'].includes(act.kind)) return '없는 행동';
    if (race) { // 경기 날: 행동이 없으면 기본 작전으로 나감
      if (act && act.kind !== 'race') return '경기 날에는 경기만 해요';
      if (act?.kind === 'race' && act.raceId !== race.id) return '나갈 수 없는 경기';
      if (act?.kind === 'race' && act.strategy !== undefined && !STRATEGIES.includes(act.strategy)) return '없는 작전';
      continue;
    }
    if (!act) return '행동을 고르지 않은 선수가 있음';
    if (act.kind === 'race') return '나갈 수 없는 경기';
    if (act.kind === 'train' && !STATS.includes(act.stat)) return '없는 훈련';
  }
  return null;
}

function runRace(s: GameState, race: RaceDef, mine: Athlete[], strategies: Record<string, Strategy | undefined>, report: TurnReport, spurts: Record<string, number>): void {
  const rivals = rivalEntrants(s, race);
  const entrants = [...mine.map((a) => entrantOf(s, a, race, 'me', strategies[a.id])), ...rivals];
  const res = simulateRace(s.rng, race, entrants, spurts);
  const labels: Record<string, string> = Object.fromEntries(mine.map((a) => [a.id, '']));
  for (const lab of s.rivals) {
    for (const a of lab.athletes) labels[a.id] = `${lab.name} 선수`;
    labels[lab.ace.id] = `${lab.name} ${lab.ace.aceName}`;
  }
  for (const e of rivals) if (e.owner.startsWith('guest')) labels[e.id] = `${LEAGUE_NAMES[Number(e.owner.slice(5))]} 선수`;
  const show: RaceShow = {
    strategies: Object.fromEntries(entrants.map((e) => [e.id, e.strategy])), event: race.event, distance: race.distance, kind: race.kind,
    runners: entrants.map((e) => ({ id: e.id, grade: e.grade, look: e.look, skills: e.skills, characterId: e.characterId })), replay: res.replay,
  };
  const out: TurnReport['races'][number] = { raceId: race.id, name: race.name, order: res.order, labels, mine: [], show };
  for (const a of mine) {
    const place = res.order.indexOf(a.id) + 1;
    const p = prize(race, place);
    const c = a.career;
    s.funds += p.funds;
    s.gems += p.gems;
    c.races++;
    c.hp = Math.max(0, c.hp - 30);
    c.skillPoints += place === 1 ? 30 : 10;
    if (place === 1) c.wins++;
    c.condition = placeCondition(c.condition, place);
    if (c.target && c.target.raceId === race.id && place <= c.target.place) c.target.met = true;
    const entry: RaceMine = { athleteId: a.id, place, funds: p.funds, gems: p.gems };
    if (place === 1 && rand(s.rng) < sampleChance(race)) {
      entry.sample = addSample(s, Math.min(3, race.league + randInt(s.rng, 2)) as Grade);
    }
    // 라이벌 도전전: 에이스보다 앞서면 15% 로 그 에이스 표본
    if (race.rivalChallenge && !entry.sample) {
      for (const lab of s.rivals) {
        const ai = res.order.indexOf(lab.ace.id);
        if (ai >= 0 && place - 1 < ai && rand(s.rng) < 0.15) {
          entry.sample = addSample(s, lab.ace.grade, structuredClone(lab.ace.genome));
          break;
        }
      }
    }
    out.mine.push(entry);
  }
  const rivalAthletes = s.rivals.flatMap((l) => [...l.athletes, l.ace]);
  for (const e of rivals) {
    const ra = rivalAthletes.find((x) => x.id === e.id);
    if (!ra) continue;
    ra.career.hp = Math.max(0, ra.career.hp - 30);
    ra.career.condition = placeCondition(ra.career.condition, res.order.indexOf(e.id) + 1);
  }
  if (race.kind === 'league') addPoints(s, res.order);
  const nem = recordNemesis(s, res.order, mine.map((a) => a.id));
  if (nem) out.nemesis = nem;
  report.races.push(out);
}

function seasonEnd(s: GameState): NonNullable<TurnReport['seasonEnd']> {
  const targets = s.athletes.filter((a) => a.career.target).map((a) => ({ athleteId: a.id, met: a.career.target!.met }));
  for (const a of s.athletes) a.career.slump = !!a.career.target && !a.career.target.met; // 목표가 없으면 슬럼프 없음
  for (const a of s.waiting) a.career.target = null; // 대기 명단 선수는 지난 시즌 목표를 들고 오지 않게
  const retired = s.athletes.filter((a) => a.career.season >= a.career.length).map((a) => a.id);
  for (const id of retired) retire(s, id);
  s.pending = s.pending.filter((p) => !retired.includes(p.athleteId));
  for (const a of s.athletes) a.career.season++;
  // 승강: 6곳 중 1위 승격, 6위 강등 (맨 위·맨 아래 리그는 그대로)
  const rank = leagueRank(s), from = s.league;
  // 점수를 지우기 전 순위표 (계획 24 시즌 끝 화면). 같은 점수면 내가 아래 (leagueRank 와 같게)
  const table = Object.entries(s.standings).sort((a, b) => b[1] - a[1] || Number(a[0] === 'me') - Number(b[0] === 'me'));
  if (rank === 1) s.league = Math.min(LEAGUE_COUNT - 1, s.league + 1);
  if (rank === s.rivals.length + 1) s.league = Math.max(0, s.league - 1);
  s.season++;
  s.turn = 1;
  if (s.league !== from) s.rivals = newRivals(s);
  else rivalSeasonEnd(s);
  s.standings = resetStandings(s);
  s.gems += 300;
  setTargets(s);
  return { retired, targets, gems: 300, league: { rank, from, to: s.league }, table };
}

// spurts: 내 선수 id → 스퍼트 버튼을 누른 경기 시각 (계획 21)
export function endTurn(s: GameState, actions: Record<string, Action>, spurts: Record<string, number> = {}): Result<TurnReport> {
  const bad = validate(s, actions);
  if (bad) return { ok: false, reason: bad };

  const report: TurnReport = { trained: [], races: [], hints: [], events: [], explores: [] };
  // 예전 일정(계획 20 전)의 경기를 가리키는 목표도 새로 (검토: 없는 경기라 늘 실패 → 슬럼프)
  const ids = new Set(leagueRaces(s.league).map((r) => r.id));
  for (const a of s.athletes) if (!a.career.target || !ids.has(a.career.target.raceId)) a.career.target = targetFor(s, a);
  const wasInjured = new Set(s.athletes.filter((a) => a.career.injured > 0).map((a) => a.id));
  const race = raceToday(s), racers: Athlete[] = [];

  for (const a of s.athletes) {
    const act: Action = wasInjured.has(a.id) ? { kind: 'rest' } : race ? { kind: 'race', raceId: race.id } : actions[a.id];
    if (act.kind === 'rest') rest(s, a, recoveryBonus(s, a));
    else if (act.kind === 'train') {
      const outcome = train(s, a, act.stat, trainingBonus(s, a, act.stat));
      report.trained.push({ athleteId: a.id, outcome });
      if (!outcome.failed) for (const skillId of afterTraining(s, a, act.stat)) report.hints.push({ athleteId: a.id, skillId });
    } else racers.push(a);
  }
  const picked = Object.fromEntries(Object.entries(actions).map(([id, act]) => [id, act.kind === 'race' ? act.strategy : undefined]));
  if (race && racers.length) runRace(s, race, racers, picked, report, spurts);
  rivalTurn(s);

  for (const a of s.athletes) {
    driftCondition(s, a);
    if (wasInjured.has(a.id)) a.career.injured--;
    if (rand(s.rng) < 0.15 + eventChanceBonus(s, a)) {
      const ev = { athleteId: a.id, eventId: EVENTS[randInt(s.rng, EVENTS.length)].id };
      s.pending.push(ev);
      report.events.push(ev);
    }
  }
  s.funds += TURN_FUNDS;
  if (++s.turn > SEASON_TURNS) {
    report.seasonEnd = seasonEnd(s);
    for (const a of s.athletes) report.explores.push(explore(s, a)); // 시즌이 바뀔 때 선수마다 한 번
  }
  boardOf(s); // 다음 턴 훈련 칸 코치를 지금 뽑아 저장에 남김 (검토: 화면을 그릴 때 뽑으면 다시 열어 새로 뽑을 수 있음)
  return { ok: true, value: report };
}

// 경기 미리보기 (계획 21): 상태를 복사해 턴을 넘겨 본 경기. 같은 행동·스퍼트로 endTurn 하면 같은 결과 (시드 난수)
export function previewRace(s: GameState, actions: Record<string, Action>, spurts: Record<string, number>): TurnReport['races'][number] | null {
  if (!raceToday(s)) return null;
  const r = endTurn(structuredClone(s), actions, spurts);
  return r.ok ? r.value.races[0] ?? null : null;
}

export function resolveEvent(s: GameState, athleteId: string, option: 0 | 1): Result<void> {
  const i = s.pending.findIndex((p) => p.athleteId === athleteId);
  const a = s.athletes.find((x) => x.id === athleteId);
  const ev = i >= 0 ? EVENTS.find((e) => e.id === s.pending[i].eventId) : undefined;
  if (!a || !ev) return { ok: false, reason: '고를 사건이 없음' };
  const o = ev.options[option];
  const k = o.personalityBonus?.[express(a.genome).personality] ?? 1;
  const c = a.career, e = o.effect;
  if (e.stat && e.amount) c.stats[e.stat] = Math.max(0, Math.min(statCap(a, breakLevelOf(s, a)), c.stats[e.stat] + e.amount * k));
  if (e.hp) c.hp = Math.max(0, Math.min(100, c.hp + e.hp * (e.hp > 0 ? k : 1)));
  if (e.condition) c.condition = Math.max(0, Math.min(4, c.condition + e.condition));
  if (e.skillPoints) c.skillPoints += Math.round(e.skillPoints * k);
  s.pending.splice(i, 1);
  return { ok: true, value: undefined };
}
