// 뽑기: 선수 / 코치, 1회·10연차, 천장, 확률표 (계획 2 작업 11, 연출은 계획 5)
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { PULL_COST, pull, type Banner, type PullItem } from '../core/gacha';
import { GACHA_RATES, type Grade } from '../core/grades';
import type { GameState } from '../core/state';
import { esc, register } from './app';
import { athleteCard, defCard } from './card';
import { gradeColor, gradeName, pityText } from './format';

// 이 계획에서는 픽업 고정: 선수 세린, 코치는 유니크 이상 첫 코치
const BANNERS: Record<'athlete' | 'coach', Banner> = {
  athlete: { kind: 'athlete', pickupId: 'serin' },
  coach: { kind: 'coach', pickupId: COACHES.find((c) => c.grade >= 4)!.id },
};
let kind: 'athlete' | 'coach' = 'athlete';
let results: PullItem[] = [];
let showRates = false;

const nameOf = (it: PullItem) => (it.id ? (CHARACTERS.find((c) => c.id === it.id) ?? COACHES.find((c) => c.id === it.id))?.name : '새 선수');
const RESULT: Record<PullItem['result'], string> = { new: '새로!', break: '돌파', coins: '코인', athlete: '연구소·대기 명단' };

register('gacha', {
  title: '뽑기',
  render(s: GameState) {
    const b = BANNERS[kind];
    const pickup = (kind === 'athlete' ? CHARACTERS : COACHES).find((c) => c.id === b.pickupId)!;
    return `<header class="top"><h1>뽑기</h1><div class="money"><span>재화 ${s.gems}</span><span>코인 ${s.coins}</span></div></header>
    <div class="seg"><button class="${kind === 'athlete' ? 'on' : ''}" data-act="kind" data-kind="athlete">선수</button><button class="${kind === 'coach' ? 'on' : ''}" data-act="kind" data-kind="coach">코치</button></div>
    <div class="panel"><b>픽업: ${esc(pickup.name)}</b> <span class="grade" style="--grade:${gradeColor(pickup.grade)}">${gradeName(pickup.grade)}</span>
      <p class="sub">${kind === 'athlete' ? pityText(s).athlete : pityText(s).coach} · 200번째는 픽업 확정 · 10연차는 희귀 이상 1장 확정</p>
      <button class="link" data-act="rates">${showRates ? '확률 접기' : '확률 보기'}</button>
      ${showRates ? `<table>${GACHA_RATES.map((p, g) => `<tr><td>${gradeName(g as Grade)}</td><td>${p}%</td></tr>`).join('')}</table>` : ''}</div>
    <div class="actions"><button data-act="pull" data-n="1" ${s.gems < PULL_COST ? 'disabled' : ''}>1회 (${PULL_COST})</button>
      <button class="primary" data-act="pull" data-n="10" ${s.gems < PULL_COST * 10 ? 'disabled' : ''}>10연차 (${PULL_COST * 10})</button></div>
    ${results.map((it) => { const a = it.athleteId && [...s.athletes, ...s.waiting].find((x) => x.id === it.athleteId);
      return `<div class="line" style="${it.grade >= 4 ? 'border-color:' + gradeColor(it.grade) : ''}">${a ? athleteCard(a, 'small') : defCard(it.id, 'small')}<span style="flex:1"><span class="grade" style="--grade:${gradeColor(it.grade)}">${gradeName(it.grade)}</span>
      ${esc(nameOf(it))}${it.pity ? ' <i class="hint">천장</i>' : ''}</span><b>${RESULT[it.result]}</b></div>`; }).join('')}`;
  },
  act(s, act, data) {
    if (act === 'kind') { kind = data.kind as typeof kind; results = []; }
    if (act === 'rates') showRates = !showRates;
    if (act === 'pull') {
      const r = pull(s, BANNERS[kind], Number(data.n) as 1 | 10);
      if (!r.ok) return r.reason;
      results = r.value;
    }
  },
});
