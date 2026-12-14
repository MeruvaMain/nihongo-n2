// F-15: tra cứu bằng Kanji, kana, romaji, âm Hán Việt hoặc nghĩa tiếng Việt.
import { toHiragana, isRomaji } from 'wanakana';
import type { ContentStore } from './data-loader';

export const normVi = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export interface Hit { kind: 'vocab' | 'kanji' | 'grammar'; id: string; title: string; sub: string; score: number }

export function search(store: ContentStore, raw: string): Hit[] {
  const q = raw.trim();
  if (!q) return [];
  const nq = normVi(q);
  const kana = isRomaji(q) ? toHiragana(q.toLowerCase()) : toHira(q);
  const hits: Hit[] = [];
  const score = (exact: boolean, starts: boolean) => (exact ? 3 : starts ? 2 : 1);

  for (const v of store.vocab.values()) {
    let s = 0;
    if (v.word.includes(q)) s = Math.max(s, score(v.word === q, v.word.startsWith(q)) + 1);
    for (const w of v.variants ?? []) if (w.includes(q)) s = Math.max(s, score(w === q, w.startsWith(q)));
    if (kana && toHira(v.reading).includes(kana)) s = Math.max(s, score(toHira(v.reading) === kana, toHira(v.reading).startsWith(kana)));
    if (v.hanViet && normVi(v.hanViet).includes(nq)) s = Math.max(s, score(normVi(v.hanViet) === nq, false));
    if (v.meaningVi.some((m) => normVi(m).includes(nq))) s = Math.max(s, v.meaningVi.some((m) => normVi(m) === nq) ? 3 : 1);
    if (v.meaningEn.some((m) => m.toLowerCase().includes(q.toLowerCase()))) s = Math.max(s, 1);
    if (s) hits.push({ kind: 'vocab', id: v.id, title: `${v.word}（${v.reading}）`, sub: `${v.meaningVi.join('; ')}${v.hanViet ? ' · ' + v.hanViet : ''}`, score: s });
  }
  for (const k of store.kanji.values()) {
    let s = 0;
    if (q.includes(k.char)) s = 4;
    if (normVi(k.hanViet) === nq) s = Math.max(s, 3);
    if (normVi(k.meaningVi).includes(nq)) s = Math.max(s, 1);
    if (kana && [...k.on, ...k.kun].some((r) => toHira(r.replace(/[()（）.]/g, '')).startsWith(kana))) s = Math.max(s, 1);
    if (s) hits.push({ kind: 'kanji', id: k.id, title: k.char, sub: `${k.hanViet} – ${k.meaningVi}`, score: s });
  }
  for (const g of store.grammar.values()) {
    let s = 0;
    const pat = g.pattern.replace(/[〜～]/g, '');
    if (pat.includes(q.replace(/[〜～]/g, '')) || (kana && pat.includes(kana))) s = 3;
    if (normVi(g.meaningVi).includes(nq)) s = Math.max(s, 1);
    if (s) hits.push({ kind: 'grammar', id: g.id, title: g.pattern, sub: g.meaningVi, score: s });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 60);
}
