// 3D 경기장 (설계 10-1, 시험판 src/spike_look 의 트랙·카메라를 옮김): 휘는 트랙(계획 8), 선수 판, 중계 시점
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
import { COURSE_SHAPES } from '../data/courses';
import type { RaceDef } from '../data/races';
import type { Shot } from './director';
import type { Path } from './path';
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

// 시간대 (계획 22, 12-22 사용자 답 6 나·다): 앞쪽 정규전 낮, 15턴부터 노을, 컵·라이벌 도전전은 밤 조명 경기
export type Sky = 'day' | 'dusk' | 'night';
export function skyOf(raceId: string): Sky {
  const turn = Number(raceId.split('-')[1]);
  return raceId.startsWith('C') || turn === 9 || turn === 18 ? 'night' : turn >= 15 ? 'dusk' : 'day';
}
const SKY: Record<Sky, { clear: [number, number, number]; fog: [number, number, number]; light: number; ground: [number, number, number] }> = {
  day: { clear: [0.42, 0.62, 0.86], fog: [0.62, 0.76, 0.92], light: 1.05, ground: [0.6, 0.6, 0.6] },
  dusk: { clear: [0.86, 0.5, 0.36], fog: [0.92, 0.62, 0.46], light: 0.9, ground: [0.45, 0.3, 0.35] },
  night: { clear: [0.03, 0.05, 0.12], fog: [0.05, 0.07, 0.15], light: 0.55, ground: [0.15, 0.15, 0.25] },
};

export function makeScene(engine: Engine, sky: Sky = 'day'): { scene: Scene; cam: UniversalCamera } {
  const scene = new Scene(engine), k = SKY[sky];
  scene.clearColor = new Color4(...k.clear, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 40; scene.fogEnd = 120;
  scene.fogColor = new Color3(...k.fog);
  const light = new HemisphericLight('h', new Vector3(0.3, 1, -0.4), scene);
  light.intensity = k.light;
  light.groundColor = new Color3(...k.ground);
  if (sky === 'dusk') light.diffuse = new Color3(1, 0.82, 0.68);
  const cam = new UniversalCamera('cam', new Vector3(-8, 7, -11), scene);
  cam.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED; // 폰 세로 화면에서도 좌우가 좁아지지 않게
  cam.fov = 1.0; cam.minZ = 0.1;
  return { scene, cam };
}

// 코스 (계획 8: 모든 경기를 트랙에서): 길을 따라 휘는 트랙, 곧은 구간 바깥 관중석, 거리 표지 기둥, 결승선, 장애물.
// 옆자리(side) = 레인 가운데에서 떨어진 거리(+ 는 레인 번호가 커지는 쪽). hurdles: 장애물 자리(3D 단위)
export function buildCourse(scene: Scene, event: Event, lanes: number, laneW: number, path: Path, hurdles: number[] = []): void {
  const trackW = lanes * laneW + 1, half = trackW / 2, F = TRACK_UNITS;
  const put = (m: Mesh, s: number, side: number, y: number) => {
    const [x, z] = path.at(s, side);
    m.position.set(x, y, z);
    m.rotation.y = -path.pose(s).a;
  };

  const mid = path.pose(F / 2);
  const grass = MeshBuilder.CreateGround('grass', { width: 800, height: 800 }, scene);
  grass.position.set(mid.x, -0.02, mid.z);
  grass.material = texMat(scene, 'grass', 128, 128, (x, w) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#4f8f45' : '#5a9b4f'; x.fillRect(i * w / 16, 0, w / 16, 128); } }, 80, 1);

  // 트랙: 길 양쪽 가장자리를 1 단위마다 이은 띠. 무늬는 10 단위마다 반복
  const [S0, S1] = trackRange(path, F);
  const edge = (side: number) => {
    const pts: Vector3[] = [];
    for (let s = S0; s <= S1; s++) { const [x, z] = path.at(s, side); pts.push(new Vector3(x, 0, z)); }
    return pts;
  };
  const track = MeshBuilder.CreateRibbon('track', { pathArray: [edge(-half), edge(half)], sideOrientation: Mesh.DOUBLESIDE }, scene);
  track.material = texMat(scene, 'trackm', 256, 256, (x, w, h) => {
    x.fillStyle = '#b8503b'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.fillStyle = hash01(i) < 0.5 ? '#a9462f' : '#c45a44'; x.fillRect(hash01(i + 7) * w, hash01(i + 13) * h, 2, 2); }
    x.fillStyle = 'rgba(255,255,255,0.18)'; // 2.5 단위마다 가로 줄: 흘러가며 속도감 (계획 22)
    for (let i = 0; i < 4; i++) x.fillRect(i * w / 4, 0, 3, h);
    x.fillStyle = '#f2efe8';
    for (let l = 0; l <= lanes; l++) x.fillRect(0, (0.5 + l * laneW) / trackW * h - 1.5, w, 3);
  }, (S1 - S0) / 10, 1);

  // 관중석: 곧은 구간마다 레인 바깥(+ 쪽)에. 처음·마지막 구간이 곧으면 출발 앞·결승 뒤로 늘림
  // 관중 무늬는 20 단위마다 반복 (관중석 길이가 달라도 같은 크기)
  const crowd = (w: number) => texMat(scene, 'crowd', 512, 64, (x, cw, h) => {
    x.fillStyle = '#3a4458'; x.fillRect(0, 0, cw, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = ['#e94f4f', '#f2b544', '#3f86e0', '#f4f4f4', '#9a5ce0', '#4fb06b'][i % 6]; x.fillRect(hash01(i) * cw, hash01(i + 3000) * h, 3, 3); }
  }, w / 20, 1);
  const shape = COURSE_SHAPES[event];
  let at = 0;
  shape.forEach(([len, turn], k) => {
    const a = k === 0 ? -120 : at, b = at + len * F + (k === shape.length - 1 ? 120 : 0);
    at += len * F;
    if (turn || b - a < 15) return;
    const st = MeshBuilder.CreateBox('st' + k, { width: b - a, height: 4, depth: 6 }, scene);
    put(st, (a + b) / 2, half + 6, 2);
    st.rotation.x = -0.35;
    st.material = crowd(b - a);
  });
  const postMat = colorMat(scene, 'pm', new Color3(0.95, 0.95, 0.95));
  for (let i = 0; i <= F / 10; i++) { // 표지판 기둥: 속도감. 낮게 둬서 옆 카메라에서 선수를 가리지 않게
    const p = MeshBuilder.CreateBox('p' + i, { width: 0.25, height: 0.7, depth: 0.25 }, scene);
    put(p, i * 10, -half - 0.9, 0.35); p.material = postMat;
  }

  const fin = MeshBuilder.CreateGround('fin', { width: 0.6, height: trackW }, scene);
  put(fin, F, 0, 0.01);
  fin.material = texMat(scene, 'finm', 32, 64, (x, w, h) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(j * w / 2, i * h / 8, w / 2, h / 8); }
  });
  buildStadium(scene, path, half, S0, S1);
  if (event === 'hurdle') buildHurdles(scene, hurdles, lanes, laneW, path);
}

