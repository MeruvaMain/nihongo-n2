// Giáo trình N5 (bài 1–25) và N4 (bài 26–50): đọc data/curated/basic/NN.txt → từ, Kanji, ngữ pháp, bài đọc, câu hỏi và danh sách bài.
// Mỗi dòng một mục, chữ đầu dòng cho biết loại:
//   # số bài|tên tiếng Việt|tên tiếng Nhật|các chữ Kanji của bài
//   W từ/đọc=nghĩa|câu|dịch        (bỏ /đọc hoặc =nghĩa nếu đã có trong data/curated/vi/basic-vocab-*.txt; từ đã nằm trong gói N4–N1 thì chỉ ghi "W từ/đọc")
//   G mẫu|nghĩa|giải thích          theo sau là "+ cách nối", "- câu|dịch" (≥3), "~ bài.thứ tự" (mẫu dễ nhầm); "G =id" lấy mẫu đã có
//   Q câu|đúng;sai;sai;sai|giải thích      chọn ngữ pháp      O đầu|a;b;c;d|cuối|giải thích   sắp xếp ★ (ghi theo thứ tự đúng)
//   K câu ｛漢字｝|…   V câu ｛かな｝|…   C câu （　）|…   P câu <u>…</u>|…        đọc Kanji, viết Kanji, điền từ, đồng nghĩa
//   R tên bài đọc, rồi "> đoạn văn", rồi "A câu hỏi|…"
//   L dạng|câu hỏi|đúng;sai;sai;sai|giải thích, rồi ": lời thoại"          dạng: task, point, gist, say, reply
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { withRuby } from '../app/src/lib/ruby';
import type { BasicUnit, Grammar, Kanji, Question, Reading, Vocab } from '../app/src/lib/types';
import { DATA_LICENSE, KANJI_RE, listFiles, p, readJson, readText, stripFurigana } from './common';

export const N5_UNITS = 25;
export const levelOfUnit = (u: number) => (u <= N5_UNITS ? 'N5' : 'N4');
const dir = (f = '') => p('data/curated/basic', f);

export interface RawWord { unit: number; word: string; reading: string; meaning: string; ja: string; vi: string }
interface RawGrammar { ref?: string; pattern: string; meaning: string; nuance: string; connection: string[]; examples: [string, string][]; confused: string[] }
export interface RawUnit {
  unit: number; vi: string; ja: string; kanji: string[]; words: RawWord[]; grammar: RawGrammar[];
  questions: (Omit<Question, 'id' | 'week' | 'source' | 'reviewed' | 'unit'> & { at: string })[];
  reading: { title: string; body: string }[];
}

/** Nghĩa tiếng Việt có sẵn của từ cơ bản: "từ" → các cặp [đọc, nghĩa]. */
function basicMeanings() {
  const m = new Map<string, [string, string][]>();
  for (const n of [1, 2, 3])
    for (const l of readText(p(`data/curated/vi/basic-vocab-${n}.txt`)).split(/\r?\n/)) {
      if (!l || l.startsWith('#')) continue;
      const [w, r, vi] = l.split('|');
      if (vi) m.set(w, [...(m.get(w) ?? []).filter((x) => x[0] !== r), [r, vi]]);
    }
  return m;
}

const cut = (l: string, n: number, at: string) => {
  const a = l.split('|').map((x) => x.trim());
  if (a.length !== n) throw new Error(`${at}: cần ${n} phần, có ${a.length} – ${l}`);
  return a;
};
const opts = (s: string, at: string) => {
  const o = s.split(';').map((x) => x.trim()).filter(Boolean);
  if (o.length !== 4) throw new Error(`${at}: cần 4 lựa chọn, có ${o.length} – ${s}`);
  return o;
};
const VOCAB_Q: Record<string, [Question['skill'], string]> = { K: ['kanji', 'kanji-reading'], V: ['kanji', 'kanji-write'], C: ['vocab', 'context'], P: ['vocab', 'paraphrase'] };

