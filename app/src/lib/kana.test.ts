import { toRomaji } from 'wanakana';
import { expect, it } from 'vitest';
import { KANA, kanaQuiz, toKatakana } from './kana';

const cells = KANA.flatMap((g) => g.cells).filter(([k]) => k);
it('đủ 104 âm, cách đọc đúng', () => {
  expect(cells).toHaveLength(104);
  const odd: Record<string, string> = { を: 'o' }; // を đọc là o
  for (const [k, r] of cells) expect(odd[k] ?? toRomaji(k), k).toBe(r);
  expect(toKatakana('きゃ')).toBe('キャ');
});
it('mỗi hàng đủ cột', () => {
  for (const g of KANA) expect((g.cells.length % g.cols) - (g.title === 'Âm cơ bản' ? 1 : 0)).toBe(0);
});
it('câu đố: bốn lựa chọn khác âm nhau, không có hai đáp án đúng', () => {
  const sound = new Map(cells.flatMap(([k, r]) => [[k, r], [toKatakana(k), r]] as [string, string][]));
  for (const s of ['hira', 'kata'] as const)
    for (let i = 0; i < 40; i++)
      for (const q of kanaQuiz(s)) {
        const sounds = q.options.map((o) => sound.get(o) ?? o);
        expect(new Set(sounds).size).toBe(4);
        expect(sounds[q.answer]).toBe(sound.get(q.stem) ?? q.stem);
      }
});
