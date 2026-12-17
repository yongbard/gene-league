// 연구소(본 화면): 시즌·턴, 돈, 선수 카드 (계획 2 작업 9)
import { LEAGUE_NAMES } from '../data/races';
import { phase } from '../core/career';
import { leagueRank } from '../core/turn';
import { express } from '../core/genome';
import { LAB_SLOTS, type Athlete, type GameState } from '../core/state';
import { esc, register } from './app';
import { athleteName, gradeColor, gradeName, SPECIES_NAMES } from './format';

const CONDITION = ['최악', '나쁨', '보통', '좋음', '최고'];

export function athleteCard(a: Athlete): string {
  const p = express(a.genome);
  const c = a.career;
  return `<a class="card" href="#athlete/${esc(a.id)}" style="--grade:${gradeColor(a.grade)}">
    <div class="badge">${esc(SPECIES_NAMES[p.species].slice(0, 1))}</div>
    <div class="card-body">
      <div class="row"><b>${esc(athleteName(a))}</b><span class="grade">${gradeName(a.grade)}</span></div>
      <div class="sub">${SPECIES_NAMES[p.species]} · ${phase(a)} · ${c.season}/${c.length}시즌 · 컨디션 ${CONDITION[c.condition]}${c.injured ? ` · 부상 ${c.injured}턴` : ''}${c.slump ? ' · 슬럼프' : ''}</div>
      <div class="bar"><i style="width:${c.hp}%"></i></div>
    </div></a>`;
}

register('lab', {
  title: '연구소',
  render: (s: GameState) => `
    <header class="top">
      <h1>시즌 ${s.season} · ${s.turn}/24턴</h1>
      <a class="sub" href="#league">${LEAGUE_NAMES[s.league]} · ${Object.values(s.standings).every((v) => v === 0) ? '아직 정규전 전' : `${leagueRank(s)}위 · 점수 ${s.standings.me ?? 0} · ${leagueRank(s) === 1 ? '승격권' : leagueRank(s) === s.rivals.length + 1 ? '강등 위험' : '잔류권'}`} ›</a>
      <div class="money"><span>자금 ${Math.round(s.funds)}</span><span>재화 ${s.gems}</span><span>코인 ${s.coins}</span></div>
    </header>
    ${s.pending.length ? `<a class="notice" href="#turn">고를 사건이 ${s.pending.length}개 있어요</a>` : ''}
    <h2>연구소 선수 ${s.athletes.length}/${LAB_SLOTS}</h2>
    ${s.athletes.length ? s.athletes.map(athleteCard).join('') : '<p class="empty">선수가 없어요. 뽑기나 합성으로 선수를 데려오세요.</p>'}
    <a class="link" href="#genes">대기 명단 ${s.waiting.length}명 · 유전자 ${s.genes.length}개</a>`,
});
