// Mục tiếng Trung → app/public/data/zh/: course.json (bài học), strokes.json (nét chữ trong bài), dict.txt (từ điển CC-CEDICT rút gọn).
// Mọi phiên âm tự soạn đều được đối chiếu từng chữ với CC-CEDICT; sai là dừng, không dựng.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import type { ZhStrokes } from '../app/src/zh/types';
import { p, readJson, readText } from './common';
import { align, hanOf, HAN, readHanViet, readLessons, sandhiError, toMarks } from './zh-source';

const out = p('app/public/data/zh');
mkdirSync(out, { recursive: true });

interface Entry { trad: string; simp: string; py: string[]; gloss: string[] }
const entries: Entry[] = [];
for (const line of readText(p('data/raw/zh/cedict/cedict.txt')).split('\n')) {
  const m = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/);
  if (m) entries.push({ trad: m[1], simp: m[2], py: m[3].split(' ').map(toMarks), gloss: m[4].split('/') });
}

const chars = new Map<string, Set<string>>([['不', new Set(['bú'])], ['一', new Set(['yí', 'yì'])]]);
const words = new Map<string, Set<string>>();
for (const e of entries) {
  const han = [...e.simp];
  if (han.length === e.py.length) han.forEach((c, i) => HAN.test(c) && (chars.get(c) ?? chars.set(c, new Set()).get(c)!).add(e.py[i].toLowerCase()));
  (words.get(e.simp) ?? words.set(e.simp, new Set()).get(e.simp)!).add(e.py.join('').toLowerCase());
}

const hv = readHanViet();
const lessons = readLessons(hv);
const errors: string[] = [];
const check = (zh: string, py: string, where: string) => {
  const syls = align(zh, py, (c) => chars.get(c) ?? []);
  if (!syls) return void errors.push(`${where}: "${zh}" không khớp "${py}"`);
  const s = sandhiError(zh, syls);
  if (s) errors.push(`${where}: "${zh}" / "${py}" – ${s}`);
};
/** Từ điển ghi thanh nhẹ ở âm cuối, giáo trình HSK ghi đủ thanh. Cả hai đều đúng. */
const BOTH_OK = new Set(['小姐', '后面']);
const seen = new Set<string>();
const flat = (s: string) => s.toLowerCase().replace(/[\s'’]/g, '');
for (const l of lessons) {
  const at = `Bài ${l.no}`;
  for (const w of l.words) {
    if (seen.has(w.w)) errors.push(`${at}: từ lặp ${w.w}`);
    seen.add(w.w);
    if (w.hv.includes('?')) errors.push(`${at}: thiếu âm Hán Việt ${w.w} (${w.hv})`);
    check(w.w, w.py, at);
    check(w.ex.zh, w.ex.py, at);
    if (![...w.w].every((c) => w.ex.zh.includes(c))) errors.push(`${at}: câu ví dụ thiếu từ ${w.w}`);
    const known = words.get(w.w);
    if (known && !known.has(flat(w.py)) && !/[不一]/.test(w.w) && !BOTH_OK.has(w.w)) errors.push(`${at}: ${w.w} ghi ${w.py}, từ điển ghi ${[...known].join(', ')}`);
  }
  for (const g of l.grammar) for (const e of g.examples) check(e.zh, e.py, at);
  for (const t of l.talk) check(t.zh, t.py, at);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
writeFileSync(`${out}/course.json`, JSON.stringify(lessons));

// Đường giữa của nét (Make Me a Hanzi / hanzi-writer-data): khung 1024, trục y hướng lên → khung 109×109
const need = new Set(lessons.flatMap((l) => l.words.flatMap((w) => hanOf(w.w))));
const strokes: ZhStrokes = {};
for (const c of need) {
  const { medians } = readJson<{ medians: [number, number][][] }>(p(`data/raw/zh/hanzi/package/${c}.json`));
  strokes[c] = medians.map((m) => 'M' + m.map(([x, y]) => `${((x * 109) / 1024).toFixed(1)} ${(((900 - y) * 109) / 1024).toFixed(1)}`).join('L'));
}
writeFileSync(`${out}/strokes.json`, JSON.stringify(strokes));
copyFileSync(p('data/raw/zh/hanzi/package/ARPHICPL.TXT'), `${out}/ARPHICPL.TXT`);

// Từ điển: bỏ mục chỉ dẫn sang chữ khác, mục quá dài; giữ tối đa 4 nghĩa
const SKIP = /^(old )?variant of|^see |^used in |^Japanese variant|^archaic variant|^erhua variant/i;
const dict = entries
  .filter((e) => [...e.simp].length <= 5 && [...e.simp].every((c) => HAN.test(c)))
  .map((e) => ({ ...e, gloss: e.gloss.filter((g) => !SKIP.test(g) && !/^CL:/.test(g)).map((g) => g.replace(/\|/g, '/').replace(/\[[^\]]*\]/g, '')).slice(0, 4) }))
  .filter((e) => e.gloss.length)
  .map((e) => [e.simp, e.trad === e.simp ? '' : e.trad, e.py.join(' '), e.gloss.join('; ')].join('|'));
writeFileSync(`${out}/dict.txt`, ['# CC-CEDICT, CC BY-SA 4.0, https://cc-cedict.org – đã rút gọn', Object.entries(hv).map(([c, a]) => c + a).join(' '), ...dict].join('\n'));
console.log(`Tiếng Trung: ${lessons.length} bài, ${seen.size} từ, ${need.size} chữ có nét, từ điển ${dict.length} mục`);
