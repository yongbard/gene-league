import { expect, test } from 'vitest';
import { type DailyKey, ATTEND, attendReady, claimAttend, claimMission, DAILY, dailyOf, missionsReady, record, WEEKLY } from './daily';
import { newGame } from './state';
import { exportSave, importSave } from './save';

const MON = 20447; // (MON + 3) % 7 === 0 → 월요일 시작 주의 첫날

test('날이 바뀌면 일일 기록만 비우고, 주가 바뀌면 주간도 비움 (같은 날 다시 불러도 그대로)', () => {
  const s = newGame(1);
  record(s, MON, 'train', 3);
  record(s, MON, 'win', 1);
  expect(dailyOf(s, MON).counts.train).toBe(3);
  expect(dailyOf(s, MON).counts.train).toBe(3);
  expect(dailyOf(s, MON + 1).counts.train ?? 0).toBe(0);
  expect(dailyOf(s, MON + 1).wcounts.win).toBe(1);
  expect(dailyOf(s, MON + 7).wcounts.win ?? 0).toBe(0);
});

test('임무 보상: 다 해야 받고, 한 번만', () => {
  const s = newGame(2);
  const m = DAILY.find((x) => x.key === 'train')!;
  const gems = s.gems;
  expect(claimMission(s, MON, m.id).ok).toBe(false);
  record(s, MON, 'train', m.goal);
  expect(claimMission(s, MON, m.id).ok).toBe(true);
  expect(s.gems).toBe(gems + m.reward.gems!);
  expect(claimMission(s, MON, m.id).ok).toBe(false);
  expect(s.gems).toBe(gems + m.reward.gems!);
});

test('모두 하면 보너스: 나머지 일일 임무를 다 받아야 열림', () => {
  const s = newGame(3);
  const bonus = DAILY.find((x) => x.key === 'all')!;
  for (const m of DAILY) if (m.key !== 'all') record(s, MON, m.key as DailyKey, m.goal);
  expect(claimMission(s, MON, bonus.id).ok).toBe(false);
  expect(missionsReady(s, MON)).toBe(DAILY.length - 1);
  for (const m of DAILY) if (m.key !== 'all') claimMission(s, MON, m.id);
  expect(missionsReady(s, MON)).toBe(1);
  expect(claimMission(s, MON, bonus.id).ok).toBe(true);
  expect(missionsReady(s, MON)).toBe(0);
});

test('주간 임무', () => {
  const s = newGame(4);
  const w = WEEKLY[0];
  record(s, MON, w.key as DailyKey, w.goal);
  expect(claimMission(s, MON + 2, w.id).ok).toBe(true);
  expect(claimMission(s, MON + 3, w.id).ok).toBe(false);
});

test('출석: 하루 한 번, 7일째 다음은 1일째, 빠진 날이 있어도 이어서', () => {
  const s = newGame(5);
  expect(ATTEND).toHaveLength(7);
  expect(attendReady(s, MON)).toBe(true);
  expect(claimAttend(s, MON).ok).toBe(true);
  expect(claimAttend(s, MON).ok).toBe(false);
  expect(attendReady(s, MON)).toBe(false);
  for (let d = 1; d < 7; d++) expect(claimAttend(s, MON + d * 2).ok).toBe(true);
  expect(dailyOf(s, MON + 20).attendN).toBe(7);
  const gems = s.gems;
  expect(claimAttend(s, MON + 30)).toMatchObject({ ok: true, value: 1 });
  expect(s.gems).toBe(gems + ATTEND[0].gems!);
});

test('저장: daily 가 없어도 열리고, 망가진 daily 는 버리고 나머지는 열림 (계획 19 검토)', () => {
  const s = newGame(6);
  expect(importSave(exportSave(s))).not.toBeNull();
  record(s, MON, 'pull', 2);
  expect(importSave(exportSave(s))!.daily!.counts.pull).toBe(2);
  const bad = JSON.parse(atob(exportSave(s)));
  bad.daily.counts.pull = 'x';
  const g = importSave(btoa(JSON.stringify(bad)));
  expect(g).not.toBeNull();
  expect(g!.daily).toBeUndefined();
  bad.daily = { day: 1 };
  expect(importSave(btoa(JSON.stringify(bad)))!.daily).toBeUndefined();
});

test('검토: 탐험은 시즌이 바뀔 때만이라 주간 임무에서 빠지고, 경기 출전 임무로', async () => {
  const { WEEKLY } = await import('./daily');
  expect(WEEKLY.some((m) => m.key === 'explore')).toBe(false);
  expect(WEEKLY.find((m) => m.id === 'w-race')).toMatchObject({ key: 'race', goal: 6 });
});
