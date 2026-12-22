import { expect, test, vi } from 'vitest';

let release: () => void = () => {};
const watch = vi.fn(() => new Promise<void>((ok) => { release = ok; }));
vi.mock('../race/viewer', () => ({ watch }));

const { pickChoice, play } = await import('./turn');
const race = { raceId: 'L0-3' } as never;

test('재생 중(경기 화면 조각을 받는 중 포함)에는 다시 보기를 눌러도 두 번째 재생이 안 돎', async () => {
  const first = play([race]);
  const second = play([race]);
  await second;
  await vi.waitFor(() => expect(watch).toHaveBeenCalledTimes(1));
  release();
  await first;
  const third = play([race]);
  await vi.waitFor(() => expect(watch).toHaveBeenCalledTimes(2));
  release();
  await third;
});

test('같은 경기를 다시 눌러도 고른 작전은 그대로, 다른 경기면 새 기본 작전', () => {
  const prev = { kind: 'race', raceId: 'L0-3', strategy: 'closer' } as const;
  expect(pickChoice(prev, { kind: 'race', raceId: 'L0-3', strategy: 'front' })).toEqual(prev);
  expect(pickChoice(prev, { kind: 'race', raceId: 'L0-5', strategy: 'front' })).toEqual({ kind: 'race', raceId: 'L0-5', strategy: 'front' });
  expect(pickChoice(prev, { kind: 'rest' })).toEqual({ kind: 'rest' });
});

test('탐험 결과 글(계획 11): 보상마다 한 줄', async () => {
  const { exploreText } = await import('./turn');
  const base = { athleteId: 'a1', place: '뒷산 오솔길' };
  expect(exploreText({ ...base, kind: 'funds', amount: 250 })).toBe('자금 +250');
  expect(exploreText({ ...base, kind: 'gems', amount: 40 })).toBe('재화 +40');
  expect(exploreText({ ...base, kind: 'hint', skillId: 'lastSpurt' })).toBe('"막판 스퍼트" 힌트');
  expect(exploreText({ ...base, kind: 'stat', stat: 'speed', amount: 6 })).toBe('속도 +6');
  expect(exploreText({ ...base, kind: 'sample', sample: 'g9' })).toBe('표본 유전자 발견!');
});

test('표본 상자(계획 13): 경기 표본과 탐험 표본을 모두', async () => {
  const { reportSamples } = await import('./turn');
  const r = { trained: [], hints: [], events: [], races: [{ mine: [{ athleteId: 'a1', place: 1, funds: 0, gems: 0, sample: 'g1' }, { athleteId: 'a2', place: 2, funds: 0, gems: 0 }] }], explores: [{ athleteId: 'a3', place: '숲속 트랙', kind: 'sample', sample: 'g2' }, { athleteId: 'a4', place: '숲속 트랙', kind: 'funds', amount: 200 }] } as never;
  expect(reportSamples(r)).toEqual(['g1', 'g2']);
});

// 계획 18: 선수 한 명씩, 큰 훈련 버튼
const { turnHtml, turnAct } = await import('./turn');
const { makeAthlete, newGame } = await import('../core/state');
const { baseGenome } = await import('../core/testGenomes');
const trainOf = (h: string) => [...h.matchAll(/data-act="pick" data-athlete="([^"]+)" data-action='{&#34;kind&#34;:&#34;train&#34;/g)].map((m) => m[1]);

function lab3() {
  const s = newGame(9);
  for (let i = 0; i < 3; i++) s.athletes.push(makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' }));
  turnAct(s, 'reset', {});
  return s;
}

test('훈련 화면: 한 번에 한 선수의 훈련 버튼 5개, 고르면 다음 안 고른 선수로', () => {
  const s = lab3();
  const [a, b, c] = s.athletes;
  expect(trainOf(turnHtml(s))).toEqual([a.id, a.id, a.id, a.id, a.id]);
  turnAct(s, 'focus', { athlete: c.id });
  expect(new Set(trainOf(turnHtml(s)))).toEqual(new Set([c.id]));
  turnAct(s, 'pick', { athlete: c.id, action: JSON.stringify({ kind: 'rest' }) });
  expect(new Set(trainOf(turnHtml(s)))).toEqual(new Set([a.id]));
  turnAct(s, 'pick', { athlete: a.id, action: JSON.stringify({ kind: 'train', stat: 'speed' }) });
  expect(new Set(trainOf(turnHtml(s)))).toEqual(new Set([b.id]));
});

test('훈련 화면: 모두 부상이면 훈련 버튼 없이 다음 턴으로를 누를 수 있음', () => {
  const s = lab3();
  for (const x of s.athletes) x.career.injured = 2;
  const h = turnHtml(s);
  expect(trainOf(h)).toEqual([]);
  expect(h).toMatch(/data-act="end"(?![^>]*disabled)/);
});

test('훈련 화면 글 (계획 19): 화살표 없음, 모두 휴식, 다 고르기 전엔 다음 선수로, 다 고르면 다음 턴으로', () => {
  const s = lab3();
  let h = turnHtml(s);
  expect(h).not.toContain('→');
  expect(h).toContain('모두 휴식');
  expect(h).toContain('data-act="nextWho"');
  expect(h).toContain('아직 3명 남았어요');
  turnAct(s, 'restAll', {});
  h = turnHtml(s);
  expect(h).toMatch(/data-act="end"(?![^>]*disabled)[^>]*>다음 턴으로/);
});

test('훈련 화면: 능력 5칸(숫자와 등급 글자), 경기는 아래 판에서 고름', () => {
  const s = lab3();
  s.turn = 3;
  const h = turnHtml(s);
  expect(h.match(/class="stat-cell"/g)).toHaveLength(5);
  expect(h).toContain('data-act="raceSheet"');
  turnAct(s, 'raceSheet', {});
  expect(turnHtml(s)).toContain('class="sheet"');
  expect(turnHtml(s)).toMatch(/data-action='{&#34;kind&#34;:&#34;race&#34;/);
});

test('훈련 화면: 선수가 없으면 뽑기로 가는 길', () => {
  const s = newGame(10);
  turnAct(s, 'reset', {});
  expect(turnHtml(s)).toContain('href="#gacha"');
});

test('훈련 화면 (계획 19 검토): 다른 선수로 바꾸면 경기 판이 닫히고, 휴식만 한 턴은 빈 결과 판을 안 띄움', () => {
  const s = lab3();
  s.turn = 3;
  turnAct(s, 'raceSheet', {});
  turnAct(s, 'focus', { athlete: s.athletes[1].id });
  expect(turnHtml(s)).not.toContain('class="sheet"');
  turnAct(s, 'restAll', {});
  turnAct(s, 'end', {});
  expect(turnHtml(s)).not.toContain('class="sheet"');
});
