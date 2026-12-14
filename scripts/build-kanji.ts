// Ghép Kanji: data/curated/kanji-vi/*.csv + liên kết từ vựng đã build → data/build/kanji-<level>.json
import type { Kanji, Vocab } from '../app/src/lib/types';
import { DATA_LICENSE, levelFromId, listFiles, p, readCsv, readJson, splitList, writeJson } from './common';

const vocab: Vocab[] = listFiles(p('data/build'), '.json')
  .filter((f) => /vocab-n\d\.json$/.test(f))
  .flatMap((f) => readJson<Vocab[]>(f));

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
      week: Number(r.week),
      source: r.source || 'kanjidic2+curated',
      license: DATA_LICENSE,
      reviewed: r.reviewed === 'true'
    });
  }
}
const byLevel = Object.groupBy(out, (k) => k.jlpt.toLowerCase());
for (const [lvl, items] of Object.entries(byLevel)) writeJson(p(`data/build/kanji-${lvl}.json`), items);
console.log(`build-kanji: ${out.length} chữ`);
