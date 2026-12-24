// 경기 선수 그림 (설계 11): LPC 달리기 그림 부품을 겹치고 공식 팔레트로 다시 칠함. 시험판 lpcSheet 와 같은 순서
import type { Look } from '../core/race';
import { outline } from '../ui/pixel';
import meta from '../assets/lpc/meta.json';

const URLS = import.meta.glob('../assets/lpc/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
type Group = 'body' | 'hair' | 'cloth';
const PAL = meta.pal as Record<Group, Record<string, string[]>>;
const SRC = meta.src as Record<string, string>;

// 옷은 유전 아님: 셔츠는 연구소 유니폼 색, 바지·신발은 모두 같음 (설계 15)
const SHORTS = 'charcoal', SHOES = 'white';

// 장식은 원래 색 그대로(색 이름 ''). 뿔은 뒤 조각이 맨 앞, 앞 조각은 머리카락 뒤 (시험판 make_refs.py 와 같은 순서)
const ACC_FG = ['horns', 'bandana', 'tiara', 'shades', 'scarf'];
const accFile = (a: string) => (a === 'horns' ? 'acc_hornsfg' : `acc_${a}`);

export function layersFor(look: Look): [file: string, group: Group, color: string][] {
  const g = look.body === 'female' ? 'f' : 'm', head = look.body === 'female' ? 'female' : 'male';
  const o = look.outfit, acc = look.acc ?? [], wings = o?.wings ?? look.hairColor;
  const L: [string, Group, string][] = [];
  if (acc.includes('horns')) L.push(['acc_hornsbg', 'cloth', '']);
  if (look.wing) L.push(['wing_bg', 'hair', wings]);
  if (look.fin) L.push(['tail_bg', 'body', look.skin]);
  L.push([`body_${look.body}`, 'body', look.skin], [`shoes_${g}`, 'cloth', o?.shoes ?? SHOES], [`shorts_${g}`, 'cloth', o?.shorts ?? SHORTS],
    [`${o?.top ?? (look.body === 'muscular' ? 'tank' : 'shirt')}_${g}`, 'cloth', o?.shirt ?? look.uniform], [`head_${head}`, 'body', look.skin], [`face_${head}`, 'body', look.skin]);
  if (look.fin) L.push(['fin', 'body', look.skin]);
  L.push([`hair_${look.hairStyle}`, 'hair', look.hairColor]);
  for (const a of ACC_FG) if (acc.includes(a)) L.push([accFile(a), 'cloth', '']);
  if (look.wing) L.push(['wing_fg', 'hair', wings]);
  if (look.fin) L.push(['tail_fg', 'body', look.skin]);
  return L;
}

const images = new Map<string, Promise<HTMLImageElement>>();
function image(file: string): Promise<HTMLImageElement> {
  let p = images.get(file);
  if (!p) {
    p = new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = URLS[`../assets/lpc/${file}.png`]; });
    images.set(file, p);
    p.catch(() => images.delete(file)); // 실패는 기억하지 않음: 네트워크가 돌아오면 다시 받음
  }
  return p;
}

const hexRgb = (h: string) => [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16));

// 한 줄(512 x 64)을 잘라 원래 팔레트 색을 목표 팔레트의 같은 자리 색으로
function recolored(im: HTMLImageElement, file: string, row: 0 | 1, group: Group, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const x = c.getContext('2d')!;
  x.drawImage(im, 0, row * 64, 512, 64, 0, 0, 512, 64);
  const [sg, sk] = SRC[file].split(':') as [Group, string];
  const dstHex = PAL[group][color];
  if (!dstHex) return c;
  const src = PAL[sg][sk].map(hexRgb), dst = dstHex.map(hexRgb);
  const id = x.getImageData(0, 0, 512, 64), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const j = src.findIndex((q) => Math.abs(q[0] - d[i]) <= 1 && Math.abs(q[1] - d[i + 1]) <= 1 && Math.abs(q[2] - d[i + 2]) <= 1);
    if (j >= 0 && dst[j]) [d[i], d[i + 1], d[i + 2]] = dst[j];
  }
  x.putImageData(id, 0, 0);
  return c;
}

const sheets = new Map<string, Promise<HTMLCanvasElement>>();
// row 0 = 앞 보고 달림(컷인), 1 = 오른쪽으로 달림(경기). 512 x 64, 8칸
export function runnerSheet(look: Look, row: 0 | 1): Promise<HTMLCanvasElement> {
  const key = JSON.stringify(look) + row;
  let p = sheets.get(key);
  if (!p) {
    p = (async () => {
      const layers = layersFor(look);
      const ims = await Promise.all(layers.map(([f]) => image(f)));
      const c = document.createElement('canvas');
      c.width = 512; c.height = 64;
      const x = c.getContext('2d')!;
      layers.forEach(([f, g, color], i) => x.drawImage(recolored(ims[i], f, row, g, color), 0, 0));
      if (row) x.putImageData(new ImageData(outline(x.getImageData(0, 0, 512, 64).data, 512) as Uint8ClampedArray<ArrayBuffer>, 512, 64), 0, 0); // 경기 선수: 트랙과 갈라 보이게 테두리
      return c;
    })();
    sheets.set(key, p);
    p.catch(() => sheets.delete(key));
  }
  return p;
}
