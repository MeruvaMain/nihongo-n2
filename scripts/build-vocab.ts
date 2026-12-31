// Ghép từ vựng: data/curated/vocab-vi/*.csv (+ JMdict nếu đã chạy npm run fetch) → data/build/vocab-<level>.json
import { existsSync, readFileSync } from 'node:fs';
import type { Vocab } from '../app/src/lib/types';
import { applyVocabFixes, guessTopics, plainExample } from './vocab-fixes';
import { basicVocab } from './basic-source';
import { DATA_LICENSE, KANJI_RE, levelFromId, listFiles, p, readCsv, readJson, splitList, writeJson } from './common';

type JmdictWord = { id: string; kanji: { text: string }[]; kana: { text: string }[]; sense: { gloss: { text: string }[] }[] };

function loadJmdict(): Map<string, JmdictWord> | null {
  const file = listFiles(p('data/raw'), '.json').find((f) => /jmdict-eng/.test(f));
  if (!file || !existsSync(file)) return null;
  const json = readJson<{ words: JmdictWord[] }>(file);
  const map = new Map<string, JmdictWord>();
  for (const w of json.words) for (const k of w.kanji.length ? w.kanji : w.kana) for (const r of w.kana) map.set(`${k.text}|${r.text}`, w);
  return map;
}

/** Câu ví dụ bổ sung: data/curated/examples/*.txt, mỗi dòng id|câu tiếng Nhật|nghĩa tiếng Việt. */
function loadExamples(): Map<string, { ja: string; vi: string }> {
  const m = new Map<string, { ja: string; vi: string }>();
  for (const file of listFiles(p('data/curated/examples'), '.txt'))
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (!line || line.startsWith('#')) continue;
      const [id, ja, vi] = line.split('|');
      if (id && ja && vi) m.set(id.trim(), { ja: ja.trim(), vi: vi.trim() });
    }
  return m;
}

export function buildVocab(): Vocab[] {
  const jm = loadJmdict();
  const extra = loadExamples();
  const out: Vocab[] = [];
  for (const file of listFiles(p('data/curated/vocab-vi'), '.csv')) {
    for (const r of readCsv(file)) {
      const v: Vocab = {
        id: r.id,
        word: r.word,
        reading: r.reading,
        jlpt: levelFromId(r.id),
        pos: splitList(r.pos),
        // kho bulk chưa dịch: tạm hiện nghĩa tiếng Anh
        meaningVi: splitList(r.meaningVi).length ? splitList(r.meaningVi) : splitList(r.meaningEn).slice(0, 3),
        meaningEn: splitList(r.meaningEn),
        hanViet: r.hanViet || undefined,
        kanji: [...new Set(r.word.match(KANJI_RE) ?? [])],
        examples: r.exampleJa
          ? [{ ja: plainExample(r.exampleJa), vi: r.exampleVi, source: r.exampleSource || 'curated' }]
          : extra.has(r.id)
            ? [{ ...extra.get(r.id)!, source: 'curated' }]
            : [],
        topics: splitList(r.topics),
        week: Number(r.week),
        source: r.source || 'curated',
        license: DATA_LICENSE,
        reviewed: r.reviewed === 'true'
      };
      const hit = jm?.get(`${v.word}|${v.reading}`);
      if (hit) {
        v.jmdictId = hit.id;
        if (!v.meaningEn.length) v.meaningEn = hit.sense[0]?.gloss.map((g) => g.text) ?? [];
        if (v.source === 'curated') v.source = 'jmdict+curated';
      }
      out.push(v);
    }
  }
  const fixed = applyVocabFixes(out);
  for (const v of fixed) if (!v.topics.length && v.jlpt !== 'N1') v.topics = guessTopics(v);
  // giáo trình N5–N4 (data/curated/basic): chỉ thêm từ chưa có trong các gói cũ
  return [...fixed, ...basicVocab(fixed, guessTopics)];
}

const vocab = buildVocab();
const byLevel = Object.groupBy(vocab, (v) => v.jlpt.toLowerCase());
for (const [lvl, items] of Object.entries(byLevel)) writeJson(p(`data/build/vocab-${lvl}.json`), items);
console.log(`build-vocab: ${vocab.length} từ${vocab.some((v) => v.jmdictId) ? ' (đã khớp JMdict)' : ' (chưa có JMdict trong data/raw, bỏ qua bước khớp)'}`);
