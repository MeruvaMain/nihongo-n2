// Ghép Kanji: data/curated/kanji-vi/*.csv + liên kết từ vựng đã build → data/build/kanji-<level>.json
import type { Kanji, Vocab } from '../app/src/lib/types';
import { readFileSync } from 'node:fs';
import { basicKanji } from './basic-source';
import { DATA_LICENSE, levelFromId, listFiles, p, readCsv, readJson, splitList, writeJson } from './common';

const vocab: Vocab[] = listFiles(p('data/build'), '.json')
  .filter((f) => /vocab-n\d\.json$/.test(f))
  .flatMap((f) => readJson<Vocab[]>(f));

// Từ cơ bản N5–N4 (data/curated/vi/basic-vocab-*.txt) để Kanji nào cũng có từ ví dụ
const known = new Set(vocab.map((v) => v.word));
const basic = listFiles(p('data/curated/vi'), '.txt')
  .filter((f) => /basic-vocab-\d+\.txt$/.test(f))
  .flatMap((f) => readFileSync(f, 'utf8').split(/\r?\n/))
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [word, reading, meaningVi] = l.split('|');
    return { word, reading, meaningVi };
  })
  // bỏ cách viết cũ (代る) và mục chỉ là kana: không dùng làm từ ví dụ cho Kanji
  .filter((b) => b.meaningVi && !known.has(b.word) && !b.meaningVi.includes('cách viết khác'));

const out: Kanji[] = [];
for (const file of listFiles(p('data/curated/kanji-vi'), '.csv')) {
  for (const r of readCsv(file)) {
    const hex = r.char.codePointAt(0)!.toString(16).padStart(5, '0');
    out.push({
      id: r.id,
      char: r.char,
      on: splitList(r.on),
      kun: splitList(r.kun),
      hanViet: r.hanViet,
      strokes: Number(r.strokes),
      meaningVi: r.meaningVi,
      jlpt: levelFromId(r.id),
      strokeSvg: `kanjivg/${hex}.svg`,
      words: vocab.filter((v) => v.kanji.includes(r.char)).map((v) => v.id),
      basicWords: basic
        .filter((b, i, a) => b.word.includes(r.char) && a.findIndex((x) => x.word === b.word) === i)
        .slice(0, 4),
      week: Number(r.week),
      source: r.source || 'kanjidic2+curated',
      license: DATA_LICENSE,
      reviewed: r.reviewed === 'true'
    });
  }
}
out.push(...basicKanji(out, vocab));
const byLevel = Object.groupBy(out, (k) => k.jlpt.toLowerCase());
for (const [lvl, items] of Object.entries(byLevel)) writeJson(p(`data/build/kanji-${lvl}.json`), items);
console.log(`build-kanji: ${out.length} chữ`);
