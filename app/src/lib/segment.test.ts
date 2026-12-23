import { describe, expect, it } from 'vitest';
import { loadBuilt } from './search.fixture';
import { looksLikeSentence, segment } from './segment';
import { sharedText } from './share';

const { store, lite } = loadBuilt();
const words = (s: string) => segment(store, s, lite).map((t) => t.hit.title.replace(/（.*/, ''));

describe('tách câu', () => {
  it.each([
    ['昨日友達と映画を見に行きました', ['昨日', '友達', '映画', '見る', '行く']],
    ['これはなにですか', ['これ', '何']],
    ['会議の資料を準備しておいてください', ['会議', '資料', '準備']],
    ['電車が遅れたので、約束に間に合わなかった。', ['電車', '遅れる', '約束', '間に合う']],
    ['彼は経験が豊富で、みんなに信頼されている', ['彼', '経験', '豊富', '信頼']],
    ['新しいスマホを買いたいです', ['新しい', '買う']],
    ['先生は研究室にいらっしゃいます', ['先生', '研究室', 'いらっしゃる']],
    ['食べ終わったら、お皿を運んでね', ['食べる', '終わる', '運ぶ']]
  ])('%s', (s, want) => {
    const got = words(s);
    for (const w of want) expect(got).toContain(w);
  });
  it('không bịa từ Kanji từ mẩu hiragana', () => {
    expect(words('群衆の中で迷子になった')).toEqual(['群衆', '中', '迷子']);
    expect(words('外で遊んだほうがいいと言った')).not.toContain('邦画');
  });
  it('tìm được từ gốc trong hầu hết câu ví dụ của app', () => {
    const list = [...store.vocab.values()].filter((_, i) => i % 6 === 0 && _.examples.length);
    const ok = list.filter((v) => segment(store, v.examples[0].ja, lite).some((t) => t.hit.id === v.id || t.hit.title.startsWith(v.word)));
    expect(ok.length / list.length).toBeGreaterThan(0.95);
  });
  it('không lỗi với chữ lạ, chuỗi rỗng, chữ Latin', () => {
    expect(words('')).toEqual([]);
    expect(words('hello 123 !!!')).toEqual([]);
    expect(looksLikeSentence('食べる')).toBe(false);
    expect(looksLikeSentence('quan hệ giữa')).toBe(false);
  });
});

describe('chia sẻ từ app khác', () => {
  it('bỏ đường link và dấu ngoặc', () => {
    expect(sharedText('?text=' + encodeURIComponent('"会議の資料" https://example.com/a?b=1'))).toBe('会議の資料');
    expect(sharedText('?title=%E4%BC%9A%E8%AD%B0')).toBe('会議');
    expect(sharedText('?x=1')).toBe('');
  });
});
