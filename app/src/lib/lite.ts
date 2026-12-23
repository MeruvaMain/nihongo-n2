// Từ điển phụ (dict-lite.json, kanji-lite.json): từ N5–N4 và từ thông dụng ngoài gói học. Dùng chung cho trang Tra cứu và popup Kanji.

/** [từ, cách đọc, nghĩa, 1 nếu nghĩa tiếng Việt, 'N5' | 'N4' | ''] */
export type LiteWord = [string, string, string, number, string];
/** [Hán Việt, âm on, âm kun, nghĩa, 1 nếu nghĩa tiếng Việt] */
export type LiteKanji = [string, string[], string[], string, number];
export interface Lite {
  all: LiteWord[];
  words: Map<string, LiteWord[]>;
  stems: Map<string, LiteWord[]>;
  kanji: Record<string, LiteKanji>;
}

export function push<T>(m: Map<string, T[]>, k: string, v: T) {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}
/** 減らす → 減, 食べる → 食, 取り入れる → 取り入 (phần trước đuôi okurigana cuối). */
export function stemOf(word: string) {
  const m = word.match(/^(.*[㐀-鿿々])([ぁ-ゟ]+)$/);
  return m ? m[1] : null;
}
export const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

let litePromise: Promise<Lite> | null = null;
export function loadLite(): Promise<Lite> {
  const get = async <T>(file: string) => {
    const r = await fetch(`./data/${file}`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`Không tải được ${file} (${r.status})`);
    return (await r.json()) as T;
  };
  litePromise ??= Promise.all([get<LiteWord[]>('dict-lite.json'), get<Record<string, LiteKanji>>('kanji-lite.json')])
    .then(([all, kanji]) => {
      const words = new Map<string, LiteWord[]>();
      const stems = new Map<string, LiteWord[]>();
      for (const e of all) {
        push(words, e[0], e);
        const st = stemOf(e[0]);
        if (st) push(stems, st, e);
      }
      return { all, words, stems, kanji };
    })
    .catch((e) => {
      litePromise = null;
      throw e;
    });
  return litePromise;
}
