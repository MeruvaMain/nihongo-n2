/**
 * Tạo kho từ vựng + Kanji N3–N1 từ nguồn mở đã tải vào data/raw (npm run fetch:bulk):
 *   - data/raw/tanos/n1..n5.csv      danh sách từ JLPT của tanos.co.uk (Jonathan Waller, CC BY)
 *   - data/raw/kanji-data.json        davidluzgouveia/kanji-data (MIT; gốc KANJIDIC, CC BY-SA)
 *   - data/raw/jmdict-eng-common-*.json  JMdict (CC BY-SA) – lấy từ loại + đánh dấu từ thông dụng
 *   - data/curated/hanviet.txt        bảng âm Hán Việt tự soạn
 * Kết quả: data/curated/vocab-vi/bulk-n*.csv, data/curated/kanji-vi/bulk-n*.csv (cùng định dạng file tự soạn,
 * meaningVi lấy từ data/curated/vi/*.txt; mục chưa dịch để trống → app hiện nghĩa tiếng Anh).
 * Không ghi đè file bulk đã có (để giữ phần đã dịch/sửa) trừ khi chạy với --force.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { KANJI_RE, listFiles, p, readCsv, readJson, readText } from './common';

const force = process.argv.includes('--force');

// ---------- Nghĩa tiếng Việt đã dịch (data/curated/vi/*.txt, dạng "từ|nghĩa") ----------
const VI_VOCAB = new Map<string, string>();
const VI_KANJI = new Map<string, string>();
for (const f of listFiles(p('data/curated/vi'), '.txt')) {
  const target = /kanji/.test(f) ? VI_KANJI : VI_VOCAB;
  for (const line of readText(f).split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('|');
    if (i > 0) target.set(t.slice(0, i), t.slice(i + 1).trim());
  }
}

// Tuần phân bổ theo lộ trình 51 tuần (N2 thi 04/07/2027, N1 thi 05/12/2027)
const VOCAB_WEEKS = { n3: [1, 12], n2: [5, 25], n1: [30, 49] } as const;
const KANJI_WEEKS = { n3: [1, 8], n2: [5, 20], n1: [30, 46] } as const;

// ---------- Hán Việt ----------
export function loadHanViet() {
  const m = new Map<string, string>();
  const tokens = readText(p('data/curated/hanviet.txt'))
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean);
  for (const t of tokens) {
    const c = [...t][0];
    const r = t.slice(c.length);
    if (r && r !== '-') m.set(c, r);
  }
  return m;
}
const HV = loadHanViet();
const wordHanViet = (word: string) => {
  const ks = word.match(KANJI_RE) ?? [];
  if (!ks.length) return '';
  const parts = ks.filter((k) => k !== '々').map((k) => HV.get(k));
  return parts.every(Boolean) ? parts.join(' ') : '';
};

// ---------- JMdict (từ loại, từ thông dụng) ----------
type JmWord = { kanji: { text: string; common: boolean }[]; kana: { text: string; common: boolean }[]; sense: { partOfSpeech: string[] }[] };
const jmFile = listFiles(p('data/raw'), '.json').find((f) => /jmdict-eng/.test(f));
const jm = new Map<string, JmWord>();
if (jmFile) {
  for (const w of readJson<{ words: JmWord[] }>(jmFile).words)
    for (const k of w.kanji.length ? w.kanji : w.kana) for (const r of w.kana) if (!jm.has(`${k.text}|${r.text}`)) jm.set(`${k.text}|${r.text}`, w);
} else console.warn('⚠ chưa có JMdict trong data/raw (chạy npm run fetch) – bỏ qua từ loại');

// ---------- helpers ----------
const clean = (s: string) =>
  s
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[〜～~]/g, '')
    .split(/[,、;；/／・]/)[0]
    .replace(/\s+/g, '')
    .trim();
const KANA_RE = /^[぀-ヿー]+$/;
const hira2kata = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (cols: string[], rows: Record<string, unknown>[]) =>
  [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
const spread = (i: number, n: number, [a, b]: readonly [number, number]) => a + Math.floor((i * (b - a + 1)) / n);

function writeIfNew(file: string, content: string, label: string) {
  if (existsSync(file) && !force) {
    console.log(`= giữ nguyên ${label} (đã có; dùng --force để tạo lại)`);
    return;
  }
  writeFileSync(file, content, 'utf8');
  console.log(`✓ ${label}`);
}

// ---------- Từ vựng ----------
const VOCAB_COLS = ['id', 'word', 'reading', 'pos', 'meaningVi', 'meaningEn', 'hanViet', 'exampleJa', 'exampleVi', 'topics', 'week', 'reviewed', 'source'];
const tanos = (lv: number) => readCsv(p(`data/raw/tanos/n${lv}.csv`));
const curatedVocab = listFiles(p('data/curated/vocab-vi'), '.csv')
  .filter((f) => !/[\\/]bulk-/.test(f))
  .flatMap(readCsv);
const seen = new Set<string>(curatedVocab.flatMap((r) => [`${r.word}|${r.reading}`, r.word]));
for (const lv of [5, 4]) for (const r of tanos(lv)) seen.add(`${clean(r.expression)}|${clean(r.reading)}`), seen.add(clean(r.expression));

for (const lv of [3, 2, 1]) {
  const key = `n${lv}` as 'n3' | 'n2' | 'n1';
  const rows: Record<string, unknown>[] = [];
  for (const r of tanos(lv)) {
    let word = clean(r.expression);
    const reading = clean(r.reading);
    if (!word || !KANA_RE.test(reading)) continue;
    if (!word.match(KANJI_RE) && !KANA_RE.test(word)) word = reading;
    const k = `${word}|${reading}`;
    if (seen.has(k) || seen.has(word)) continue;
    seen.add(k);
    seen.add(word);
    const hit = jm.get(k);
    const pos = hit?.sense[0]?.partOfSpeech.slice(0, 3) ?? [];
    const common = hit ? [...hit.kanji, ...hit.kana].some((x) => x.common) : false;
    rows.push({
      word,
      reading,
      pos: pos.length ? pos.join(';') : 'other',
      meaningVi: VI_VOCAB.get(word) ?? '',
      meaningEn: r.meaning.replace(/\s*,\s*/g, '; ').replace(/"/g, ''),
      hanViet: wordHanViet(word),
      exampleJa: '',
      exampleVi: '',
      topics: '',
      reviewed: 'false',
      source: VI_VOCAB.has(word) ? 'tanos+vi' : 'tanos',
      _common: common ? 0 : 1
    });
  }
  rows.sort((a, b) => (a._common as number) - (b._common as number));
  rows.forEach((r, i) => {
    r.id = `v-${key}-${String(5001 + i).padStart(4, '0')}`;
    r.week = spread(i, rows.length, VOCAB_WEEKS[key]);
  });
  writeIfNew(p(`data/curated/vocab-vi/bulk-${key}.csv`), toCsv(VOCAB_COLS, rows), `từ vựng ${key.toUpperCase()}: ${rows.length} từ`);
}

