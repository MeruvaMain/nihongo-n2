import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { withRuby } from './ruby';
import { parseFurigana, plain } from './text';

describe('furigana cho từ có đuôi kana', () => {
  it('chỉ đặt cách đọc trên Kanji', () => {
    expect(withRuby('冷ます', 'さます')).toBe('冷[さ]ます');
    expect(withRuby('持つ', 'もつ')).toBe('持[も]つ');
    expect(withRuby('取り消し', 'とりけし')).toBe('取[と]り消[け]し');
    expect(withRuby('お菓子', 'おかし')).toBe('お菓子[かし]');
    expect(withRuby('学校', 'がっこう')).toBe('学校[がっこう]');
    expect(withRuby('あそこ', 'あそこ')).toBe('あそこ');
    expect(withRuby('消しゴム', 'けしゴム')).toBe('消[け]しゴム');
  });
  it('mọi từ trong kho: chữ giữ nguyên, ghép lại đúng cách đọc', () => {
    const miss: string[] = [];
    for (const l of ['n5', 'n4', 'n3', 'n2', 'n1'])
      for (const v of JSON.parse(fs.readFileSync(`data/build/vocab-${l}.json`, 'utf8')) as { word: string; reading: string }[]) {
        const s = withRuby(v.word, v.reading);
        expect(plain(s)).toBe(v.word);
        const seg = parseFurigana(s);
        if (seg.some((x) => x.rt)) expect(seg.map((x) => x.rt ?? x.t).join('')).toBe(v.reading);
        else if (/[一-鿿]/.test(v.word)) miss.push(`${v.word}/${v.reading}`);
      }
    expect(miss).toEqual([]);
  });
});
