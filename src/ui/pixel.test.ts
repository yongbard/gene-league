import { expect, test } from 'vitest';
import { epx, outline } from './pixel';

const px = (rows: string[]) => Uint8ClampedArray.from(rows.join('').split('').flatMap((c) => (c === '.' ? [0, 0, 0, 0] : c === '#' ? [200, 0, 0, 255] : [0, 200, 0, 255])));
const art = (d: Uint8ClampedArray, w: number) => Array.from({ length: d.length / 4 / w }, (_, y) => Array.from({ length: w }, (_, x) => { const i = (y * w + x) * 4; return !d[i + 3] ? '.' : d[i] === 200 ? '#' : d[i + 1] === 200 ? 'o' : 'k'; }).join(''));

test('epx: 색을 늘리지 않고 2배, 비스듬한 모서리는 다듬음', () => {
  expect(art(epx(px(['##', '##']), 2), 4)).toEqual(['####', '####', '####', '####']);
  const d = art(epx(px(['.#', '#.']), 2), 4);
  expect(d).toHaveLength(4);
  expect(d.join('')).not.toContain('k');
});

test('outline: 그림 바깥에 한 도트 테두리, 안쪽 색은 그대로', () => {
  expect(art(outline(px(['...', '.#.', '...']), 3), 3)).toEqual(['.k.', 'k#k', '.k.']);
});
