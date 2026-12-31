// Dữ liệu đã build, dùng cho test tra cứu.
import { readFileSync } from 'node:fs';
import type { ContentStore } from './data-loader';
import type { Lite } from './lite';
import { search } from './search';

const read = (f: string) => JSON.parse(readFileSync(`data/build/${f}.json`, 'utf8'));

export function loadBuilt(): { store: ContentStore; lite: Lite } {
  const all = (k: string) => new Map(['n5', 'n4', 'n3', 'n2', 'n1'].flatMap((l) => read(`${k}-${l}`)).map((x: { id: string }) => [x.id, x]));
  return {
    store: { vocab: all('vocab'), kanji: all('kanji'), grammar: all('grammar') } as unknown as ContentStore,
    lite: { all: read('dict-lite'), words: new Map(), stems: new Map(), kanji: read('kanji-lite') }
  };
}

/** Từ trong danh sách tanos của một cấp mà trang Tra cứu không ra kết quả đúng có nghĩa tiếng Việt. */
export function missingWords(level: string): string[] {
  const { store, lite } = loadBuilt();
  const missing: string[] = [];
  for (const line of readFileSync(`data/raw/tanos/${level}.csv`, 'utf8').trim().split(/\r?\n/).slice(1)) {
    const forms = line
      .split(',')[0]
      .replace(/["～〜\s]|\([^)]*\)/g, '')
      .split(/[;；]/)
      .filter(Boolean);
    if (!forms.some((f) => search(store, f, lite).some((h) => !h.en && h.score >= 72))) missing.push(forms.join(';'));
  }
  return missing;
}