// 큰 경기장 (계획 22): 카메라 쪽 낮은 광고판 울타리(가까이서 빠르게 흘러가 속도감), 바깥쪽 조명탑 4개, 결승 뒤 전광판, 먼 도시
function buildStadium(scene: Scene, path: Path, half: number, S0: number, S1: number): void {
  const F = TRACK_UNITS;
  const wall = (side: number, y: number) => { const pts: Vector3[] = []; for (let s = S0; s <= S1; s++) { const [x, z] = path.at(s, side); pts.push(new Vector3(x, y, z)); } return pts; };
  const fence = MeshBuilder.CreateRibbon('fence', { pathArray: [wall(-half - 1.5, 0), wall(-half - 1.5, 0.55)], sideOrientation: Mesh.DOUBLESIDE }, scene);
  const ads = ['#e94f4f', '#3f86e0', '#f2b544', '#4fb06b', '#9a5ce0'];
  fence.material = texMat(scene, 'fencem', 512, 32, (x, w, h) => {
    ads.forEach((c, i) => { x.fillStyle = c; x.fillRect(i * w / 5, 0, w / 5 - 4, h); });
    x.fillStyle = '#ffffff'; x.font = 'bold 18px sans-serif'; x.textBaseline = 'middle';
    ['GENE', 'LEAGUE', 'SPEED', 'RUN', 'LAB'].forEach((t, i) => x.fillText(t, i * w / 5 + 14, h / 2));
  }, (S1 - S0) / 12, 1);
  (fence.material as StandardMaterial).emissiveColor = new Color3(0.35, 0.35, 0.35); // 밤에도 보이게

  const towerMat = colorMat(scene, 'towerm', new Color3(0.3, 0.32, 0.38));
  const lampMat = colorMat(scene, 'lampm', new Color3(1, 0.97, 0.85));
  lampMat.emissiveColor = new Color3(1, 0.95, 0.8);
  [0.1, 0.37, 0.63, 0.9].forEach((p, k) => {
    const [x, z] = path.at(p * F, half + 16);
    const t = MeshBuilder.CreateBox('tower' + k, { width: 0.5, height: 16, depth: 0.5 }, scene);
    t.position.set(x, 8, z); t.material = towerMat;
    const lamp = MeshBuilder.CreateBox('lamp' + k, { width: 3, height: 1.6, depth: 0.4 }, scene);
    lamp.position.set(x, 16.5, z); lamp.rotation.y = -path.pose(p * F).a; lamp.material = lampMat;
  });

  const end = path.pose(F);
  const board = MeshBuilder.CreatePlane('board', { width: 12, height: 5, sideOrientation: Mesh.DOUBLESIDE }, scene);
  const [bx, bz] = path.at(F + 20, half + 16); // 관중석(half + 3 ~ 9) 밖
  board.position.set(bx, 6, bz); board.rotation.y = -end.a + Math.PI / 2; // 검토: 글이 카메라 쪽(거울 글 아님)
  board.material = texMat(scene, 'boardm', 256, 108, (x, w, h) => {
    x.fillStyle = '#10151f'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#f5c04a'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
    x.fillStyle = '#f5c04a'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('GENE LEAGUE', w / 2, h * 0.38); x.fillStyle = '#ff6b6e'; x.font = 'bold 26px sans-serif'; x.fillText('● LIVE', w / 2, h * 0.72);
  });
  (board.material as StandardMaterial).emissiveColor = new Color3(0.8, 0.8, 0.8);

  // 먼 도시: 관중석 너머 큰 판 하나 (건물 실루엣 + 창 불빛)
  const mid = path.pose(F / 2);
  const city = MeshBuilder.CreatePlane('city', { width: 400, height: 40, sideOrientation: Mesh.DOUBLESIDE }, scene);
  const [cx, cz] = path.at(F / 2, half + 90);
  city.position.set(cx, 14, cz); city.rotation.y = -mid.a;
  city.material = texMat(scene, 'citym', 1024, 128, (x, w, h) => {
    for (let i = 0; i < 90; i++) {
      const bw = 8 + hash01(i) * 22, bh = 30 + hash01(i + 50) * 90, bxx = hash01(i + 99) * w;
      x.fillStyle = i % 3 ? '#2a3550' : '#222b42'; x.fillRect(bxx, h - bh, bw, bh);
      x.fillStyle = 'rgba(255,220,140,0.8)';
      for (let j = 0; j < 6; j++) x.fillRect(bxx + 2 + hash01(i * 7 + j) * (bw - 4), h - bh + 4 + hash01(i * 11 + j) * (bh - 8), 2, 2);
    }
  });
  const cm = city.material as StandardMaterial;
  cm.diffuseTexture!.hasAlpha = true; cm.useAlphaFromDiffuseTexture = true; cm.emissiveColor = new Color3(0.5, 0.5, 0.55);
}

