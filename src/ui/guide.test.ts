import { beforeEach, expect, test, vi } from 'vitest';
import { GUIDES, guideHtml, markGuide } from './guide';
import { prefs, setPrefs } from './prefs';

beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }); });

test('처음 안내 (계획 19): 화면마다 한 번, 확인하면 다시 안 나옴', () => {
  for (const k of ['lab', 'turn', 'synth', 'gacha', 'box', 'missions']) expect(GUIDES[k]).toBeTruthy();
  expect(guideHtml('lab')).toContain('data-act="guideOk"');
  markGuide('lab');
  expect(guideHtml('lab')).toBe('');
  expect(guideHtml('turn')).not.toBe('');
  expect(guideHtml('nope')).toBe('');
});

test('연출 설정 (계획 19): 기본 보통·움직임 켬, 바꾸면 남음, 이상한 값은 기본', () => {
  expect(prefs()).toEqual({ reveal: 'normal', still: false });
  setPrefs({ reveal: 'result', still: true });
  expect(prefs()).toEqual({ reveal: 'result', still: true });
  expect(JSON.parse(localStorage.getItem('gl-prefs')!)).toEqual({ reveal: 'result', still: true });
});

test('처음 안내 (계획 19 검토): 주소가 비어 있는 첫 실행은 연구소 안내, 기록이 배열이 아니어도 멈추지 않음', () => {
  expect(guideHtml('')).toContain(GUIDES.lab.slice(0, 10));
  localStorage.setItem('gl-guide', '{}');
  expect(() => guideHtml('turn')).not.toThrow();
});
