// 시드로 정해지는 난수 (mulberry32). 상태를 객체에 두어 판과 함께 저장된다
export interface Rng { s: number }

export function makeRng(seed: number): Rng {
  return { s: seed >>> 0 };
}

export function rand(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pick<T>(r: Rng, table: readonly (readonly [T, number])[]): T {
  const total = table.reduce((a, [, w]) => a + w, 0);
  let x = rand(r) * total;
  for (const [v, w] of table) {
    if (x < w) return v;
    x -= w;
  }
  return table.findLast(([, w]) => w > 0)![0]; // 부동소수 끝자리로 다 빠져나간 경우
}

export function randInt(r: Rng, n: number): number {
  return Math.floor(rand(r) * n);
}
