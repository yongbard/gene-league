// 임무·출석 화면과 기록 연결 (계획 19)
import { ATTEND, attendReady, claimAttend, claimMission, DAILY, dailyOf, isClaimed, progress, record, WEEKLY, type Mission, type Reward } from '../core/daily';
import { dayNumber } from '../core/gacha';
import type { GameState } from '../core/state';
import type { TurnReport } from '../core/turn';
import { esc, register } from './app';
import { icon } from './icons';

export const today = (): number => dayNumber(new Date());

export function recordTurn(s: GameState, day: number, r: TurnReport): void {
  const mine = r.races.flatMap((x) => x.mine);
  record(s, day, 'train', r.trained.length);
  record(s, day, 'race', mine.length);
  record(s, day, 'win', mine.filter((m) => m.place === 1).length);
  record(s, day, 'explore', r.explores.length);
  record(s, day, 'turn', 1);
}

const rewardHtml = (r: Reward) => [
  r.gems ? `${icon('gems')}${r.gems}` : '', r.funds ? `${icon('funds')}${r.funds}` : '', r.coins ? `${icon('coins')}${r.coins}` : '',
].join('');

function missionRow(s: GameState, day: number, m: Mission): string {
  const p = progress(s, day, m), done = p >= m.goal, got = isClaimed(s, day, m);
  return `<div class="mission${done && !got ? ' ready' : ''}${got ? ' got' : ''}"><div class="mission-body"><b>${esc(m.text)}</b>
    <div class="bar"><i style="width:${(p / m.goal) * 100}%"></i></div><small>${p} / ${m.goal}</small></div>
    <span class="reward">${rewardHtml(m.reward)}</span>
    <button class="${done && !got ? 'btn-main' : 'btn-sub'}" data-act="claim" data-id="${m.id}" ${done && !got ? '' : 'disabled'}>${got ? '받음' : done ? '받기' : '진행 중'}</button></div>`;
}

function attendHtml(s: GameState, day: number): string {
  const d = dailyOf(s, day), ready = attendReady(s, day);
  const next = ready ? (d.attendN % 7) + 1 : 0; // 오늘 받을 칸
  const got = (i: number) => (ready ? i <= d.attendN % 7 && d.attendN % 7 !== 0 : i <= d.attendN);
  return `<div class="attend-grid">${ATTEND.map((r, k) => { const i = k + 1;
    return `<div class="attend-day${got(i) ? ' got' : ''}${i === next ? ' today' : ''}${i === 7 ? ' big' : ''}"><small>${i}일째</small><span class="reward">${rewardHtml(r)}</span>${got(i) ? '<em>받음</em>' : ''}</div>`; }).join('')}</div>
    <button class="btn-main" data-act="attend" ${ready ? '' : 'disabled'}>${ready ? `${next}일째 보상 받기` : '오늘은 받았어요. 내일 또 와요'}</button>
    <p class="sub">하루에 한 번, 7일째엔 재화 ${ATTEND[6].gems}. 빠진 날이 있어도 이어서 받아요.</p>`;
}

export function missionsHtml(s: GameState, day: number, tab: string): string {
  const t = tab === 'daily' || tab === 'weekly' || tab === 'attend' ? tab : attendReady(s, day) ? 'attend' : 'daily';
  const seg = (k: string, label: string, dot: boolean) => `<a class="${t === k ? 'on' : ''}" href="#missions/${k}">${label}${dot ? '<em class="dot">!</em>' : ''}</a>`;
  const ready = (ms: Mission[]) => ms.some((m) => !isClaimed(s, day, m) && progress(s, day, m) >= m.goal);
  return `<header class="top"><a class="back" href="#menu">← 메뉴</a><h1>임무 · 출석</h1></header>
    <div class="seg tabs3">${seg('attend', '출석', attendReady(s, day))}${seg('daily', '일일 임무', ready(DAILY))}${seg('weekly', '주간 임무', ready(WEEKLY))}</div>
    <div class="mission-list">${t === 'attend' ? attendHtml(s, day) : (t === 'daily' ? DAILY : WEEKLY).map((m) => missionRow(s, day, m)).join('')}</div>
    ${t !== 'attend' ? `<p class="sub">${t === 'daily' ? '0시에 새로 시작해요' : '월요일 0시에 새로 시작해요'}</p>` : ''}`;
}

register('missions', {
  title: '임무 · 출석',
  fit: true,
  render: (s, arg) => missionsHtml(s, today(), arg),
  act(s, act, data) {
    if (act === 'claim') { const r = claimMission(s, today(), data.id!); return r.ok ? '보상을 받았어요' : r.reason; }
    if (act === 'attend') { const r = claimAttend(s, today()); return r.ok ? `${r.value}일째 출석 보상을 받았어요` : r.reason; }
  },
});
