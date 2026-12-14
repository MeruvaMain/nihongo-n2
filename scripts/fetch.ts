// Tải nguồn mở vào data/raw/ (không commit) và hình nét KanjiVG vào app/public/kanjivg/.
//   npm run fetch                 → JMdict + KANJIDIC2 (jmdict-simplified) + KanjiVG
//   npm run fetch -- --kanjivg    → chỉ KanjiVG (dùng khi deploy)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { listFiles, p, readCsv, readJson, writeJson } from './common';

const onlyKanjivg = process.argv.includes('--kanjivg');
const lockFile = p('data/sources.lock.json');
const lock: Record<string, unknown> = existsSync(lockFile) ? readJson(lockFile) : {};
const today = new Date().toISOString().slice(0, 10);

async function download(url: string, dest: string) {
  const res = await fetch(url, { headers: { 'User-Agent': 'nihongo-n2-data-script' } });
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

async function fetchKanjivg() {
  const dir = p('app/public/kanjivg');
  mkdirSync(dir, { recursive: true });
  const chars = listFiles(p('data/curated/kanji-vi'), '.csv').flatMap((f) => readCsv(f).map((r) => r.char));
  let n = 0;
  for (const c of chars) {
    const hex = c.codePointAt(0)!.toString(16).padStart(5, '0');
    const dest = join(dir, `${hex}.svg`);
    if (existsSync(dest)) continue;
    await download(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex}.svg`, dest);
    n++;
  }
  console.log(`KanjiVG: tải mới ${n}/${chars.length} hình nét`);
  lock['kanjivg'] = { version: 'master', downloadedAt: today, license: 'CC BY-SA 3.0', url: 'https://github.com/KanjiVG/kanjivg' };
}

if (!onlyKanjivg) await fetchJmdictSimplified();
await fetchKanjivg();
writeJson(lockFile, lock);
