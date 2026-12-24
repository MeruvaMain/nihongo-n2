import { describe, expect, it } from 'vitest';
import { conjugate, FORMS, KEIGO, verbQFromId, verbQuiz, VERBS, wrongForms, type Form } from './conjugate';

const v = (w: string) => VERBS.find((x) => x.word === w)!;
const all = (w: string) => (Object.keys(FORMS) as Form[]).map((f) => conjugate(v(w), f)).join(' ');

describe('chia động từ', () => {
  it('đúng cho từng nhóm', () => {
    expect(all('書く')).toBe('書いて 書かない 書ける 書かれる 書かせる 書かされる 書こう 書けば 書け');
    expect(all('行く')).toBe('行って 行かない 行ける 行かれる 行かせる 行かされる 行こう 行けば 行け');
    expect(all('泳ぐ')).toBe('泳いで 泳がない 泳げる 泳がれる 泳がせる 泳がされる 泳ごう 泳げば 泳げ');
    expect(all('話す')).toBe('話して 話さない 話せる 話される 話させる 話させられる 話そう 話せば 話せ');
    expect(all('待つ')).toBe('待って 待たない 待てる 待たれる 待たせる 待たされる 待とう 待てば 待て');
    expect(all('遊ぶ')).toBe('遊んで 遊ばない 遊べる 遊ばれる 遊ばせる 遊ばされる 遊ぼう 遊べば 遊べ');
    expect(all('買う')).toBe('買って 買わない 買える 買われる 買わせる 買わされる 買おう 買えば 買え');
    expect(all('帰る')).toBe('帰って 帰らない 帰れる 帰られる 帰らせる 帰らされる 帰ろう 帰れば 帰れ');
    expect(all('食べる')).toBe('食べて 食べない 食べられる 食べられる 食べさせる 食べさせられる 食べよう 食べれば 食べろ');
    expect(all('説明する')).toBe('説明して 説明しない 説明できる 説明される 説明させる 説明させられる 説明しよう 説明すれば 説明しろ');
    expect(all('来る')).toBe('きて こない こられる こられる こさせる こさせられる こよう くれば こい');
  });
  it('luôn đủ 3 phương án sai, không trùng đáp án và không đưa dạng cũng đúng', () => {
    for (const x of VERBS)
      for (const f of Object.keys(FORMS) as Form[]) {
        const right = conjugate(x, f);
        const w = wrongForms(x, f).slice(0, 3);
        expect(w.length, `${x.word} ${f}`).toBe(3);
        expect(w).not.toContain(right);
        if (x.cls === 2) expect(w).not.toContain(x.word.slice(0, -1) + 'れる');
        if (x.cls === 1 && f === 'causative-passive') expect(w.some((y) => y.endsWith('せられる') && !x.word.endsWith('る'))).toBe(false);
      }
  });
  it('kính ngữ: phương án sai không nằm trong các cách nói được chấp nhận', () => {
    for (let i = 0; i < 30; i++)
      for (const q of verbQuiz('keigo', 99)) {
        const [, word, h] = q.id.split(':');
        const ok = KEIGO.find((k) => k.word === word)![h as 'son' | 'ken']!;
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options.filter((o) => ok.includes(o)), q.id).toEqual([q.options[q.answer]]);
      }
  });
  it('một lượt có 10 câu, mỗi động từ một lần, sinh lại được từ sổ lỗi', () => {
    const qs = verbQuiz('forms');
    expect(qs).toHaveLength(10);
    expect(new Set(qs.map((q) => q.stem)).size).toBe(10);
    for (const q of qs) expect(verbQFromId(q.id)?.id).toBe(q.id);
    expect(verbQFromId('conj:không có:te')).toBeNull();
    expect(verbQFromId('v-n3-001')).toBeNull();
  });
});
