// 3D 경기장 (설계 10-1, 시험판 src/spike_look 의 트랙·카메라를 옮김): 코스 3종, 선수 판, 중계 시점
import { Camera } from '@babylonjs/core/Cameras/camera';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import type { Engine } from '@babylonjs/core/Engines/engine';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/instancedMesh'; // createInstance
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { legOf, MIXED_LEGS } from '../core/sim';
import type { RaceDef } from '../data/races';
import type { Shot } from './director';
import { TRACK_UNITS } from './playback';

type Event = RaceDef['event'];
type Paint = (x: CanvasRenderingContext2D, w: number, h: number) => void;

// 화면 흔들림·구름 자리는 rng 를 쓰지 않음 (규칙 rng 와 섞이지 않게)
const hash01 = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function texMat(scene: Scene, name: string, w: number, h: number, paint: Paint, uS = 1, vS = 1): StandardMaterial {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, true);
  paint(t.getContext() as unknown as CanvasRenderingContext2D, w, h);
  t.update();
  t.uScale = uS; t.vScale = vS;
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  const m = new StandardMaterial(name + 'm', scene);
  m.diffuseTexture = t;
  m.specularColor = Color3.Black();
  return m;
}

const colorMat = (scene: Scene, name: string, c: Color3, alpha = 1) => {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = c; m.specularColor = Color3.Black(); m.alpha = alpha;
  return m;
};

