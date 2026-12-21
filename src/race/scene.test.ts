// 장애물 메시 (계획 6 검토): 레인·장애물마다 따로 그리면 폰에서 버벅임 → 원본 하나 + 복제(instance)
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { TRACK_UNITS } from './playback';
import { baseY, buildCourse, buildHurdles } from './scene';

test('장애물 25개 x 15레인: 그리는 원본은 하나, 나머지는 복제, 이름으로 찾고 발이 땅(넘어뜨려도 뜨지 않음)', () => {
  const scene = new Scene(new NullEngine());
  buildHurdles(scene, Array.from({ length: 25 }, (_, k) => (k + 1) * 6), 15, 0.8);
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

test('혼합 코스(12-21 사용자: 물 빼고 경기장으로): 트랙 하나와 끝 1/3 고리 문, 물 없음, 수영 구간도 달리기 높이, 비행은 위, 경계에서 이어짐', () => {
  const scene = new Scene(new NullEngine());
  buildCourse(scene, 'mixed', 6, 1);
  expect(scene.getMeshByName('track')).toBeTruthy();
  expect(scene.getMeshByName('water')).toBeNull();
  expect(scene.meshes.filter((m) => m.name.startsWith('ring')).every((m) => m.position.x > TRACK_UNITS * 2 / 3)).toBe(true);
  expect(scene.meshes.some((m) => m.name.startsWith('ring'))).toBe(true);
  const F = TRACK_UNITS, run = baseY('mixed', F * 0.1), swim = baseY('mixed', F * 0.5), fly = baseY('mixed', F * 0.9);
  expect(swim).toBe(run);
  expect(run).toBeLessThan(fly);
  expect(Math.abs(baseY('mixed', F * 2 / 3 - 0.01) - baseY('mixed', F * 2 / 3 + 0.01))).toBeLessThan(0.05);
  expect(baseY('run', F * 0.5)).toBe(run);
});
