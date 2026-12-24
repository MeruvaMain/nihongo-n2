import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { accentVars, LANDMARK_IDS, landmarkOf, LANDMARKS } from './landmarks';
import { parseFurigana } from './text';

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('khung cảnh Nhật', () => {
  it('đủ các nơi, mỗi nơi có furigana cho mọi chữ Hán', () => {
    expect(LANDMARKS.map((l) => l.id)).toEqual([...LANDMARK_IDS]);
    for (const l of LANDMARKS) for (const s of [l.ja, l.say]) for (const seg of parseFurigana(s)) if (!seg.rt) expect(seg.t, l.id).not.toMatch(/[\u4e00-\u9fff]/);
  });
  it('mỗi ngày một nơi, đi hết vòng; đã chọn thì giữ nguyên', () => {
    const ten = Array.from({ length: LANDMARKS.length }, (_, i) => landmarkOf('daily', addDays('2026-12-24', i)).id);
    expect(new Set(ten).size).toBe(LANDMARKS.length);
    expect(landmarkOf('daily', '2025-06-01')).toBeDefined();
    expect(landmarkOf('nara', '2026-12-24').id).toBe('nara');
    expect(landmarkOf('khong-co', '2026-12-24')).toBeDefined();
  });
  it('màu nhấn đủ tương phản để đọc ở cả nền sáng và tối', () => {
    for (const l of LANDMARKS) {
      const a = accentVars(l, false), d = accentVars(l, true);
      for (const [x, y] of [[a['--accent'], '#ffffff'], [a['--accent'], '#f6f4f0'], [a['--accent'], a['--accent-soft']], ['#1c1b1a', a['--accent-soft']], [d['--accent'], '#1b1e25'], [d['--accent'], d['--accent-soft']], [d['--accent'], '#1c1b1a'], ['#ecebe8', d['--accent-soft']]])
        expect(contrast(x, y), `${l.id} ${x} ${y}`).toBeGreaterThanOrEqual(4.4);
    }
  });
});
