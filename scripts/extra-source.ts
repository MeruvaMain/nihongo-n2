// Đọc data/curated/extra/*.txt → Extra. Dùng chung cho build-extra, check-extra và bài kiểm.
import type { AlikeGroup, Extra, KanjiAlike, LifeMonth, LifeScene, Line, MultiSense, PhraseGroup, Word3, WordSet } from '../app/src/lib/extra-types';
import type { Grammar, Level } from '../app/src/lib/types';
import { basename } from 'node:path';
import { listFiles, p, readText } from './common';

const dir = (...a: string[]) => p('data/curated/extra', ...a);
const lines = (f: string) => readText(f).split(/\r?\n/).map((l) => l.trim());
const cut = (l: string, n: number, where: string) => {
  const a = l.split('|').map((x) => x.trim());
  if (a.length !== n) throw new Error(`${where}: cần ${n} phần, có ${a.length} – ${l}`);
  return a;
};
/** "từ đọc nghĩa nhiều chữ" → [từ, đọc, nghĩa] */
const word3 = (s: string, where: string): Word3 => {
  const m = s.trim().match(/^(\S+)\s+(\S+)\s+(.+)$/);
  if (!m) throw new Error(`${where}: cần "từ đọc nghĩa" – ${s}`);
  return [m[1], m[2], m[3]];
};

function life(): LifeScene[] {
  const out: LifeScene[] = [];
  for (const f of listFiles(dir('life'), '.txt'))
    for (const l of lines(f)) {
      if (!l) continue;
      const at = `${basename(f)} (${out.at(-1)?.id ?? ''})`;
      const cur = out.at(-1);
      const body = l.slice(2);
      if (l.startsWith('# ')) {
        const [id, icon, group, vi, ja] = cut(body, 5, at);
        out.push({ id, icon, group, vi, ja, words: [], hear: [], say: [], talk: [], tips: [] });
      } else if (l.startsWith('W ')) { const [w, r, vi] = cut(body, 3, at); cur!.words.push([w, r || w, vi]); }
      else if (l.startsWith('< ')) cur!.hear.push(cut(body, 2, at) as Line);
      else if (l.startsWith('> ')) cur!.say.push(cut(body, 2, at) as Line);
      else if (l.startsWith('D ')) cur!.talk.push(cut(body, 3, at) as [string, string, string]);
      else if (l.startsWith('T ')) cur!.tips.push(body);
      else throw new Error(`${at}: dòng lạ – ${l}`);
    }
  return out;
}

function months(): LifeMonth[] {
  const out: LifeMonth[] = [];
  for (const l of lines(dir('months.txt'))) {
    if (!l) continue;
    const cur = out.at(-1);
    const at = `months.txt (${cur?.month ?? ''})`;
    const body = l.slice(2);
    if (l.startsWith('# ')) {
      const [m, vi, old, r] = cut(body, 4, at);
      out.push({ month: Number(m), vi, old: `${old}[${r}]`, days: [], events: [], words: [], say: [], tips: [] });
    } else if (l.startsWith('H ')) cur!.days.push(cut(body, 3, at) as [string, string, string]);
    else if (l.startsWith('E ')) cur!.events.push(cut(body, 3, at) as [string, string, string]);
    else if (l.startsWith('W ')) { const [w, r, vi] = cut(body, 3, at); cur!.words.push([w, r || w, vi]); }
    else if (l.startsWith('S ')) cur!.say.push(cut(body, 2, at) as Line);
    else if (l.startsWith('T ')) cur!.tips.push(body);
    else throw new Error(`${at}: dòng lạ – ${l}`);
  }
  return out;
}

function alike(file: string, prefix: string, hasReading: boolean): AlikeGroup[] {
  const out: AlikeGroup[] = [];
  for (const l of lines(dir(file))) {
    if (!l) continue;
    const cur = out.at(-1);
    const at = `${file} (${cur?.title ?? ''})`;
    const body = l.slice(2);
    if (l.startsWith('# ')) {
      const [level, title] = cut(body, 2, at);
      out.push({ id: `${prefix}${out.length + 1}`, level: level as Level, title, items: [] });
    } else if (l.startsWith('* ')) {
      const a = cut(body, hasReading ? 5 : 4, at);
      const [w, r, note, ja, vi] = hasReading ? a : [a[0], '', a[1], a[2], a[3]];
      cur!.items.push({ w, r: r || (hasReading ? w : ''), note, ja, vi });
    } else if (l.startsWith('! ')) cur!.tip = body;
    else throw new Error(`${at}: dòng lạ – ${l}`);
  }
  return out;
}

function kanjiAlike(): KanjiAlike[] {
  return lines(dir('kanji-alike.txt')).filter(Boolean).map((l) => {
    const [body, tip] = l.split(' ! ');
    const items = body.split(' / ').map((s) => {
      const m = s.trim().match(/^(\S)\s+(\S+)\s+(\S+)\s+(.+)$/u);
      if (!m) throw new Error(`kanji-alike.txt: ${s}`);
      return [m[1], m[2], m[3], m[4]] as [string, string, string, string];
    });
    return { items, ...(tip ? { tip: tip.trim() } : {}) };
  });
}

