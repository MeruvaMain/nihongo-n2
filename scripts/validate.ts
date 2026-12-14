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
  for (const r of ds.reading) {
    r.vocabIds?.forEach((id) => ref(`reading:${r.id}.vocabIds`, id));
    r.glossary?.forEach((gl) => ref(`reading:${r.id}.glossary`, gl.vocabId));
  }
  for (const q of ds.questions) {
    ref(`question:${q.id}.refId`, q.refId);
    if (q.options?.length !== 4) errors.push(`question:${q.id}: phải có đúng 4 lựa chọn`);
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length ?? 0))) errors.push(`question:${q.id}: phải có đúng 1 đáp án hợp lệ`);
    if (new Set(q.options ?? []).size !== (q.options?.length ?? 0)) errors.push(`question:${q.id}: có lựa chọn trùng nhau`);
    if (!q.explanationVi?.trim()) errors.push(`question:${q.id}: thiếu giải thích`);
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
  const drafts = [...ds.vocab, ...ds.kanji, ...ds.grammar, ...ds.reading, ...ds.questions].filter((x) => !x.reviewed).length;
  console.log(`validate: OK – ${summary}; ${drafts} mục chưa duyệt (reviewed: false)`);
}