export function makeScene(engine: Engine, event: Event): { scene: Scene; cam: UniversalCamera } {
  const scene = new Scene(engine);
  const sky = event === 'fly' ? [0.5, 0.72, 0.95] : [0.42, 0.62, 0.86];
  scene.clearColor = new Color4(sky[0], sky[1], sky[2], 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 40; scene.fogEnd = event === 'fly' ? 140 : 90;
  scene.fogColor = new Color3(0.62, 0.76, 0.92);
  new HemisphericLight('h', new Vector3(0.3, 1, -0.4), scene).intensity = 1.05;
  const cam = new UniversalCamera('cam', new Vector3(-8, 7, -11), scene);
  cam.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED; // 폰 세로 화면에서도 좌우가 좁아지지 않게
  cam.fov = 1.0; cam.minZ = 0.1;
  return { scene, cam };
}

// 코스: 달리기 트랙 / 수영 물판·레인 줄 / 비행 하늘·고리 문 / 혼합(계획 7) 트랙 → 물 → 고리 문. 돌려주는 함수는 매 프레임 시각(초)으로 물결 흘림
// hurdles: 장애물 자리(3D 단위)
export function buildCourse(scene: Scene, event: Event, lanes: number, laneW: number, hurdles: number[] = []): (t: number) => void {
  const trackW = lanes * laneW + 1, cz = (lanes - 1) * laneW / 2, F = TRACK_UNITS;
  const rings = (from: number) => {
    const ringMat = colorMat(scene, 'ringm', new Color3(0.98, 0.72, 0.2));
    for (let x = 20; x <= F; x += 20) {
      if (x <= from) continue;
      const ring = MeshBuilder.CreateTorus('ring' + x, { diameter: trackW + 1.5, thickness: 0.25, tessellation: 32 }, scene);
      ring.rotation.z = Math.PI / 2; // 고리 면이 진행 방향을 봄
      ring.position.set(x, 1.6, cz);
      ring.material = x === F ? colorMat(scene, 'ringf', new Color3(0.95, 0.95, 0.95)) : ringMat;
    }
  };
  // 트랙·물은 x0 ~ x1 구간에 (혼합은 1/3 씩). 무늬 반복은 길이에 비례
  const track = (x0: number, x1: number) => {
    const m = MeshBuilder.CreateGround('track', { width: x1 - x0, height: trackW }, scene);
    m.position.set((x0 + x1) / 2, 0, cz);
    m.material = texMat(scene, 'track', 256, 256, (x, w, h) => {
      x.fillStyle = '#b8503b'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { x.fillStyle = hash01(i) < 0.5 ? '#a9462f' : '#c45a44'; x.fillRect(hash01(i + 7) * w, hash01(i + 13) * h, 2, 2); }
      x.fillStyle = '#f2efe8';
      for (let l = 0; l <= lanes; l++) x.fillRect(0, (0.5 + l * laneW) / trackW * h - 1.5, w, 3);
    }, 40 * (x1 - x0) / 400, 1);
  };
  // box: 혼합 코스의 물은 바닥부터 물 높이까지 상자 (옆에서 물판이 떠 보이지 않게)
  const water = (x0: number, x1: number, box: boolean) => {
    const w = x1 - x0;
    const m = box ? MeshBuilder.CreateBox('water', { width: w, height: WATER_Y, depth: trackW }, scene) : MeshBuilder.CreateGround('water', { width: w, height: trackW }, scene);
    m.position.set((x0 + x1) / 2, box ? WATER_Y / 2 : WATER_Y, cz);
    const wm = texMat(scene, 'waterm', 128, 128, (x, w, h) => {
      x.fillStyle = '#2f7fc4'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#5aa6e0'; for (let i = 0; i < 8; i++) x.fillRect(i * w / 8, 0, 4, h);
      x.fillStyle = '#86c3ee'; for (let i = 0; i < 60; i++) x.fillRect(hash01(i) * w, hash01(i + 99) * h, 6, 2);
    }, 60 * w / 400, 2);
    m.material = wm;
    const ropeMat = texMat(scene, 'rope', 32, 4, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4f4f4' : '#e5484d'; x.fillRect(i * w / 8, 0, w / 8, h); } }, 100 * w / 400, 1);
    for (let l = 0; l <= lanes; l++) {
      const rope = MeshBuilder.CreateBox('rope' + l, { width: w, height: 0.08, depth: 0.08 }, scene);
      rope.position.set((x0 + x1) / 2, WATER_Y + 0.04, (l - 0.5) * laneW);
      rope.material = ropeMat;
    }
    const tex = wm.diffuseTexture as DynamicTexture;
    return (t: number) => { tex.uOffset = -t * 0.05; };
  };
  const finishStrip = (y: number) => {
    const fin = MeshBuilder.CreateGround('fin', { width: 0.6, height: trackW }, scene);
    fin.position.set(F, y, cz);
    fin.material = texMat(scene, 'finm', 32, 64, (x, w, h) => {
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(j * w / 2, i * h / 8, w / 2, h / 8); }
    });
  };

  if (event === 'fly') {
    const ground = MeshBuilder.CreateGround('far', { width: 600, height: 300 }, scene);
    ground.position.set(F / 2, -30, 20);
    ground.material = texMat(scene, 'farm', 128, 128, (x, w, h) => {
      for (let i = 0; i < 64; i++) { x.fillStyle = ['#4f8f45', '#5a9b4f', '#6aa75a', '#3f7d3a'][i % 4]; x.fillRect((i % 8) * w / 8, Math.floor(i / 8) * h / 8, w / 8, h / 8); }
    }, 12, 6);
    const cloudTex = new DynamicTexture('cloud', { width: 128, height: 64 }, scene, true);
    const cx = cloudTex.getContext() as unknown as CanvasRenderingContext2D;
    cx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const [x0, y0, r] of [[40, 38, 22], [64, 28, 26], [90, 38, 20], [64, 44, 24]]) { cx.beginPath(); cx.arc(x0, y0, r, 0, Math.PI * 2); cx.fill(); }
    cloudTex.update(); cloudTex.hasAlpha = true;
    const cm = new StandardMaterial('cloudm', scene);
    cm.diffuseTexture = cloudTex; cm.useAlphaFromDiffuseTexture = true; cm.emissiveColor = Color3.White(); cm.disableLighting = true; cm.backFaceCulling = false;
    for (let i = 0; i < 26; i++) {
      const c = MeshBuilder.CreatePlane('c' + i, { width: 10, height: 5 }, scene);
      c.material = cm; c.billboardMode = Mesh.BILLBOARDMODE_ALL;
      c.position.set(-20 + hash01(i) * 220, -6 + hash01(i + 50) * 18, cz + (hash01(i + 90) < 0.5 ? -14 - hash01(i + 7) * 10 : 14 + hash01(i + 7) * 14));
    }
    rings(0);
    return () => {};
  }

  const grass = MeshBuilder.CreateGround('grass', { width: 400, height: 120 }, scene);
  grass.position.set(F / 2, -0.02, 10);
  grass.material = event === 'swim'
    ? texMat(scene, 'deck', 64, 64, (x, w, h) => { x.fillStyle = '#c9cdd3'; x.fillRect(0, 0, w, h); x.fillStyle = '#b5bac2'; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2); }, 80, 24)
    : texMat(scene, 'grass', 128, 128, (x, w) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#4f8f45' : '#5a9b4f'; x.fillRect(i * w / 16, 0, w / 16, 128); } }, 40, 1);
  const stands = MeshBuilder.CreateBox('st', { width: 400, height: 4, depth: 6 }, scene);
  stands.position.set(F / 2, 2, cz + trackW / 2 + 6);
  stands.rotation.x = -0.35;
  stands.material = texMat(scene, 'crowd', 512, 64, (x, w, h) => {
    x.fillStyle = '#3a4458'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = ['#e94f4f', '#f2b544', '#3f86e0', '#f4f4f4', '#9a5ce0', '#4fb06b'][i % 6]; x.fillRect(hash01(i) * w, hash01(i + 3000) * h, 3, 3); }
  }, 20, 1);
  const postMat = colorMat(scene, 'pm', new Color3(0.95, 0.95, 0.95));
  for (let i = 0; i <= F / 10; i++) { // 표지판 기둥: 속도감. 낮게 둬서 옆 카메라에서 선수를 가리지 않게
    const p = MeshBuilder.CreateBox('p' + i, { width: 0.25, height: 0.7, depth: 0.25 }, scene);
    p.position.set(i * 10, 0.35, -1.4); p.material = postMat;
  }

  if (event === 'swim') {
    const flow = water(F / 2 - 200, F / 2 + 200, false);
    finishStrip(WATER_Y + 0.01);
    return flow;
  }
  if (event === 'mixed') {
    track(F / 2 - 200, F / 3);
    const flow = water(F / 3, F * 2 / 3, true);
    rings(F * 2 / 3);
    finishStrip(0.01);
    return flow;
  }

  track(F / 2 - 200, F / 2 + 200);
  finishStrip(0.01);
  if (event === 'hurdle') buildHurdles(scene, hurdles, lanes, laneW);
  return () => {};
}

