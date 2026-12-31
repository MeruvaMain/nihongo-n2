// Ngữ pháp (YAML), bài đọc (Markdown), câu hỏi (YAML), lộ trình → JSON; sinh manifest; chép sang app/public/data.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { load } from 'js-yaml';
import type { Curriculum, Grammar, Kanji, Level, Manifest, Question, Reading, Vocab } from '../app/src/lib/types';
import { basicContent } from './basic-source';
import { levelFromId, listFiles, p, readJson, readText, readYaml, stripFurigana, writeJson } from './common';

const grammar = listFiles(p('data/curated/grammar'), '.yaml').map((f) => readYaml<Grammar>(f));
for (const g of grammar) g.examples = g.examples.map((e) => ({ ...e, source: e.source ?? 'curated' }));

const reading: Reading[] = listFiles(p('data/curated/reading'), '.md').map((f) => {
  const m = readText(f).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error(`${f}: thiếu phần đầu --- ... ---`);
  const meta = load(m[1]) as Omit<Reading, 'body' | 'charCount'>;
  const body = m[2].trim();
  return { ...meta, glossary: meta.glossary ?? [], charCount: stripFurigana(body).replace(/\s/g, '').length, body };
});

// Lời thoại bài nghe để chữ trơn (cách đọc xem qua popup kanji), cho đồng nhất giữa các bài.
const questions = listFiles(p('data/curated/questions'), '.yaml')
  .flatMap((f) => readYaml<Question[]>(f))
  .map((q) => (q.script && q.format.startsWith('listen') ? { ...q, script: stripFurigana(q.script) } : q));
const curriculum = readYaml<Curriculum>(p('curriculum/plan.yaml'));

const levels = ['n5', 'n4', 'n3', 'n2', 'n1'];
// Giáo trình N5–N4: ngữ pháp, bài đọc, câu hỏi và danh sách 50 bài (từ và Kanji đã ghép ở build-vocab, build-kanji)
const basic = basicContent(
  levels.flatMap((l) => safeRead(`vocab-${l}.json`) as Vocab[]),
  levels.flatMap((l) => safeRead(`kanji-${l}.json`) as Kanji[])
);
grammar.push(...basic.grammar);
reading.push(...basic.reading);
questions.push(...basic.questions);
curriculum.basic = basic.units;
const manifest: Manifest = { dataVersion: '', builtAt: new Date().toISOString(), curriculum: 'curriculum.json', packs: {} };
const hash = createHash('sha256');
writeJson(p('data/build/curriculum.json'), curriculum);
hash.update(JSON.stringify(curriculum));

for (const lvl of levels) {
  const L = lvl.toUpperCase() as Level;
  const files = {
    vocab: `vocab-${lvl}.json`,
    kanji: `kanji-${lvl}.json`,
    grammar: `grammar-${lvl}.json`,
    reading: `reading-${lvl}.json`,
    questions: `questions-${lvl}.json`
  };
  const parts = {
    vocab: safeRead(files.vocab),
    kanji: safeRead(files.kanji),
    grammar: grammar.filter((g) => g.level === L),
    reading: reading.filter((r) => r.level === L),
    questions: questions.filter((q) => levelOfQuestion(q) === L)
  };
  const total = Object.values(parts).reduce((n, a) => n + a.length, 0);
  if (!total) continue;
  for (const [k, items] of Object.entries(parts)) {
    writeJson(p('data/build', files[k as keyof typeof files]), items);
    hash.update(JSON.stringify(items));
  }
  manifest.packs[lvl] = { level: L, files, counts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])) };
}

function safeRead(file: string): unknown[] {
  try { return readJson<unknown[]>(p('data/build', file)); } catch { return []; }
}
/** Cấp của câu hỏi: id có -n2-/-n3-, rồi đề thi thử (set mock-n2-…, id q-m2…), rồi mục được hỏi; mặc định N3. */
function levelOfQuestion(q: Question): Level {
  const fromId = q.id.match(/-(n\d)-/)?.[1];
  if (fromId) return fromId.toUpperCase() as Level;
  const mock = q.set?.match(/^mock-(n\d)/)?.[1] ?? q.id.match(/^q-m(\d)/)?.[1]?.replace(/^/, 'n');
  if (mock) return mock.toUpperCase() as Level;
  if (q.refId) return levelFromId(q.refId);
  return 'N3';
}

const d = new Date();
manifest.dataVersion = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}-${hash.digest('hex').slice(0, 8)}`;
writeJson(p('data/build/manifest.json'), manifest);

// Chép gói dữ liệu cho app (thư mục này không commit)
rmSync(p('app/public/data'), { recursive: true, force: true });
mkdirSync(p('app/public/data'), { recursive: true });
cpSync(p('data/build'), p('app/public/data'), { recursive: true });
console.log(`build-content: ${grammar.length} ngữ pháp, ${reading.length} bài đọc, ${questions.length} câu hỏi → manifest ${manifest.dataVersion}`);
