// Kho mở rộng: mọi nhóm đều ra được câu luyện hợp lệ, mọi chỗ nối sang giáo trình đều có thật.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { linksOfKanji, linksOfWord, moreExamples } from './extra';
import { counterQuiz, homophoneQuiz, kanjiAlikeQuiz, kanjiSoundQuiz, lifeQuiz, locate, multiQuiz, nuanceQuiz, overlap, pairQuiz, paraphraseQuiz, phraseQuiz, setQuiz, wordsQuiz } from './extra-quiz';
import type { ExtraFile } from './extra-types';
import type { Mcq } from './quiz';
import { loadBuilt } from './search.fixture';
import { plain } from './text';
import { backTo, walk } from './trail';

const x: ExtraFile = JSON.parse(readFileSync('data/build/extra.json', 'utf8'));
const { store } = loadBuilt();
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const onOf = (c: string) => [...store.kanji.values()].find((k) => k.char === c)?.on ?? [];

function good(where: string, qs: Mcq[], least: number) {
  expect(qs.length, `${where}: thiếu câu`).toBeGreaterThanOrEqual(least);
  for (const q of qs) {
    const at = `${where}: ${plain(q.stem)}`;
    expect(q.free, at).toBe(true);
    expect(new Set(q.options.map(plain)).size, `${at} trùng lựa chọn ${q.options}`).toBe(q.options.length);
    expect(q.options.length, at).toBeGreaterThanOrEqual(2);
    expect(q.options[q.answer], at).toBeTruthy();
    expect(q.stem.trim() && q.explanationVi.trim() && q.prompt, at).toBeTruthy();
    expect(q.explanationVi, at).not.toMatch(/\[/);
  }
}

describe('câu luyện của kho mở rộng', () => {
  it('đời sống và từng tháng', () => {
    for (const s of x.life) for (let r = 1; r < 4; r++) good(s.id, lifeQuiz(s, seeded(r)), 7);
    for (const m of x.months) good(`tháng ${m.month}`, wordsQuiz(m.words, 8, seeded(m.month)), 4);
  });
  it('nhóm dễ nhầm', () => {
    for (const g of [...x.words, ...x.patterns]) good(g.id, nuanceQuiz(g, seeded(3)), Math.min(2, g.items.length));
    for (const g of x.homophones) good(g.id, homophoneQuiz(g, seeded(5)), g.items.length);
    for (const g of x.kanjiAlike) good(g.items.map((i) => i[0]).join(''), kanjiAlikeQuiz(g, seeded(7)), g.items.length);
    for (const g of x.kanjiSound) good(g.part + g.on, kanjiSoundQuiz(g, x.kanjiSound, onOf, seeded(9)), 1);
  });
  it('từ đồng âm: câu cho thấy cách đọc chứ không lộ chữ', () => {
    for (const g of x.homophones)
      for (const q of homophoneQuiz(g, seeded(11))) {
        const u = q.stem.match(/<u>(.*?)<\/u>/)![1];
        expect(u, q.stem).toMatch(/^[ぁ-ゖー]+$/);
      }
  });
  it('bộ từ', () => {
    for (const s of x.sets) if (s.id !== 'tu-noi') for (let r = 1; r < 4; r++) good(s.id, setQuiz(s.id, s.items, seeded(r)), 8);
    good('cặp', pairQuiz(x.verbPairs, 200, seeded(2)), 60);
    for (const g of x.phrases) good(g.title, phraseQuiz(g, 99, seeded(4)), 8);
    for (const g of x.paraphrase) good(g.title, paraphraseQuiz(g.items, 99, seeded(6)), g.items.length);
    good('nhiều nghĩa', multiQuiz(x.multi, 999, seeded(8)), 60);
    good('đếm', counterQuiz(x.counters, 99, seeded(10)), 20);
    good('tiền tố', wordsQuiz(x.affix.flatMap((a) => a.words), 8, seeded(12)), 8);
  });
  it('lựa chọn sai không chung nghĩa với đáp án', () => {
    expect(overlap('nhưng (văn viết)', 'thế nhưng')).toBe(true);
    expect(overlap('bực bội, sốt ruột', 'háo hức, nôn nao')).toBe(false);
    for (const s of x.sets) for (const q of setQuiz(s.id, s.items, seeded(20))) if (q.format === 'meaning') q.options.forEach((o, i) => i !== q.answer && expect(overlap(o, q.options[q.answer]), `${q.stem}: ${o}`).toBe(false));
  });
  it('tìm được từ đã chia trong câu', () => {
    expect(locate('時間[じかん]を計[はか]った。', '計る', 'はかる')).toEqual({ at: 8, part: '計[はか]' });
    expect(locate('犬[いぬ]がいる。', '計る', 'はかる')).toBeNull();
  });
});

describe('nối với giáo trình', () => {
  it('câu ví dụ thêm trỏ đúng chỗ và có chứa từ đó', () => {
    let n = 0;
    for (const [id, refs] of Object.entries(x.more)) {
      const v = store.vocab.get(id);
      expect(v, id).toBeTruthy();
      const lines = moreExamples(x, store, id);
      expect(lines.length, id).toBe(refs.length);
      for (const [ja, vi] of lines) {
        const stem = /[ぁ-ゖ]$/.test(v!.word) && v!.word.length > 1 ? v!.word.slice(0, -1) : v!.word;
        expect(plain(ja), `${v!.word}`).toContain(stem);
        expect(plain(ja)).not.toBe(plain(v!.examples[0].ja));
        expect(vi.trim()).toBeTruthy();
        n++;
      }
    }
    expect(n).toBeGreaterThan(3000);
  });
  it('mẫu ngữ pháp nối đúng nhóm so sánh', () => {
    const groups = new Set(x.patterns.map((g) => g.id));
    for (const [id, gs] of Object.entries(x.compare)) {
      expect(store.grammar.has(id) || x.grammar.some((g) => g.id === id), id).toBe(true);
      for (const g of gs) expect(groups.has(g), `${id} → ${g}`).toBe(true);
    }
  });
  it('mẫu thêm không trùng id với giáo trình và đủ phần', () => {
    for (const g of x.grammar) {
      expect(store.grammar.has(g.id)).toBe(false);
      expect(g.examples.length).toBeGreaterThanOrEqual(3);
    }
  });
  it('trang từ và trang Kanji tìm thấy phần liên quan', () => {
    expect(linksOfWord(x, '知る', 'しる').groups.map((g) => g.title)).toContain('Biết');
    expect(linksOfWord(x, '気', 'き').phrases.length).toBeGreaterThan(5);
    expect(linksOfWord(x, '気', 'き').phrases.every(([c]) => c.startsWith('気[き]'))).toBe(true);
    expect(linksOfWord(x, '開ける', 'あける').pairs).toHaveLength(1);
    expect(linksOfKanji(x, '待').alike[0][1].items.map((i) => i[0])).toContain('持');
    expect(linksOfKanji(x, '清').sound[0][1].on).toBe('セイ');
  });
  it('chữ N1 chưa có từ nào trong giáo trình đều có từ ví dụ', () => {
    for (const k of store.kanji.values()) if (!k.words.length && !k.basicWords?.length) expect(x.kanjiWords[k.char]?.length, k.char).toBeGreaterThan(0);
  });
});

it('nút ← về trang vừa xem, không thì về trang cha', () => {
  walk('/more'); walk('/vocab'); walk('/vocab/a');
  expect(backTo('/vocab')).toBe('/vocab');
  walk('/alike/w5');
  expect(backTo('/alike')).toBe('/vocab/a');
  walk('/vocab/a'); // bấm ←
  expect(backTo('/vocab')).toBe('/vocab');
  walk('/vocab'); walk('/search'); walk('/kanji/b');
  expect(backTo('/kanji')).toBe('/search');
});
