// F-15: tra cứu bằng Kanji, kana, romaji, âm Hán Việt hoặc nghĩa tiếng Việt.
// Nguồn: gói học N4–N1 + từ điển phụ (từ N5–N4 và từ thông dụng, xem lite.ts).
import { toHiragana, isRomaji } from 'wanakana';
import type { ContentStore } from './data-loader';
import { deinflect } from './deinflect';
import type { Extra } from './extra-types';
import { toHira, type Lite } from './lite';

export const normVi = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
const lower = (s: string) => s.normalize('NFC').toLowerCase().trim();
const JA = /[\u3040-\u30ff\u3400-\u9fff々]/;

export interface Hit {
  /** 'dict' = từ/chữ chỉ có trong từ điển phụ, không có trang chi tiết. */
  kind: 'vocab' | 'kanji' | 'grammar' | 'life' | 'dict';
  id: string;
  title: string;
  sub: string;
  score: number;
  level?: string;
  /** Nghĩa đang là tiếng Anh. */
  en?: boolean;
  /** Để phát âm. */
  reading?: string;
}

interface Row {
  hit: Omit<Hit, 'score'>;
  words: string[];
  reading: string;
  /** Từng nghĩa, giữ dấu / bỏ dấu. */
  vi: string[];
  viN: string[];
  en: string[];
  /** Âm Hán Việt bỏ dấu / giữ dấu. */
  hv: string;
  hvVi: string;
  bonus: number;
}

