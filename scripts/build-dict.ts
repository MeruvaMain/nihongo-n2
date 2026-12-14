// Từ điển tra nhanh cho popup Kanji: các từ/chữ cơ bản (N5–N4, từ thông dụng JMdict) chưa có trong gói N3–N1.
// → data/build/dict-lite.json  : [từ, cách đọc, nghĩa, 1 nếu nghĩa tiếng Việt][]
// → data/build/kanji-lite.json : { chữ: [Hán Việt, On, Kun, nghĩa, 1 nếu nghĩa tiếng Việt] }
// Nghĩa tiếng Việt tự soạn: data/curated/vi/basic-vocab-*.txt (từ|đọc|nghĩa), basic-kanji.txt (chữ|nghĩa).
import type { Kanji, Vocab } from '../app/src/lib/types';
import { writeFileSync } from 'node:fs';
import { listFiles, p, readJson, readText } from './common';
const writeJson = (f: string, d: unknown) => writeFileSync(f, JSON.stringify(d), 'utf8');

const vocab: Vocab[] = listFiles(p('data/build'), '.json')
  .filter((f) => /vocab-n\d\.json$/.test(f))
  .flatMap((f) => readJson<Vocab[]>(f));
const kanji: Kanji[] = listFiles(p('data/build'), '.json')
  .filter((f) => /kanji-n\d\.json$/.test(f))
  .flatMap((f) => readJson<Kanji[]>(f));

const KANJI = /[㐀-鿿々〆ヶ]/;
const have = new Set(vocab.map((v) => v.word + '|' + v.reading));

interface JmWord {
  kanji: { common: boolean; text: string }[];
  kana: { common: boolean; text: string; appliesToKanji: string[] }[];
  sense: { gloss: { text: string }[]; misc: string[] }[];
}
const jm = readJson<{ words: JmWord[] }>(p('data/raw/jmdict-eng-common-3.6.2.json')).words;
const viLines = (prefix: string) =>
  listFiles(p('data/curated/vi'), '.txt')
    .filter((f) => f.replace(/\\/g, '/').split('/').pop()!.startsWith(prefix))
    .flatMap((f) => readText(f).split('\n'))
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split('|'));
const basicVi = new Map<string, string>();
for (const [w, r, m] of viLines('basic-vocab')) if (w && r && m) basicVi.set(w + '|' + r, m);

const dict: [string, string, string, number][] = [];
const seen = new Set<string>();
for (const w of jm) {
  for (const k of w.kanji) {
    if (!k.common || !KANJI.test(k.text)) continue;
    const r = w.kana.find((x) => x.appliesToKanji.includes('*') || x.appliesToKanji.includes(k.text));
    if (!r) continue;
    const key = k.text + '|' + r.text;
    if (have.has(key) || seen.has(key)) continue;
    seen.add(key);
    const en = w.sense
      .slice(0, 2)
      .map((s) => s.gloss.slice(0, 3).map((g) => g.text).join(', '))
      .join('; ');
    const vi = basicVi.get(key);
    dict.push([k.text, r.text, vi ?? en, vi ? 1 : 0]);
  }
}
for (const [key, m] of basicVi) {
  if (have.has(key) || seen.has(key)) continue;
  const [w, r] = key.split('|');
  seen.add(key);
  dict.push([w, r, m, 1]);
}
// Từ có nghĩa tiếng Việt đứng trước để popup ưu tiên
dict.sort((a, b) => b[3] - a[3]);
writeJson(p('data/build/dict-lite.json'), dict);

// Âm Hán Việt: data/curated/hanviet.txt (dạng 日NHẬT 一NHẤT …)
const hv = new Map<string, string>();
for (const line of readText(p('data/curated/hanviet.txt')).split('\n')) {
  if (line.startsWith('#')) continue;
  for (const m of line.matchAll(/(\S)([^\s]+)/g)) if (m[2] !== '-') hv.set(m[1], m[2]);
}
const known = new Set(kanji.map((k) => k.char));
const kd = readJson<Record<string, { grade: number | null; jlpt_new: number | null; freq: number | null; meanings: string[]; readings_on: string[]; readings_kun: string[] }>>(p('data/raw/kanji-data.json'));
const kanjiVi = new Map(viLines('basic-kanji').map(([c, m]) => [c, m]));
const lite: Record<string, [string, string[], string[], string, number]> = {};
for (const [c, d] of Object.entries(kd)) {
  if (known.has(c)) continue;
  if (!d.grade && !d.jlpt_new && !hv.has(c)) continue;
  const toKata = (s: string) => s.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
  lite[c] = [hv.get(c) ?? '', d.readings_on.map(toKata), d.readings_kun.map((k) => k.replace('.', '').replace(/^-|-$/g, '')), kanjiVi.get(c) ?? d.meanings.slice(0, 3).join(', '), kanjiVi.has(c) ? 1 : 0];
}
writeJson(p('data/build/kanji-lite.json'), lite);
console.log(`build-dict: ${dict.length} từ phụ, ${Object.keys(lite).length} chữ phụ`);
