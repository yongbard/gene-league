// 카드 그림 (계획 4 작업 5): 고유 캐릭터·코치는 AI 카드 그림(src/assets/cards), 그 밖은 LPC 앞 보기 1칸.
// 유니크 이상은 CSS 만으로 숨쉬기·깜빡임·날개 (자바스크립트 타이머 없음). 등급 빛·반짝이도 코드로
import type { Grade } from '../core/grades';
import { lookFromChar, lookOf, type Look } from '../core/race';
import type { Athlete, GeneRecord } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { runnerSheet } from '../race/sprites';
import { esc } from './app';
import { athleteName, gradeColor, ORIGIN_GLOW } from './format';

// 주소만 먼저 (그림은 보일 때 받음)
const URLS = import.meta.glob('../assets/cards/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (f: string): string | undefined => URLS[`../assets/cards/${f}.webp`];
// meta.json 이 아직 없으면(그림 만들기 전) 모두 LPC 카드
const META = (Object.values(import.meta.glob('../assets/cards/meta.json', { eager: true, import: 'default' }))[0] ?? {}) as Record<string, { blink?: [number, number, number, number]; wings?: { L: [number, number]; R: [number, number] } }>;

export interface CardSubject { grade: Grade; characterId?: string; coachId?: string; look: Look; name?: string }
type Wing = { src: string; pivot: [number, number] };
export type CardSpec =
  | { kind: 'art'; id: string; src: string; blink?: { src: string; box: [number, number, number, number] }; wings?: { L: Wing; R: Wing } }
  | { kind: 'lpc'; look: Look };

// 작은 카드는 작은 그림(136)만 받음: 상점·도감에서 54장을 다 받아도 가볍게. 깜빡임·날개 조각은 큰 카드만
export function cardSpec(s: CardSubject, size: 'small' | 'large' = 'large'): CardSpec {
  const id = s.characterId ?? s.coachId, src = id && url(id);
  if (!id || !src) return { kind: 'lpc', look: s.look };
  if (size === 'small') return { kind: 'art', id, src: url(`${id}_s`) ?? src };
  const m = META[id] ?? {}, b = url(`${id}_blink`), wl = url(`${id}_wingL`), wr = url(`${id}_wingR`);
  return {
    kind: 'art', id, src,
    ...(m.blink && b && { blink: { src: b, box: m.blink } }),
    ...(m.wings && wl && wr && { wings: { L: { src: wl, pivot: m.wings.L }, R: { src: wr, pivot: m.wings.R } } }),
  };
}

const pct = (n: number) => `${(n / 5.12).toFixed(2)}%`; // 512 그림 기준 → 카드 안 %
// 기원은 테두리가 그라데이션이라 빛은 그중 한 색
export const glowOf = (g: Grade) => (g === 9 ? ORIGIN_GLOW : gradeColor(g));

export function cardHtml(s: CardSubject, size: 'small' | 'large'): string {
  const c = cardSpec(s, size), alt = esc(s.name ?? '');
  const sparks = s.grade >= 4 ? '<i class="spark"></i>'.repeat(6) : '';
  let inner: string;
  if (c.kind === 'art') {
    const wing = (k: 'L' | 'R') => c.wings ? `<img class="wing ${k}" src="${c.wings[k].src}" alt="" loading="lazy" style="transform-origin:${pct(c.wings[k].pivot[0])} ${pct(c.wings[k].pivot[1])}">` : '';
    const blink = c.blink ? `<img class="blink" src="${c.blink.src}" alt="" loading="lazy" style="left:${pct(c.blink.box[0])};top:${pct(c.blink.box[1])};width:${pct(c.blink.box[2])};height:${pct(c.blink.box[3])}">` : '';
    inner = `<div class="art${s.grade >= 4 ? ' live' : ''}"><img class="body" src="${c.src}" alt="${alt}" loading="lazy">${wing('L')}${wing('R')}${blink}</div>`;
  } else inner = `<canvas width="64" height="64" aria-label="${alt}"></canvas>`;
  // 여러 장이 한꺼번에 깜빡·반짝이지 않게 id 로 시작을 어긋나게
  const delay = -([...(s.characterId ?? s.coachId ?? '')].reduce((h, ch) => h + ch.charCodeAt(0), 0) % 45) / 10;
  return `<div class="gcard ${size}" style="--frame:${gradeColor(s.grade)};--glow:${glowOf(s.grade)};--delay:${delay}s" data-look="${esc(JSON.stringify(s.look))}">${inner}${sparks}</div>`;
}

export const athleteCard = (a: Athlete, size: 'small' | 'large') =>
  cardHtml({ grade: a.grade, characterId: a.characterId, look: lookOf(a, 'me'), name: athleteName(a) }, size);

export const geneCard = (g: GeneRecord) => cardHtml({ grade: g.grade, characterId: g.characterId, look: lookOf({ id: g.id, genome: g.genome } as Athlete, 'me') }, 'small');

// 고유 캐릭터·코치 id 로 (은퇴 코치처럼 명단에 없으면 빈 글)
export function defCard(id: string | undefined, size: 'small' | 'large'): string {
  const c = CHARACTERS.find((x) => x.id === id);
  if (c) return cardHtml({ grade: c.grade, characterId: c.id, look: lookFromChar(c.look, 'me'), name: c.name }, size);
  const k = COACHES.find((x) => x.id === id);
  return k ? cardHtml({ grade: k.grade, coachId: k.id, look: lookFromChar(k.look, ''), name: k.name }, size) : '';
}

function drawLpc(cv: HTMLCanvasElement, look: Look): void {
  void runnerSheet(look, 0).then((sh) => {
    const x = cv.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(sh, 64, 0, 64, 64, 0, 0, 64, 64);
  }).catch(() => {});
}

// 화면을 그린 뒤: LPC 카드 칠하기, AI 그림을 못 받으면 LPC 카드로
export function mountCards(root: HTMLElement): void {
  for (const card of root.querySelectorAll<HTMLElement>('.gcard')) {
    const look = JSON.parse(card.dataset.look!) as Look;
    const cv = card.querySelector('canvas');
    if (cv) { drawLpc(cv, look); continue; }
    const body = card.querySelector<HTMLImageElement>('img.body')!;
    const fallback = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      card.querySelector('.art')!.replaceWith(c);
      drawLpc(c, look);
    };
    // complete 는 보기 전 lazy 그림도 true 라 못 씀. error 는 다음 작업에서 오므로 여기서 걸어도 안 놓침
    body.addEventListener('error', fallback, { once: true });
  }
}