function sets(): WordSet[] {
  return listFiles(dir('lists'), '.txt').map((f) => {
    const id = basename(f, '.txt').replace(/^\d+-/, '');
    const ls = lines(f).filter(Boolean);
    const [title, note] = cut(ls[0].slice(2), 2, basename(f));
    return { id, title, note, items: ls.slice(1).map((l) => { const [w, r, ...rest] = cut(l, 5, basename(f)); return [w, r || w, rest[0], rest[1], rest[2]] as WordSet['items'][number]; }) };
  });
}

function phrases(): PhraseGroup[] {
  const out: PhraseGroup[] = [];
  for (const l of lines(dir('pairs.txt'))) {
    if (!l) continue;
    if (l.startsWith('# ')) out.push({ title: l.slice(2), items: [] });
    else out.at(-1)!.items.push(cut(l, 4, 'pairs.txt') as [string, string, string, string]);
  }
  return out;
}

function paraphrase(): Extra['paraphrase'] {
  const out: Extra['paraphrase'] = [];
  for (const l of lines(dir('paraphrase.txt'))) {
    if (!l) continue;
    if (l.startsWith('# ')) { out.push({ title: l.slice(2), items: [] }); continue; }
    const [w, r, same, vi, ja, v] = cut(l, 6, 'paraphrase.txt');
    out.at(-1)!.items.push({ w, r: r || w, same, vi, ex: [ja, v] });
  }
  return out;
}

function multi(): MultiSense[] {
  const out: MultiSense[] = [];
  for (const l of lines(dir('multi.txt'))) {
    if (!l) continue;
    if (l.startsWith('# ')) { const [w, r, vi] = cut(l.slice(2), 3, 'multi.txt'); out.push({ w, r: r || w, vi, uses: [] }); }
    else out.at(-1)!.uses.push(cut(l.slice(2), 3, 'multi.txt') as [string, string, string]);
  }
  return out;
}

function grammar(): Grammar[] {
  const out: Grammar[] = [];
  for (const lvl of ['n4', 'n3', 'n2', 'n1'])
    for (const l of lines(dir(`grammar-${lvl}.txt`))) {
      if (!l) continue;
      const cur = out.at(-1);
      const at = `grammar-${lvl}.txt (${cur?.pattern ?? ''})`;
      if (l.startsWith('## ')) {
        const [slug, pattern, meaningVi] = cut(l.slice(3), 3, at);
        out.push({ id: `x-${lvl}-${slug}`, pattern, level: lvl.toUpperCase() as Level, connection: [], meaningVi, nuance: '', confusedWith: [], examples: [], week: 0, source: 'curated', reviewed: false });
      } else if (l.startsWith('+ ')) cur!.connection.push(l.slice(2));
      else if (l.startsWith('~ ')) cur!.nuance += (cur!.nuance ? ' ' : '') + l.slice(2);
      else if (l.startsWith('- ')) { const [ja, vi] = cut(l.slice(2), 2, at); cur!.examples.push({ ja, vi, source: 'curated' }); }
      else throw new Error(`${at}: dòng lạ – ${l}`);
    }
  return out;
}

export function readExtra(): Extra {
  const rows = (f: string) => lines(dir(f)).filter((l) => l && !l.startsWith('#'));
  return {
    life: life(),
    months: months(),
    words: alike('words.txt', 'w', true),
    patterns: alike('grammar-compare.txt', 'p', false),
    homophones: alike('homophones.txt', 'h', true),
    kanjiAlike: kanjiAlike(),
    kanjiSound: rows('kanji-sound.txt').map((l) => { const [part, on, chars, other] = cut(l, 4, 'kanji-sound.txt'); return { part, on, chars: chars.split(' '), ...(other ? { other } : {}) }; }),
    kanjiWords: Object.fromEntries(rows('kanji-words.txt').map((l) => { const i = l.indexOf(' '); return [l.slice(0, i), l.slice(i + 1).split('; ').map((s) => word3(s, 'kanji-words.txt'))]; })),
    sets: sets(),
    verbPairs: rows('verb-pairs.txt').map((l) => {
      const [a, ar, b, br, vi, aj, av, bj, bv] = cut(l, 9, 'verb-pairs.txt');
      const [v1, v2] = vi.split(' / ');
      return { self: [a, ar, v1] as Word3, selfEx: [aj, av] as Line, act: [b, br, v2 ?? v1] as Word3, actEx: [bj, bv] as Line };
    }),
    phrases: phrases(),
    paraphrase: paraphrase(),
    multi: multi(),
    affix: rows('affix.txt').map((l) => { const [form, reading, vi, ws] = cut(l, 4, 'affix.txt'); return { form, reading, vi, words: ws.split('; ').map((s) => word3(s, 'affix.txt')) }; }),
    counters: rows('counters.txt').map((l) => {
      const [unit, use, reads, ask, ja, vi, note] = cut(l, 7, 'counters.txt');
      const mark = (s: string): [string, number] => (s.startsWith('*') ? [s.slice(1), 1] : [s, 0]);
      return { unit, use, reads: reads.split(' ').map(mark), ask: mark(ask), ex: [ja, vi] as Line, ...(note ? { note } : {}) };
    }),
    keigo: rows('keigo.txt').map((l) => {
      const [w, r, vi, up, down, uj, uv, dj, dv] = cut(l, 9, 'keigo.txt');
      return { word: [w, r || w, vi] as Word3, up, down, ...(uj ? { upEx: [uj, uv] as Line } : {}), ...(dj ? { downEx: [dj, dv] as Line } : {}) };
    }),
    grammar: grammar()
  };
}