// 장애물: 막대·다리를 합친 원본 하나를 레인·장애물마다 복제(그리기 한 번, 폰에서 버벅이지 않게). 원점이 발이라 넘어뜨려도 땅에 붙음.
// 이름 'h{장애물}_{레인}' (걸리면 viewer 가 넘어뜨림). 원본은 화면 밖
export function buildHurdles(scene: Scene, hurdles: number[], lanes: number, laneW: number): void {
  const bar = MeshBuilder.CreateBox('hb', { width: 0.06, height: 0.06, depth: laneW * 0.8 }, scene);
  bar.position.y = 0.55;
  bar.material = colorMat(scene, 'hbar', new Color3(0.97, 0.97, 0.97));
  const legs = [-1, 1].map((s) => {
    const lg = MeshBuilder.CreateBox('hl' + s, { width: 0.05, height: 0.55, depth: 0.05 }, scene);
    lg.position.set(0, 0.275, s * laneW * 0.38);
    lg.material = colorMat(scene, 'hleg' + s, new Color3(0.2, 0.22, 0.26));
    return lg;
  });
  const src = Mesh.MergeMeshes([bar, ...legs], true, true, undefined, false, true)!;
  src.name = 'hurdle';
  src.position.y = -100;
  hurdles.forEach((hx, k) => {
    for (let l = 0; l < lanes; l++) {
      const h = src.createInstance(`h${k}_${l}`);
      h.position.set(hx, 0, l * laneW);
      h.freezeWorldMatrix();
    }
  });
}

const WATER_Y = 0.6;
// 선수 판 가운데 높이: 수영은 물판이 허리까지 가리게 낮춤, 비행은 띄움
const BASE_Y: Record<Exclude<Event, 'mixed'>, number> = { run: 1.15, swim: 0.75, fly: 1.6, hurdle: 1.15 };
// 3D x 자리의 종목 (혼합은 구간 종목)
const legAt = (event: Event, x: number) => (event === 'mixed' ? MIXED_LEGS[legOf(Math.max(0, x) / TRACK_UNITS)] : event);
// 구간 종목마다 다른 값. 혼합은 구간 경계 앞뒤 1 단위에서 직선으로 이어 줌
function blend(event: Event, x: number, f: (ev: Exclude<Event, 'mixed'>) => number): number {
  if (event !== 'mixed') return f(event);
  for (const b of [TRACK_UNITS / 3, TRACK_UNITS * 2 / 3]) {
    if (Math.abs(x - b) < 1) { const y0 = f(legAt(event, b - 1)), y1 = f(legAt(event, b + 1)); return y0 + (y1 - y0) * (x - b + 1) / 2; }
  }
  return f(legAt(event, x));
}
// 선수 판 높이
export const baseY = (event: Event, x: number): number => blend(event, x, (ev) => BASE_Y[ev]);

export interface RunnerMesh { setPos(x: number, z: number, t: number, frame: number): void; setBillboard(mode: number): void }

