// 화면마다 같이 쓰는 머리·바닥 부품 (계획 18): 돈 칸, 하단 메뉴, 리그 방패
import type { GameState } from '../core/state';
import { icon, type IconName } from './icons';

type Money = 'funds' | 'gems' | 'coins';
const MONEY_NAMES: Record<Money, string> = { funds: '자금', gems: '재화', coins: '코인' };
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export function moneyBar(s: GameState, keys: Money[] = ['funds', 'gems', 'coins']): string {
  return `<div class="hud">${keys.map((k) => `<span class="hud-chip">${icon(k)}<span class="hud-k">${MONEY_NAMES[k]}</span><b>${fmt(s[k])}</b></span>`).join('')}</div>`;
}

const dot = (n?: number) => (n ? `<em class="dot">${n > 99 ? '99+' : n}</em>` : '');

// 주소 #turn 은 그대로 두고 이름만 '훈련' (12-22). 계획 19: 더보기 대신 보관함, 나머지는 메뉴 화면
export const TABS: [string, string, IconName][] = [['lab', '연구소', 'lab'], ['turn', '훈련', 'train'], ['synth', '합성', 'synth'], ['gacha', '뽑기', 'gacha'], ['box', '보관함', 'box']];

export const navHtml = (tab: string, badges: Record<string, number> = {}): string =>
  `<nav class="tabs">${TABS.map(([k, label, ic]) => `<a href="#${k}" class="${k === tab ? 'on' : ''}">${icon(ic)}<span>${label}</span>${dot(badges[k])}</a>`).join('')}</nav>`;

const MENU: [string, string, IconName][] = [['missions', '임무 · 출석', 'mission'], ['book', '도감', 'book'], ['league', '리그 순위', 'trophy'], ['hall', '명예의 전당', 'trophy'], ['races', '경기 일정', 'calendar'],
  ['coaches', '코치', 'coach'], ['shop', '코인 상점', 'shop'], ['market', '거래소', 'trade'], ['settings', '설정', 'settings'], ['credits', '만든 사람', 'info']];

export const menuHtml = (badges: Record<string, number> = {}): string =>
  `<header class="top"><h1>메뉴</h1></header><div class="menu-grid">${MENU.map(([k, label, ic]) =>
    `<a class="menu-tile" href="#${k}"><span class="menu-ico">${icon(ic)}${dot(badges[k])}</span>${label}</a>`).join('')}</div>`;

// 리그 방패: 루키 동 · 3부 은 · 2부 금 · 1부 백금 · 챔피언스 보라
const LEAGUE_COLORS = ['#c08457', '#c9d3e6', '#f5c04a', '#8de1e8', '#b18cff'];
export const leagueBadge = (league: number): string => `<span class="league-badge" style="--lc:${LEAGUE_COLORS[league] ?? LEAGUE_COLORS[0]}">${icon('league')}</span>`;
