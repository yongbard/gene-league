// 중계 카메라 감독 (설계 10-1, 시험판 autoShot 그대로). 위치는 월드 단위
export interface Shot { view: 'top' | 'sideTop' | 'side' | 'close'; center: number; spread: number; label: string }

// 간격 2.2 단위 넘게 벌어지면 다른 무리. 앞에서부터, 값은 선수 번호
export function groupsOf(xs: number[]): number[][] {
  const order = xs.map((_, i) => i).sort((a, b) => xs[b] - xs[a] || a - b);
  const gs: number[][] = [[order[0]]];
  for (let k = 1; k < order.length; k++) {
    if (xs[order[k - 1]] - xs[order[k]] > 2.2) gs.push([]);
    gs[gs.length - 1].push(order[k]);
  }
  return gs;
}

const groupShot = (view: Shot['view'], xs: number[], g: number[], label: string): Shot => {
  const v = g.map((i) => xs[i]), hi = Math.max(...v), lo = Math.min(...v);
  return { view, center: (hi + lo) / 2, spread: hi - lo, label };
};

// 무리가 벌어지면 그만큼 물러남(최대 3배)
export const zoom = (spread: number, halfWidth: number): number => Math.min(3, Math.max(1, (spread / 2 + 2.5) / halfWidth));

// p = 선두 진행 비율, dt = 화면 시간(초), focus = 기술을 쓴 선수
export function makeDirector() {
  let idx = 0, t = 0;
  return {
    shot(xs: number[], p: number, dt: number, focus: { i: number; name: string } | null): Shot {
      if (focus) return { view: 'close', center: xs[focus.i], spread: 0, label: `기술 · ${focus.name}` };
      const all = xs.map((_, i) => i);
      if (p < 0.1) return groupShot('top', xs, all, '출발');
      const gs = groupsOf(xs);
      if (p > 0.85) return groupShot('side', xs, gs[0], '결승 직전 · 선두 그룹');
      t += dt;
      if (idx >= gs.length) idx = 0;
      if (t > (idx === 0 ? 5 : 2.5)) { t = 0; idx = (idx + 1) % gs.length; }
      const name = idx === 0 ? '선두 그룹' : idx === gs.length - 1 ? '후미' : '중위권';
      return groupShot('sideTop', xs, gs[idx], name + (gs.length > 1 ? ` (${gs[idx].length}명)` : ''));
    },
  };
}
