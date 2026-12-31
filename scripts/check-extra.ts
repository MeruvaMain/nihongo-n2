// Soát kho mở rộng bằng từ điển: npx tsx scripts/check-extra.ts [--all]
// Lỗi (dừng build): từ có trong JMdict mà cách đọc khác, Kanji thiếu furigana, furigana không ghép được từ cách đọc nào đã biết,
// từ đầu mục không có trong câu ví dụ của nó, mục trùng. --all in thêm phần cần đọc bằng mắt (từ không có trong từ điển, cách đọc ít gặp).
import type { Extra } from '../app/src/lib/extra-types';
import type { Vocab } from '../app/src/lib/types';
import { withRuby } from '../app/src/lib/ruby';
import { listFiles, p, readJson, stripFurigana } from './common';
import { allLines, allWords, readExtra } from './extra-source';
import { furiganaErrors } from './validate';

const K = '㐀-䶿一-鿿々〆〇ヶ';
const hira = (s: string) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const add = <V>(m: Map<string, Set<V>>, k: string, v: V) => { const s = m.get(k); if (s) s.add(v); else m.set(k, new Set([v])); };

interface JmWord { kanji: { text: string }[]; kana: { text: string; appliesToKanji: string[] }[] }
export interface Dict { words: Map<string, Set<string>>; kana: Set<string>; runs: Map<string, Set<string>>; chars: Map<string, Set<string>>; on: Map<string, Set<string>> }

/** Từ điển để đối chiếu: từ → cách đọc, cụm Kanji → cách đọc (tách theo okurigana), chữ → cách đọc on/kun kể cả biến âm. */
export function loadDict(): Dict {
  const words = new Map<string, Set<string>>();
  const kana = new Set<string>();
  const runs = new Map<string, Set<string>>();
  const chars = new Map<string, Set<string>>();
  const on = new Map<string, Set<string>>();
  const learn = (w: string, r: string) => {
    add(words, w, hira(r));
    for (const m of withRuby(w, r).matchAll(new RegExp(`([${K}]+)\\[([^\\]]+)\\]`, 'g'))) add(runs, m[1], hira(m[2]));
  };
  for (const w of readJson<{ words: JmWord[] }>(p('data/raw/jmdict-eng-common-3.6.2.json')).words) {
    for (const r of w.kana) kana.add(hira(r.text));
    for (const k of w.kanji) for (const r of w.kana) if (r.appliesToKanji.includes('*') || r.appliesToKanji.includes(k.text)) learn(k.text, r.text);
  }
  for (const f of listFiles(p('data/build'), '.json').filter((f) => /vocab-n\d\.json$/.test(f)))
    for (const v of readJson<Vocab[]>(f)) if (!(v.unit && /.する$/.test(v.word))) { learn(v.word, v.reading); kana.add(hira(v.reading)); }
  for (const [w, r] of FINE) learn(w, r);
  interface Kd { literal: string; readingMeaning?: { groups: { readings: { type: string; value: string }[] }[] } | null }
  const VOICE: Record<string, string> = Object.fromEntries([...'かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどはばひびふぶへべほぼ'].reduce<[string, string][]>((a, c, i, s) => (i % 2 ? a : [...a, [c, s[i + 1]]]), []));
  const HALF: Record<string, string> = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };
  for (const c of readJson<{ characters: Kd[] }>(p('data/raw/kanjidic2-en-3.6.2.json')).characters)
    for (const g of c.readingMeaning?.groups ?? [])
      for (const r of g.readings) {
        if (r.type !== 'ja_on' && r.type !== 'ja_kun') continue;
        const full = hira(r.value).replace(/-/g, '');
        if (r.type === 'ja_on') add(on, c.literal, full);
        const base = new Set([full.split('.')[0], full.replace('.', '')]);
        for (const b of base) for (const v of [b, VOICE[b[0]] ? VOICE[b[0]] + b.slice(1) : '', HALF[b[0]] ? HALF[b[0]] + b.slice(1) : ''].filter(Boolean)) {
          add(chars, c.literal, v);
          if (v.length > 1 && /[くつちき]$/.test(v)) add(chars, c.literal, v.slice(0, -1) + 'っ');
        }
      }
  return { words, kana, runs, chars, on };
}

/** Cụm Kanji ghép được từ các phần đã biết cách đọc? 0 = không, 1 = ghép từ cụm trong từ điển, 2 = phải dùng tới âm lẻ của từng chữ. */
export function splits(d: Dict, k: string, r: string): 0 | 1 | 2 {
  if (d.runs.get(k)?.has(r)) return 1;
  let best: 0 | 1 | 2 = 0;
  for (let i = k.length; i > 0; i--) {
    const head = k.slice(0, i);
    const opts: [string, 1 | 2][] = [...[...(d.runs.get(head) ?? [])].map((x) => [x, 1] as [string, 1]), ...(i === 1 ? [...(d.chars.get(head) ?? [])].map((x) => [x, 2] as [string, 2]) : [])];
    for (const [x, w] of opts) {
      if (!r.startsWith(x)) continue;
      const rest = i === k.length ? (r === x ? 1 : 0) : splits(d, k.slice(i), r.slice(x.length));
      if (!rest) continue;
      const got = Math.max(w, rest) as 1 | 2;
      if (got === 1) return 1;
      best = 2;
    }
  }
  return best;
}