export function makeRunner(scene: Scene, sheet: HTMLCanvasElement, laneZ: number, event: Event, opts: { mine: boolean; wing: boolean; seed: number; hurdles?: number[] }): RunnerMesh {
  const dt = new DynamicTexture('dt' + opts.seed, { width: 512, height: 64 }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  (dt.getContext() as unknown as CanvasRenderingContext2D).drawImage(sheet, 0, 0);
  dt.update(); dt.uScale = 1 / 8; dt.hasAlpha = true;
  const m = new StandardMaterial('dm' + opts.seed, scene);
  m.diffuseTexture = dt; m.useAlphaFromDiffuseTexture = true; m.emissiveColor = Color3.White(); m.disableLighting = true; m.backFaceCulling = false;
  const plane = MeshBuilder.CreatePlane('dot' + opts.seed, { size: 2.3 }, scene);
  plane.material = m; plane.billboardMode = Mesh.BILLBOARDMODE_Y;
  const blob = MeshBuilder.CreateDisc('b' + opts.seed, { radius: 0.45, tessellation: 20 }, scene);
  blob.rotation.x = Math.PI / 2;
  blob.material = colorMat(scene, 'bm' + opts.seed, Color3.Black(), event === 'fly' ? 0.15 : 0.35);
  if (opts.mine) { // 내 선수 머리 위 ▼: 선수 판의 자식이라 판이 기울어도 머리 위에 붙음
    const mt = new DynamicTexture('mkt' + opts.seed, { width: 32, height: 32 }, scene, false);
    const c = mt.getContext() as unknown as CanvasRenderingContext2D;
    c.fillStyle = '#f2d36b'; c.strokeStyle = '#10151f'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(4, 6); c.lineTo(28, 6); c.lineTo(16, 28); c.closePath(); c.fill(); c.stroke();
    mt.update(); mt.hasAlpha = true;
    const mm = new StandardMaterial('mkm' + opts.seed, scene);
    mm.diffuseTexture = mt; mm.useAlphaFromDiffuseTexture = true; mm.emissiveColor = Color3.White(); mm.disableLighting = true; mm.backFaceCulling = false;
    const mark = MeshBuilder.CreatePlane('mk' + opts.seed, { size: 0.4 }, scene);
    mark.material = mm; mark.parent = plane; mark.position.y = 1.0;
  }
  return {
    setPos(x, z, t, frame) {
      const ev = legAt(event, x);
      const amp = blend(event, x, (e) => (e === 'fly' ? (opts.wing ? 0.3 : 0.12) : e === 'swim' ? 0.05 : 0));
      const bob = amp * Math.sin(t * 3 + opts.seed);
      // 장애물 앞뒤 1.2 단위 안에서 포물선으로 뜀
      const d = opts.hurdles?.length ? Math.min(...opts.hurdles.map((h) => Math.abs(x - h))) : Infinity;
      const hop = d < 1.2 ? 0.8 * (1 - (d / 1.2) ** 2) : 0;
      plane.position.set(x, baseY(event, x) + bob + hop, z);
      // 비행 경기는 땅이 멀어 그림자를 아래로, 혼합의 비행 구간은 잔디 위
      blob.position.set(x, ev === 'swim' ? WATER_Y + 0.01 : event === 'fly' ? -0.5 : 0.02, z);
      dt.uOffset = frame / 8;
    },
    setBillboard(mode) { plane.billboardMode = mode; },
  };
}

// 중계 시점 (시험판 VIEWS). fx = 비출 곳(선두나 무리 가운데), cz = 레인 가운데
export const VIEWS: Record<Shot['view'], { pos: (fx: number, cz: number) => [number, number, number]; tgt: (fx: number, cz: number) => [number, number, number]; bb: number }> = {
  close: { pos: (fx) => [fx - 1.5, 2.4, -4.8], tgt: (fx) => [fx + 1.5, 1.2, 2], bb: Mesh.BILLBOARDMODE_Y },
  side: { pos: (fx) => [fx + 1, 1.8, -12], tgt: (fx) => [fx + 1, 1.2, 3], bb: Mesh.BILLBOARDMODE_Y },
  top: { pos: (fx, cz) => [fx + 1, 22, cz - 4], tgt: (fx, cz) => [fx + 1, 0, cz], bb: Mesh.BILLBOARDMODE_ALL },
  sideTop: { pos: (fx) => [fx + 1, 9, -8], tgt: (fx, cz) => [fx + 1, 0.5, cz], bb: Mesh.BILLBOARDMODE_ALL },
};
