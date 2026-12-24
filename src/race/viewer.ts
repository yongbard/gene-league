// 경기 화면 (설계 10-1): 재생 기록을 3D 로. 중계 카메라, 컷인, 느린 화면, 사진 판정, 실황, 팀 응원 줄, 우승·결과
// 앱 화면(#app)을 다시 그려도 지워지지 않게 body 에 덮개로 붙이고, 닫을 때 엔진을 버림
import { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SKILLS } from '../data/skills';
import type { TurnReport } from '../core/turn';
import { esc } from '../ui/app';
import { stillMotion } from '../ui/prefs';
import { cardHtml, mountCards } from '../ui/card';
import { APT_NAMES, gradeColor, gradeName } from '../ui/format';
import { commentary } from './commentary';
import { makeDirector, zoom } from './director';
import { hurdleUnits, laneWidth, playRate, positionsAt, TRACK_UNITS } from './playback';
import { COURSE_SHAPES } from '../data/courses';
import { makePath } from './path';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { buildCourse, makeRunner, makeScene, skyOf, VIEWS, type RunnerMesh } from './scene';
import { runnerSheet } from './sprites';

type RaceItem = TurnReport['races'][number];
// 경기 중 스퍼트 (계획 21): 내 선수 id 와, 누르면 그 스퍼트로 다시 계산한 경기를 돌려주는 함수
export interface Live { ids: string[]; spurt: (id: string, t: number) => RaceItem | null }
const LINEUP_SECONDS = 2.5;
const SLOW = 0.3;
const RACE_DOT = 2;
const CUT_SECONDS = 1.4, UNIQUE_SLOW = 1.3, PHOTO_HOLD = 1.2;

const skillName = (id: string) => SKILLS.find((k) => k.id === id)?.name ?? id;

function overlay(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'race-view';
  el.innerHTML = `<canvas></canvas>
    <div class="rv-top"><div><div class="row"><b class="rv-name"></b><span class="rv-pct"></span></div><div class="rv-bar"></div><div class="rv-order"></div></div><button class="rv-skip" type="button">건너<br>뛰기</button></div>
    <div class="rv-shot" hidden></div>
    <div class="rv-cut"><div class="rv-pic"></div><div><strong></strong><span></span></div></div>
    <div class="rv-bottom"><div class="rv-spurt"></div><div class="rv-say"></div></div>
    <div class="rv-banner" hidden></div><div class="rv-lineup" hidden></div><div class="rv-result" hidden></div>`;
  document.body.append(el);
  return el;
}

// 차례로 재생. 덮개를 닫으면 끝남. WebGL 을 못 만들면 바로 끝남(턴 결과는 이미 화면에 있음)
export async function watch(races: RaceItem[], nameOf: (id: string) => string, live?: Live): Promise<void> {
  if (!races.length) return;
  const el = overlay();
  const canvas = el.querySelector('canvas')!;
  let engine: Engine;
  try {
    engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: false });
    engine.setHardwareScalingLevel(RACE_DOT); // 계획 25: 1 도트 = 2px 로 작게 그려 CSS 로 키움 (폰에도 가벼움)
  } catch {
    el.remove();
    return;
  }
  const onResize = () => engine.resize();
  addEventListener('resize', onResize);
  try {
    for (let i = 0; i < races.length; i++) await playOne(engine, el, races[i], nameOf, i === races.length - 1, live);
  } finally {
    removeEventListener('resize', onResize);
    engine.stopRenderLoop();
    engine.dispose();
    el.remove();
  }
}

