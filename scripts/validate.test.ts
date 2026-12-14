import { describe, expect, it } from 'vitest';
import { loadBuilt, validateData } from './validate';

describe('validate dữ liệu', () => {
  it('dữ liệu hiện tại hợp lệ', () => {
    expect(validateData(loadBuilt())).toEqual([]);
  });

  it('báo lỗi khi thiếu trường bắt buộc', () => {
    const ds = loadBuilt();
    const broken = structuredClone(ds.vocab[0]) as Partial<(typeof ds.vocab)[0]>;
    delete broken.meaningVi;
    delete broken.source;
    const errors = validateData({ ...ds, vocab: [broken as (typeof ds.vocab)[0], ...ds.vocab.slice(1)] });
    expect(errors.some((e) => e.includes('meaningVi'))).toBe(true);
    expect(errors.some((e) => e.includes('thiếu source'))).toBe(true);
  });

  it('báo lỗi id trùng, tham chiếu hỏng, ngữ pháp thiếu ví dụ, câu hỏi sai đáp án', () => {
    const ds = loadBuilt();
    const g = { ...ds.grammar[0], examples: ds.grammar[0].examples.slice(0, 2), confusedWith: ['g-n3-999'] };
    const q = { ...ds.questions[0], answer: 7, explanationVi: '' };
    const errors = validateData({ ...ds, vocab: [...ds.vocab, ds.vocab[0]], grammar: [g, ...ds.grammar.slice(1)], questions: [q, ...ds.questions.slice(1)] });
    expect(errors.some((e) => e.includes('trùng'))).toBe(true);
    expect(errors.some((e) => e.includes('g-n3-999'))).toBe(true);
    expect(errors.some((e) => e.includes('ít nhất 3 ví dụ'))).toBe(true);
    expect(errors.some((e) => e.includes('đáp án'))).toBe(true);
    expect(errors.some((e) => e.includes('giải thích'))).toBe(true);
  });
});
