// 뽑기: 선수 / 코치, 1회·10연차, 천장, 확률표 (계획 2 작업 11, 연출은 계획 5)
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { dailyPickups, dayNumber, PICKUP_RATE, PITY_MAX, PULL_COST, pull, type Banner, type PullItem } from '../core/gacha';
import { GACHA_RATES, type Grade } from '../core/grades';
import type { GameState } from '../core/state';
import { esc, register } from './app';
import { athleteCard, defCard } from './card';
import { pullReveal, RESULT, reveal } from './reveal';
import { gradeColor, gradeName } from './format';
import { moneyBar } from './hud';
import { today } from './missions';
import { record } from '../core/daily';
import { icon } from './icons';
import { stageHtml } from './stage';

// 픽업은 그리거나 뽑는 순간의 날짜로 (자정이 지나면 바뀜)
const banner = (kind: 'athlete' | 'coach'): Banner => ({ kind, pickupIds: dailyPickups(kind, dayNumber(new Date())) });
let kind: 'athlete' | 'coach' = 'athlete';
let results: PullItem[] = [];
let showRates = false;
let showLast = false;

const nameOf = (it: PullItem) => (it.id ? (CHARACTERS.find((c) => c.id === it.id) ?? COACHES.find((c) => c.id === it.id))?.name : '새 선수');

// 픽업 3명: 가운데가 가장 높은 등급 (계획 18)
function pickupHtml(kind: 'athlete' | 'coach'): string {
  const pool = kind === 'athlete' ? CHARACTERS : COACHES;
  const ps = banner(kind).pickupIds.map((id) => pool.find((c) => c.id === id)!).sort((a, b) => a.grade - b.grade);
  const order = ps.length === 3 ? [ps[0], ps[2], ps[1]] : ps;
  const top = ps[ps.length - 1];
  return `<section class="pickup">${stageHtml(top.grade)}
    <div class="pickup-title"><span>오늘의 픽업, 0시에 바뀌어요</span></div>
    <div class="pickup-cards">${order.map((p) => defCard(p.id, 'large')).join('')}</div>
    <div class="pickup-names">${order.map((p) => `<div class="plate${p === top ? ' top' : ''}"><b>${esc(p.name)}</b><span class="grade" style="--grade:${gradeColor(p.grade)}">${gradeName(p.grade)}</span></div>`).join('')}</div></section>`;
}

register('gacha', {
  title: '뽑기',
  fit: true,
  render(s: GameState) {
    return `${moneyBar(s)}
    <div class="seg"><button class="${kind === 'athlete' ? 'on' : ''}" data-act="kind" data-kind="athlete">선수 뽑기</button><button class="${kind === 'coach' ? 'on' : ''}" data-act="kind" data-kind="coach">코치 뽑기</button></div>
    ${pickupHtml(kind)}
    <div class="well pity"><div class="row"><span>픽업 중 한 명이 꼭 나오기까지</span><b>${PITY_MAX - s.pity[kind]}번</b></div>
      <div class="bar"><i style="width:${(s.pity[kind] / PITY_MAX) * 100}%"></i></div>
      <div class="row"><span>10연차엔 희귀 이상이 꼭 1장</span><button class="link" data-act="rates">확률 보기</button></div>
      <small>같은 등급이 나오면 ${PICKUP_RATE * 100}%는 픽업이에요</small></div>
    ${showRates ? `<div class="sheet"><div class="sheet-head"><b class="t">확률</b><button class="btn-sub" data-act="rates">닫기</button></div><table>${GACHA_RATES.map((p, g) => `<tr><td>${gradeName(g as Grade)}</td><td>${p}%</td></tr>`).join('')}</table></div>` : ''}
    <div class="pull-btns"><button class="btn-sub" data-act="pull" data-n="1" ${s.gems < PULL_COST ? 'disabled' : ''}>1회<small>${icon('gems')}${PULL_COST}</small></button>
      <button class="btn-main" data-act="pull" data-n="10" ${s.gems < PULL_COST * 10 ? 'disabled' : ''}>10연차<small>${icon('gems')}${(PULL_COST * 10).toLocaleString('en-US')}</small></button></div>
    ${results.length ? '<button class="link last-report" data-act="lastSheet">지난 결과 보기</button>' : ''}
    ${showLast ? `<div class="sheet"><div class="sheet-head"><b class="t">지난 결과</b><button class="btn-sub" data-act="lastSheet">닫기</button></div>${results.map((it) => { const a = it.athleteId && [...s.athletes, ...s.waiting].find((x) => x.id === it.athleteId);
      return `<div class="line" style="--grade:${gradeColor(it.grade)}">${a ? athleteCard(a, 'small') : defCard(it.id, 'small')}<span style="flex:1"><span class="grade" style="--grade:${gradeColor(it.grade)}">${gradeName(it.grade)}</span>
      ${esc(nameOf(it))}${it.pity ? ' <i class="hint">확정</i>' : ''}</span><b>${it.result === 'athlete' ? '' : RESULT[it.result]}</b></div>`; }).join('')}</div>` : ''}`;
  },
  act(s, act, data) {
    if (act === 'kind') { kind = data.kind as typeof kind; results = []; }
    if (act === 'rates') showRates = !showRates;
    if (act === 'lastSheet') showLast = !showLast;
    if (act === 'pull') {
      const r = pull(s, banner(kind), Number(data.n) as 1 | 10);
      if (!r.ok) return r.reason;
      results = r.value;
      record(s, today(), 'pull', r.value.length);
      void reveal(pullReveal(s, r.value));
    }
  },
});