// 트랙을 깔 범위: 보통은 출발 앞 40·결승 뒤 60 더. 한 바퀴 닫히는 길(원형)은 늘리면 제 위에 겹치므로 코스만
export function trackRange(path: Path, F: number): [number, number] {
  const a = path.pose(0), b = path.pose(F);
  return Math.hypot(a.x - b.x, a.z - b.z) < 1 ? [0, F] : [-40, F + 60];
}

// 장애물: 막대·다리를 합친 원본 하나를 레인·장애물마다 복제(그리기 한 번, 폰에서 버벅이지 않게). 원점이 발이라 넘어뜨려도 땅에 붙음.
// 이름 'h{장애물}_{레인}' (걸리면 viewer 가 넘어뜨림). 원본은 화면 밖. 길 방향으로 돌려 놓음
export function buildHurdles(scene: Scene, hurdles: number[], lanes: number, laneW: number, path: Path): void {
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
  const cz = (lanes - 1) * laneW / 2;
  hurdles.forEach((hx, k) => {
    for (let l = 0; l < lanes; l++) {
      const h = src.createInstance(`h${k}_${l}`);
      const [x, z] = path.at(hx, l * laneW - cz);
      h.position.set(x, 0, z);
      h.rotation.y = -path.pose(hx).a;
      h.freezeWorldMatrix();
    }
  });
}

const BASE_Y = 1.15; // 선수 판 가운데 높이

// setPos(x, side, …): x = 코스를 따라간 거리, side = 레인 가운데에서 떨어진 거리
export interface RunnerMesh { setPos(x: number, side: number, t: number, frame: number): void; setBillboard(mode: number): void }