// ---------- Kanji ----------
type KD = { strokes: number; grade: number | null; freq: number | null; jlpt_new: number | null; meanings: string[]; readings_on: string[]; readings_kun: string[] };
const KANJI_COLS = ['id', 'char', 'on', 'kun', 'hanViet', 'strokes', 'meaningVi', 'week', 'reviewed', 'source'];
const kd = readJson<Record<string, KD>>(p('data/raw/kanji-data.json'));
const haveChars = new Set(
  listFiles(p('data/curated/kanji-vi'), '.csv')
    .filter((f) => !/[\\/]bulk-/.test(f))
    .flatMap(readCsv)
    .map((r) => r.char)
);
for (const lv of [3, 2, 1]) {
  const key = `n${lv}` as 'n3' | 'n2' | 'n1';
  const list = Object.entries(kd)
    .filter(([c, v]) => v.jlpt_new === lv && v.grade && v.grade <= 8 && !haveChars.has(c))
    .sort((a, b) => (a[1].freq ?? 9999) - (b[1].freq ?? 9999));
  const rows = list.map(([c, v], i) => ({
    id: `k-${key}-${String(1001 + i)}`,
    char: c,
    on: v.readings_on.map(hira2kata).slice(0, 3).join(';'),
    kun: v.readings_kun
      .map((x) => x.replace(/^-|-$/g, ''))
      .map((x) => (x.includes('.') ? x.replace('.', '(') + ')' : x))
      .filter((x, j, a) => a.indexOf(x) === j)
      .slice(0, 4)
      .join(';'),
    hanViet: HV.get(c) ?? '(quốc tự)',
    strokes: v.strokes,
    meaningVi: VI_KANJI.get(c) ?? v.meanings.slice(0, 4).join('; '),
    week: spread(i, list.length, KANJI_WEEKS[key]),
    reviewed: 'false',
    source: VI_KANJI.has(c) ? 'kanjidic+vi' : 'kanjidic-en'
  }));
  writeIfNew(p(`data/curated/kanji-vi/bulk-${key}.csv`), toCsv(KANJI_COLS, rows), `Kanji ${key.toUpperCase()}: ${rows.length} chữ`);
}