/** Cách đọc của từ lấy từ furigana trong câu ví dụ của chính nó. */
function readingIn(word: string, ja: string): string {
  const at: [string, string][] = [];
  for (const m of ja.matchAll(/([㐀-䶿一-鿿々]+)\[([^\]]+)\]|(\S)/g)) at.push(m[1] ? [m[1], m[2]] : [m[3], m[3]]);
  for (let i = 0; i < at.length; i++) {
    let w = '', r = '';
    for (let j = i; j < at.length && w.length < word.length; j++) (w += at[j][0], r += at[j][1]);
    if (w === word) return r;
  }
  return word;
}

export function readUnits(): RawUnit[] {
  const mean = basicMeanings();
  const out: RawUnit[] = [];
  for (const f of listFiles(dir(), '.txt').filter((x) => /^\d+/.test(basename(x)))) {
    const L = readText(f).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let u!: RawUnit;
    for (const l of L) {
      const c = l[0];
      const at = `bài ${u?.unit ?? basename(f)}`;
      const body = l.slice(2);
      if (l[1] !== ' ') throw new Error(`${at}: dòng lạ – ${l}`);
      const g = u?.grammar.at(-1);
      if (c === '#') {
        const [no, vi, ja, kanji] = cut(body, 4, at);
        u = { unit: Number(no), vi, ja, kanji: [...kanji], words: [], grammar: [], questions: [], reading: [] };
        out.push(u);
      } else if (c === 'W') {
        const a = body.split('|').map((x) => x.trim());
        if (a.length !== 1 && a.length !== 3) throw new Error(`${at}: cần 1 hoặc 3 phần – ${l}`);
        const [, word, r, m] = a[0].match(/^([^/=]+)(?:\/([^=]+))?(?:=(.+))?$/)!;
        // nhiều cách đọc thì nhìn furigana trong câu ví dụ mà chọn
        const all = mean.get(word) ?? [];
        const seen = all.length > 1 ? all.filter(([y]) => (a[1] ?? '').replace(/\s/g, '').includes(withRuby(word, y).replace(/[ぁ-ゖ]$/, ''))) : all;
        const known = r || !seen.length ? all : seen;
        if (!r && known.length > 1) throw new Error(`${at}: "${word}" có nhiều cách đọc ${known.map((k) => k[0]).join('/')}, cần ghi rõ`);
        const reading = r ?? known[0]?.[0] ?? readingIn(word, a[1] ?? '');
        u.words.push({ unit: u.unit, word, reading, meaning: m ?? known.find((k) => k[0] === reading)?.[1] ?? '', ja: a[1] ?? '', vi: a[2] ?? '' });
      } else if (c === 'G') {
        if (body.startsWith('=')) { u.grammar.push({ ref: body.slice(1).trim(), pattern: '', meaning: '', nuance: '', connection: [], examples: [], confused: [] }); continue; }
        const [pattern, meaning, nuance] = cut(body, 3, at);
        u.grammar.push({ pattern, meaning, nuance, connection: [], examples: [], confused: [] });
      } else if (c === '+') g!.connection.push(body);
      else if (c === '-') g!.examples.push(cut(body, 2, at) as [string, string]);
      else if (c === '~') g!.confused.push(...body.split(' ').filter(Boolean));
      else if (c === 'Q') {
        const [stem, o, ex] = cut(body, 3, at);
        u.questions.push({ at: `g${u.grammar.length}`, skill: 'grammar', format: 'grammar-select', stem, options: opts(o, at), answer: 0, explanationVi: ex });
      } else if (c === 'O') {
        const [pre, o, post, ex] = cut(body, 4, at);
        const options = opts(o, at);
        const star = 1 + ((u.unit + u.questions.length) % 2);
        const stem = `${pre}${['＿＿', '＿＿', '＿＿', '＿＿'].map((s, i) => (i === star ? '★' : s)).join(' ')}${post}`;
        const right = options.map(stripFurigana);
        u.questions.push({ at: `g${u.grammar.length}`, skill: 'grammar', format: 'grammar-order', stem, options, answer: star, explanationVi: `Thứ tự đúng: ${stripFurigana(pre)}${right.join(' ')}${stripFurigana(post)} → ô ★ là ${right[star]}. ${ex}` });
      } else if (VOCAB_Q[c]) {
        const [stem, o, ex] = cut(body, 3, at);
        u.questions.push({ at: '', skill: VOCAB_Q[c][0], format: VOCAB_Q[c][1], stem, options: opts(o, at), answer: 0, explanationVi: ex });
      } else if (c === 'R') u.reading.push({ title: body, body: '' });
      else if (c === '>') { const r = u.reading.at(-1)!; r.body += (r.body ? '\n\n' : '') + body; }
      else if (c === 'A') {
        const [stem, o, ex] = cut(body, 3, at);
        u.questions.push({ at: `r${u.reading.length}`, skill: 'reading', format: 'reading-short', stem, options: opts(o, at), answer: 0, explanationVi: ex });
      } else if (c === 'L') {
        const [kind, stem, o, ex] = cut(body, 4, at);
        u.questions.push({ at: '', skill: 'listening', format: `listen-${kind}`, stem: kind === 'reply' ? '最[もっと]もよい返事[へんじ]を選[えら]んでください。' : stem, script: kind === 'say' ? stem : '', options: opts(o, at), answer: 0, explanationVi: ex });
      } else if (c === ':') { const q = u.questions.at(-1)!; q.script = [q.script, body].filter(Boolean).join('\n'); }
      else throw new Error(`${at}: dòng lạ – ${l}`);
    }
  }
  return out.sort((a, b) => a.unit - b.unit);
}