/** Mọi câu tiếng Nhật trong kho (có furigana), kèm nơi xuất hiện: dùng để kiểm và để ghép câu ví dụ cho từ vựng. */
export function allLines(x: Extra): { at: string; ja: string; vi: string; kind: 'câu' | 'cụm' }[] {
  const out: { at: string; ja: string; vi: string; kind: 'câu' | 'cụm' }[] = [];
  const add = (at: string, ja: string, vi: string, kind: 'câu' | 'cụm' = 'câu') => out.push({ at, ja, vi, kind });
  for (const s of x.life) {
    for (const [j, v] of s.hear) add(`life:${s.id}<`, j, v);
    for (const [j, v] of s.say) add(`life:${s.id}>`, j, v);
    for (const [, j, v] of s.talk) add(`life:${s.id}D`, j, v);
  }
  for (const m of x.months) {
    for (const [, j, v] of [...m.days, ...m.events]) add(`tháng ${m.month}`, j, v, 'cụm');
    for (const [j, v] of m.say) add(`tháng ${m.month}`, j, v);
  }
  for (const g of [...x.words, ...x.patterns, ...x.homophones]) for (const i of g.items) add(`${g.id}:${i.w}`, i.ja, i.vi);
  for (const s of x.sets) for (const [w, , , j, v] of s.items) add(`${s.id}:${w}`, j, v);
  for (const v of x.verbPairs) { add(`cặp:${v.self[0]}`, ...v.selfEx); add(`cặp:${v.act[0]}`, ...v.actEx); }
  for (const g of x.phrases) for (const [c, m, j, v] of g.items) { add(`cụm:${c}`, c, m, 'cụm'); add(`cụm:${c}`, j, v); }
  for (const g of x.paraphrase) for (const i of g.items) { add(`tương đương:${i.w}`, i.same, i.vi, 'cụm'); add(`tương đương:${i.w}`, ...i.ex); }
  for (const m of x.multi) for (const [, j, v] of m.uses) add(`nhiều nghĩa:${m.w}`, j, v);
  for (const c of x.counters) add(`đếm:${c.unit}`, ...c.ex);
  for (const k of x.keigo) {
    if (k.up) add(`kính:${k.word[0]}`, k.up, k.word[2], 'cụm');
    if (k.down) add(`kính:${k.word[0]}`, k.down, k.word[2], 'cụm');
    if (k.upEx) add(`kính:${k.word[0]}`, ...k.upEx);
    if (k.downEx) add(`kính:${k.word[0]}`, ...k.downEx);
  }
  for (const g of x.grammar) for (const e of g.examples) add(g.id, e.ja, e.vi);
  return out;
}

/** Mọi từ kèm cách đọc trong kho: [nơi, từ, đọc, nghĩa] */
export function allWords(x: Extra): [string, string, string, string][] {
  const out: [string, string, string, string][] = [];
  for (const s of x.life) for (const w of s.words) out.push([`life:${s.id}`, ...w]);
  for (const m of x.months) for (const w of m.words) out.push([`tháng ${m.month}`, ...w]);
  for (const g of [...x.words, ...x.homophones]) for (const i of g.items) out.push([g.id, i.w, i.r, i.note]);
  for (const g of x.paraphrase) for (const i of g.items) out.push(['tương đương', i.w, i.r, i.vi]);
  for (const m of x.multi) out.push(['nhiều nghĩa', m.w, m.r, m.vi]);
  for (const g of x.kanjiAlike) for (const [, ...w] of g.items) out.push(['kanji-alike', ...w]);
  for (const [c, ws] of Object.entries(x.kanjiWords)) for (const w of ws) out.push([`kanji:${c}`, ...w]);
  for (const s of x.sets) for (const [w, r, v] of s.items) out.push([s.id, w, r, v]);
  for (const v of x.verbPairs) { out.push(['cặp', ...v.self]); out.push(['cặp', ...v.act]); }
  for (const a of x.affix) for (const w of a.words) out.push([`affix:${a.form}`, ...w]);
  for (const k of x.keigo) out.push(['kính', ...k.word]);
  return out;
}
