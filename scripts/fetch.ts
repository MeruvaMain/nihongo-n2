// Tải nguồn mở vào data/raw/ (không commit) và hình nét KanjiVG vào app/public/kanjivg/.
//   npm run fetch                 → JMdict + KANJIDIC2 (jmdict-simplified) + KanjiVG
//   npm run fetch -- --kanjivg    → chỉ KanjiVG (dùng khi deploy)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readUnits } from './basic-source';
import { listFiles, p, readCsv, readJson, writeJson } from './common';

const onlyKanjivg = process.argv.includes('--kanjivg');
const lockFile = p('data/sources.lock.json');
const lock: Record<string, unknown> = existsSync(lockFile) ? readJson(lockFile) : {};
const today = new Date().toISOString().slice(0, 10);

async function download(url: string, dest: string) {
  const res = await fetch(url, { headers: { 'User-Agent': 'data-script' } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

function unzip(file: string, dir: string) {
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -Force -LiteralPath '${file}' -DestinationPath '${dir}'`]);
  else execFileSync('unzip', ['-o', file, '-d', dir]);
}

async function fetchJmdictSimplified() {
  mkdirSync(p('data/raw'), { recursive: true });
  const rel = (await (await fetch('https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest')).json()) as {
    tag_name: string;
    assets: { name: string; browser_download_url: string }[];
  };
  const wanted = [/^jmdict-eng-common-.*\.json\.zip$/, /^kanjidic2-en-.*\.json\.zip$/];
  for (const re of wanted) {
    const asset = rel.assets.find((a) => re.test(a.name));
    if (!asset) throw new Error(`Không tìm thấy file ${re} trong bản ${rel.tag_name}`);
    const zip = join(p('data/raw'), asset.name);
    console.log(`Tải ${asset.name}…`);
    await download(asset.browser_download_url, zip);
    unzip(zip, p('data/raw'));
  }
  lock['jmdict-simplified'] = { version: rel.tag_name, downloadedAt: today, license: 'CC BY-SA 4.0', url: 'https://github.com/scriptin/jmdict-simplified' };
}

/** Chỉ nhận đúng file nét chữ: có nét, không kèm mã chạy hay link ra ngoài. */
function isStrokeSvg(text: string, hex: string) {
  const body = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[\s\S]*?\]>/, '');
  return body.includes(`kvg:StrokePaths_${hex}`) && /<path [^>]*\bd="M/.test(body) && !/<script|<foreignObject|<image|\son\w+=|href=|javascript:/i.test(body);
}

async function fetchKanjivg() {
  const dir = p('app/public/kanjivg');
  mkdirSync(dir, { recursive: true });
  const chars = [...new Set([...listFiles(p('data/curated/kanji-vi'), '.csv').flatMap((f) => readCsv(f).map((r) => r.char)), ...readUnits().flatMap((u) => u.kanji)])];
  const todo = chars.map((c) => c.codePointAt(0)!.toString(16).padStart(5, '0')).filter((hex) => !existsSync(join(dir, `${hex}.svg`)));
  const queue = [...todo];
  const failed: string[] = [];
  const worker = async () => {
    for (let hex = queue.shift(); hex; hex = queue.shift()) {
      const res = await fetch(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex}.svg`, { headers: { 'User-Agent': 'data-script' } });
      const text = res.ok ? await res.text() : '';
      if (isStrokeSvg(text, hex)) writeFileSync(join(dir, `${hex}.svg`), text);
      else failed.push(`${String.fromCodePoint(parseInt(hex, 16))} (${hex}, HTTP ${res.status})`);
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  console.log(`KanjiVG: tải mới ${todo.length - failed.length}/${chars.length} hình nét`);
  if (failed.length) throw new Error(`Không nhận: ${failed.join(', ')}`);
  lock['kanjivg'] = { version: 'master', downloadedAt: today, license: 'CC BY-SA 3.0', url: 'https://github.com/KanjiVG/kanjivg' };
}

if (!onlyKanjivg) await fetchJmdictSimplified();
await fetchKanjivg();
writeJson(lockFile, lock);
