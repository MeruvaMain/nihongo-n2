// Nạp kho mở rộng (data/extra.json) khi cần tới lần đầu, và các phép tra cứu trong kho.
import { useCallback, useEffect, useState } from 'react';
import type { ContentStore } from './data-loader';
import type { AlikeGroup, ExtraFile, KanjiAlike, KanjiSound, Line, MultiSense, Paraphrase, PhraseGroup, VerbPair } from './extra-types';
import { withRuby } from './ruby';

let ready: ExtraFile | null = null;
let pending: Promise<ExtraFile> | null = null;
export function loadExtra(): Promise<ExtraFile> {
  pending ??= fetch('./data/extra.json', { cache: 'no-cache' })
    .then((r) => {
      if (!r.ok) throw new Error(`Không tải được extra.json (${r.status})`);
      return r.json() as Promise<ExtraFile>;
    })
    .then((x) => (ready = x))
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}

export function useExtra(): { x: ExtraFile | null; failed: boolean; retry: () => void } {
  const [x, setX] = useState(ready);
  const [failed, setFailed] = useState(false);
  const retry = useCallback(() => {
    setFailed(false);
    loadExtra().then(setX, () => setFailed(true));
  }, []);
  useEffect(() => {
    if (!ready) retry();
  }, [retry]);
  return { x, failed, retry };
}

/** Câu ví dụ thêm của một từ: chép thẳng trong kho hoặc trỏ tới ví dụ đã có trong giáo trình. */
export function moreExamples(x: ExtraFile, store: Pick<ContentStore, 'vocab' | 'grammar'>, id: string): Line[] {
  return (x.more[id] ?? []).flatMap((r): Line[] => {
    if (typeof r !== 'string') return [r];
    const [kind, ref, n] = r.split(':');
    const e = kind === 'v' ? store.vocab.get(ref)?.examples[0] : (store.grammar.get(ref) ?? x.grammar.find((g) => g.id === ref))?.examples[Number(n)];
    return e ? [[e.ja, e.vi]] : [];
  });
}

export interface WordLinks {
  groups: AlikeGroup[];
  pairs: VerbPair[];
  phrases: PhraseGroup['items'];
  same: Paraphrase[];
  multi?: MultiSense;
}
/** Mọi chỗ trong kho nói về đúng từ này (khớp cả chữ lẫn cách đọc). */
export function linksOfWord(x: ExtraFile, word: string, reading: string): WordLinks {
  const is = (w: string, r: string) => w === word && r === reading;
  const head = withRuby(word, reading);
  // cụm bắt đầu bằng từ này và ngay sau là trợ từ: 気[き]をつける là cụm của 気, không phải của 気持ち
  const phrase = (c: string) => c.startsWith(head) && /^[をがにはのでとも]/.test(c.slice(head.length));
  return {
    groups: [...x.words, ...x.homophones].filter((g) => g.items.some((i) => is(i.w, i.r))),
    pairs: x.verbPairs.filter((p) => is(p.self[0], p.self[1]) || is(p.act[0], p.act[1])),
    phrases: x.phrases.flatMap((g) => g.items.filter(([c]) => phrase(c))),
    same: x.paraphrase.flatMap((g) => g.items.filter((i) => is(i.w, i.r))),
    multi: x.multi.find((m) => is(m.w, m.r) || is(m.w, reading) && word === reading)
  };
}

export function linksOfKanji(x: ExtraFile, char: string): { alike: [number, KanjiAlike][]; sound: [number, KanjiSound][] } {
  return {
    alike: x.kanjiAlike.map((g, i): [number, KanjiAlike] => [i, g]).filter(([, g]) => g.items.some(([c]) => c === char)),
    sound: x.kanjiSound.map((g, i): [number, KanjiSound] => [i, g]).filter(([, g]) => g.chars.includes(char))
  };
}
