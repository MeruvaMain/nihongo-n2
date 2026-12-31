// Kiểm tra dữ liệu đã build theo JSON Schema + quy tắc chéo. Thoát mã 1 nếu có lỗi (CI chặn merge).
import Ajv, { type ValidateFunction } from 'ajv';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Curriculum, Grammar, Kanji, Manifest, Question, Reading, Vocab } from '../app/src/lib/types';
import { listFiles, p, readJson } from './common';

export interface DataSet {
  vocab: Vocab[];
  kanji: Kanji[];
  grammar: Grammar[];
  reading: Reading[];
  questions: Question[];
  curriculum?: Curriculum;
}

function makeValidators() {
  const ajv = new Ajv({ allErrors: true });
  for (const f of listFiles(p('data/schema'), '.json')) ajv.addSchema(readJson(f) as object);
  const get = (id: string) => ajv.getSchema(id) as ValidateFunction;
  return {
    vocab: get('vocab.schema.json'),
    kanji: get('kanji.schema.json'),
    grammar: get('grammar.schema.json'),
    reading: get('reading.schema.json'),
    questions: get('question.schema.json'),
    curriculum: get('curriculum.schema.json')
  };
}

const strip = (t: string) => t.replace(/\[[^\]]*\]/g, '').replace(/<\/?u>/g, '');
/** Furigana phải đứng ngay sau Kanji và là kana: 前向[まえむ]き, không phải 前向き[まえむき] (app sẽ hiện nguyên dấu ngoặc). */
export function furiganaErrors(t: string | undefined): string[] {
  if (!t) return [];
  const out: string[] = [];
  if ((t.match(/\[/g) ?? []).length !== (t.match(/\]/g) ?? []).length) out.push('ngoặc [] không cân');
  for (const m of t.matchAll(/(.)\[([^\]]*)\]/g)) {
    if (!/[\u3400-\u9fff々〆ヶ]/.test(m[1])) out.push(`furigana "[${m[2]}]" không đứng sau Kanji (…${t.slice(Math.max(0, m.index! - 6), m.index! + m[0].length)})`);
    else if (!/^[\u3040-\u30ffー・]+$/.test(m[2])) out.push(`furigana "${m[2]}" không phải kana`);
  }
  return out;
}

/** Cảnh báo chất lượng (không chặn build): đáp án đúng dài hơn hẳn, bài đọc ngắn hơn đề thật. */
export const READING_LEN: Record<string, Record<string, [number, number]>> = {
  N5: { short: [60, 260] },
  N4: { short: [100, 300] },
  N3: { short: [150, 260], medium: [300, 480], long: [500, 750], info: [400, 750] },
  N2: { short: [180, 320], medium: [400, 650], long: [800, 1150], integrated: [500, 750], thematic: [800, 1150], info: [600, 950] },
  N1: { short: [180, 320], medium: [450, 700], long: [900, 1300], integrated: [500, 800], thematic: [900, 1300], info: [500, 950] }
};
export function qualityWarnings(ds: DataSet): string[] {
  const w: string[] = [];
  for (const q of ds.questions) {
    const o = q.options.map(strip);
    const others = o.filter((_, i) => i !== q.answer).map((x) => x.length);
    if (o[q.answer].length >= 12 && o[q.answer].length > 1.6 * Math.max(...others)) w.push(`question:${q.id}: đáp án đúng dài hơn hẳn các lựa chọn khác (dễ đoán)`);
  }
  const gp = new Set(ds.questions.filter((q) => q.format === 'grammar-passage').map((q) => q.refId));
  for (const r of ds.reading) {
    const std = READING_LEN[r.level]?.[r.type];
    const n = strip(r.body).replace(/\s/g, '').length;
    if (std && !gp.has(r.id) && (n < std[0] || n > std[1])) w.push(`reading:${r.id}: ${n} chữ, chuẩn ${r.level} "${r.type}" khoảng ${std[0]}–${std[1]}`);
  }
  return w;
}

