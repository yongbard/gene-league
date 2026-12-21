// 휘는 트랙의 길 (계획 8): 코스를 따라간 거리 s 와 레인 옆자리 → 땅 위 (x, z). 모양은 src/data/courses.ts
import type { Shape } from '../data/courses';

export interface Pose { x: number; z: number; a: number } // a: 진행 방향 각(0 = +x, + 는 z 큰 쪽으로)
export interface Path { pose(s: number): Pose; at(s: number, side: number): [number, number] }

// total: 코스 길이(3D 단위), z0: 출발점 z (레인 가운데). 출발 앞·결승 뒤는 곧게 이어짐
export function makePath(shape: Shape, total: number, z0: number): Path {
  const segs: { s0: number; L: number; k: number; p: Pose }[] = [];
  let p: Pose = { x: 0, z: z0, a: 0 }, s0 = 0;
  const walk = (q: Pose, d: number, k: number): Pose => {
    if (!k) return { x: q.x + Math.cos(q.a) * d, z: q.z + Math.sin(q.a) * d, a: q.a };
    const a = q.a + k * d;
    return { x: q.x + (Math.sin(a) - Math.sin(q.a)) / k, z: q.z - (Math.cos(a) - Math.cos(q.a)) / k, a };
  };
  for (const [len, turn] of shape) {
    const L = len * total, k = turn / L;
    segs.push({ s0, L, k, p });
    p = walk(p, L, k);
    s0 += L;
  }
  const pose = (s: number): Pose => {
    if (s < 0) return walk(segs[0].p, s, 0);
    const g = segs.find((x) => s < x.s0 + x.L);
    return g ? walk(g.p, s - g.s0, g.k) : walk(p, s - s0, 0);
  };
  return {
    pose,
    at(s, side) { const q = pose(s); return [q.x - Math.sin(q.a) * side, q.z + Math.cos(q.a) * side]; },
  };
}