async function playOne(engine: Engine, el: HTMLElement, race: RaceItem, nameOf: (id: string) => string, last: boolean, live?: Live): Promise<void> {
  const { show } = race;
  let rp = show.replay;
  const n = rp.ids.length, L = rp.length, W = TRACK_UNITS / L;
  const label = (id: string) => race.labels[id] || nameOf(id);
  const runnerOf = (i: number) => show.runners.find((r) => r.id === rp.ids[i])!;
  const mine = rp.ids.map((id) => race.labels[id] === '');
  const laneW = laneWidth(n), cz = (n - 1) * laneW / 2;

  const sky = skyOf(race.raceId);
  const { scene, cam } = makeScene(engine, sky);

  const hurdles = show.event === 'hurdle' ? hurdleUnits(rp) : [];
  const path = makePath(COURSE_SHAPES[show.event], TRACK_UNITS, cz);
  buildCourse(scene, show.event, n, laneW, path, hurdles);
  if (sky === 'night') { // 조명탑·전광판만 빛 번짐 (선수 그림은 빼야 하얗게 뜨지 않음)
    const glow = new GlowLayer('glow', scene, { mainTextureRatio: 0.25 });
    glow.intensity = 0.9;
    for (const m of scene.meshes) if (/^(lamp\d|board)$/.test(m.name)) glow.addIncludedOnlyMesh(m as never);
  }
  const sheets = await Promise.all(rp.ids.map((_, i) => runnerSheet(runnerOf(i).look, 1)));
  const meshes: RunnerMesh[] = sheets.map((sh, i) => makeRunner(scene, sh, path, { mine: mine[i], seed: i, hurdles }));

  const $ = <T extends HTMLElement>(c: string) => el.querySelector<T>(c)!;
  const hud = $('.rv-bar'), shotEl = $('.rv-shot'), say = $('.rv-say'), pctEl = $('.rv-pct'), orderEl = $('.rv-order'), banner = $('.rv-banner'), result = $('.rv-result');
  const cut = $('.rv-cut'), skip = $<HTMLButtonElement>('.rv-skip');
  $('.rv-name').textContent = race.name;
  banner.hidden = true; result.hidden = true; skip.hidden = false; cut.classList.remove('on', 'unique');
  hud.innerHTML = `<u></u>${rp.ids.map((_, i) => `<i style="background:${gradeColor(runnerOf(i).grade)}" class="${mine[i] ? 'me' : ''}"></i>`).join('')}`;
  const dots = [...hud.querySelectorAll<HTMLElement>('i')], fill = hud.querySelector<HTMLElement>('u')!;

  const rate = playRate(rp, show.distance);
  // 재생 기록에서 나오는 것: 스퍼트로 경기를 다시 계산하면 바꿔 끼움 (누른 시각 전까지는 같은 기록)
  const derive = () => {
    const winner = rp.finish.indexOf(Math.min(...rp.finish));
    return { lines: commentary(rp, (i) => label(rp.ids[i]), mine, skillName, show.event), winner, winT: rp.finish[winner], endT: Math.max(...rp.finish) + 1,
      // 컷인: 내 선수의 능동 기술 + 누구든 고유 기술, 하나씩
      cutQueue: rp.skills.filter((k) => mine[k.i] || k.skillId.startsWith('u:')) };
  };
  let { lines, winner, winT, endT, cutQueue } = derive();
  const director = makeDirector();
  // 출전표를 먼저 2.5초 (계획 21: 갑자기 시작하지 않게)
  let nextHit = 0, simT = 0, realT = 0, slowUntil = 0, holdUntil = LINEUP_SECONDS, photoDone = !rp.photo, shown = '', orderShown = '', snap = true, sayUntil = 0;
  const lineup = $('.rv-lineup'), spurtEl = $('.rv-spurt');
  lineup.innerHTML = `<b class="t">출전 선수</b>${rp.ids.map((id, i) => `<p class="${mine[i] ? 'me' : ''}"><i style="background:${gradeColor(runnerOf(i).grade)}"></i>${i + 1}레인 ${esc(label(id))}<small>${APT_NAMES[show.strategies[id]] ?? ''}</small></p>`).join('')}`;
  lineup.hidden = false;
  const liveIdx = live ? rp.ids.flatMap((id, i) => (live.ids.includes(id) ? [i] : [])) : [];
  spurtEl.innerHTML = liveIdx.map((i) => `<button type="button" data-i="${i}"><div class="row">${cardHtml({ grade: runnerOf(i).grade, characterId: runnerOf(i).characterId, look: runnerOf(i).look }, 'small')}<div><b>${esc(label(rp.ids[i]))}</b><strong>스퍼트</strong></div></div><span class="rv-stam"><u></u></span><small></small></button>`).join('');
  mountCards(spurtEl);
  const spurtBtns = [...spurtEl.querySelectorAll<HTMLButtonElement>('button')];
  // 스퍼트·고유 기술 (계획 22): 시야를 잠깐 넓히고 화면 가장자리에 속도선
  let kickUntil = 0;
  const rush = () => { if (stillMotion()) return; kickUntil = realT + 0.9; el.classList.add('rv-rush'); setTimeout(() => el.classList.remove('rv-rush'), 900); };
  let focus: { i: number; name: string; until: number } | null = null, nextCut = 0, done = false, ending = false;
  const camPos = new Vector3(), camTgt = new Vector3(), curTgt = new Vector3();

  const showCut = (k: { i: number; skillId: string }) => {
    const r = runnerOf(k.i), unique = k.skillId.startsWith('u:');
    focus = { i: k.i, name: label(rp.ids[k.i]), until: realT + CUT_SECONDS };
    if (unique) { slowUntil = realT + UNIQUE_SLOW; rush(); }
    cut.style.setProperty('--grade', gradeColor(r.grade));
    cut.classList.toggle('unique', unique);
    cut.querySelector('strong')!.textContent = skillName(k.skillId);
    cut.querySelector('span')!.textContent = `${label(rp.ids[k.i])} · ${gradeName(r.grade)}`;
    const pic = cut.querySelector<HTMLElement>('.rv-pic')!;
    pic.innerHTML = cardHtml({ grade: r.grade, characterId: r.characterId, look: r.look }, 'small');
    mountCards(pic);
    cut.classList.add('on');
  };

  return new Promise((resolve) => {
    const finish = () => {
      if (done) return;
      done = true;
      engine.stopRenderLoop();
      skip.hidden = true; cut.classList.remove('on'); shotEl.hidden = true; banner.hidden = true; lineup.hidden = true; spurtEl.innerHTML = '';
      const order = race.order;
      const rows = order.slice(0, 5).map((id, i) => [i + 1, id] as const);
      for (const m of [...race.mine].sort((a, b) => a.place - b.place)) if (m.place > 5) rows.push([m.place, m.athleteId]);
      const prize = (id: string) => race.mine.find((m) => m.athleteId === id);
      result.innerHTML = `<h2>${esc(race.name)} 결과</h2><table>${rows.map(([p, id]) => {
        const m = prize(id);
        return `<tr class="${m ? 'me' : ''}"><td>${p}등</td><td>${esc(label(id))}<small>${APT_NAMES[show.strategies[id]] ?? ''}</small></td>
          <td>${m ? [m.funds ? `자금 +${m.funds}` : '', m.gems ? `재화 +${m.gems}` : '', m.sample ? '표본!' : ''].filter(Boolean).join(' · ') : ''}</td></tr>`;
      }).join('')}</table><button class="primary rv-next" type="button">${last ? '닫기' : '다음 경기'}</button>`;
      result.hidden = false;
      result.querySelector<HTMLButtonElement>('.rv-next')!.onclick = () => { scene.dispose(); resolve(); };
    };
    skip.onclick = finish;
    for (const b of spurtBtns) b.onclick = () => {
      const i = Number(b.dataset.i);
      if (b.disabled || simT <= 0 || simT >= rp.finish[i]) return;
      const next = live!.spurt(rp.ids[i], Math.ceil(simT * 10) / 10); // 올림: 누른 뒤 프레임부터 바뀜 (내리면 화면이 살짝 튐)
      b.disabled = true; b.classList.add('on');
      if (!next) return;
      race = next; rp = next.show.replay;
      ({ lines, winner, winT, endT, cutQueue } = derive());
      nextCut = cutQueue.findIndex((k) => k.t > simT); if (nextCut < 0) nextCut = cutQueue.length;
      nextHit = (rp.hits ?? []).filter((h) => h.t <= simT).length;
      photoDone = !rp.photo || simT >= winT;
      focus = { i, name: label(rp.ids[i]), until: realT + 1.2 };
      say.textContent = `${label(rp.ids[i])} 스퍼트!`; sayUntil = realT + 1.5;
      rush();
    };

    engine.runRenderLoop(() => {
      if (done) return;
      const rdt = Math.min(0.05, engine.getDeltaTime() / 1000); // 탭이 숨겨졌다 돌아와도 한 번에 건너뛰지 않게
      realT += rdt;
      const xs = positionsAt(rp, simT).map((x) => x * W);
      const sorted = [...xs].sort((a, b) => b - a);
      // 결승 접전: 사진 판정 경기에서 선두가 결승 4 단위 전, 1·2등 0.6 단위 안
      const photoNear = rp.photo && sorted[0] > TRACK_UNITS - 4 && sorted[0] - sorted[1] < 0.6 && simT < winT + 0.3;
      const slow = realT < slowUntil || photoNear;
      if (realT >= holdUntil) simT += rdt * rate * (slow ? SLOW : 1);
      if (!photoDone && simT >= winT) { photoDone = true; holdUntil = realT + PHOTO_HOLD; banner.textContent = '사진 판정…'; banner.className = 'rv-banner'; banner.hidden = false; }
      if (simT >= winT && realT >= holdUntil && banner.dataset.won !== race.raceId) {
        banner.dataset.won = race.raceId;
        banner.textContent = mine[winner] ? `우승! ${label(rp.ids[winner])}` : `${label(rp.ids[winner])} 우승`;
        banner.className = `rv-banner${mine[winner] ? ' win' : ''}`;
        banner.hidden = false;
      }

      while (nextCut < cutQueue.length && cutQueue[nextCut].t <= simT && !focus) {
        const k = cutQueue[nextCut++];
        if (simT - k.t < 2 * rate) showCut(k); // 너무 밀린 컷인은 건너뜀
      }
      if (focus && realT >= focus.until) { focus = null; cut.classList.remove('on'); }

      // 장애물에 걸린 선수: 그 자리의 막대를 넘어뜨림
      while (nextHit < (rp.hits ?? []).length && rp.hits![nextHit].t <= simT) {
        const h = rp.hits![nextHit++], hx = positionsAt(rp, h.t)[h.i] * W;
        const k = hurdles.reduce((b, x, j) => (Math.abs(x - hx) < Math.abs(hurdles[b] - hx) ? j : b), 0);
        const bar = scene.getMeshByName(`h${k}_${h.i}`);
        if (bar) { bar.unfreezeWorldMatrix(); bar.rotation.z = -1.3; } // 발을 축으로 앞으로 넘어짐
      }
      xs.forEach((x, i) => meshes[i].setPos(x, i * laneW - cz, realT, Math.floor(x * 2.2) % 8));
      xs.forEach((x, i) => { dots[i].style.left = `${Math.min(100, (x / TRACK_UNITS) * 100)}%`; });
      // 결승한 선수는 결승 시각 순, 아직이면 위치 순
      const done_ = (i: number) => simT >= rp.finish[i];
      const ahead = (j: number, i: number) => (done_(j) ? !done_(i) || rp.finish[j] < rp.finish[i] : !done_(i) && (xs[j] > xs[i] || (xs[j] === xs[i] && j < i)));
      const rank = (i: number) => 1 + xs.filter((_, j) => j !== i && ahead(j, i)).length;
      // 선두와 우리 선수의 순위 (글이 바뀔 때만 다시 씀)
      const order = xs.map((_, i) => [rank(i), i]).sort((a, b) => a[0] - b[0]).filter(([r, i]) => r === 1 || mine[i])
        .map(([r, i]) => `<span class="${mine[i] ? 'me' : ''}"><b>${r}</b> ${esc(label(rp.ids[i]).split(' (')[0])}</span>`).join('');
      if (order !== orderShown) orderEl.innerHTML = orderShown = order;
      const pct = `${Math.min(100, Math.round((sorted[0] / TRACK_UNITS) * 100))}%`;
      if (pctEl.textContent !== pct) fill.style.width = pctEl.textContent = pct;
      if (realT >= sayUntil) say.textContent = [...lines].reverse().find((c) => c.t <= simT)?.text ?? '';
      if (!lineup.hidden && realT >= LINEUP_SECONDS) lineup.hidden = true;
      // 스퍼트 버튼 옆 남은 지구력 (기록 프레임)
      const fr = rp.hp?.[Math.min(rp.hp.length - 1, Math.floor(simT / rp.step))];
      for (const b of spurtBtns) {
        const i = Number(b.dataset.i);
        const left = fr?.[i] ?? 1, note = b.classList.contains('on') ? '스퍼트 중' : `지구력 ${Math.round(left * 100)}`;
        b.querySelector<HTMLElement>('u')!.style.width = `${Math.round(left * 10) * 10}%`;
        b.classList.toggle('low', left < 0.35);
        if (b.lastElementChild!.textContent !== note) b.lastElementChild!.textContent = note;
        if (simT >= rp.finish[i] || simT >= winT) b.disabled = true;
      }

      const shot = director.shot(xs, sorted[0] / TRACK_UNITS, rdt, focus);
      const V = VIEWS[shot.view];
      const fx = Math.min(shot.center - (shot.view === 'close' ? 1.5 : 0.5), TRACK_UNITS);
      const key = shot.view + shot.label.replace(/ \(.*/, '');
      if (key !== shown) { // 장면이 바뀌면 TV 처럼 바로 자름
        snap = true; shown = key;
        for (const m of meshes) m.setBillboard(V.bb);
      }
      shotEl.textContent = shot.label + (slow ? ' · 느린 화면' : '');
      shotEl.hidden = !shotEl.textContent;
      camPos.set(...V.pos(fx, cz)); camTgt.set(...V.tgt(fx, cz));
      // 시점 표는 곧은 트랙 기준 → 선두 자리의 길 방향에 붙여 돌림 (휘는 트랙, 계획 8)
      const q = path.pose(fx), c = Math.cos(q.a), sn = Math.sin(q.a);
      for (const v of [camPos, camTgt]) { const d = v.x - fx, side = v.z - cz; v.set(q.x + c * d - sn * side, v.y, q.z + sn * d + c * side); }
      if (shot.view !== 'close') {
        const off = camPos.subtract(camTgt), half = off.length() * Math.tan(0.5); // 시야 넓힘(fov)은 빼고: 넣으면 줌이 되돌려 버림
        camPos.copyFrom(camTgt.add(off.scale(zoom(shot.spread, half))));
      }
      camTgt.copyFrom(Vector3.Lerp(curTgt, camTgt, snap ? 1 : Math.min(1, rdt * 3)));
      curTgt.copyFrom(camTgt);
      cam.position = snap ? camPos.clone() : Vector3.Lerp(cam.position, camPos, Math.min(1, rdt * 4));
      snap = false;
      cam.setTarget(camTgt);
      cam.fov = 1.0 + (realT < kickUntil ? 0.18 * Math.sin(Math.PI * (kickUntil - realT) / 0.9) : 0);
      scene.render();
      if (simT >= endT && !ending) { ending = true; setTimeout(finish, 600); }
    });
  });
}