// ----- id cố định: thêm nội dung mới thì nối vào cuối, không bao giờ đổi id cũ -----

const idFile = dir('ids.csv');
let ids: Map<string, string> | null = null;
let dirty = false;
function idOf(kind: 'v' | 'k', level: 'N5' | 'N4', key: string): string {
  ids ??= new Map(existsSync(idFile) ? readFileSync(idFile, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { const i = l.indexOf(','); return [l.slice(i + 1), l.slice(0, i)]; }) : []);
  const k = `${kind}:${key}`;
  const old = ids.get(k);
  if (old) return old;
  const prefix = `${kind}-${level.toLowerCase()}-`;
  const width = kind === 'v' ? 4 : 3;
  // v-n4-0001…0040 là kính ngữ học cùng N3, từ của giáo trình N4 bắt đầu từ 1001
  const base = kind === 'v' && level === 'N4' ? 1000 : 0;
  const last = Math.max(base, ...[...ids.values()].filter((x) => x.startsWith(prefix)).map((x) => Number(x.slice(prefix.length))));
  const id = prefix + String(last + 1).padStart(width, '0');
  ids.set(k, id);
  dirty = true;
  return id;
}
export function saveIds() {
  if (dirty && ids) writeFileSync(idFile, [...ids].map(([k, id]) => `${id},${k}`).join('\n') + '\n', 'utf8');
  dirty = false;
}

const grammarId = (unit: number, i: number) => `g-${levelOfUnit(unit).toLowerCase()}-${String(unit).padStart(2, '0')}${i + 1}`;
const readingId = (unit: number) => `r-${levelOfUnit(unit).toLowerCase()}-${String(unit).padStart(3, '0')}`;

// ----- Từ -----

interface JmWord { id: string; kanji: { text: string }[]; kana: { text: string }[]; sense: { partOfSpeech: string[]; misc: string[]; gloss: { text: string }[] }[] }
function jmLookup() {
  const byPair = new Map<string, JmWord>();
  const byKana = new Map<string, JmWord>();
  const file = p('data/raw/jmdict-eng-common-3.6.2.json');
  if (!existsSync(file)) return () => undefined;
  for (const w of readJson<{ words: JmWord[] }>(file).words)
    for (const r of w.kana) {
      for (const k of w.kanji) if (!byPair.has(`${k.text}|${r.text}`)) byPair.set(`${k.text}|${r.text}`, w);
      const uk = !w.kanji.length || w.sense[0]?.misc.includes('uk');
      if (!byKana.has(r.text) || (uk && byKana.get(r.text)!.kanji.length && !byKana.get(r.text)!.sense[0].misc.includes('uk'))) byKana.set(r.text, w);
    }
  return (w: string, r: string) => (w === r ? byKana.get(r) : byPair.get(`${w}|${r}`));
}

