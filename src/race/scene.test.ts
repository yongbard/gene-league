// 장애물 메시 (계획 6 검토): 레인·장애물마다 따로 그리면 폰에서 버벅임 → 원본 하나 + 복제(instance)
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { TRACK_UNITS } from './playback';
import { COURSE_SHAPES } from '../data/courses';
import { makePath } from './path';
import { buildCourse, buildHurdles, trackRange } from './scene';

test('장애물 25개 x 15레인: 그리는 원본은 하나, 나머지는 복제, 이름으로 찾고 발이 땅(넘어뜨려도 뜨지 않음)', () => {
  const scene = new Scene(new NullEngine());
  buildHurdles(scene, Array.from({ length: 25 }, (_, k) => (k + 1) * 6), 15, 0.8, makePath(COURSE_SHAPES.run, TRACK_UNITS, 5.6));
  const hs = scene.meshes.filter((m) => /^h\d+_\d+$/.test(m.name));
  expect(hs).toHaveLength(375);
  expect(hs.every((m) => m instanceof InstancedMesh)).toBe(true);
  expect(scene.meshes.filter((m) => !(m instanceof InstancedMesh)).length).toBeLessThanOrEqual(1);
  const h = scene.getMeshByName('h3_7')!;
  expect(h.position.y).toBe(0);
  h.computeWorldMatrix(true);
  expect(h.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(0, 1);
});

// 노드 시험에는 캔버스가 없어 글자판(DynamicTexture)만 빈 그리기로
(globalThis as Record<string, unknown>).OffscreenCanvas ??= class { constructor(public width: number, public height: number) {} getContext() { return new Proxy({}, { get: () => () => {} }); } };

test('모든 경기장(계획 8): 트랙 하나, 물·고리 문 없음, 결승선은 길 끝 방향으로 놓임', () => {
  for (const ev of ['run', 'swim', 'fly', 'hurdle', 'mixed'] as const) {
    const scene = new Scene(new NullEngine());
    const path = makePath(COURSE_SHAPES[ev], TRACK_UNITS, 2.5);
    buildCourse(scene, ev, 6, 1, path);
    expect(scene.meshes.filter((m) => m.name === 'track')).toHaveLength(1);
    expect(scene.getMeshByName('water')).toBeNull();
    expect(scene.meshes.some((m) => m.name.startsWith('ring'))).toBe(false);
    const fin = scene.getMeshByName('fin')!, end = path.pose(TRACK_UNITS);
    expect(fin.position.x).toBeCloseTo(end.x);
    expect(fin.position.z).toBeCloseTo(end.z);
    expect(fin.rotation.y).toBeCloseTo(-end.a);
  }
});

test('장애물은 길 방향으로 돌려 놓임', () => {
  const scene = new Scene(new NullEngine());
  const path = makePath(COURSE_SHAPES.swim, TRACK_UNITS, 2.5);
  buildHurdles(scene, [60], 6, 1, path);
  const h = scene.getMeshByName('h0_0')!, [x, z] = path.at(60, -2.5);
  expect([h.position.x, h.position.z].map((v) => Math.round(v * 1000))).toEqual([x, z].map((v) => Math.round(v * 1000)));
  expect(h.rotation.y).toBeCloseTo(-path.pose(60).a);
});

test('트랙 길이(계획 8 검토): 한 바퀴 닫히는 원형은 출발 앞·결승 뒤로 늘리지 않음(겹침), 나머지는 늘림', () => {
  const F = TRACK_UNITS;
  expect(trackRange(makePath(COURSE_SHAPES.swim, F, 0), F)).toEqual([0, F]);
  for (const ev of ['run', 'fly', 'hurdle', 'mixed'] as const) expect(trackRange(makePath(COURSE_SHAPES[ev], F, 0), F)).toEqual([-40, F + 60]);
});

// 계획 22: 큰 경기장과 시간대, 속도감
test('시간대: 앞쪽 정규전 낮, 뒤쪽(15턴부터) 노을, 컵·라이벌 도전전은 밤', async () => {
  const { skyOf } = await import('./scene');
  expect(['L0-3', 'L2-6', 'L1-15', 'L0-21', 'L0-9', 'L3-18', 'C0-12', 'C4-24'].map(skyOf)).toEqual(['day', 'day', 'dusk', 'dusk', 'night', 'night', 'night', 'night']);
});

test('경기장: 카메라 쪽 광고판 울타리, 조명탑 4개, 전광판, 먼 도시, 관중석은 바깥쪽 모든 곧은 구간', () => {
  for (const ev of ['run', 'swim', 'fly', 'hurdle', 'mixed'] as const) {
    const scene = new Scene(new NullEngine());
    buildCourse(scene, ev, 6, 1, makePath(COURSE_SHAPES[ev], TRACK_UNITS, 2.5));
    expect(scene.getMeshByName('fence')).not.toBeNull();
    expect(scene.meshes.filter((m) => /^tower\d$/.test(m.name))).toHaveLength(4);
    expect(scene.getMeshByName('board')).not.toBeNull();
    expect(scene.getMeshByName('city')).not.toBeNull();
  }
});

test('관중석(계획 25): 앞이 낮고 뒤가 높은 경사 좌석, 구름 판', () => {
  const scene = new Scene(new NullEngine());
  buildCourse(scene, 'run', 6, 1, makePath(COURSE_SHAPES.run, TRACK_UNITS, 2.5));
  const box = scene.getMeshByName('st0')!.getBoundingInfo().boundingBox;
  expect(box.minimumWorld.y).toBeCloseTo(0.6);
  expect(box.maximumWorld.y).toBeGreaterThan(5);
  expect(scene.getMeshByName('clouds')).not.toBeNull();
});

test('하늘색: 밤은 어둡고 노을은 붉음', async () => {
  const { makeScene } = await import('./scene');
  const c = (sky: 'day' | 'dusk' | 'night') => makeScene(new NullEngine(), sky).scene.clearColor;
  expect(c('night').r + c('night').g + c('night').b).toBeLessThan(0.5);
  expect(c('dusk').r).toBeGreaterThan(c('dusk').b);
  expect(c('day').b).toBeGreaterThan(c('day').r);
});

test('속도감: 옆 카메라는 낮고 가깝게', async () => {
  const { VIEWS } = await import('./scene');
  const [, y, z] = VIEWS.side.pos(0, 0);
  expect(y).toBeLessThanOrEqual(1.4);
  expect(z).toBeGreaterThanOrEqual(-9);
});

test('검토: 전광판 글이 카메라 쪽을 봄 (거울 글 아님)', () => {
  const scene = new Scene(new NullEngine());
  const path = makePath(COURSE_SHAPES.run, TRACK_UNITS, 2.5);
  buildCourse(scene, 'run', 6, 1, path);
  expect(scene.getMeshByName('board')!.rotation.y).toBeCloseTo(-path.pose(TRACK_UNITS).a + Math.PI / 2);
});
