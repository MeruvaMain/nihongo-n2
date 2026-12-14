// Chạm vào bất kỳ chữ Kanji nào → khung kính mờ: cách đọc (hiragana), nghĩa, Hán Việt và từng chữ Kanji riêng lẻ.
// Gắn một lần ở gốc app (bắt sự kiện click toàn trang), không cần bọc từng chữ.
// Vùng có thuộc tính data-nopop (câu hỏi chưa trả lời, mặt trước thẻ ôn…) không tra để tránh lộ đáp án.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './app-context';
import { speak } from './tts';
import type { Kanji, Vocab } from './types';

const KANJI = /[㐀-䶿一-鿿々〆ヶ]/;
const HIRA = /[ぁ-ゟ]/;
const SKIP = 'a, button:not(.option), input, textarea, select, summary, label, nav, [role="button"], [data-nopop], .kpop';

type LiteWord = [string, string, string, number];
type LiteKanji = [string, string[], string[], string, number];
interface Lite { words: Map<string, LiteWord[]>; stems: Map<string, LiteWord[]>; kanji: Record<string, LiteKanji> }

let litePromise: Promise<Lite> | null = null;
function loadLite(): Promise<Lite> {
  litePromise ??= Promise.all([
    fetch('./data/dict-lite.json', { cache: 'no-cache' }).then((r) => r.json() as Promise<LiteWord[]>),
    fetch('./data/kanji-lite.json', { cache: 'no-cache' }).then((r) => r.json() as Promise<Record<string, LiteKanji>>)
  ])
    .then(([d, kanji]) => {
      const words = new Map<string, LiteWord[]>();
      const stems = new Map<string, LiteWord[]>();
      for (const e of d) {
        push(words, e[0], e);
        const st = stemOf(e[0]);
        if (st) push(stems, st, e);
      }
      return { words, stems, kanji };
    })
    .catch((e) => {
      litePromise = null;
      throw e;
    });
  return litePromise;
}
function push<T>(m: Map<string, T[]>, k: string, v: T) {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}
/** 減らす → 減, 食べる → 食, 取り入れる → 取り入 (phần trước đuôi okurigana cuối). */
function stemOf(word: string) {
  const m = word.match(/^(.*[㐀-鿿々])([ぁ-ゟ]+)$/);
  return m ? m[1] : null;
}
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

interface Entry { word: string; reading: string; meaning: string; en: boolean; hanViet?: string }
interface Hit { start: number; end: number; entries: Entry[]; ruby: string }
interface Popup { hit: Hit; text: string; rect: DOMRect }

// ---------- Lấy chữ dưới ngón tay ----------
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  const r = d.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, offset: r.startOffset } : null;
}
function charHit(node: Text, offset: number, x: number, y: number): number | null {
  const r = document.createRange();
  for (const i of [offset, offset - 1]) {
    if (i < 0 || i >= node.length) continue;
    r.setStart(node, i);
    r.setEnd(node, i + 1);
    for (const b of r.getClientRects()) if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 4 && y <= b.bottom + 4) return i;
  }
  return null;
}

interface Ctx { text: string; map: { node: Text; i: number }[]; rubies: { start: number; end: number; rt: string }[]; idx: number }
/** Ghép chữ của cả khối (bỏ phần <rt>), nhớ vị trí từng ký tự để tô sáng và tìm từ dài nhất. */
function buildContext(hitNode: Text, hitIndex: number): Ctx | null {
  const host = hitNode.parentElement;
  if (!host) return null;
  const container = host.closest('[lang="ja"], .ja, p, li, .option, .stem') ?? host;
  const map: Ctx['map'] = [];
  const rubies: Ctx['rubies'] = [];
  let text = '';
  let idx = -1;
  const rubyStart = new Map<Element, number>();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const hitRt = host.closest('rt');
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const rt = n.parentElement?.closest('rt');
    if (rt) {
      const ruby = rt.closest('ruby');
      if (ruby && rubyStart.has(ruby)) {
        rubies.push({ start: rubyStart.get(ruby)!, end: text.length, rt: n.data });
        if (hitRt === rt) idx = rubyStart.get(ruby)!;
      }
      continue;
    }
    const ruby = n.parentElement?.closest('ruby');
    if (ruby && !rubyStart.has(ruby)) rubyStart.set(ruby, text.length);
    if (n === hitNode) idx = text.length + hitIndex;
    for (let i = 0; i < n.data.length; i++) map.push({ node: n, i });
    text += n.data;
  }
  return idx < 0 ? null : { text, map, rubies, idx };
}

// ---------- Tra từ ----------
interface Dict { byWord: Map<string, Vocab[]>; byStem: Map<string, Vocab[]>; byChar: Map<string, Kanji> }
const fromVocab = (v: Vocab): Entry => ({ word: v.word, reading: v.reading, meaning: v.meaningVi.join('; '), en: false, hanViet: v.hanViet });
const fromLite = (e: LiteWord): Entry => ({ word: e[0], reading: toHira(e[1]), meaning: e[2], en: !e[3] });

