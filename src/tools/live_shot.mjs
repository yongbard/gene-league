// 실제 시간으로 돌리며 여러 순간을 찍음 (경기 중간, 뽑기 연출): 창 없는 Chrome 을 디버깅 포트로 조종. npx vite preview 가 떠 있을 때
// 실행: node src/tools/live_shot.mjs 이름 "?demo=1#watch" 390x844 "3000" "6000:.rv-spurt button" ...  → logs/shots/{이름}_{순서}.png
//   "기다릴 ms" 또는 "기다릴 ms:누를 것(CSS)" 을 차례로: 기다린 뒤 (누르고) 찍음
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [name, url, size, ...steps] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const port = 9300 + (process.pid % 600), profile = mkdtempSync(join(tmpdir(), 'gl-shot-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
try {
  let page;
  for (let i = 0; i < 40 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map();
  await new Promise((ok) => { ws.onopen = ok; });
  let id = 0;
  ws.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m.result); if (m.method === 'Runtime.exceptionThrown') console.log('오류:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const run = (expression) => send('Runtime.evaluate', { expression, returnByValue: true }).then((r) => r.result?.value);
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: `http://localhost:4173/${url}` });
  mkdirSync('logs/shots', { recursive: true });
  for (const [i, s] of steps.entries()) {
    const [ms, ...sel] = s.split(':');
    await sleep(Number(ms));
    if (sel.length) { console.log(sel.join(':'), await run(`(() => { const e = document.querySelector(${JSON.stringify(sel.join(':'))}); e?.click(); return !!e; })()`)); await sleep(250); }
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`logs/shots/${name}_${i}.png`, Buffer.from(shot.data, 'base64'));
  }
  console.log('넘침(가로):', await run('document.documentElement.scrollWidth - innerWidth'));
  ws.close();
} finally {
  chrome.kill();
  await sleep(1500);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { console.log('임시 폴더가 남음:', profile); }
}