export function validateData(ds: DataSet): string[] {
  const errors: string[] = [];
  const v = makeValidators();
  const ids = new Map<string, string>();

  for (const kind of ['vocab', 'kanji', 'grammar', 'reading', 'questions'] as const) {
    for (const item of ds[kind] as unknown as { id?: string; source?: string }[]) {
      const label = `${kind}:${item.id ?? '(không có id)'}`;
      if (!v[kind](item)) for (const e of v[kind].errors ?? []) errors.push(`${label} ${e.instancePath || '/'} ${e.message}${e.params && 'missingProperty' in e.params ? ` (${e.params.missingProperty})` : ''}`);
      if (item.id) {
        if (ids.has(item.id)) errors.push(`${label}: id bị trùng với ${ids.get(item.id)}`);
        ids.set(item.id, kind);
      }
      if (!item.source) errors.push(`${label}: thiếu source`);
    }
  }

  const exists = (id: string) => ids.has(id);
  const ref = (owner: string, id: string | undefined) => {
    if (id && !exists(id)) errors.push(`${owner}: tham chiếu tới id không tồn tại "${id}"`);
  };
  for (const g of ds.grammar) {
    g.confusedWith?.forEach((id) => ref(`grammar:${g.id}.confusedWith`, id));
    if ((g.examples?.length ?? 0) < 3) errors.push(`grammar:${g.id}: cần ít nhất 3 ví dụ`);
  }
  for (const k of ds.kanji) k.words?.forEach((id) => ref(`kanji:${k.id}.words`, id));
  const asked = new Set(ds.questions.map((q) => q.refId));
  for (const r of ds.reading) {
    r.vocabIds?.forEach((id) => ref(`reading:${r.id}.vocabIds`, id));
    r.glossary?.forEach((gl) => ref(`reading:${r.id}.glossary`, gl.vocabId));
    for (const e of furiganaErrors(r.body)) errors.push(`reading:${r.id}: ${e}`);
    const body = strip(r.body);
    for (const gl of r.glossary ?? []) {
      const w = gl.word.replace(/[〜～]/g, '');
      const stem = w.replace(/[ぁ-ん]+$/, '') || w;
      if (!body.includes(stem)) errors.push(`reading:${r.id}: từ chú giải "${gl.word}" không có trong bài`);
    }
    if (r.level !== 'N1' && !asked.has(r.id)) errors.push(`reading:${r.id}: bài đọc chưa có câu hỏi`);
  }
  for (const it of [...ds.grammar, ...ds.vocab]) for (const ex of it.examples ?? []) for (const e of furiganaErrors(ex.ja)) errors.push(`${it.id}: ví dụ – ${e}`);
  for (const q of ds.questions) {
    ref(`question:${q.id}.refId`, q.refId);
    if (q.options?.length !== 4) errors.push(`question:${q.id}: phải có đúng 4 lựa chọn`);
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length ?? 0))) errors.push(`question:${q.id}: phải có đúng 1 đáp án hợp lệ`);
    if (new Set(q.options ?? []).size !== (q.options?.length ?? 0)) errors.push(`question:${q.id}: có lựa chọn trùng nhau`);
    if (!q.explanationVi?.trim()) errors.push(`question:${q.id}: thiếu giải thích`);
    if (new Set((q.options ?? []).map((o) => strip(o).trim())).size !== (q.options?.length ?? 0)) errors.push(`question:${q.id}: có lựa chọn trùng nhau (sau khi bỏ furigana)`);
    for (const e of [q.stem, q.script, ...(q.options ?? [])].flatMap(furiganaErrors)) errors.push(`question:${q.id}: ${e}`);
    if (q.format === 'paraphrase' && !q.stem.includes('<u>')) errors.push(`question:${q.id}: câu đồng nghĩa phải gạch chân từ được hỏi (<u>…</u>)`);
    const target = q.stem.match(/｛([^｝]*)｝/)?.[1];
    if (q.format === 'kanji-reading' && target?.includes('[')) errors.push(`question:${q.id}: từ được hỏi cách đọc không được có furigana`);
  }
  if (ds.curriculum) {
    if (!v.curriculum(ds.curriculum)) for (const e of v.curriculum.errors ?? []) errors.push(`curriculum ${e.instancePath} ${e.message}`);
    for (const w of ds.curriculum.weeks ?? [])
      for (const [kind, list] of Object.entries(w.content ?? {})) for (const id of list) ref(`curriculum:tuần ${w.week}.${kind}`, id);
  }
  return errors;
}

export function loadBuilt(): DataSet {
  const manifest = readJson<Manifest>(p('data/build/manifest.json'));
  const ds: DataSet = { vocab: [], kanji: [], grammar: [], reading: [], questions: [] };
  for (const pack of Object.values(manifest.packs)) {
    ds.vocab.push(...readJson<Vocab[]>(p('data/build', pack.files.vocab)));
    ds.kanji.push(...readJson<Kanji[]>(p('data/build', pack.files.kanji)));
    ds.grammar.push(...readJson<Grammar[]>(p('data/build', pack.files.grammar)));
    ds.reading.push(...readJson<Reading[]>(p('data/build', pack.files.reading)));
    ds.questions.push(...readJson<Question[]>(p('data/build', pack.files.questions)));
  }
  ds.curriculum = readJson<Curriculum>(p('data/build/curriculum.json'));
  return ds;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!existsSync(p('data/build/manifest.json'))) {
    console.error('validate: chưa có data/build/manifest.json, hãy chạy npm run data');
    process.exit(1);
  }
  const ds = loadBuilt();
  const errors = validateData(ds);
  const summary = `${ds.vocab.length} từ, ${ds.kanji.length} Kanji, ${ds.grammar.length} ngữ pháp, ${ds.reading.length} bài đọc, ${ds.questions.length} câu hỏi`;
  if (errors.length) {
    console.error(`validate: ${errors.length} lỗi (${summary})`);
    for (const e of errors) console.error('  ✗ ' + e);
    process.exit(1);
  }
  const warns = qualityWarnings(ds);
  if (warns.length) {
    console.warn(`validate: ${warns.length} cảnh báo chất lượng`);
    for (const x of warns.slice(0, 60)) console.warn('  ! ' + x);
  }
  const drafts = [...ds.vocab, ...ds.kanji, ...ds.grammar, ...ds.reading, ...ds.questions].filter((x) => !x.reviewed).length;
  console.log(`validate: OK – ${summary}; ${drafts} mục chưa duyệt (reviewed: false)`);
}
