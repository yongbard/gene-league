import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { LOCI } from '../data/loci';
import type { Look } from '../core/race';
import { layersFor, runnerSheet } from './sprites';

const look = (o: Partial<Look> = {}): Look => ({ species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false, ...o });
const files = (l: Look) => layersFor(l).map((x) => x[0]);

test('날개는 뒤가 처음·앞이 끝, 해양은 지느러미와 꼬리', () => {
  const w = files(look({ species: 'wing', wing: true }));
  expect(w[0]).toBe('wing_bg');
  expect(w[w.length - 1]).toBe('wing_fg');
  const o = files(look({ species: 'ocean', fin: true }));
  expect(o).toContain('fin');
  expect(o[0]).toBe('tail_bg');
  expect(o[o.length - 1]).toBe('tail_fg');
  const m = files(look({ species: 'mix', wing: true, fin: true, body: 'muscular' }));
  expect(m).toEqual(expect.arrayContaining(['wing_bg', 'wing_fg', 'tail_bg', 'tail_fg', 'fin', 'body_muscular']));
});

test('근육은 근육 몸과 민소매, 여자는 여자 옷과 머리, 순서와 색', () => {
  expect(files(look({ body: 'muscular' }))).toEqual(expect.arrayContaining(['body_muscular', 'tank_m', 'shorts_m', 'head_male']));
  const f = layersFor(look({ body: 'female', skin: 'olive', hairColor: 'pink', hairStyle: 'buzzcut' }));
  expect(f.map((x) => x[0])).toEqual(['body_female', 'shoes_f', 'shorts_f', 'shirt_f', 'head_female', 'face_female', 'hair_buzzcut']);
  expect(f[0]).toEqual(['body_female', 'body', 'olive']);
  expect(f[3]).toEqual(['shirt_f', 'cloth', 'blue']);
  expect(f[6]).toEqual(['hair_buzzcut', 'hair', 'pink']);
});

test('유전자 외모 이름이 모두 그림·팔레트에 있음', () => {
  const meta = JSON.parse(readFileSync('src/assets/lpc/meta.json', 'utf-8'));
  const allele = (id: string) => LOCI.find((l) => l.id === id)!.pool.map((a) => a.id);
  for (const h of allele('hairStyle')) expect(meta.src[`hair_${h}`]).toBeDefined();
  for (const c of allele('hairColor')) expect(meta.pal.hair[c]).toBeDefined();
  for (const c of allele('skin')) expect(meta.pal.body[c]).toBeDefined();
  for (const c of ['blue', 'red', 'forest', 'teal', 'purple', 'yellow', 'gray', 'charcoal', 'white']) expect(meta.pal.cloth[c]).toBeDefined();
  for (const k of Object.keys(meta.src)) expect(meta.src[k]).toMatch(/^(body|hair|cloth):/);
});

test('고유 캐릭터 모습: 자기 옷 색과 장식, 뿔은 뒤 조각이 맨 앞', () => {
  const s = look({ body: 'female', species: 'wing', wing: true, hairStyle: 'long_messy', hairColor: 'platinum', acc: ['tiara', 'scarf'],
    outfit: { shirt: 'white', shorts: 'navy', shoes: 'sky', top: 'shirt', wings: 'white' } });
  const L = layersFor(s);
  expect(L.map((x) => x[0])).toEqual(['wing_bg', 'body_female', 'shoes_f', 'shorts_f', 'shirt_f', 'head_female', 'face_female', 'hair_long_messy', 'acc_tiara', 'acc_scarf', 'wing_fg']);
  expect(L[0]).toEqual(['wing_bg', 'hair', 'white']);
  expect(L[2][2]).toBe('sky');
  expect(L[4][2]).toBe('white');
  const h = files(look({ acc: ['horns', 'shades'], outfit: { shirt: 'red', shorts: 'black', shoes: 'black', top: 'tank' } }));
  expect(h[0]).toBe('acc_hornsbg');
  expect(h).toContain('tank_m');
  expect(h.slice(-2)).toEqual(['acc_hornsfg', 'acc_shades']);
});

test('그림을 못 받은 실패를 기억하지 않음: 네트워크가 돌아오면 다시 받음', async () => {
  let fail = true;
  class FakeImage { onload?: () => void; onerror?: () => void; set src(_: string) { setTimeout(() => (fail ? this.onerror?.() : this.onload?.())); } }
  const ctx = { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData() {} };
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const l = look({ hairStyle: 'afro' });
  let failed = false;
  await runnerSheet(l, 0).catch(() => (failed = true));
  expect(failed).toBe(true);
  fail = false;
  await expect(runnerSheet(l, 0)).resolves.toBeDefined();
  vi.unstubAllGlobals();
});