export function makeRunner(scene: Scene, sheet: HTMLCanvasElement, path: Path, opts: { mine: boolean; seed: number; hurdles?: number[] }): RunnerMesh {
  const dt = new DynamicTexture('dt' + opts.seed, { width: 512, height: 64 }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  (dt.getContext() as unknown as CanvasRenderingContext2D).drawImage(sheet, 0, 0);
  dt.update(); dt.uScale = 1 / 8; dt.hasAlpha = true;
  const m = new StandardMaterial('dm' + opts.seed, scene);
  m.diffuseTexture = dt; m.useAlphaFromDiffuseTexture = true; m.emissiveColor = Color3.White(); m.disableLighting = true; m.backFaceCulling = false;
  const plane = MeshBuilder.CreatePlane('dot' + opts.seed, { size: 2.3 }, scene);
  plane.material = m; plane.billboardMode = Mesh.BILLBOARDMODE_Y;
  const blob = MeshBuilder.CreateDisc('b' + opts.seed, { radius: 0.45, tessellation: 20 }, scene);
  blob.rotation.x = Math.PI / 2;
  blob.material = colorMat(scene, 'bm' + opts.seed, Color3.Black(), 0.35);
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
  // 발밑 먼지 (계획 22 속도감): 작은 원판 6개를 돌려 씀. 걸음마다 하나, 0.45초 동안 커지며 사라짐
  const dustMat = (scene.getMaterialByName('dust') as StandardMaterial | null) ?? colorMat(scene, 'dust', new Color3(0.85, 0.72, 0.6), 0.5); // 선수 모두 한 재질
  const dust = Array.from({ length: 6 }, (_, k) => {
    const d = MeshBuilder.CreateDisc(`d${opts.seed}_${k}`, { radius: 0.16, tessellation: 8 }, scene);
    d.material = dustMat; d.billboardMode = Mesh.BILLBOARDMODE_ALL; d.isVisible = false;
    return { d, born: -9 };
  });
  let lastFrame = -1, nextDust = 0, lastX = 0;
  return {
    setPos(x, side, t, frame) {
      // 장애물 앞뒤 1.2 단위 안에서 포물선으로 뜀
      const d = opts.hurdles?.length ? Math.min(...opts.hurdles.map((h) => Math.abs(x - h))) : Infinity;
      const hop = d < 1.2 ? 0.8 * (1 - (d / 1.2) ** 2) : 0;
      const [wx, wz] = path.at(x, side);
      const bob = Math.abs(Math.sin((frame / 8) * Math.PI * 2)) * 0.07; // 걸음마다 위아래
      plane.position.set(wx, BASE_Y + hop + bob, wz);
      blob.position.set(wx, 0.02, wz);
      dt.uOffset = frame / 8;
      const moving = x - lastX > 0.001;
      lastX = x;
      if (frame !== lastFrame && frame % 4 === 0 && moving && !hop) {
        const p = dust[nextDust++ % dust.length];
        const [dx, dz] = path.at(x - 0.3, side);
        p.d.position.set(dx, 0.15, dz); p.born = t;
      }
      lastFrame = frame;
      for (const p of dust) {
        const age = (t - p.born) / 0.45;
        p.d.isVisible = age >= 0 && age < 1;
        if (p.d.isVisible) { p.d.scaling.setAll(0.6 + age * 1.4); p.d.visibility = 1 - age; }
      }
    },
    setBillboard(mode) { plane.billboardMode = mode; },
  };
}

// 중계 시점 (시험판 VIEWS). fx = 비출 곳(선두나 무리 가운데), cz = 레인 가운데
export const VIEWS: Record<Shot['view'], { pos: (fx: number, cz: number) => [number, number, number]; tgt: (fx: number, cz: number) => [number, number, number]; bb: number }> = {
  close: { pos: (fx) => [fx - 1.5, 2.4, -4.8], tgt: (fx) => [fx + 1.5, 1.2, 2], bb: Mesh.BILLBOARDMODE_Y },
  side: { pos: (fx) => [fx + 1, 1.3, -9], tgt: (fx) => [fx + 1, 1.1, 3], bb: Mesh.BILLBOARDMODE_Y }, // 계획 22: 낮고 가깝게 (속도감)
  top: { pos: (fx, cz) => [fx + 1, 22, cz - 4], tgt: (fx, cz) => [fx + 1, 0, cz], bb: Mesh.BILLBOARDMODE_ALL },
  sideTop: { pos: (fx) => [fx + 1, 9, -8], tgt: (fx, cz) => [fx + 1, 0.5, cz], bb: Mesh.BILLBOARDMODE_ALL },
};
