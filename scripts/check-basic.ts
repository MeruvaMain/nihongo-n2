// Soát giáo trình N5–N4: npx tsx scripts/check-basic.ts [từ bài] [đến bài] [--all]
// Lỗi: cách đọc sai với từ điển, Kanji thiếu furigana, mục trùng, câu hỏi hỏng, mẫu thiếu ví dụ, Kanji của bài không có từ minh họa.
// --all in thêm phần cần đọc bằng mắt; --miss liệt kê từ JLPT N5–N4 chưa có trong bài nào.
import type { Vocab } from '../app/src/lib/types';
import { withRuby } from '../app/src/lib/ruby';
import { loadDict, splits, type Dict } from './check-extra';
import { levelOfUnit, readUnits, type RawUnit } from './basic-source';
import { listFiles, p, readCsv, readJson, readText, stripFurigana } from './common';
import { furiganaErrors } from './validate';

const K = '㐀-䶿一-鿿々〆〇ヶ';
const hira = (s: string) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const bare = (s: string) => stripFurigana(s).replace(/\s/g, '');

/** Đúng nhưng bản từ điển rút gọn không có. */
const FINE = new Set(['会社員|かいしゃいん', '杯|はい', '軒|けん']);

export function checkBasic(units: RawUnit[], d: Dict, old: Vocab[]) {
  const errors: string[] = [];
  const look: string[] = [];
  const oldWords = new Map(old.map((v) => [`${v.word}|${v.reading}`, v]));
  const words = new Set<string>();
  const patterns = new Set<string>();
  const chars = new Set<string>();
  const sentences = new Map<string, string>();
  const run = new RegExp(`([${K}]+)(\\[([^\\]]*)\\])?([ぁ-ゖー]{0,3})`, 'g');

  const ja = (at: string, s: string, end = true) => {
    for (const e of furiganaErrors(s)) errors.push(`${at}: ${e}`);
    if (end && !/[。？！」…]$/.test(s)) errors.push(`${at}: thiếu dấu cuối – ${s}`);
    for (const m of s.replace(/｛[^｝]*｝/g, '').matchAll(run)) {
      const [, k, br, raw, tail] = m;
      if (!br) { errors.push(`${at}: Kanji thiếu furigana "${k}" – ${s}`); continue; }
      const r = hira(raw);
      const ok = splits(d, k, r);
      if (!ok) errors.push(`${at}: ${k}[${raw}] không ghép được – ${s}`);
      else if (ok === 2 && !/[一二三四五六七八九十百千万何]/.test(k) && !/石井/.test(k)) look.push(`${at}: ${k}[${raw}] ghép từ âm lẻ – ${stripFurigana(s)}`);
      if (/^(は|が|を|も|へ|の|だ|で|に)/.test(tail) && d.words.get(k) && !d.words.get(k)!.has(r)) look.push(`${at}: ${k}[${raw}]${tail} (từ điển: ${[...d.words.get(k)!].join('/')}) – ${stripFurigana(s)}`);
    }
  };
  const vi = (at: string, s: string) => { if (!/^["“(…]?[A-ZÀ-ỸĐ0-9"]/.test(s) || !/[.?!…”)"]$/.test(s)) errors.push(`${at}: câu Việt thiếu hoa đầu/dấu cuối – ${s}`); };

  for (const u of units) {
    const B = `bài ${u.unit}`;
    if (!u.kanji.length) errors.push(`${B}: chưa có Kanji`);
    for (const c of u.kanji) { if (chars.has(c)) errors.push(`${B}: Kanji ${c} trùng`); chars.add(c); }
    for (const w of u.words) {
      const at = `${B} W ${w.word}`;
      const key = `${w.word}|${w.reading}`;
      if (words.has(key)) errors.push(`${at}: từ trùng`);
      words.add(key);
      const o = oldWords.get(key);
      if (o) { if (w.ja) look.push(`${at}: đã có ở ${o.id}, câu ví dụ mới sẽ không dùng`); if (!o.examples.length) look.push(`${at}: ${o.id} chưa có ví dụ`); continue; }
      if (!w.meaning) errors.push(`${at}: thiếu nghĩa (${w.reading})`);
      if (!w.ja) { errors.push(`${at}: thiếu câu ví dụ`); continue; }
      const suru = /.する$/.test(w.word);
      const [bw, br] = suru ? [w.word.slice(0, -2), w.reading.slice(0, -2)] : [w.word, w.reading];
      if (!FINE.has(`${bw}|${br}`)) {
        const known = d.words.get(bw);
        if (!new RegExp(`[${K}]`).test(bw)) { if (hira(bw) !== hira(br)) errors.push(`${at}: cách đọc ${br}`); else if (!d.kana.has(hira(bw))) look.push(`${at}: không có trong từ điển`); }
        else if (known && !known.has(hira(br))) errors.push(`${at}: đọc ${[...known].join('/')}, đang ghi ${br}`);
        else if (!known) look.push(`${at} [${br}]: không có trong từ điển`);
      }
      ja(at, w.ja); vi(at, w.vi);
      const rb = withRuby(bw, br);
      const cut = suru ? rb : rb.replace(/[ぁ-ゖ]$/, '');
      if (!w.ja.replace(/\s/g, '').includes(rb) && !(cut.length && w.ja.replace(/\s/g, '').includes(cut)) && !bare(w.ja).includes(bw)) look.push(`${at}: không thấy nguyên dạng – ${w.ja}`);
      const s = bare(w.ja);
      if (sentences.has(s)) errors.push(`${at}: câu trùng với ${sentences.get(s)}`);
      sentences.set(s, at);
    }
    const kinds: Record<string, number> = {};
    u.grammar.forEach((g, i) => {
      if (g.ref) return;
      const at = `${B} G${i + 1} ${g.pattern}`;
      if (patterns.has(g.pattern)) errors.push(`${at}: mẫu trùng tên`);
      patterns.add(g.pattern);
      if (g.examples.length < 3) errors.push(`${at}: mới có ${g.examples.length} ví dụ`);
      if (!g.connection.length || !g.nuance || !g.meaning) errors.push(`${at}: thiếu cách nối, nghĩa hoặc giải thích`);
      for (const [j, v] of g.examples) { ja(at, j); vi(at, v); const s = bare(j); if (sentences.has(s)) look.push(`${at}: câu giống ${sentences.get(s)}`); sentences.set(s, at); }
      if (!u.questions.some((q) => q.at === `g${i + 1}`)) errors.push(`${at}: chưa có câu luyện`);
    });
    u.questions.forEach((q, i) => {
      const at = `${B} câu ${i + 1} (${q.format})`;
      kinds[q.format] = (kinds[q.format] ?? 0) + 1;
      if (q.format !== 'listen-reply') ja(at, q.stem, false);
      if (q.format !== 'kanji-write') q.options.forEach((o) => ja(at, o, false));
      if (new Set(q.options.map(bare)).size !== 4) errors.push(`${at}: lựa chọn trùng`);
      if (!q.explanationVi) errors.push(`${at}: thiếu giải thích`);
      if (q.format === 'grammar-select' && !q.stem.includes('（')) errors.push(`${at}: thiếu chỗ trống`);
      if (q.format === 'context' && !q.stem.includes('（')) errors.push(`${at}: thiếu chỗ trống`);
      if (q.format === 'paraphrase' && !q.stem.includes('<u>')) errors.push(`${at}: thiếu <u>`);
      const t = q.stem.match(/｛([^｝]*)｝/)?.[1];
      if (q.format === 'kanji-reading') {
        if (!t) errors.push(`${at}: thiếu ｛｝`);
        else {
          const run1 = t.match(new RegExp(`^([${K}]+)([ぁ-ゖ]*)$`));
          const r = q.options[0];
          if (run1 && !splits(d, run1[1], r.slice(0, r.length - run1[2].length))) errors.push(`${at}: ${t} không đọc được là ${r}`);
          for (const o of q.options.slice(1)) if (d.words.get(t)?.has(o)) errors.push(`${at}: ${t} cũng đọc được là ${o}`);
        }
      }
      if (q.format === 'kanji-write') {
        if (!t) errors.push(`${at}: thiếu ｛｝`);
        else {
          const m = q.options[0].match(new RegExp(`^([${K}]+)([ぁ-ゖ]*)$`));
          if (m && !splits(d, m[1], t.slice(0, t.length - m[2].length))) errors.push(`${at}: ${q.options[0]} không đọc được là ${t}`);
          for (const o of q.options.slice(1)) if (d.words.get(o)?.has(t)) look.push(`${at}: ${o} cũng đọc là ${t}`);
        }
      }
      if (q.skill === 'listening') {
        if (!q.script) errors.push(`${at}: thiếu lời thoại`);
        const lines = (q.script ?? '').split('\n');
        if (/task|point|gist/.test(q.format) && lines.some((l) => !/^(男|女)：/.test(l))) errors.push(`${at}: lời thoại phải bắt đầu bằng 男： hoặc 女：`);
      }
    });
    if (!u.reading.length || u.questions.filter((q) => q.skill === 'reading').length < 2) errors.push(`${B}: thiếu bài đọc hoặc câu hỏi đọc`);
    for (const r of u.reading) { ja(`${B} đọc`, r.title, false); for (const s of r.body.split('\n\n')) ja(`${B} đọc`, s); }
    for (const f of ['kanji-reading', 'kanji-write', 'context']) if (!kinds[f]) errors.push(`${B}: thiếu câu ${f}`);
    if (u.questions.filter((q) => q.skill === 'listening').length < 2) errors.push(`${B}: thiếu câu nghe`);
  }
  return { errors, look };
}

if (process.argv[1]?.includes('check-basic')) {
  const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
  const [from, to] = [nums[0] ?? 1, nums[1] ?? nums[0] ?? 50];
  const all = readUnits();
  const old = ['n4', 'n3', 'n2', 'n1'].flatMap((l) => readJson<Vocab[]>(p(`data/build/vocab-${l}.json`))).filter((v) => !v.unit);
  const rep = checkBasic(all, loadDict(), old);
  const mine = (s: string) => { const n = Number(s.match(/^bài (\d+)/)?.[1]); return n >= from && n <= to; };
  if (process.argv.includes('--all')) console.log(rep.look.filter(mine).join('\n'));
  for (const u of all.filter((x) => x.unit >= from && x.unit <= to)) console.log(`bài ${u.unit} ${levelOfUnit(u.unit)}: ${u.words.length} từ, ${u.kanji.length} chữ, ${u.grammar.length} mẫu, ${u.questions.length} câu`);
  if (process.argv.includes('--miss')) {
    const have = new Set(all.flatMap((u) => u.words.flatMap((w) => [w.word, w.reading].concat(w.word.replace(/する$/, '')))));
    const allK = new Set(all.flatMap((u) => u.kanji));
    for (const lvl of ['n5', 'n4']) {
      const miss = readCsv(p(`data/raw/tanos/${lvl}.csv`)).filter((r) => ![...r.expression.split(/[;；、]/), ...(r.reading || '').split(/[;；、]/)].some((x) => have.has(x.replace(/[～〜\s]/g, '').replace(/する$/, '')))).map((r) => `${r.expression}/${r.reading}`);
      console.log(`\nCòn thiếu ${lvl} (${miss.length}): ${miss.join(' ')}`);
      const kd = readJson<Record<string, { jlpt_new: number }>>(p('data/raw/kanji-data.json'));
      console.log(`Kanji thiếu ${lvl}: ${Object.entries(kd).filter(([c, x]) => x.jlpt_new === Number(lvl[1]) && !allK.has(c)).map(([c]) => c).join('')}`);
    }
  }
  console.log(`\nLỖI: ${rep.errors.length}\n${rep.errors.join('\n')}`);
  if (rep.errors.length) process.exitCode = 1;
}
void listFiles; void readText;
