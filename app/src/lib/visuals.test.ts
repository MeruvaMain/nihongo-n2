import { describe, expect, it } from 'vitest';
import { allScenes, SCENES } from './grammar-scenes';
import { allPictures, MOTIONS } from './pictures';
import { loadBuilt } from './search.fixture';
import { parseLine } from './tts';

const { store } = loadBuilt();

describe('hình minh họa', () => {
  it('từ có hình đều có trong kho từ, chuyển động đều hợp lệ', () => {
    const words = new Set([...store.vocab.values()].map((v) => v.word));
    const pics = [...allPictures()];
    expect(pics.filter(([w]) => !words.has(w)).map(([w]) => w)).toEqual([]);
    expect(pics.filter(([, p]) => p.motion && !MOTIONS.includes(p.motion)).map(([w]) => w)).toEqual([]);
    expect(pics.length).toBeGreaterThan(1200);
  });
  it('sơ đồ ngữ pháp trỏ đúng mẫu có thật', () => {
    const list = [...allScenes()];
    expect(list.filter(([id]) => !store.grammar.has(id)).map(([id]) => id)).toEqual([]);
    expect(list.flatMap(([, s]) => s).filter((s) => !(s in SCENES))).toEqual([]);
    console.log('ngữ pháp có sơ đồ', list.length, '/', store.grammar.size, 'thiếu:', [...store.grammar.keys()].filter((id) => !allScenes().has(id)).join(' '));
  });
  it('tách người nói trong lời thoại', () => {
    expect(parseLine('女：はい。')).toEqual({ who: '女', text: 'はい。', male: false });
    expect(parseLine('男：いいえ。').male).toBe(true);
    expect(parseLine('会議は三時です。').who).toBe('');
  });
});
