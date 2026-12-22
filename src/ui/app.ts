// 화면 틀: 상태 보관, 해시 주소로 화면 바꾸기, 버튼 처리, 바뀔 때마다 저장 (계획 2 작업 9)
import { toGene } from '../core/birth';
import { pull } from '../core/gacha';
import { load, save } from '../core/save';
import { newGame, type GameState } from '../core/state';
import { mountCards } from './card';
import { mountStage } from './stage';
import { navHtml } from './hud';
import { newBoxCount } from './seen';
import { guideHtml, markGuide } from './guide';
import { prefs } from './prefs';
import { closeReveal } from './reveal';

export interface Screen {
  title: string;
  fit?: boolean; // 스크롤 없는 한 화면 (계획 19)
  render(s: GameState, arg: string): string;
  // 버튼(data-act) 처리. 글을 돌려주면 잠깐 알림으로 보여 줌
  act?(s: GameState, act: string, data: DOMStringMap, arg: string): string | void;
}

const screens: Record<string, Screen> = {};
let state: GameState;
let demo = false;
let toast = '';
let shown = ''; // 화면이 바뀔 때만 들어오는 움직임 (같은 화면 다시 그리기는 그대로)
let toastUntil = 0; // 화면이 바로 바뀌어도(은퇴 → 보관함) 알림이 잠깐 남게

const store = () => {
  try { return window.localStorage; } catch { return null; }
};

export function register(name: string, screen: Screen): void {
  screens[name] = screen;
}

export function getState(): GameState {
  return state;
}

export function replaceState(s: GameState): void {
  state = s;
  commit();
}

export const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function demoState(): GameState {
  const s = newGame(42);
  pull(s, { kind: 'athlete', pickupIds: ['serin'] }, 10);
  for (const w of s.waiting.slice(0, 4)) toGene(s, w.id);
  return s;
}

// 예전 주소 (계획 19): 더보기 → 메뉴
const ALIAS: Record<string, string> = { more: 'menu', genes: 'box' };
const route = (): [string, string] => { const [n, arg = ''] = location.hash.slice(1).split('/'); return [ALIAS[n] ?? n, arg]; };

function render(): void {
  const [name, arg] = route();
  const screen = screens[name] ?? screens.lab;
  const tab = screens[name] ? name : 'lab';
  document.title = `${screen.title} · 유전자 리그`;
  const app = document.getElementById('app')!;
  app.innerHTML = `
    <main class="screen${screen.fit ? ' fit' : ''}${name !== shown ? ' screen-in' : ''}">${screen.render(state, decodeURIComponent(arg))}</main>
    ${toast && Date.now() < toastUntil ? `<div class="toast" role="status">${esc(toast)}</div>` : ''}
    ${demo ? '' : guideHtml(name)}
    ${navHtml(tab, { box: newBoxCount(state), turn: state.pending.length })}`;
  document.documentElement.classList.toggle('still', prefs().still);
  shown = name;
  mountCards(app);
  mountStage(app);
}

export function commit(): void {
  if (!demo) {
    const st = store();
    if (st && !save(st, state)) { toast = '저장하지 못했어요 (브라우저 저장소를 쓸 수 없음)'; toastUntil = Date.now() + 2500; }
  }
  render();
}

export function start(): void {
  demo = new URLSearchParams(location.search).has('demo');
  const st = store();
  state = demo ? demoState() : (st && load(st)) || newGame(Date.now() % 2 ** 31);
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const [name, arg] = route();
    if (el.dataset.act === 'guideOk') { markGuide(el.dataset.screen!); return render(); }
    const screen = screens[name] ?? screens.lab;
    const msg = screen.act?.(state, el.dataset.act!, el.dataset, decodeURIComponent(arg));
    if (msg) { toast = msg; toastUntil = Date.now() + 2500; setTimeout(render, 2600); }
    commit();
  });
  window.addEventListener('hashchange', () => { closeReveal(); render(); window.scrollTo(0, 0); });
  commit();
}
