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

// 계획 20: 두 선수를 한 화면에서, 경기 턴은 경기 판
const { turnHtml, turnAct, recommend, finishRace, liveSpurt, resumeRace } = await import('./turn');
const { makeAthlete, newGame } = await import('../core/state');
const { baseGenome } = await import('../core/testGenomes');
const { assignCoach } = await import('../core/coaching');
const trainOf = (h: string) => [...h.matchAll(/data-act="pick" data-athlete="([^"]+)" data-action='{&#34;kind&#34;:&#34;train&#34;/g)].map((m) => m[1]);
const endOn = (h: string) => /data-act="end"(?![^>]*disabled)/.test(h);

function lab2() {
  const s = newGame(9);
  for (let i = 0; i < 2; i++) s.athletes.push(makeAthlete(s, { grade: 1, genome: baseGenome(), origin: 'birth' }));
  turnAct(s, 'reset', {});
  return s;
}

test('훈련 화면: 두 선수가 나란히, 훈련 버튼 5개는 고르는 중인 선수 것, 고르면 다른 선수로, 둘 다 고르면 턴 넘기기', () => {
  const s = lab2();
  const [a, b] = s.athletes;
  let h = turnHtml(s);
  expect(h.match(/class="duo-col/g)).toHaveLength(2);
  expect(trainOf(h)).toEqual([a.id, a.id, a.id, a.id, a.id]);
  expect(endOn(h)).toBe(false);
  turnAct(s, 'pick', { athlete: a.id, action: JSON.stringify({ kind: 'train', stat: 'speed' }) });
  expect(new Set(trainOf(turnHtml(s)))).toEqual(new Set([b.id]));
  turnAct(s, 'focus', { athlete: a.id });
  expect(new Set(trainOf(turnHtml(s)))).toEqual(new Set([a.id]));
  turnAct(s, 'pick', { athlete: b.id, action: JSON.stringify({ kind: 'rest' }) });
  h = turnHtml(s);
  expect(endOn(h)).toBe(true);
  expect(h).toContain('턴 넘기기');
});

test('훈련 화면: 위에 다음 경기까지 남은 턴과 중요 능력 2개', () => {
  const s = lab2();
  const h = turnHtml(s);
  expect(h).toContain('다음 경기까지 2턴');
  expect(h).toMatch(/중요[^<]*<b>속도<\/b>[^<]*<b>힘<\/b>/);
});

test('경기 턴: 훈련 버튼 없이 선수마다 작전, 체력이 낮으면 경고, 경기 시작', () => {
  const s = lab2();
  s.turn = 3;
  s.athletes[1].career.hp = 40;
  const h = turnHtml(s);
  expect(trainOf(h)).toEqual([]);
  expect(h.match(/data-act="strategy" data-athlete="([^"]+)"/g)?.length).toBe(8);
  expect(h).toContain('체력 40 · 막판에 처질 수 있음');
  expect(endOn(h)).toBe(true);
  expect(h).toContain('경기 시작');
});

test('훈련 칸에 이번 턴 코치 얼굴', () => {
  const s = lab2();
  s.coachBreak = { c01: 0 };
  assignCoach(s, s.athletes[0].id, 0, 'c01');
  s.board = { season: 1, turn: 1, spots: { power: ['c01'] } };
  const h = turnHtml(s);
  const power = h.split('data-act="pick"').find((x) => x.includes('&#34;power&#34;'))!;
  expect(power).toContain('coach-face');
});

test('recommend: 체력이 낮으면 휴식, 아니면 코치가 몰린 칸', () => {
  const s = lab2();
  const [a] = s.athletes;
  s.coachBreak = { c01: 0, c02: 0 };
  assignCoach(s, a.id, 0, 'c01');
  assignCoach(s, a.id, 1, 'c02');
  s.board = { season: 1, turn: 1, spots: { guts: ['c01', 'c02'] } };
  expect(recommend(s, a)).toEqual({ kind: 'train', stat: 'guts' });
  a.career.hp = 30;
  expect(recommend(s, a)).toEqual({ kind: 'rest' });
});

test('추천대로: 다치지 않은 두 선수 모두 고르고 턴을 넘길 수 있음', () => {
  const s = lab2();
  turnAct(s, 'recommend', {});
  expect(endOn(turnHtml(s))).toBe(true);
});

test('턴을 넘기면 오른 능력 막대가 차오르고, 등급 글자가 바뀌면 승급 표시', () => {
  const s = lab2();
  const [a, b] = s.athletes;
  a.career.stats.speed = 230; // F(120 ~ 239) 끝: +30 이면 E
  turnAct(s, 'pick', { athlete: a.id, action: JSON.stringify({ kind: 'train', stat: 'speed' }) });
  turnAct(s, 'pick', { athlete: b.id, action: JSON.stringify({ kind: 'rest' }) });
  turnAct(s, 'end', {});
  const h = turnHtml(s);
  expect(h).toContain('class="sline grow');
  expect(h).toContain('속도 F → E');
  turnAct(s, 'focus', { athlete: b.id }); // 다른 손을 대면 연출은 한 번만
  expect(turnHtml(s)).not.toContain('속도 F → E');
});

test('훈련 화면: 모두 부상이면 훈련 버튼 없이 턴 넘기기', () => {
  const s = lab2();
  for (const x of s.athletes) x.career.injured = 2;
  const h = turnHtml(s);
  expect(trainOf(h)).toEqual([]);
  expect(endOn(h)).toBe(true);
});

test('훈련 화면: 선수가 없으면 뽑기로 가는 길', () => {
  const s = newGame(10);
  turnAct(s, 'reset', {});
  expect(turnHtml(s)).toContain('href="#gacha"');
});

test('훈련 화면 (계획 19 검토): 휴식만 한 턴은 빈 결과 판을 안 띄움', () => {
  const s = lab2();
  for (const x of s.athletes) turnAct(s, 'pick', { athlete: x.id, action: JSON.stringify({ kind: 'rest' }) });
  turnAct(s, 'end', {});
  expect(turnHtml(s)).not.toContain('class="sheet"');
});

test('검토: 추천은 실패 확률이 있으면(체력 50 미만) 휴식, 다음 턴이 경기인데 체력 60 미만이어도 휴식', () => {
  const s = lab2();
  const [a] = s.athletes;
  a.career.hp = 48;
  expect(recommend(s, a)).toEqual({ kind: 'rest' });
  a.career.hp = 55;
  expect(recommend(s, a).kind).toBe('train'); // 턴 1: 경기는 턴 3
  s.turn = 2;
  expect(recommend(s, a)).toEqual({ kind: 'rest' });
});

test('검토: 경기 턴에 예전에 고른 훈련이 남아 있어도 경기 시작이 됨', () => {
  const s = lab2();
  turnAct(s, 'pick', { athlete: s.athletes[0].id, action: JSON.stringify({ kind: 'train', stat: 'speed' }) });
  s.turn = 3; // 저장 불러오기 등으로 턴이 바뀜
  expect(turnAct(s, 'end', {})).toBeUndefined();
  finishRace(s);
  expect(s.turn).toBe(4);
});

test('검토: 경기 턴에 둘 다 다쳤으면 경기 시작 대신 턴 넘기기', () => {
  const s = lab2();
  s.turn = 3;
  for (const x of s.athletes) x.career.injured = 3;
  const h = turnHtml(s);
  expect(h).not.toContain('경기 시작');
  expect(h).toContain('모두 다쳐서 이번 경기는 쉬어요');
});

// 계획 21: 경기 시작을 누르면 진행 중 경기(raceLive)를 적어 두고, 경기 화면이 끝나면 그때 턴을 넘김
test('경기 시작: 진행 중 경기를 적고 턴은 그대로, 끝나면 턴이 넘어가고 결과', () => {
  const s = lab2();
  s.turn = 3;
  turnAct(s, 'strategy', { athlete: s.athletes[0].id, strategy: 'closer' });
  turnAct(s, 'end', {});
  expect(s.turn).toBe(3);
  expect(s.raceLive).toMatchObject({ season: 1, turn: 3, strategies: { [s.athletes[0].id]: 'closer' } });
  finishRace(s);
  expect(s.turn).toBe(4);
  expect(s.raceLive).toBeUndefined();
  expect(turnHtml(s)).toContain('지난 턴 결과');
});

test('스퍼트: 누르면 그 스퍼트로 다시 계산한 경기, 한 선수는 한 번만, 끝난 경기는 그 결과 그대로', async () => {
  const { endTurn } = await import('../core/turn');
  const s = lab2();
  s.turn = 3;
  turnAct(s, 'end', {});
  const [a] = s.athletes;
  const p = liveSpurt(s, a.id, 40)!;
  expect(p.show.replay.ids).toContain(a.id);
  expect(liveSpurt(s, a.id, 50)).toBeNull();
  const twin = structuredClone(s);
  delete twin.raceLive;
  const want = endTurn(twin, Object.fromEntries(Object.entries(s.raceLive!.strategies).map(([id, st]) => [id, { kind: 'race', raceId: 'L0-3', strategy: st }])), { [a.id]: 40 });
  finishRace(s);
  expect(want.ok && want.value.races[0].order).toEqual(p.order);
});

test('다시 열었을 때 진행 중 경기: 같은 턴이면 스퍼트 없이 결과, 지난 것이면 지움', () => {
  const s = lab2();
  s.turn = 3;
  s.raceLive = { season: 1, turn: 3, strategies: {} };
  expect(resumeRace(s)).toBe(true);
  expect(s.turn).toBe(4);
  s.raceLive = { season: 1, turn: 3, strategies: {} };
  expect(resumeRace(s)).toBe(false);
  expect(s.raceLive).toBeUndefined();
  expect(s.turn).toBe(4);
});

test('한 턴 전 예고: 다음 턴이 경기면 위에 크게, 턴을 넘기면 알림', () => {
  const s = lab2();
  turnAct(s, 'recommend', {});
  expect(turnAct(s, 'end', {})).toMatch(/^다음 턴은 .+ 경기! 체력을 챙겨 두세요$/);
  expect(turnHtml(s)).toContain('다음 턴 경기!');
  turnAct(s, 'recommend', {});
  expect(turnAct(s, 'end', {})).toMatch(/^이번 턴은 .+! 작전을 골라 주세요$/);
});

// 계획 24: 숙적 말풍선, 시즌 결과 화면
test('경기 턴: 숙적 소장 얼굴과 말, 전적', () => {
  const s = lab2();
  s.turn = 3;
  s.nemesis = { w: 2, l: 1 };
  const h = turnHtml(s);
  expect(h).toContain('class="nemesis"');
  expect(h).toContain('가렉');
  expect(h).toContain('숙적 전적 2승 1패');
});

test('시즌이 끝나면 시즌 결과: 큰 승격·잔류·강등 글과 순위표', () => {
  const s = lab2();
  s.turn = 24;
  s.standings = { me: 0, lab1: 30, lab2: 25, lab3: 20, lab4: 15, lab5: 10 };
  s.league = 1;
  turnAct(s, 'end', {});
  finishRace(s);
  const h = turnHtml(s);
  expect(h).toContain('시즌 결과');
  expect(h).toContain('class="season-end down"');
  expect(h.match(/<tr class="(me)?"><td>\d/g)?.length).toBe(6);
});

// 계획 21·22 검토
test('검토: 경기 화면을 못 띄우면(조각 받기 실패 등) 바로 결과를 내고 턴이 넘어감', async () => {
  const s = lab2();
  s.turn = 3;
  watch.mockImplementationOnce(() => Promise.reject(new Error('chunk 404')));
  turnAct(s, 'end', {});
  await vi.waitFor(() => expect(s.turn).toBe(4));
  expect(s.raceLive).toBeUndefined();
});

test('검토: 경기 시작을 두 번 눌러도 경기 화면은 하나', async () => {
  const s = lab2();
  s.turn = 3;
  const n = watch.mock.calls.length;
  turnAct(s, 'end', {});
  turnAct(s, 'end', {});
  await vi.waitFor(() => expect(watch.mock.calls.length).toBe(n + 1));
  await new Promise((r) => setTimeout(r, 20));
  expect(watch.mock.calls.length).toBe(n + 1);
  release();
  await vi.waitFor(() => expect(s.turn).toBe(4));
});

test('검토: 누른 스퍼트는 진행 중 경기에 적어 둠 (앱을 닫았다 열어도 무른 스퍼트가 지워지지 않게)', () => {
  const s = lab2();
  s.turn = 3;
  turnAct(s, 'end', {});
  liveSpurt(s, s.athletes[0].id, 40);
  expect(s.raceLive!.spurts).toEqual({ [s.athletes[0].id]: 40 });
  const copy = structuredClone(s);
  finishRace(s);
  expect(resumeRace(copy)).toBe(true);
  expect(copy.turn).toBe(4);
});
