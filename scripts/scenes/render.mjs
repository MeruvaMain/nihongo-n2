// Dựng ảnh nền: node scripts/scenes/render.mjs [tên…] [--draft] [--only=day|night] [--spp=số tia mỗi điểm] [--out=thư mục]
// Cần Microsoft Edge hoặc Chrome có WebGPU (đặt BROWSER=đường dẫn nếu ở chỗ khác).
// Kết quả: app/public/scenes/<tên>-<day|night>.webp, -s.webp (ảnh nhỏ), <tên>-map.webp.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), flag = (k) => args.find((a) => a.startsWith(`--${k}`))?.split('=')[1] ?? args.includes(`--${k}`);
const out = flag('out') || path.join(here, '../../app/public/scenes');
fs.mkdirSync(out, { recursive: true });
const browser = process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// WebGPU chỉ chạy trên trang an toàn (localhost), không chạy trên about:blank
const raw = flag('raw') && typeof flag('raw') === 'string' ? flag('raw') : null; if (raw) fs.mkdirSync(raw, { recursive: true }); // --raw=thư mục: lưu ảnh thô; thêm --post: chỉ chỉnh lại nét từ ảnh thô
const srv = http.createServer((q, r) => {
  if (raw && q.url.startsWith('/raw/')) { const f = path.join(raw, path.basename(q.url) + '.raw'); if (q.method === 'PUT') { q.pipe(fs.createWriteStream(f)).on('finish', () => r.end('ok')); return; } r.setHeader('content-length', fs.statSync(f).size); fs.createReadStream(f).pipe(r); return; }
  r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<title>Dựng cảnh</title>'); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = 9700 + Math.floor(Math.random() * 200);
const p = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=6000', `http://127.0.0.1:${srv.address().port}/`], { stdio: 'ignore' });
let page; for (let i = 0; i < 50 && !page; i++) { await sleep(300); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page' && x.url.startsWith('http://127'))).catch(() => null); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = {};
ws.onmessage = (e) => { const m = JSON.parse(e.data); wait[m.id]?.(m); };
const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r?.result?.value; };
for (let i = 0; i < 40 && (await run('document.readyState+document.title')) !== 'completeDựng cảnh'; i++) await sleep(150);
let code = 0;
try {
  await run(['engine.js', 'pt.js', 'kit.js', 'places.js', 'streets.js', 'props.js'].filter((f) => fs.existsSync(path.join(here, f))).map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n') + '\n;globalThis.PLACES=PLACES;globalThis.renderScene=renderScene;globalThis.refinish=refinish;0');
  const names = args.filter((a) => !a.startsWith('--')), all = await run('Object.keys(PLACES)'), draft = flag('draft'), only = flag('only');
  for (const n of names.length ? names : all) for (const t of only ? [only] : ['day', 'night']) {
    const t0 = Date.now(), o = draft ? { W: 1200, H: 750, spp: Number(flag('spp')) || 24, raw: true } : { W: 1920, H: 1200, spp: Number(flag('spp')) || 256 };
    const url = JSON.stringify(`/raw/${n}-${t}`), r = flag('post') ? await run(`(async()=>{const r=await refinish(${url},${typeof flag('set') === 'string' ? flag('set') : '{}'});r.stat={tris:0,uniq:0,lights:0,sec:0};return r})()`) : await run(`(async()=>{globalThis.DUMP=${raw ? url : 'null'};const b=(globalThis.B??={})[${JSON.stringify(n)}]??=await PLACES[${JSON.stringify(n)}]();return renderScene(b,b.${t},${JSON.stringify(o)})})()`);
    const save = (f, d) => { const b = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, f), b); return Math.round(b.length / 1024); };
    const kb = [save(`${n}-${t}.webp`, r.img), save(`${n}-${t}-s.webp`, r.thumb), t === 'day' || only ? save(`${n}-map.webp`, r.map) : 0], s = r.stat;
    console.log(n, t, `${((Date.now() - t0) / 1000).toFixed(0)}s (dò tia ${s.sec.toFixed(0)}s)`, `${(s.tris / 1e6).toFixed(2)}M tam giác (${(s.uniq / 1e6).toFixed(2)}M riêng)`, `${s.lights} đèn`, kb.join('/') + ' KB', 'mặt trời', s.sun?.map((x) => x.toFixed(2)).join(','));
    if (!flag('post') && (t === 'night' || only)) await run(`B[${JSON.stringify(n)}]&&Object.values(B[${JSON.stringify(n)}].gpu).forEach(x=>x.destroy());delete B[${JSON.stringify(n)}];0`);
  }
} catch (e) { console.error(String(e.message ?? e).slice(0, 3000)); code = 1; }
ws.send(JSON.stringify({ id: ++id, method: 'Browser.close' })); await sleep(800); p.kill(); srv.close(); await sleep(400);
try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* Edge còn giữ file tạm */ }
process.exit(code);
