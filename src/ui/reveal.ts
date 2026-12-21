// 뽑기·탄생·표본 연출 (계획 5, 설계 6-2·9): 캡슐(표본은 상자) 빛 색으로 등급 예고 → 승급 → 카드
// 상태는 이미 바뀌어 저장됨. 연출은 보여 주기만
import type { BirthOutcome } from '../core/birth';
import type { PullItem } from '../core/gacha';
import { UNIQUE_MIN, type Grade } from '../core/grades';
import { lookOf } from '../core/race';
import type { Athlete, GameState } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { esc } from './app';
import { athleteCard, cardHtml, defCard, glowOf, mountCards } from './card';
import { athleteName, gradeColor, gradeName } from './format';

// name·note·skill 은 글 원문 (덮개가 그릴 때 esc)
export interface RevealItem { grade: Grade; shape: 'capsule' | 'box'; card: string; big?: string; name: string; note: string; skill?: string }

export const RESULT: Record<PullItem['result'], string> = { new: '새로!', break: '돌파', coins: '코인', athlete: '연구소·대기 명단' };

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
    return a ? athleteItem(a, RESULT[it.result]) : defItem(it.id!, it.grade, RESULT[it.result]);
  });
}

export function birthReveal(s: GameState, out: BirthOutcome): RevealItem {
  const note = out.dup === 'break' ? '돌파!' : out.dup === 'coins' ? '코인' : '새로!';
  return out.athlete ? athleteItem(out.athlete, note) : defItem(out.character!, out.grade, note);
}

export function sampleReveal(s: GameState, geneId: string): RevealItem | null {
  const g = s.genes.find((x) => x.id === geneId);
  if (!g) return null;
  const look = lookOf({ id: g.id, genome: g.genome } as Athlete, 'me');
  return { grade: g.grade, shape: 'box', card: cardHtml({ grade: g.grade, look }, 'small'), name: '표본', note: `${gradeName(g.grade)} 표본` };
}

// 덮개: 캡슐 줄 → 모두 열림 → 유니크 이상 큰 카드 하나씩 → 확인. 화면을 누르면 다음 단계, 건너뛰기는 결과 줄로
const STEP = 450, STAGGER = 120, OPEN = 300;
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
    el.innerHTML = `<button class="rvl-skip">건너뛰기</button>
      <div class="rvl-row${items.length > 1 ? ' many' : ''}">${items.map((it) => `<div class="rvl-slot">
        <div class="rvl-cap ${it.shape}"></div>
        <div class="rvl-res">${it.card}<b>${esc(it.name)}</b><small>${esc(it.note)}</small></div></div>`).join('')}</div>
      <div class="rvl-big" hidden></div><button class="rvl-ok primary" hidden>확인</button>`;
    document.body.appendChild(el);
    mountCards(el);
    const o: NonNullable<typeof open> = { el, timers: [], done };
    open = o;
    const later = (ms: number, f: () => void) => o.timers.push(window.setTimeout(f, ms));
    const slots = [...el.querySelectorAll<HTMLElement>('.rvl-slot')];
    const bigs = items.filter((it) => it.big);
    let phase: 'caps' | 'big' | 'end' = 'caps', bigAt = -1;

    const color = (slot: HTMLElement, g: Grade, up: boolean) => {
      const cap = slot.querySelector<HTMLElement>('.rvl-cap')!;
      cap.style.setProperty('--c', gradeColor(g));
      cap.style.setProperty('--g', glowOf(g)); // 기원은 --c 가 그라데이션이라 빛·글 색은 한 색으로
      if (up) { cap.classList.remove('up'); void cap.offsetWidth; cap.classList.add('up'); } // 승급 번쩍임 다시 시작
    };
    const end = () => {
      phase = 'end';
      el.querySelector<HTMLElement>('.rvl-big')!.hidden = true;
      el.querySelector<HTMLElement>('.rvl-skip')!.hidden = true;
      el.querySelector<HTMLElement>('.rvl-ok')!.hidden = false;
    };
    const nextBig = () => {
      if (++bigAt >= bigs.length) return end();
      phase = 'big';
      const it = bigs[bigAt], box = el.querySelector<HTMLElement>('.rvl-big')!;
      box.style.setProperty('--g', glowOf(it.grade));
      box.innerHTML = `${it.big}<strong>${esc(it.name)}</strong><span>${gradeName(it.grade)} · ${esc(it.note)}</span>${it.skill ? `<em>${esc(it.skill)}</em>` : ''}`;
      box.hidden = false;
      mountCards(box);
    };
    const openAll = (skipBig: boolean) => {
      o.timers.forEach(clearTimeout);
      o.timers = [];
      slots.forEach((slot, i) => { color(slot, items[i].grade, false); slot.classList.add('open'); });
      if (skipBig) end(); else nextBig();
    };

    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.rvl-ok')) return closeReveal();
      if (t.closest('.rvl-skip')) return openAll(true);
      if (phase === 'caps') openAll(false);
      else if (phase === 'big') nextBig();
    });

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return openAll(false);
    let last = 0;
    slots.forEach((slot, i) => {
      const steps = capsuleSteps(items[i].grade, Math.random()), start = i * STAGGER;
      steps.forEach((g, k) => later(start + k * STEP, () => color(slot, g, k > 0)));
      later(start + steps.length * STEP, () => slot.classList.add('open'));
      last = Math.max(last, start + steps.length * STEP + OPEN);
    });
    later(last, () => nextBig());
  });
}