export function hanVietTable() {
  const hv = new Map<string, string>();
  for (const line of readText(p('data/curated/hanviet.txt')).split('\n')) {
    if (line.startsWith('#')) continue;
    for (const m of line.matchAll(/(\S)([^\s]+)/g)) if (m[2] !== '-') hv.set(m[1], m[2]);
  }
  return hv;
}

/** Từ của giáo trình N5–N4 chưa có trong các gói cũ. `old`: từ của các gói cũ (từ đã có thì bài học trỏ thẳng tới đó). */
export function basicVocab(old: Vocab[], guessTopics: (v: Vocab) => string[]): Vocab[] {
  const have = new Set(old.map((v) => `${v.word}|${v.reading}`));
  const jm = jmLookup();
  const hv = hanVietTable();
  const out: Vocab[] = [];
  for (const u of readUnits())
    for (const w of u.words) {
      if (have.has(`${w.word}|${w.reading}`)) continue;
      const level = levelOfUnit(u.unit);
      const suru = /.する$/.test(w.word);
      const hit = jm(w.word, w.reading) ?? (suru ? jm(w.word.slice(0, -2), w.reading.slice(0, -2)) : undefined);
      const pos = hit?.sense[0].partOfSpeech ?? [];
      const kanji = [...new Set(w.word.match(KANJI_RE) ?? [])];
      const v: Vocab = {
        id: idOf('v', level, `${w.word}|${w.reading}`),
        ...(hit ? { jmdictId: hit.id } : {}),
        word: w.word,
        reading: w.reading,
        jlpt: level,
        pos: suru ? ['vs'] : pos.length ? pos : ['exp'],
        meaningVi: w.meaning.split(';').map((s) => s.trim()).filter(Boolean),
        meaningEn: hit?.sense[0].gloss.slice(0, 3).map((g) => g.text) ?? [],
        ...(kanji.length && kanji.every((c) => hv.has(c)) ? { hanViet: [...w.word].filter((c) => hv.has(c)).map((c) => hv.get(c)).join(' ') } : {}),
        kanji,
        examples: w.ja ? [{ ja: w.ja, vi: w.vi, source: 'curated' }] : [],
        topics: [],
        week: u.unit,
        unit: u.unit,
        source: hit ? 'jmdict+curated' : 'curated',
        license: DATA_LICENSE,
        reviewed: true
      };
      v.topics = guessTopics(v);
      out.push(v);
    }
  saveIds();
  return out;
}

// ----- Kanji -----

/** Kanji N5–N4 chưa có trong các gói cũ. */
export function basicKanji(old: Kanji[], vocab: Vocab[]): Kanji[] {
  const have = new Set(old.map((k) => k.char));
  const hv = hanVietTable();
  const vi = new Map<string, string>();
  for (const f of ['basic-kanji.txt', 'basic-kanji-2.txt'])
    for (const l of readText(p('data/curated/vi', f)).split(/\r?\n/)) if (l && !l.startsWith('#')) { const [c, m] = l.split('|'); vi.set(c, m); }
  const kd = readJson<Record<string, { strokes: number; readings_on: string[]; readings_kun: string[] }>>(p('data/raw/kanji-data.json'));
  const kata = (s: string) => s.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
  const uniq = (xs: string[]) => [...new Set(xs)];
  const out: Kanji[] = [];
  for (const u of readUnits())
    for (const c of u.kanji) {
      if (have.has(c)) continue;
      const d = kd[c];
      if (!d || !hv.has(c) || !vi.has(c)) throw new Error(`Kanji ${c} (bài ${u.unit}) thiếu ${!d ? 'dữ liệu' : !hv.has(c) ? 'âm Hán Việt' : 'nghĩa'}`);
      const level = levelOfUnit(u.unit);
      const svg = `kanjivg/${c.codePointAt(0)!.toString(16).padStart(5, '0')}.svg`;
      // từ dễ trước: N5 → N4 → N3…
      const words = vocab.filter((v) => v.kanji.includes(c)).sort((a, b) => b.jlpt.localeCompare(a.jlpt) || (a.unit ?? 99) - (b.unit ?? 99));
      out.push({
        id: idOf('k', level, c),
        char: c,
        on: uniq(d.readings_on.map(kata)).slice(0, 3),
        kun: uniq(d.readings_kun.map((k) => k.replace(/^-|-$/g, '').replace(/^([^.]+)\.(.+)$/, '$1($2)'))).slice(0, 4),
        hanViet: hv.get(c)!,
        strokes: d.strokes,
        meaningVi: vi.get(c)!,
        jlpt: level,
        // chưa tải hình nét thì để trống: app hiện chữ in, không đưa vào phần luyện viết
        strokeSvg: existsSync(p('app/public', svg)) ? svg : '',
        words: words.slice(0, 24).map((v) => v.id),
        week: u.unit,
        unit: u.unit,
        source: 'kanjidic2+curated',
        license: DATA_LICENSE,
        reviewed: true
      });
    }
  saveIds();
  return out;
}

