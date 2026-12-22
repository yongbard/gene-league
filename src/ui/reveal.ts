// 뽑기·탄생·표본 연출 (계획 5, 설계 6-2·9): 캡슐(표본은 상자) 빛 색으로 등급 예고 → 승급 → 카드
// 상태는 이미 바뀌어 저장됨. 연출은 보여 주기만
import { LEGACY_NAMES } from '../core/legacy';
import type { BirthOutcome } from '../core/birth';
import type { PullItem } from '../core/gacha';
import { UNIQUE_MIN, type Grade } from '../core/grades';
import { lookOf } from '../core/race';
import type { Athlete, GameState } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { esc } from './app';
import { athleteCard, cardHtml, defCard, glowOf, mountCards } from './card';
import { mountStage, stageHtml } from './stage';
import { prefs, stillMotion } from './prefs';
import { athleteName, gradeColor, gradeName } from './format';

// name·note·skill 은 글 원문 (덮개가 그릴 때 esc)
export interface RevealItem { grade: Grade; shape: 'capsule' | 'box'; card: string; big?: string; name: string; note: string; skill?: string; extra?: string }

export const RESULT: Record<PullItem['result'], string> = { new: 'NEW', break: '돌파 +1', coins: '코인으로', athlete: '연구소 합류' };

// 카드 위 띠는 NEW·돌파·코인만 (일반 선수가 어디로 갔는지는 띠 없이)
const BADGES = new Set([RESULT.new, RESULT.break, RESULT.coins]);

// 유니크 이상은 반쯤 보라로 떴다가 한 단계씩 오름
export function capsuleSteps(grade: Grade, roll: number): Grade[] {
  if (grade < UNIQUE_MIN || roll >= 0.5) return [grade];
  return Array.from({ length: grade - 2 }, (_, i) => (3 + i) as Grade);
}

const skillOf = (characterId?: string) => CHARACTERS.find((c) => c.id === characterId)?.skill;

function athleteItem(a: Athlete, note: string): RevealItem {
  return {
    grade: a.grade, shape: 'capsule', card: athleteCard(a, 'small'), name: athleteName(a), note,
    ...(a.grade >= UNIQUE_MIN && { big: athleteCard(a, 'large'), skill: skillOf(a.characterId) }),
  };
}

function defItem(id: string, grade: Grade, note: string): RevealItem {
  const name = (CHARACTERS.find((c) => c.id === id) ?? COACHES.find((c) => c.id === id))?.name ?? id;
  return { grade, shape: 'capsule', card: defCard(id, 'small'), name, note, ...(grade >= UNIQUE_MIN && { big: defCard(id, 'large'), skill: skillOf(id) }) };
}

export function pullReveal(s: GameState, items: PullItem[]): RevealItem[] {
  return items.map((it) => {
    const a = it.athleteId && [...s.athletes, ...s.waiting].find((x) => x.id === it.athleteId);
    if (!a) return defItem(it.id!, it.grade, RESULT[it.result]);
    return athleteItem(a, it.result === 'athlete' && !s.athletes.includes(a) ? '대기실로' : RESULT[it.result]);
  });
}

export function birthReveal(s: GameState, out: BirthOutcome): RevealItem {
  // 계획 23: 물려받은 것, 처음 본 돌연변이
  const extra = [out.athlete?.legacy?.length ? `물려받음: ${out.athlete.legacy.map((k) => LEGACY_NAMES[k]).join(', ')}` : '', out.found?.length ? '새 돌연변이 발견!' : ''].filter(Boolean);
  const it = out.athlete ? athleteItem(out.athlete, RESULT[out.dup ?? 'new']) : defItem(out.character!, out.grade, RESULT[out.dup ?? 'new']);
  return extra.length ? { ...it, extra: extra.join(' · ') } : it;
}

export function sampleReveal(s: GameState, geneId: string): RevealItem | null {
  const g = s.genes.find((x) => x.id === geneId);
  if (!g) return null;
  const look = lookOf({ id: g.id, genome: g.genome } as Athlete, 'me');
  return { grade: g.grade, shape: 'box', card: cardHtml({ grade: g.grade, look }, 'small'), name: '표본', note: `${gradeName(g.grade)} 표본` };
}

// 유니크 이상 등장 화면 (계획 18): 무대 효과 위 큰 카드, 등급 표, 이름, 대표 기술 띠
export const bigHtml = (it: RevealItem): string => `${stageHtml(it.grade, 'big')}<div class="rvl-big-card">${it.big}</div>
  <span class="grade" style="--grade:${gradeColor(it.grade)}">${gradeName(it.grade)}</span><strong class="t">${esc(it.name)}</strong>
  ${it.skill ? `<em class="rvl-skill">${esc(it.skill)}</em>` : ''}<span class="rvl-note">${esc(it.note)}</span>${it.extra ? `<small class="rvl-extra">${esc(it.extra)}</small>` : ''}`;

