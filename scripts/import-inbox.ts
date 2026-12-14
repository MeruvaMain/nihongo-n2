/**
 * Nhập dữ liệu soạn bằng ChatGPT/Gemini từ data/inbox vào data/curated.
 *
 * Đặt tên file trong inbox theo dạng <loại>-<cấp>[-ghi chú].<đuôi>:
 *   vocab-n2-tuan5.csv   kanji-n2.csv   grammar-n1.yaml
 * (grammar: một file YAML chứa MẢNG nhiều mẫu)
 *
 * Script sẽ: đánh lại id nối tiếp id lớn nhất hiện có, bỏ từ/Kanji/mẫu đã có,
 * ép reviewed=false, source=ai-draft, rồi chuyển file gốc sang data/inbox/done.
 * Sau đó chạy `npm run data` để kiểm tra.
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { dump } from 'js-yaml';
import { listFiles, p, readCsv, readYaml } from './common';

const INBOX = p('data/inbox');
const DONE = join(INBOX, 'done');
const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (cols: string[], rows: Record<string, unknown>[]) =>
  [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';

function nextNum(ids: string[], re: RegExp) {
  return Math.max(0, ...ids.map((id) => Number(id.match(re)?.[1] ?? 0))) + 1;
}
const isBulk = (f: string) => /[\\/]bulk-[^\\/]*$/.test(f);
/** Kho bulk (bulk-n*.csv): tra theo từ/chữ để điền bản dịch, rồi ghi lại đúng file. */
function loadBulk(dir: 'vocab-vi' | 'kanji-vi') {
  const files = listFiles(p(`data/curated/${dir}`), '.csv').filter(isBulk);
  const data = files.map((f) => ({ f, rows: readCsv(f) }));
  const index = new Map<string, Record<string, string>>();
  for (const { rows } of data)
    for (const r of rows) {
      if (dir === 'kanji-vi') index.set(r.char, r);
      else {
        index.set(`${r.word}|${r.reading}`, r);
        if (!index.has(r.word)) index.set(r.word, r);
      }
    }
  const save = () => {
    for (const { f, rows } of data) if (rows.length) writeFileSync(f, toCsv(Object.keys(rows[0]), rows));
  };
  return { index, save };
}

function parseName(file: string) {
  const m = basename(file).match(/^(vocab|kanji|grammar)-(n[123])\b/i);
  if (!m) return null;
  return { kind: m[1].toLowerCase() as 'vocab' | 'kanji' | 'grammar', lv: m[2].toLowerCase() };
}

const VOCAB_COLS = ['id', 'word', 'reading', 'pos', 'meaningVi', 'meaningEn', 'hanViet', 'exampleJa', 'exampleVi', 'topics', 'week', 'reviewed'];
const KANJI_COLS = ['id', 'char', 'on', 'kun', 'hanViet', 'strokes', 'meaningVi', 'week', 'reviewed'];

const files = [...listFiles(INBOX, '.csv'), ...listFiles(INBOX, '.yaml'), ...listFiles(INBOX, '.yml')];
if (!files.length) {
  console.log('import: data/inbox trống. Lưu kết quả ChatGPT vào đó (xem docs/chatgpt-prompts.md).');
  process.exit(0);
}
mkdirSync(DONE, { recursive: true });

for (const file of files) {
  try {
    importOne(file);
  } catch (e) {
    console.warn(`✗ ${basename(file)}: lỗi định dạng, chưa nhập. Gửi dòng lỗi này cho ChatGPT/Claude để sửa:
  ${String((e as Error).message).split("\n")[0]}`);
  }
}