/**
 * Đúng nhưng bản JMdict rút gọn (chỉ từ thông dụng) không có, nên khai tay: 弦 đọc げん khi nói dây đàn;
 * các từ đọc đặc biệt thuộc phụ lục Bảng Kanji thường dùng 2010 (付表); tên cây, đồ vật quen thuộc; dạng cổ trong tục ngữ (如かず); 手取り đọc てどり khi nói lương thực nhận (bản rút gọn chỉ có nghĩa khác đọc てとり).
 */
const FINE: [string, string][] = [
  ['弦', 'げん'], ['鍛冶', 'かじ'], ['猛者', 'もさ'], ['固唾', 'かたず'], ['雑魚', 'ざこ'], ['山車', 'だし'], ['読経', 'どきょう'], ['清水', 'しみず'], ['海原', 'うなばら'],
  ['五月雨', 'さみだれ'], ['八百長', 'やおちょう'], ['野良', 'のら'], ['行楽日和', 'こうらくびより'], ['日和', 'びより'], ['居心地', 'いごこち'],
  ['案山子', 'かかし'], ['向日葵', 'ひまわり'], ['如', 'し'], ['手取り', 'てどり']
];

export interface Report { errors: string[]; unknown: string[]; loose: string[]; rare: string[]; noun: string[] }
export function checkExtra(x: Extra, d: Dict): Report {
  const errors: string[] = [], unknown: string[] = [], loose = new Set<string>(), noun: string[] = [];
  const run = new RegExp(`([${K}]+)(\\[([^\\]]*)\\])?([ぁ-ゖー]{0,3})`, 'g');

  for (const [at, w, r, vi] of allWords(x)) {
    if (!vi) errors.push(`${at}: ${w} thiếu nghĩa`);
    if (!new RegExp(`[${K}]`).test(w)) {
      if (hira(r) !== hira(w)) errors.push(`${at}: ${w} ghi cách đọc ${r}`);
      else if (!d.kana.has(hira(w))) unknown.push(`${at}: ${w} = ${vi}`);
      continue;
    }
    if (!/^[ぁ-ゖァ-ヺー、]+$/.test(r)) errors.push(`${at}: cách đọc của ${w} không phải kana: ${r}`);
    const known = d.words.get(w);
    if (known?.has(hira(r))) continue;
    if (known) { errors.push(`${at}: ${w} đọc ${[...known].join('/')}, đang ghi ${r}`); continue; }
    const parts = [...withRuby(w, r).matchAll(new RegExp(`([${K}]+)\\[([^\\]]+)\\]`, 'g'))].map((m) => splits(d, m[1], hira(m[2])));
    if (!parts.length || parts.includes(0)) errors.push(`${at}: ${w} [${r}] không ghép được`);
    else unknown.push(`${at}: ${w} [${r}]${parts.includes(2) ? ' *' : ''} = ${vi}`);
  }

  const seen = new Map<string, Map<string, string[]>>();
  const lines = allLines(x);
  for (const { at, ja, vi, kind } of lines) {
    for (const e of furiganaErrors(ja)) errors.push(`${at}: ${e}`);
    if (/\s/.test(ja)) errors.push(`${at}: câu có dấu cách – ${ja}`);
    if (kind === 'câu') {
      if (!/[。？！」…]$/.test(ja)) errors.push(`${at}: câu thiếu dấu cuối – ${ja}`);
      if (!/^["“(]?[A-ZÀ-ỸĐ0-9]/.test(vi) || !/[.?!…”)]$/.test(vi)) errors.push(`${at}: câu Việt thiếu hoa đầu/dấu cuối – ${vi}`);
      if (/  |(^|\s)(\S+)\s+\2(\s|$)/i.test(vi) && !/(xa xa|dần dần|luôn luôn|từ từ|thỉnh thoảng|đời đời|mãi mãi|chằm chằm|chăm chăm|hiu hiu|ào ào|từng từng)/i.test(vi)) loose.add(`${at}: lặp chữ? ${vi}`);
    }
    for (const m of ja.matchAll(run)) {
      const [, k, br, raw, tail] = m;
      if (!br) { errors.push(`${at}: Kanji thiếu furigana "${k}" – ${ja}`); continue; }
      const r = hira(raw);
      const s = splits(d, k, r);
      if (!s) errors.push(`${at}: ${k}[${raw}] không ghép được từ cách đọc nào – ${ja}`);
      else if (s === 2 || !d.runs.get(k)?.has(r)) loose.add(`${k}[${raw}]${s === 2 ? ' *' : ''}`);
      // Đứng trước trợ từ thì cụm này là danh từ: cách đọc phải là cách đọc khi đứng một mình
      if (/^(は|が|を|も|へ|の|だ|で)/.test(tail) && d.words.get(k) && !d.words.get(k)!.has(r)) noun.push(`${at}: ${k}[${raw}]${tail} (từ điển: ${[...d.words.get(k)!].join('/')}) – ${stripFurigana(ja)}`);
      const by = seen.get(k) ?? new Map<string, string[]>();
      by.set(r, [...(by.get(r) ?? []), stripFurigana(ja)]);
      seen.set(k, by);
    }
  }

  // Từ đầu mục phải có mặt trong câu ví dụ, đúng cách đọc
  const inLine = (w: string, r: string, ja: string) => {
    const rb = withRuby(w, r);
    if (ja.includes(rb)) return true;
    const cutTail = rb.replace(/[ぁ-ゖ]$/, '');
    return cutTail.length >= 2 && ja.includes(cutTail);
  };
  const head = (at: string, w: string, r: string, ja: string) => { if (!/[〜、]/.test(w) && !inLine(w, r, ja)) loose.add(`${at}: "${w}" không thấy nguyên dạng trong – ${ja}`); };
  for (const g of [...x.words, ...x.homophones]) for (const i of g.items) head(g.id, i.w, i.r, i.ja);
  for (const g of x.paraphrase) for (const i of g.items) head('tương đương', i.w, i.r, i.ex[0]);
  for (const s of x.sets) for (const [w, r, , ja] of s.items) head(s.id, w, r, ja);
  for (const v of x.verbPairs) { head('cặp', v.self[0], v.self[1], v.selfEx[0]); head('cặp', v.act[0], v.act[1], v.actEx[0]); }

  const dup = (at: string, keys: string[]) => { const s = new Set<string>(); for (const k of keys) { if (s.has(k)) errors.push(`${at}: trùng ${k}`); s.add(k); } };
  dup('life', x.life.map((s) => s.id));
  dup('grammar', x.grammar.map((g) => g.id));
  dup('grammar', x.grammar.map((g) => g.pattern));
  dup('kanji-sound', x.kanjiSound.map((k) => `${k.part}${k.on}`));
  for (const g of x.kanjiAlike) for (const [c, w] of g.items) if (!w.includes(c)) errors.push(`kanji-alike: từ ${w} không có chữ ${c}`);
  for (const [c, ws] of Object.entries(x.kanjiWords)) for (const [w] of ws) if (!w.includes(c)) errors.push(`kanji-words: từ ${w} không có chữ ${c}`);
  for (const k of x.kanjiSound) for (const c of k.chars) if (!d.on.get(c)?.has(hira(k.on))) errors.push(`kanji-sound: ${c} không có âm ${k.on} (${[...(d.on.get(c) ?? [])].join('/')})`);
  for (const s of x.sets) dup(s.id, s.items.map((i) => `${i[0]}|${i[1]}`));
  for (const s of x.life) dup(s.id, s.words.map((i) => i[0]));
  // Hội thoại được phép có câu chào giống nhau ở hai tình huống, chỗ khác thì không
  dup('câu', lines.filter((l) => l.kind === 'câu' && !l.at.startsWith('life:')).map((l) => l.ja));
  for (const c of x.counters) if (c.reads.length !== 10) errors.push(`đếm ${c.unit}: có ${c.reads.length} cách đọc`);
  for (const g of x.grammar) if (g.examples.length < 3 || !g.connection.length || !g.nuance) errors.push(`${g.id}: thiếu ví dụ, cách nối hoặc sắc thái`);
  for (const s of x.life) if (!s.words.length || !s.say.length) errors.push(`life:${s.id}: thiếu phần`);

  const rare: string[] = [];
  for (const [k, by] of seen) if (by.size > 1) rare.push(`${k}: ${[...by].map(([r, ls]) => `${r}×${ls.length}${ls.length <= 6 ? ` (${ls.map((l) => around(l, k)).join(' | ')})` : ''}`).join('; ')}`);
  return { errors, unknown, loose: [...loose], rare, noun };
}
const around = (l: string, k: string) => { const i = l.indexOf(k); return l.slice(Math.max(0, i - 4), i + k.length + 4); };

if (process.argv[1]?.includes('check-extra')) {
  const rep = checkExtra(readExtra(), loadDict());
  if (process.argv.includes('--all')) for (const k of ['unknown', 'loose', 'noun', 'rare'] as const) console.log(`\n== ${k} (${rep[k].length})\n${rep[k].join('\n')}`);
  console.log(`\nLỖI: ${rep.errors.length}\n${rep.errors.join('\n')}`);
  if (rep.errors.length) process.exitCode = 1;
}