// 덮개 (계획 19, 사용자 "카드 뒤집기 전 도형은 AI 같음"): 카드 뒷면이 깔림 → 뒷면 테두리 빛으로 등급 예고(유니크 이상 절반은 보라에서 오름)
// → 높은 등급은 떨며 빛남 → 카드를 누르면 뒤집힘(모두 뒤집기도) → 유니크 이상은 화면 가득 → 다 뒤집으면 확인
export const revealHtml = (items: RevealItem[]): string => `<button class="rvl-skip">건너뛰기</button>
  <p class="rvl-title t">${items.length > 1 ? '카드를 눌러 뒤집어요' : '카드를 눌러 뒤집어요'}</p>
  <div class="rvl-grid${items.length > 1 ? ' many' : ''}">${items.map((it, i) => `<button class="rvl-card ${it.shape}" data-i="${i}" style="--i:${i}">
    <span class="rvl-back"></span><span class="rvl-face">${it.card}${BADGES.has(it.note) ? `<span class="rvl-note">${esc(it.note)}</span>` : ''}<b>${esc(it.name)}</b>${it.extra ? `<small class="rvl-extra">${esc(it.extra)}</small>` : ''}</span></button>`).join('')}</div>
  <div class="rvl-big" hidden></div>
  <div class="rvl-btns"><button class="btn-sub rvl-all">모두 뒤집기</button><button class="btn-main rvl-ok" hidden>확인</button></div>`;

const SPEED = { normal: { step: 420, deal: 70 }, fast: { step: 160, deal: 30 } };
let open: { el: HTMLElement; timers: number[]; done: () => void } | null = null;

export function closeReveal(): void {
  if (!open) return;
  const o = open;
  open = null;
  o.timers.forEach(clearTimeout);
  o.el.remove();
  o.done();
}

export function reveal(items: RevealItem[]): Promise<void> {
  closeReveal();
  return new Promise((done) => {
    const el = document.createElement('div');
    el.className = 'rvl';
    el.innerHTML = revealHtml(items);
    document.body.appendChild(el);
    mountCards(el);
    const o: NonNullable<typeof open> = { el, timers: [], done };
    open = o;
    const later = (ms: number, f: () => void) => o.timers.push(window.setTimeout(f, ms));
    const cards = [...el.querySelectorAll<HTMLElement>('.rvl-card')];
    const box = el.querySelector<HTMLElement>('.rvl-big')!, ok = el.querySelector<HTMLElement>('.rvl-ok')!, all = el.querySelector<HTMLElement>('.rvl-all')!;
    const queue: RevealItem[] = []; // 뒤집은 유니크 이상, 차례로 화면 가득
    const mode = prefs().reveal;
    const sp = SPEED[mode === 'fast' ? 'fast' : 'normal'];

    const color = (card: HTMLElement, g: Grade, up: boolean) => {
      card.style.setProperty('--c', gradeColor(g));
      card.style.setProperty('--g', glowOf(g)); // 기원은 --c 가 그라데이션이라 빛은 한 색
      if (up) { card.classList.remove('up'); void card.offsetWidth; card.classList.add('up'); }
    };
    const finish = () => {
      if (cards.every((c) => c.classList.contains('open')) && box.hidden) { all.hidden = true; ok.hidden = false; el.querySelector<HTMLElement>('.rvl-skip')!.hidden = true; }
    };
    const showBig = () => {
      const it = queue.shift();
      if (!it) { box.hidden = true; box.innerHTML = ''; return finish(); } // 숨긴 무대 canvas 가 계속 그리지 않게
      box.style.setProperty('--g', glowOf(it.grade));
      box.innerHTML = bigHtml(it);
      box.hidden = false;
      mountCards(box);
      mountStage(box);
    };
    const flip = (i: number, big = true) => {
      const card = cards[i];
      if (card.classList.contains('open')) return;
      color(card, items[i].grade, false);
      card.classList.add('open');
      if (big && items[i].big) { queue.push(items[i]); if (box.hidden) showBig(); }
      finish();
    };
    const flipAll = (big: boolean) => {
      o.timers.forEach(clearTimeout);
      o.timers = [];
      cards.forEach((_, i) => (big ? later(i * 90, () => flip(i)) : flip(i, false)));
    };

    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.rvl-ok')) return closeReveal();
      if (t.closest('.rvl-skip')) { flipAll(false); box.hidden = true; box.innerHTML = ''; queue.length = 0; return finish(); }
      if (!box.hidden) return showBig();
      if (t.closest('.rvl-all')) return flipAll(true);
      const card = t.closest<HTMLElement>('.rvl-card');
      if (card) flip(Number(card.dataset.i));
    });

    if (mode === 'result' || stillMotion()) { cards.forEach((c, i) => color(c, items[i].grade, false)); if (mode === 'result') { flipAll(false); finish(); } return; }
    // 뒷면 빛 예고: 장마다 시간차로 등급 색, 유니크 이상은 반쯤 보라에서 한 단계씩 오른 뒤 떨림
    cards.forEach((card, i) => {
      const steps = capsuleSteps(items[i].grade, Math.random()), start = 300 + i * sp.deal;
      steps.forEach((g, k) => later(start + k * sp.step, () => color(card, g, k > 0)));
      if (items[i].grade >= UNIQUE_MIN) later(start + steps.length * sp.step, () => card.classList.add('hot'));
    });
  });
}