function importOne(file: string) {
  const info = parseName(file);
  if (!info) {
    console.warn(`⚠ bỏ qua ${basename(file)}: tên phải bắt đầu bằng vocab-n3 / kanji-n2 / grammar-n1 …`);
    return;
  }
  const { kind, lv } = info;
  let added = 0;
  let skipped: string[] = [];

  let updated = 0;

  if (kind === 'vocab') {
    const curated = listFiles(p('data/curated/vocab-vi'), '.csv').filter((f) => !isBulk(f)).flatMap(readCsv);
    const bulk = loadBulk('vocab-vi');
    const seen = new Set(curated.map((r) => `${r.word}|${r.reading}`));
    let n = nextNum(curated.filter((r) => r.id.includes(`-${lv}-`)).map((r) => r.id), /-(\d+)$/);
    const out = [];
    for (const r of readCsv(file)) {
      if (!r.word || !r.reading || !r.meaningVi) continue;
      const key = `${r.word}|${r.reading}`;
      const b = bulk.index.get(key) ?? bulk.index.get(r.word);
      if (b && !seen.has(key)) {
        // từ đã có trong kho bulk → điền bản dịch tiếng Việt, ví dụ
        b.meaningVi = r.meaningVi;
        if (r.hanViet) b.hanViet = r.hanViet;
        if (r.exampleJa) { b.exampleJa = r.exampleJa; b.exampleVi = r.exampleVi ?? ''; }
        if (r.topics) b.topics = r.topics;
        b.source = 'tanos+ai';
        updated++;
        seen.add(key);
        continue;
      }
      if (seen.has(key)) { skipped.push(r.word); continue; }
      seen.add(key);
      out.push({ ...r, id: `v-${lv}-${String(n++).padStart(4, '0')}`, reviewed: 'false' });
    }
    if (out.length) writeFileSync(p(`data/curated/vocab-vi/ai-${lv}-${stamp}-${basename(file, '.csv')}.csv`), toCsv(VOCAB_COLS, out));
    if (updated) bulk.save();
    added = out.length;
  } else if (kind === 'kanji') {
    const curated = listFiles(p('data/curated/kanji-vi'), '.csv').filter((f) => !isBulk(f)).flatMap(readCsv);
    const bulk = loadBulk('kanji-vi');
    const seen = new Set(curated.map((r) => r.char));
    let n = nextNum(curated.filter((r) => r.id.includes(`-${lv}-`)).map((r) => r.id), /-(\d+)$/);
    const out = [];
    for (const r of readCsv(file)) {
      if (!r.char) continue;
      const b = bulk.index.get(r.char);
      if (b && !seen.has(r.char) && r.meaningVi) {
        b.meaningVi = r.meaningVi;
        b.source = 'kanjidic+ai';
        updated++;
        seen.add(r.char);
        continue;
      }
      if (seen.has(r.char)) { skipped.push(r.char); continue; }
      seen.add(r.char);
      out.push({ ...r, id: `k-${lv}-${String(n++).padStart(3, '0')}`, reviewed: 'false' });
    }
    if (out.length) writeFileSync(p(`data/curated/kanji-vi/ai-${lv}-${stamp}-${basename(file, '.csv')}.csv`), toCsv(KANJI_COLS, out));
    if (updated) bulk.save();
    added = out.length;
  } else {
    const dir = p('data/curated/grammar');
    const existing = listFiles(dir, '.yaml').map((f) => readYaml<{ id: string; pattern: string }>(f));
    const seen = new Set(existing.map((g) => g.pattern.replace(/[〜～\s]/g, '')));
    let n = nextNum(existing.filter((g) => g.id.includes(`-${lv}-`)).map((g) => g.id), /-(\d+)$/);
    const items = readYaml<Record<string, unknown>[]>(file);
    if (!Array.isArray(items)) { console.warn(`⚠ ${basename(file)}: phải là một MẢNG YAML (mỗi mẫu bắt đầu bằng "- ")`); return; }
    const idMap = new Map<string, string>();
    const fresh = items.filter((g) => {
      const key = String(g.pattern ?? '').replace(/[〜～\s]/g, '');
      if (!key || seen.has(key)) { skipped.push(String(g.pattern)); return false; }
      seen.add(key);
      idMap.set(String(g.id ?? key), `g-${lv}-${String(n++).padStart(3, '0')}`);
      return true;
    });
    for (const g of fresh) {
      const id = idMap.get(String(g.id ?? String(g.pattern).replace(/[〜～\s]/g, '')))!;
      // confusedWith: đổi id tạm sang id mới; id không tồn tại thì bỏ
      const known = new Set([...existing.map((e) => e.id), ...idMap.values()]);
      const cw = ((g.confusedWith as string[]) ?? []).map((c) => idMap.get(c) ?? c).filter((c) => known.has(c) && c !== id);
      const doc = {
        ...g, id, level: lv.toUpperCase(), source: 'ai-draft', reviewed: false,
        confusedWith: cw.length ? cw : [...known].filter((k) => k !== id).slice(-1),
      };
      writeFileSync(join(dir, `${id}.yaml`), dump(doc, { lineWidth: -1, flowLevel: 2 }));
    }
    added = fresh.length;
  }

  renameSync(file, join(DONE, `${stamp}-${basename(file)}`));
  console.log(`✓ ${basename(file)}: thêm ${added}${updated ? `, dịch ${updated} mục trong kho` : ''}${skipped.length ? `, bỏ ${skipped.length} mục đã có (${skipped.slice(0, 8).join('、')}${skipped.length > 8 ? '…' : ''})` : ''}`);
}
console.log('→ Giờ chạy: npm run data  (kiểm tra lỗi định dạng)');
if (!existsSync(p('data/inbox/.gitkeep'))) writeFileSync(p('data/inbox/.gitkeep'), '');
