// 장애물 메시 (계획 6 검토): 레인·장애물마다 따로 그리면 폰에서 버벅임 → 원본 하나 + 복제(instance)
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { buildHurdles } from './scene';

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
