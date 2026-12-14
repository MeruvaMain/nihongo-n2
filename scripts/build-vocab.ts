// Ghép từ vựng: data/curated/vocab-vi/*.csv (+ JMdict nếu đã chạy npm run fetch) → data/build/vocab-<level>.json
import { existsSync } from 'node:fs';
import type { Vocab } from '../app/src/lib/types';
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

export function buildVocab(): Vocab[] {
  const jm = loadJmdict();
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
        examples: r.exampleJa ? [{ ja: r.exampleJa, vi: r.exampleVi, source: r.exampleSource || 'curated' }] : [],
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
  return out;
}

const vocab = buildVocab();
const byLevel = Object.groupBy(vocab, (v) => v.jlpt.toLowerCase());
for (const [lvl, items] of Object.entries(byLevel)) writeJson(p(`data/build/vocab-${lvl}.json`), items);
console.log(`build-vocab: ${vocab.length} từ${vocab.some((v) => v.jmdictId) ? ' (đã khớp JMdict)' : ' (chưa có JMdict trong data/raw, bỏ qua bước khớp)'}`);
