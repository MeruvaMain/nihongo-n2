// Từ điển phụ cho trang Tra cứu và popup Kanji: từ N5–N4 và từ thông dụng JMdict (cả từ chỉ viết bằng kana) chưa có trong gói N4–N1.
// → data/build/dict-lite.json  : [từ, cách đọc, nghĩa, 1 nếu nghĩa tiếng Việt, 'N5' | 'N4' | ''][]
// → data/build/kanji-lite.json : { chữ: [Hán Việt, On, Kun, nghĩa, 1 nếu nghĩa tiếng Việt] }
// Nghĩa tiếng Việt tự soạn: data/curated/vi/basic-vocab-*.txt (từ|đọc|nghĩa), basic-kanji.txt (chữ|nghĩa).
import type { Kanji, Vocab } from '../app/src/lib/types';
import { writeFileSync } from 'node:fs';
import { listFiles, p, readCsv, readJson, readText } from './common';
import { allWords, readExtra } from './extra-source';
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
// Từ trong kho mở rộng có nghĩa Việt mà từ điển phụ còn để nghĩa tiếng Anh. Bỏ các mục ghi chú (so sánh sắc thái) vì không phải nghĩa của từ.
const extraVi = new Map<string, string>();
for (const [at, w, r, m] of allWords(readExtra()))
  if (!/^[wh]\d+$/.test(at) && !/.する$/.test(w) && !/[〜～…]/.test(w) && !basicVi.has(w + '|' + r) && !extraVi.has(w + '|' + r)) extraVi.set(w + '|' + r, m);

// Cấp N5/N4 theo danh sách tanos; mỗi ô có thể gồm nhiều cách viết "足; 脚", "～円".
const bare = (s: string) => s.replace(/[～〜\s]/g, '');
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const levelOf = new Map<string, string>();
for (const lvl of ['n4', 'n5'])
  for (const r of readCsv(p(`data/raw/tanos/${lvl}.csv`)))
    for (const w of r.expression.split(/[;；、]/))
      for (const y of (r.reading || w).split(/[;；、]/)) levelOf.set(bare(w) + '|' + toHira(bare(y)), lvl.toUpperCase());
const level = (word: string, reading: string) => levelOf.get(word + '|' + toHira(reading)) ?? '';

const dict: [string, string, string, number, string][] = [];
const seen = new Set<string>();
const add = (word: string, reading: string, en: string) => {
  const key = word + '|' + reading;
  if (have.has(key) || seen.has(key)) return;
  seen.add(key);
  const vi = basicVi.get(key) ?? extraVi.get(key);
  dict.push([word, reading, vi ?? en, vi ? 1 : 0, level(word, reading)]);
};
const glossOf = (w: JmWord) =>
  w.sense
    .slice(0, 2)
    .map((s) => s.gloss.slice(0, 3).map((g) => g.text).join(', '))
    .join('; ');
for (const w of jm) {
  // Từ chỉ có kana (コーヒー), thường viết kana (いつ) hoặc không có dạng Kanji thông dụng: lấy kana làm từ.
  const usuallyKana = w.sense[0]?.misc.includes('uk');
  if (!w.kanji.some((k) => k.common) || usuallyKana)
    for (const r of w.kana) if (r.common && !w.kanji.some((k) => have.has(k.text + '|' + r.text))) add(r.text, r.text, glossOf(w));
  for (const k of w.kanji) {
    if (!k.common || !KANJI.test(k.text)) continue;
    const r = w.kana.find((x) => x.appliesToKanji.includes('*') || x.appliesToKanji.includes(k.text));
    if (!r) continue;
    add(k.text, r.text, glossOf(w));
  }
}
for (const [key, m] of [...basicVi, ...extraVi]) {
  if (have.has(key) || seen.has(key)) continue;
  const [w, r] = key.split('|');
  seen.add(key);
  dict.push([w, r, m, 1, level(w, r)]);
}
// Từ có nghĩa tiếng Việt đứng trước để popup ưu tiên
dict.sort((a, b) => b[3] - a[3] || Number(!!b[4]) - Number(!!a[4]));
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
