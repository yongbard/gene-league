// 연구소(홈): 대표 선수 무대, 시즌·리그, 다음 경기, 선수 줄, 훈련하러 가기 (계획 2 작업 9, 계획 18 새 단장)
import { LEAGUE_NAMES, leagueRaces } from '../data/races';
import { CHARACTERS } from '../data/characters';
import { phase } from '../core/career';
import { leagueRank } from '../core/turn';
import { express } from '../core/genome';
import type { Athlete, GameState } from '../core/state';
import { esc, register } from './app';
import { athleteCard } from './card';
import { featuredAthlete, setFeatured } from './featured';
import { athleteName, gradeColor, gradeName, SPECIES_NAMES } from './format';
import { leagueBadge, moneyBar } from './hud';
import { icon } from './icons';
import { stageHtml } from './stage';
import { unchosenCount } from './turn';

const CONDITION = ['최악', '나쁨', '보통', '좋음', '최고'];
const SEASON_TURNS = 24;

// 지금 리그에서 이번 턴 이후 가장 가까운 경기 (정규전·컵)
export function nextRace(s: GameState): { name: string; event: string; kind: 'league' | 'cup'; inTurns: number } | null {
  const r = leagueRaces(s.league).filter((x) => x.turn >= s.turn).sort((a, b) => a.turn - b.turn)[0];
  return r ? { name: r.name, event: r.event, kind: r.kind, inTurns: r.turn - s.turn } : null;
}

function seasonLine(s: GameState): string {
  const started = Object.values(s.standings).some((v) => v !== 0);
  if (started) {
    const rank = leagueRank(s);
    return `${rank}위 · 점수 ${s.standings.me ?? 0} · ${rank === 1 ? '승격권' : rank === s.rivals.length + 1 ? '강등 위험' : '잔류권'}`;
  }
  const first = leagueRaces(s.league).filter((r) => r.kind === 'league' && r.turn >= s.turn).sort((a, b) => a.turn - b.turn)[0];
  return first ? `첫 정규전까지 ${first.turn - s.turn}턴` : '';
}

function hero(a: Athlete | undefined): string {
  if (!a) return `<section class="hero empty">${stageHtml(0)}<p class="hero-empty">아직 연구소에 선수가 없어요</p></section>`;
  const p = express(a.genome), c = a.career;
  const skill = CHARACTERS.find((x) => x.id === a.characterId)?.skill;
  return `<section class="hero">${stageHtml(a.grade)}
    <div class="hero-art">${athleteCard(a, 'large')}</div>
    <a class="hero-plate" href="#athlete/${esc(a.id)}"><span class="grade" style="--grade:${gradeColor(a.grade)}">${gradeName(a.grade)}</span>
      <div class="hero-name t">${esc(athleteName(a))}</div>
      <div class="hero-info">${SPECIES_NAMES[p.species]} · ${phase(a)}${skill ? ` · 대표 기술 ${esc(skill)}` : ` · ${c.season}/${c.length}시즌`}</div></a>
    <div class="hero-cond">컨디션 <b class="cond-${c.condition}">${CONDITION[c.condition]}</b>${c.injured ? ` · 부상 ${c.injured}턴` : ''}${c.slump ? ' · 슬럼프' : ''}
      <div class="bar hp"><i style="width:${c.hp}%"></i></div>체력 ${Math.round(c.hp)}</div>
  </section>`;
}

function nextRaceHtml(s: GameState): string {
  const r = nextRace(s);
  if (!r) return '';
  return `<a class="next-race glass" href="#races">${icon(r.event as never)}
    <div><small>다음 경기 · ${r.kind === 'cup' ? '컵 대회' : '정규전'}</small><b class="t">${esc(r.name)}</b></div>
    <div class="when">${r.inTurns ? `<b class="t">${r.inTurns}</b>턴 뒤` : '<b class="t">이번 턴</b>'}</div></a>`;
}

const mini = (a: Athlete, on: boolean) => `<button class="mini${on ? ' on' : ''}" data-act="feature" data-id="${esc(a.id)}">${athleteCard(a, 'small')}
  <span class="bar hp"><i style="width:${a.career.hp}%"></i></span><span class="mini-name">${esc(athleteName(a))}</span></button>`;

export function labHtml(s: GameState): string {
  const a = featuredAthlete(s);
  const left = unchosenCount(s);
  return `${moneyBar(s)}
    <a class="season" href="#league">${leagueBadge(s.league)}<div class="season-body">
      <div class="t season-name">${LEAGUE_NAMES[s.league]} · 시즌 ${s.season}</div>
      <div class="sub">${SEASON_TURNS}턴 중 ${s.turn}턴${seasonLine(s) ? ` · ${seasonLine(s)}` : ''}</div>
      <div class="bar"><i style="width:${(s.turn / SEASON_TURNS) * 100}%"></i></div></div></a>
    ${hero(a)}
    ${a ? nextRaceHtml(s) : ''}
    ${s.athletes.length ? `<div class="roster">${s.athletes.map((x) => mini(x, x === a)).join('')}</div>` : ''}
    ${s.pending.length ? `<a class="notice" href="#turn">일이 생겼어요! (${s.pending.length})</a>` : ''}
    ${a ? `<a class="btn-main" href="#turn">훈련하러 가기${left ? ` <small>${left}명 안 골랐어요</small>` : ''}</a>`
      : '<a class="btn-main" href="#gacha">뽑기로 첫 선수 데려오기</a>'}
    <a class="link" href="#genes">대기실 ${s.waiting.length}명 · 유전자 ${s.genes.length}개</a>`;
}

register('lab', {
  title: '연구소',
  render: labHtml,
  act(_s, act, data) {
    if (act === 'feature') setFeatured(data.id!);
  },
});