// ----- Ngữ pháp, bài đọc, câu hỏi, danh sách bài -----

export function basicContent(vocab: Vocab[], kanji: Kanji[]) {
  const grammar: Grammar[] = [];
  const reading: Reading[] = [];
  const questions: Question[] = [];
  const units: BasicUnit[] = [];
  const wordId = new Map<string, string>();
  for (const v of vocab) { const k = `${v.word}|${v.reading}`; if (!wordId.has(k)) wordId.set(k, v.id); }
  const kanjiId = new Map(kanji.map((k) => [k.char, k.id]));
  for (const u of readUnits()) {
    const level = levelOfUnit(u.unit);
    const base = { week: u.unit, unit: u.unit, source: 'curated', reviewed: true };
    const gid = (i: number) => u.grammar[i].ref ?? grammarId(u.unit, i);
    u.grammar.forEach((g, i) => {
      if (g.ref) return;
      grammar.push({
        id: gid(i), pattern: g.pattern, level, connection: g.connection, meaningVi: g.meaning, nuance: g.nuance,
        confusedWith: g.confused.map((c) => { if (c.startsWith('g-')) return c; const [a, b] = c.split('.').map(Number); return grammarId(a, b - 1); }),
        examples: g.examples.map(([ja, vi]) => ({ ja, vi, source: 'curated' })), ...base
      });
    });
    u.reading.forEach((r) => {
      const n = stripFurigana(r.body).replace(/\s/g, '').length;
      reading.push({ id: readingId(u.unit), title: r.title, type: 'short', level, charCount: n, targetMinutes: Math.max(2, Math.round(n / 60)), vocabIds: [], glossary: [], ...base, body: r.body });
    });
    const mine: string[] = [];
    u.questions.forEach(({ at, ...q }, i) => {
      const id = `q-b${String(u.unit).padStart(2, '0')}-${level.toLowerCase()}-${String(i + 1).padStart(2, '0')}`;
      const refId = at[0] === 'g' ? gid(Number(at.slice(1)) - 1) : at[0] === 'r' ? readingId(u.unit) : undefined;
      const { script, ...rest } = q;
      questions.push({ id, ...rest, ...(refId ? { refId } : {}), ...(script ? { script: stripFurigana(script) } : {}), ...base });
      mine.push(id);
    });
    const need = <T,>(x: T | undefined, what: string): T => { if (x === undefined) throw new Error(`bài ${u.unit}: không tìm thấy ${what}`); return x; };
    units.push({
      unit: u.unit, vi: u.vi, ja: u.ja,
      vocab: u.words.map((w) => need(wordId.get(`${w.word}|${w.reading}`), w.word)),
      kanji: u.kanji.map((c) => need(kanjiId.get(c), c)),
      grammar: u.grammar.map((_, i) => gid(i)),
      questions: mine
    });
  }
  return { grammar, reading, questions, units };
}
