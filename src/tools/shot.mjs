// 폰 크기(390 x 844) 스크린숏: npx vite preview 가 떠 있을 때
// 실행: node src/tools/shot.mjs lab athlete/a26 turn  → logs/shots/{이름}.png
// 헤드리스 Edge 는 창 폭을 500 아래로 못 줄여서, 390 폭 iframe 에 담아 찍는다
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const base = process.env.SHOT_URL ?? 'http://localhost:4173/?demo=1';
mkdirSync('logs/shots', { recursive: true });
for (const hash of process.argv.slice(2)) {
  const name = hash.replace(/\//g, '_');
  const frame = resolve(`logs/shots/${name}.html`);
  writeFileSync(frame, `<!doctype html><body style="margin:0;background:#000"><iframe src="${base}#${hash}" width="390" height="844" style="border:0;display:block"></iframe></body>`);
  const out = resolve(`logs/shots/${name}.png`);
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=600,844',
    process.env.SHOT_WAIT ? `--virtual-time-budget=${process.env.SHOT_WAIT}` : '--virtual-time-budget=4000', `--screenshot=${out}`, pathToFileURL(frame).href], { stdio: 'ignore' });
  console.log(out);
}