function lookup(c: Ctx, dict: Dict, lite: Lite): Hit {
  const { text, idx } = c;
  let rs = idx;
  let re = idx + 1;
  while (rs > 0 && KANJI.test(text[rs - 1])) rs--;
  while (re < text.length && KANJI.test(text[re])) re++;
  let best: { s: number; e: number; score: number; entries: Entry[] } | null = null;
  const consider = (s: number, e: number, score: number, entries: Entry[]) => {
    if (entries.length && (!best || score > best.score)) best = { s, e, score, entries };
  };
  for (let s = rs; s <= idx; s++) {
    // 1) Khớp nguyên văn dài nhất (có thể kéo dài qua kana: 気をつける, 当たり前)
    for (let e = Math.min(text.length, s + 12); e > idx; e--) {
      const sub = text.slice(s, e);
      const v = dict.byWord.get(sub);
      const l = lite.words.get(sub);
      if (v || l) {
        consider(s, e, (e - s) * 10 + (v ? 2 : 0), [...(v ?? []).map(fromVocab), ...(l ?? []).map(fromLite)]);
        break;
      }
    }
    // 2) Động từ/tính từ đã chia: 減らした → 減らす, 食べた → 食べる
    const stem = text.slice(s, re);
    const after = text.slice(re, re + 8);
    const cands: [Entry, string][] = [
      ...(dict.byStem.get(stem) ?? []).map((v) => [fromVocab(v), v.word] as [Entry, string]),
      ...(lite.stems.get(stem) ?? []).map((l) => [fromLite(l), l[0]] as [Entry, string])
    ];
    let bestOk = -1;
    let bestM = 0;
    const okEntries: Entry[] = [];
    for (const [en, word] of cands) {
      const okuri = word.slice(stem.length);
      let m = 0;
      while (m < okuri.length && okuri[m] === after[m]) m++;
      const conj = m === okuri.length - 1 && HIRA.test(after[m] ?? ''); // 書く→書いた, 高い→高かった
      if (m === 0 && !(okuri.length === 1 && HIRA.test(after[0] ?? ''))) continue;
      const k = m + (m === okuri.length ? 3 : conj ? 1 : 0);
      if (k > bestOk) {
        bestOk = k;
        bestM = m;
        okEntries.length = 0;
      }
      if (k === bestOk) okEntries.push(en);
    }
    if (okEntries.length) {
      consider(s, Math.min(text.length, re + Math.max(1, bestM)), (re - s) * 10 + bestOk * 3, okEntries);
    }
  }
  const b = best as { s: number; e: number; entries: Entry[] } | null;
  const start = b ? b.s : rs;
  const end = b ? b.e : re;
  // Cách đọc theo furigana trong bài (nếu có) để chọn đúng nghĩa khi một chữ có nhiều cách đọc
  const ruby = c.rubies.filter((r) => r.start < end && r.end > start).map((r) => r.rt).join('');
  let entries = b ? b.entries : [];
  if (ruby && entries.length > 1) {
    const rb = toHira(ruby);
    entries = [...entries].sort((x, y) => Number(y.reading.startsWith(rb)) - Number(x.reading.startsWith(rb)) || Number(x.en) - Number(y.en));
  }
  // bỏ trùng (cùng từ + cách đọc)
  const seen = new Set<string>();
  entries = entries.filter((e) => !seen.has(e.word + e.reading) && seen.add(e.word + e.reading));
  return { start, end, entries, ruby };
}

