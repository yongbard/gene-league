// 화면 여러 장을 한 번에 찍어 한 그림으로 (화면마다 iframe 하나): npx vite preview 가 떠 있을 때
// 실행: node src/tools/shots.mjs 390x844 이름 "?demo=1#lab" "?demo=1&turn=3#turn" ... → logs/shots/{이름}.png
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [size, name, ...urls] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
mkdirSync('logs/shots', { recursive: true });
const html = resolve(`logs/shots/${name}.html`), out = resolve(`logs/shots/${name}.png`), W = urls.length * (w + 8);
writeFileSync(html, `<!doctype html><body style="margin:0;background:#f0f;display:flex;gap:8px">${urls.map((u) => `<iframe src="http://localhost:4173/${u}" width="${w}" height="${h}" style="border:0;flex:none"></iframe>`).join('')}</body>`);
execFileSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${Math.max(W, 600)},${h}`,
  `--virtual-time-budget=${process.env.SHOT_WAIT ?? 4000}`, `--screenshot=${out}`, pathToFileURL(html).href], { stdio: 'ignore', timeout: 60000 });
console.log(out);