const BONUS: Record<string, number> = { N5: 4, N4: 3, N3: 2, N2: 1 };
/** "gặp; (bệnh) mắc, bị" → ["gặp", "mắc", "bị"] */
const senses = (s: string) =>
  lower(s)
    .replace(/[(（][^)）]*[)）]/g, ' ')
    .split(/[;,/]/)
    .map((x) => x.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

const bare = (s: string) => s.replace(/[〜～]/g, '');

function makeRow(hit: Row['hit'], words: string[], reading: string, vi: string, en: string, hv = ''): Row {
  const v = senses(vi);
  return { hit, words: words.map(bare), reading: toHira(bare(reading)), vi: v, viN: v.map(normVi), en: senses(en).map((x) => x.replace(/^to /, '')), hv: normVi(hv), hvVi: lower(hv), bonus: BONUS[hit.level ?? ''] ?? 0 };
}

const cache = new WeakMap<ContentStore, { lite: Lite | null; rows: Row[] }>();
function rowsOf(store: ContentStore, lite: Lite | null): Row[] {
  const hit = cache.get(store);
  if (hit && hit.lite === lite) return hit.rows;
  const rows: Row[] = [];
  for (const v of store.vocab.values()) {
    const meaning = v.meaningVi.join('; ');
    rows.push(
      makeRow(
        { kind: 'vocab', id: v.id, title: v.word === v.reading ? v.word : `${v.word}（${v.reading}）`, sub: meaning + (v.hanViet ? ' · ' + v.hanViet : ''), level: v.jlpt, reading: v.reading },
        [v.word, ...(v.variants ?? [])],
        v.reading,
        meaning,
        v.meaningEn.join('; '),
        v.hanViet
      )
    );
  }
  for (const [word, reading, meaning, isVi, level] of lite?.all ?? [])
    rows.push(
      makeRow(
        { kind: 'dict', id: `${word}|${reading}`, title: word === reading ? word : `${word}（${reading}）`, sub: meaning, level: level || undefined, en: !isVi, reading },
        [word],
        reading,
        isVi ? meaning : '',
        isVi ? '' : meaning
      )
    );
  cache.set(store, { lite, rows });
  return rows;
}

export type WordHit = Omit<Hit, 'score'>;
const indexCache = new WeakMap<Row[], { byWord: Map<string, WordHit>; byKana: Map<string, WordHit> }>();
/** Tra đúng một từ theo chữ hoặc theo kana; trùng thì lấy từ ở cấp thấp hơn (thông dụng hơn). */
export function wordIndex(store: ContentStore, lite: Lite | null) {
  const rows = rowsOf(store, lite);
  const hit = indexCache.get(rows);
  if (hit) return hit;
  const byWord = new Map<string, WordHit>();
  const byKana = new Map<string, WordHit>();
  // từ có nghĩa tiếng Việt trước, rồi tới cấp thấp trước; giữ thứ tự gốc khi bằng nhau
  for (const r of [...rows].sort((a, b) => Number(!!a.hit.en) - Number(!!b.hit.en) || b.bonus - a.bonus)) {
    for (const w of r.words) if (!byWord.has(w)) byWord.set(w, r.hit);
    if (!byKana.has(r.reading)) byKana.set(r.reading, r.hit);
  }
  const out = { byWord, byKana };
  indexCache.set(rows, out);
  return out;
}

const hasWord = (text: string, q: string) => ` ${text} `.includes(` ${q} `);

function meaningScore(segs: string[], q: string): number {
  let best = 0;
  segs.forEach((m, i) => {
    let s = 0;
    if (m === q) s = i === 0 ? 88 : 85;
    else if (hasWord(m, q)) s = 45 - Math.min(10, m.split(' ').length - q.split(' ').length) + (m.startsWith(q) ? 3 : 0);
    else if (` ${m}`.includes(` ${q}`)) s = 20; // đang gõ dở chữ cuối
    if (s > best) best = s;
  });
  return best;
}

export function search(store: ContentStore, raw: string, lite: Lite | null = null, extra: Pick<Extra, 'grammar' | 'life'> | null = null): Hit[] {
  const q = lower(raw).replace(/[〜～]/g, '').replace(/\s+/g, ' ').trim();
  if (!q) return [];
  const ja = JA.test(q);
  const nq = normVi(q);
  const hasMarks = nq !== q;
  let kana = '';
  if (ja) kana = toHira(q);
  else if (!hasMarks && isRomaji(q)) kana = toHiragana(q.replace(/\s/g, ''));
  if (!ja && /[a-z]/.test(kana)) kana = ''; // không phải romaji trọn vẹn
  const bases = new Set(ja || kana.length > 2 ? [...deinflect(ja ? q : kana), ...(ja ? deinflect(kana) : [])] : []);

  const run = (strict: boolean): Hit[] => {
    const hits: Hit[] = [];
    for (const r of rowsOf(store, lite)) {
      let s = 0;
      const up = (n: number) => {
        if (n > s) s = n;
      };
      if (ja) {
        r.words.forEach((w, i) => {
          if (w === q) up(i ? 95 : 100);
          else if (w.startsWith(q)) up(60 - Math.min(9, w.length - q.length));
          else if (w.includes(q)) up(30);
        });
      }
      if (kana) {
        if (r.reading === kana) up(ja ? 90 : 84);
        else if (r.reading.startsWith(kana)) up((ja ? 50 : 38) - Math.min(9, r.reading.length - kana.length));
        else if (kana.length > 1 && r.reading.includes(kana)) up(10);
      }
      if (bases.size) {
        if (r.words.some((w) => bases.has(w))) up(80);
        else if (bases.has(r.reading)) up(ja ? 72 : 66);
      }
      if (!ja) {
        up(strict ? meaningScore(r.vi, q) : meaningScore(r.viN, nq));
        if (!strict && s >= 85 && r.vi.includes(q)) s += 3; // gõ không dấu: ưu tiên nghĩa vốn không dấu
        if (strict && hasMarks) {
          // gõ đủ âm Hán Việt của cả từ ("hội nghị" → 会議): chỉ xếp sau nghĩa khớp trọn vẹn
          if (r.hvVi === q) up(q.includes(' ') ? 82 : 60);
        } else if (r.hv) {
          if (r.hv === nq) up(70);
          else if (hasWord(r.hv, nq)) up(25);
        }
        if (r.en.length && !hasMarks) {
          if (r.en.includes(q)) up(55);
          else if (r.en.some((m) => hasWord(m, q))) up(18);
        }
      }
      if (s) hits.push({ ...r.hit, score: s + r.bonus });
    }
    for (const k of store.kanji.values()) {
      let s = 0;
      // gõ dạng chia (食べます): từ gốc đứng trước từng chữ Kanji
      if (q.includes(k.char)) s = q === k.char ? 92 : 78;
      else if (!ja && normVi(k.hanViet) === nq) s = hasMarks && !lower(k.hanViet).split(/[\s,/]+/).includes(q) ? 0 : 70;
      if (!ja && !s && meaningScore(senses(k.meaningVi), q) >= 85) s = 60;
      if (kana && [...k.on, ...k.kun].some((x) => toHira(x.replace(/[()（）.\-]/g, '')) === kana)) s = Math.max(s, 40);
      if (s) hits.push({ kind: 'kanji', id: k.id, title: k.char, sub: `${k.hanViet} – ${k.meaningVi}`, score: s, level: k.jlpt });
    }
    for (const [ch, [hv, on, kun, meaning, isVi]] of Object.entries(lite?.kanji ?? {})) {
      const s = q.includes(ch) ? (q === ch ? 91 : 77) : !ja && !!hv && lower(hv).split(/[\s,/]+/).some((x) => (hasMarks ? x === q : normVi(x) === nq)) ? 65 : 0;
      if (!s) continue;
      const read = [on.length ? `音 ${on.slice(0, 3).join('・')}` : '', kun.length ? `訓 ${kun.slice(0, 3).join('・')}` : ''].filter(Boolean).join('  ');
      hits.push({ kind: 'dict', id: `kanji|${ch}`, title: ch, sub: `${hv ? hv + ' – ' : ''}${meaning}${read ? ' · ' + read : ''}`, score: s, level: 'Kanji', en: !isVi });
    }
    for (const g of [...store.grammar.values(), ...(extra?.grammar ?? [])]) {
      const pat = g.pattern.replace(/[〜～]/g, '');
      let s = 0;
      if (ja && pat.includes(q)) s = pat === q ? 95 : 48;
      else if (!ja && kana.length > 1 && pat.includes(kana)) s = pat === kana ? 83 : 36;
      if (!ja) s = Math.max(s, Math.min(50, meaningScore(strict ? senses(g.meaningVi) : senses(g.meaningVi).map(normVi), strict ? q : nq)));
      if (s) hits.push({ kind: 'grammar', id: g.id, title: g.pattern, sub: g.meaningVi, score: s, level: g.id.match(/n\d/)?.[0].toUpperCase() });
    }
    // tình huống đời sống: "khám bệnh", 病院 → trang đi khám bệnh, đứng sau từ vựng khớp hẳn
    for (const l of extra?.life ?? []) {
      const vi = strict ? senses(l.vi) : senses(l.vi).map(normVi);
      const s = ja ? (q.length > 1 && l.ja.includes(q) ? 58 : 0) : Math.min(58, meaningScore(vi, strict ? q : nq) + (vi.some((m) => hasWord(m, strict ? q : nq)) ? 12 : 0));
      if (s > 20) hits.push({ kind: 'life', id: l.id, title: l.ja, sub: l.vi, score: s });
    }
    return hits;
  };
  // Gõ có dấu thì khớp đúng dấu ("đi" không ra "dì"); không thấy gì mới bỏ dấu.
  let hits = run(hasMarks);
  if (!hits.length && hasMarks) hits = run(false);
  return hits.sort((a, b) => b.score - a.score).slice(0, 60);
}
