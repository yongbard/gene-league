// 뽑기·합성 버튼이 연출을 부르는지 (덮개 모습은 Chrome 으로 확인)
import { expect, test, vi } from 'vitest';
import type { Screen } from './app';

const screens: Record<string, Screen> = {};
const reveal = vi.fn(async () => {});
vi.mock('./app', async (orig) => ({ ...(await orig<typeof import('./app')>()), register: (n: string, sc: Screen) => { screens[n] = sc; } }));
vi.mock('./reveal', async (orig) => ({ ...(await orig<typeof import('./reveal')>()), reveal }));
vi.stubGlobal('window', { scrollTo() {} });

const { newGame } = await import('../core/state');
const { randomGenome } = await import('../core/genome');
const { makeRng } = await import('../core/rng');
const { RETIRED_USES } = await import('../core/birth');
await import('./gacha');
await import('./synth');

test('10연차: 결과 10개로 연출, 재화가 모자라면 연출 없음', () => {
  const s = newGame(1);
  s.gems = 1000;
  screens.gacha.act!(s, 'pull', { n: '10' } as DOMStringMap, '');
  expect(reveal).toHaveBeenCalledTimes(1);
  expect((reveal.mock.calls[0] as unknown[][])[0]).toHaveLength(10);
  s.gems = 0;
  expect(screens.gacha.act!(s, 'pull', { n: '1' } as DOMStringMap, '')).toBeTruthy();
  expect(reveal).toHaveBeenCalledTimes(1);
});

test('합성: 탄생 결과 하나로 연출', () => {
  reveal.mockClear();
  const s = newGame(1);
  s.funds = 10000;
  for (const id of ['g1', 'g2']) s.genes.push({ id, grade: 0, genome: randomGenome(makeRng(id.length + Number(id[1]))), usesLeft: RETIRED_USES, source: 'retired', skills: [] });
  screens.synth.act!(s, 'sel', { id: 'g1' } as DOMStringMap, '');
  screens.synth.act!(s, 'sel', { id: 'g2' } as DOMStringMap, '');
  expect(screens.synth.act!(s, 'breed', {} as DOMStringMap, '')).toBeFalsy();
  expect(reveal).toHaveBeenCalledTimes(1);
  expect((reveal.mock.calls[0] as unknown[][])[0]).toHaveLength(1);
});
