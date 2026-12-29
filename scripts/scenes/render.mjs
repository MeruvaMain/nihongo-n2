// Dựng ảnh nền: node scripts/scenes/render.mjs [tên…] [--draft] [--only=day|night] [--out=thư mục]
// Cần Microsoft Edge hoặc Chrome (đặt BROWSER=đường dẫn nếu ở chỗ khác). Kết quả: app/public/scenes/<tên>-<day|night>.webp, -s.webp (ảnh nhỏ), <tên>-map.webp.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1')).replace(/%[0-9A-F]{2}(%[0-9A-F]{2})*/gi, decodeURIComponent);
const args = process.argv.slice(2), flag = (k) => args.find((a) => a.startsWith(`--${k}`))?.split('=')[1] ?? args.includes(`--${k}`);
const out = flag('out') || path.join(here, '../../app/public/scenes');
fs.mkdirSync(out, { recursive: true });
const browser = process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port = 9700 + Math.floor(Math.random() * 200), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-'));
const p = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--use-angle=d3d11', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page; for (let i = 0; i < 50 && !page; i++) { await sleep(300); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = {};
ws.onmessage = (e) => { const m = JSON.parse(e.data); wait[m.id]?.(m); };
const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r?.result?.value; };
let code = 0;
try {
  await run(['engine.js', 'places.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n') + '\n;globalThis.PLACES=PLACES;globalThis.renderScene=renderScene;0');
  const names = args.filter((a) => !a.startsWith('--')), all = await run('Object.keys(PLACES)'), draft = flag('draft'), only = flag('only');
  for (const n of names.length ? names : all) for (const t of only ? [only] : ['day', 'night']) {
    const t0 = Date.now(), o = draft ? '{W:800,H:500,passes:24,shadow:2048}' : '{W:1600,H:1000,passes:150,shadow:4096}';
    const r = await run(`(async()=>{const b=(globalThis.B??={})[${JSON.stringify(n)}]??=PLACES[${JSON.stringify(n)}]();return renderScene(b,b.${t},${o})})()`);
    const save = (f, d) => { const b = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, f), b); return Math.round(b.length / 1024); };
    const kb = [save(`${n}-${t}.webp`, r.img), save(`${n}-${t}-s.webp`, r.thumb), t === 'day' || only ? save(`${n}-map.webp`, r.map) : 0];
    console.log(n, t, `${((Date.now() - t0) / 1000).toFixed(1)}s`, `${(r.tris / 1e6).toFixed(2)}M tam giác`, kb.join('/') + ' KB', 'mặt trời', r.sun?.map((x) => x.toFixed(2)).join(','), r.err ? 'LỖI GL ' + r.err : '');
  }
} catch (e) { console.error(String(e.message ?? e).slice(0, 3000)); code = 1; }
ws.send(JSON.stringify({ id: ++id, method: 'Browser.close' })); await sleep(400); p.kill(); await sleep(300);
try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Edge còn giữ file tạm */ }
process.exit(code);
