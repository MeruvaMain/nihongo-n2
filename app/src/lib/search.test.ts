import { describe, expect, it } from 'vitest';
import { deinflect } from './deinflect';
import { search } from './search';
import { loadBuilt } from './search.fixture';

const { store, lite } = loadBuilt();
const top = (q: string, n = 1) => search(store, q, lite).slice(0, n).map((h) => h.title);

describe('tra cứu', () => {
  it.each([
    ['đi', '行く（いく）'],
    ['ăn', '食べる（たべる）'],
    ['mua', '買う（かう）'],
    ['cái này', 'これ'],
    ['行く', '行く（いく）'],
    ['iku', '行く（いく）'],
    ['テレビ', 'テレビ'],
    ['てれび', 'テレビ'],
    ['terebi', 'テレビ'],
    ['ở đâu', 'どこ'],
    ['関係', '関係（かんけい）'],
    ['hội nghị', '会議（かいぎ）'],
    ['食べます', '食べる（たべる）'],
    ['行った', '行く（いく）']
  ])('%s → %s đứng đầu', (q, want) => expect(top(q)[0]).toBe(want));

  it.each([
    ['行った', '行く（いく）'],
    ['行きます', '行く（いく）'],
    ['食べませんでした', '食べる（たべる）'],
    ['飲んで', '飲む（のむ）'],
    ['高くない', '高い（たかい）'],
    ['書いている', '書く（かく）'],
    ['tabemashita', '食べる（たべる）'],
    ['勉強しました', '勉強（べんきょう）']
  ])('dạng chia %s ra %s', (q, want) => expect(top(q, 5)).toContain(want));

  it('gõ có dấu thì khớp đúng dấu, gõ không dấu vẫn ra', () => {
    expect(search(store, 'đi', lite).slice(0, 5).every((h) => /đi/i.test(h.sub))).toBe(true);
    expect(top('quan he', 5)).toContain('関係（かんけい）');
  });

  it('tra chữ Kanji cơ bản ngoài gói học', () => expect(search(store, '行', lite).some((h) => h.title === '行')).toBe(true));
});

describe('deinflect', () => {
  it('không trả lại chính từ gốc', () => expect(deinflect('食べる')).not.toContain('食べる'));
  it('biến đổi nhiều lớp', () => expect(deinflect('食べたくなかった')).toContain('食べる'));
});
