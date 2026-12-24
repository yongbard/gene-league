// 카드 그림 (계획 25): 고유 캐릭터·코치는 128칸 32색 도트 그림(src/tools/pixel_cards.py), 그 밖은 LPC 를 같은 128칸으로 키운 것.
// 작은 카드는 얼굴 48칸, 큰 카드는 온몸 128칸. 유니크 이상은 CSS 만으로 깜빡임·날개짓(그림 두 장) (자바스크립트 타이머 없음)
import type { Grade } from '../core/grades';
import { lookFromChar, lookOf, type Look } from '../core/race';
import type { Athlete, GeneRecord } from '../core/state';
import { CHARACTERS } from '../data/characters';
import { COACHES } from '../data/coaches';
import { runnerSheet } from '../race/sprites';
import { esc } from './app';
import { athleteName, gradeColor, ORIGIN_GLOW } from './format';
import { epx, outline } from './pixel';

// 주소만 먼저 (그림은 보일 때 받음)
const URLS = import.meta.glob('../assets/cards/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (f: string): string | undefined => URLS[`../assets/cards/${f}.webp`];
// meta.json 이 아직 없으면(그림 만들기 전) 모두 LPC 카드
const META = (Object.values(import.meta.glob('../assets/cards/meta.json', { eager: true, import: 'default' }))[0] ?? {}) as Record<string, { blink?: [number, number, number, number]; flap?: true }>;

export interface CardSubject { grade: Grade; characterId?: string; coachId?: string; look: Look; name?: string }
export type CardSpec =
  | { kind: 'art'; id: string; src: string; blink?: { src: string; box: [number, number, number, number] }; flap?: string }
  | { kind: 'lpc'; look: Look };

// 작은 카드는 얼굴 그림만 받음: 상점·도감에서 수백 장을 받아도 가볍게. 깜빡임·날개는 큰 카드만
export function cardSpec(s: CardSubject, size: 'small' | 'large' = 'large'): CardSpec {
  const id = s.characterId ?? s.coachId, src = id && url(id);
  if (!id || !src) return { kind: 'lpc', look: s.look };
  if (size === 'small') return { kind: 'art', id, src: url(`${id}_h`) ?? src };
  const m = META[id] ?? {}, b = url(`${id}_blink`), flap = m.flap && url(`${id}_flap`);
  return {
    kind: 'art', id, src,
    ...(m.blink && b && { blink: { src: b, box: m.blink } }),
    ...(flap && { flap }),
  };
}

const pct = (n: number) => `${n / 1.28}%`; // 128칸 기준 → 카드 안 %
// 기원은 테두리가 그라데이션이라 빛은 그중 한 색
export const glowOf = (g: Grade) => (g === 9 ? ORIGIN_GLOW : gradeColor(g));

const DOTS = { small: 48, large: 128 } as const;

export function cardHtml(s: CardSubject, size: 'small' | 'large'): string {
  const c = cardSpec(s, size), alt = esc(s.name ?? '');
  const sparks = s.grade >= 4 ? '<i class="spark"></i>'.repeat(6) : '';
  let inner: string;
  if (c.kind === 'art') {
    const flap = c.flap ? `<img class="flap" src="${c.flap}" alt="" loading="lazy">` : '';
    const blink = c.blink ? `<img class="blink" src="${c.blink.src}" alt="" loading="lazy" style="left:${pct(c.blink.box[0])};top:${pct(c.blink.box[1])};width:${pct(c.blink.box[2])};height:${pct(c.blink.box[3])}">` : '';
    inner = `<div class="art${s.grade >= 4 ? ' live' : ''}${c.flap ? ' fly' : ''}"><img class="body" src="${c.src}" alt="${alt}" loading="lazy">${flap}${blink}</div>`;
  } else inner = `<canvas width="${DOTS[size]}" height="${DOTS[size]}" aria-label="${alt}"></canvas>`;
  // 여러 장이 한꺼번에 깜빡·반짝이지 않게 id 로 시작을 어긋나게
  const delay = -([...(s.characterId ?? s.coachId ?? '')].reduce((h, ch) => h + ch.charCodeAt(0), 0) % 45) / 10;
  return `<div class="gcard ${size} g${s.grade}" style="--frame:${gradeColor(s.grade)};--glow:${glowOf(s.grade)};--delay:${delay}s" data-look="${esc(JSON.stringify(s.look))}">${inner}${sparks}</div>`;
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

// LPC 선수: 앞 보기 1칸을 128칸으로 키우고 테두리. 작은 카드는 머리 꼭대기부터 48칸만
function drawLpc(cv: HTMLCanvasElement, look: Look): void {
  void runnerSheet(look, 0).then((sh) => {
    const d = outline(epx(sh.getContext('2d')!.getImageData(64, 0, 64, 64).data, 64), 128);
    let x0 = 0, y0 = 0;
    if (cv.width === 48) {
      x0 = 40;
      const hit = (y: number) => { for (let x = 54; x < 74; x++) if (d[(y * 128 + x) * 4 + 3]) return true; return false; };
      while (y0 < 80 && !hit(y0)) y0++;
    }
    cv.getContext('2d')!.putImageData(new ImageData(d as Uint8ClampedArray<ArrayBuffer>, 128, 128), -x0, -y0);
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
      c.width = c.height = DOTS[card.classList.contains('small') ? 'small' : 'large'];
      card.querySelector('.art')!.replaceWith(c);
      drawLpc(c, look);
    };
    // complete 는 보기 전 lazy 그림도 true 라 못 씀. error 는 다음 작업에서 오므로 여기서 걸어도 안 놓침
    body.addEventListener('error', fallback, { once: true });
  }
}