// ---------- Giao diện ----------
export function KanjiPopup() {
  const { store } = useApp();
  const [pop, setPop] = useState<Popup | null>(null);
  const [lite, setLite] = useState<Lite | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const dict = useMemo<Dict>(() => {
    const byWord = new Map<string, Vocab[]>();
    const byStem = new Map<string, Vocab[]>();
    for (const v of store.vocab.values()) {
      push(byWord, v.word, v);
      const st = stemOf(v.word);
      if (st) push(byStem, st, v);
    }
    const byChar = new Map<string, Kanji>();
    for (const k of store.kanji.values()) byChar.set(k.char, k);
    return { byWord, byStem, byChar };
  }, [store]);

  useEffect(() => {
    const close = () => {
      setPop(null);
      (CSS as unknown as { highlights?: Map<string, unknown> }).highlights?.delete('kanji-pop');
    };
    const onClick = (ev: MouseEvent) => {
      const t = ev.target as Element | null;
      if (t?.closest('.kpop')) return;
      const open = !!document.querySelector('.kpop');
      const found = t && !t.closest(SKIP) ? findAt(ev.clientX, ev.clientY) : null;
      if (!found) {
        if (open) {
          ev.stopPropagation();
          ev.preventDefault();
          close();
        }
        return;
      }
      ev.stopPropagation();
      ev.preventDefault();
      void loadLite()
        .catch(() => ({ words: new Map(), stems: new Map(), kanji: {} }) as Lite)
        .then((l) => {
          setLite(l);
          const hit = lookup(found, dict, l);
          const r = document.createRange();
          const a = found.map[hit.start];
          const z = found.map[hit.end - 1];
          r.setStart(a.node, a.i);
          r.setEnd(z.node, z.i + 1);
          const hl = (window as unknown as { Highlight?: new (r: Range) => unknown }).Highlight;
          if (hl) (CSS as unknown as { highlights?: Map<string, unknown> }).highlights?.set('kanji-pop', new hl(r));
          setPos(null);
          setPop({ hit, text: found.text.slice(hit.start, hit.end), rect: r.getBoundingClientRect() });
        });
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, { passive: true });
    window.addEventListener('resize', close);
    window.addEventListener('hashchange', close);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('hashchange', close);
    };
  }, [dict]);

  useLayoutEffect(() => {
    if (!pop || !ref.current) return;
    const h = ref.current.offsetHeight;
    const w = ref.current.offsetWidth;
    const { rect } = pop;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12);
    const below = rect.bottom + 10;
    const above = rect.top - 10 - h;
    const useAbove = below + h > vh - 12 && above > 12;
    setPos({ left, top: useAbove ? above : Math.min(below, Math.max(12, vh - h - 12)), above: useAbove });
  }, [pop]);

  if (!pop) return null;
  const { hit, text } = pop;
  const main = hit.entries[0];
  const word = main?.word ?? text;
  const reading = main?.reading ?? toHira(hit.ruby);
  const chars = [...new Set([...word].filter((ch) => KANJI.test(ch) && ch !== '々'))];
  const others = hit.entries.slice(1, 4);
  const hv = main?.hanViet || chars.map((ch) => dict.byChar.get(ch)?.hanViet || lite?.kanji[ch]?.[0] || '').filter(Boolean).join(' ');

  return (
    <div
      ref={ref}
      className={`kpop ${pos ? (pos.above ? 'above' : 'below') : 'measuring'}`}
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0 }}
      role="dialog"
      aria-label={`Tra từ ${word}`}
      lang="vi"
    >
      <div className="kpop-head">
        <div className="grow">
          <div className="kpop-word" lang="ja">{word}</div>
          {reading && <div className="kpop-reading" lang="ja">{reading}</div>}
        </div>
        {reading && (
          <button className="kpop-btn" aria-label="Phát âm" onClick={() => speak(reading)}>
            🔊
          </button>
        )}
        <button className="kpop-btn" aria-label="Đóng" onClick={() => setPop(null)}>
          ✕
        </button>
      </div>
      {main ? (
        <div className="kpop-meaning">
          {main.en && <span className="kpop-tag">EN</span>} {main.meaning}
        </div>
      ) : (
        <div className="kpop-meaning muted">Chưa có trong từ điển – xem nghĩa từng chữ bên dưới.</div>
      )}
      {hv && <div className="kpop-hv">{hv}</div>}
      {others.length > 0 && (
        <div className="kpop-others">
          {others.map((o) => (
            <div key={o.word + o.reading}>
              <span lang="ja">{o.word}（{o.reading}）</span> {o.meaning}
            </div>
          ))}
        </div>
      )}
      {chars.length > 0 && (
        <div className="kpop-kanji">
          {chars.map((ch) => {
            const k = dict.byChar.get(ch);
            const l = lite?.kanji[ch];
            const on = k?.on ?? l?.[1] ?? [];
            const kun = k?.kun ?? l?.[2] ?? [];
            return (
              <div key={ch} className="kpop-k">
                <div className="kpop-kc" lang="ja">{ch}</div>
                <div className="grow">
                  <div>
                    <b>{k?.hanViet || l?.[0] || '—'}</b> {k ? k.meaningVi : l ? (l[4] ? l[3] : <span className="muted">{l[3]}</span>) : ''}
                  </div>
                  <div className="kpop-onkun" lang="ja">
                    {on.length > 0 && <span>音 {on.slice(0, 3).join('・')}</span>}
                    {kun.length > 0 && <span>訓 {kun.slice(0, 3).join('・')}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function findAt(x: number, y: number): Ctx | null {
  const c = caretAt(x, y);
  if (!c || c.node.nodeType !== Node.TEXT_NODE) return null;
  const node = c.node as Text;
  if (node.parentElement?.closest(SKIP)) return null;
  const i = charHit(node, c.offset, x, y);
  if (i === null) return null;
  const inRt = !!node.parentElement?.closest('rt');
  if (!inRt && !KANJI.test(node.data[i])) return null;
  const ctx = buildContext(node, inRt ? 0 : i);
  if (!ctx || !KANJI.test(ctx.text[ctx.idx] ?? '')) return null;
  return ctx;
}
