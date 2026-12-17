// 보정 찾기 (TUNE='[{...}]' 일 때만): BALANCE·STRATEGY_PACE 를 바꿔 가며 보정 시험 지표를 한 줄씩
import { appendFileSync } from 'node:fs';
import { test } from 'vitest';
import type { RaceDef } from '../data/races';
import type { AptLetter } from '../core/genome';
import type { Entrant } from '../core/race';
import { makeRng } from '../core/rng';
import { BALANCE, simulateRace, STRATEGY_PACE } from '../core/sim';

const RACE: RaceDef = { id: 't', name: '시험', turn: 3, event: 'run', distance: 'mile', kind: 'league', league: 0 };
const allB = Object.fromEntries(['run', 'swim', 'fly', 'hurdle', 'short', 'mile', 'middle', 'long', 'front', 'stalker', 'mid', 'closer'].map((k) => [k, 'B' as AptLetter]));
const STAT = (n: number) => ({ speed: n, stamina: n, power: n, guts: n, wits: n });
const ent = (id: string, over: Partial<Entrant> = {}): Entrant => ({ id, owner: 'me', stats: STAT(300), aptitude: { ...allB }, condition: 2, raceMult: 1, extraMult: 1, grade: 0,
  strategy: 'stalker', personality: 'social', traits: [], skills: [], look: { species: 'plain', hairStyle: 'bob', hairColor: 'black', skin: 'light', body: 'male', uniform: 'blue', wing: false, fin: false }, ...over });
const N = 200;
const rate = (race: RaceDef, make: () => Entrant[], who: (id: string) => boolean) => { const r = makeRng(9); let w = 0; for (let i = 0; i < N; i++) if (who(simulateRace(r, race, make()).order[0])) w++; return +(w / N).toFixed(2); };
const plain = (id: string, o: Partial<Entrant> = {}) => ent(id, { strategy: 'mid', personality: 'diligent', ...o });
const S4 = ['front', 'stalker', 'mid', 'closer'] as const;

test.skipIf(!process.env.TUNE)('tune', () => {
  const base = { b: { ...BALANCE }, p: structuredClone(STRATEGY_PACE) };
  for (const o of JSON.parse(process.env.TUNE!)) {
    Object.assign(BALANCE, base.b, o.b ?? {});
    Object.assign(STRATEGY_PACE, structuredClone(base.p), o.p ?? {});
    const six = (star: Partial<Entrant>) => () => [plain('star', star), ...[0, 1, 2, 3, 4].map((i) => plain(`o${i}`))];
    const m1 = rate(RACE, six({ stats: STAT(330) }), (id) => id === 'star');
    const m2 = rate(RACE, six({ strategy: 'front', personality: 'competitive', aptitude: { ...allB, front: 'A' } }), (id) => id === 'star');
    const m3 = rate({ ...RACE, distance: 'middle' }, () => [ent('fit', { strategy: 'closer', personality: 'calm' }), ent('st', { strategy: 'front', personality: 'calm', stats: STAT(330) })], (id) => id === 'fit');
    const p = (id: string, k: Entrant['strategy']) => plain(id, { strategy: k });
    const war = rate(RACE, () => [p('f1', 'front'), p('f2', 'front'), p('f3', 'front'), p('f4', 'front'), p('c1', 'closer'), p('c2', 'closer')], (id) => id[0] === 'c');
    const calm = rate(RACE, () => [p('f1', 'front'), p('s1', 'stalker'), p('s2', 'stalker'), p('s3', 'stalker'), p('c1', 'closer'), p('c2', 'closer')], (id) => id[0] === 'c');
    const jam = rate(RACE, () => [p('F', 'front'), p('m1', 'mid'), p('m2', 'mid'), p('m3', 'mid'), p('c1', 'closer'), p('c2', 'closer')], (id) => id === 'F');
    const open = rate(RACE, () => [p('F', 'front'), ...['a', 'b', 'c', 'd', 'e'].map((x) => p(x, 'stalker'))], (id) => id === 'F');
    const opp = (ks: Entrant['strategy'][]) => ks.map((k, i) => ent(`o${i}`, { strategy: k, personality: 'stubborn' }));
    const best = (ks: Entrant['strategy'][]) => S4.map((k) => `${k[0]}${rate({ ...RACE, distance: 'middle' }, () => [ent('me', { strategy: k, personality: 'stubborn' }), ...opp(ks)], (id) => id === 'me')}`).join(' ');
    const reads = [best(['front', 'front', 'front', 'front', 'front']), best(['mid', 'mid', 'mid', 'closer', 'closer']), best(['front', 'stalker', 'mid', 'closer', 'stalker'])];
    const allA = Object.fromEntries(Object.keys(allB).map((k) => [k, 'A' as AptLetter]));
    const fair = (['short', 'mile', 'middle', 'long'] as const).map((d) => { const r = makeRng(7); const w = [0, 0, 0, 0]; for (let i = 0; i < N; i++) w[S4.indexOf(simulateRace(r, { ...RACE, distance: d }, S4.map((k) => ent(k, { strategy: k, personality: 'stubborn', aptitude: allA }))).order[0] as never)]++; return w.join('/'); });
    const apt = rate(RACE, () => [ent('S', { aptitude: { ...allB, run: 'S' } }), ent('C', { aptitude: { ...allB, run: 'C' } })], (id) => id === 'S');
    appendFileSync('logs/tune.txt', JSON.stringify(o) + ' ' + `| x1.1 ${m1} fit3 ${m2} fitVsStr ${m3} war ${war}>${calm} jam ${jam}>${open} apt ${apt} | read ${reads.join(' ; ')} | fair ${fair.join(' ')}
`);
  }
}, 600000);
