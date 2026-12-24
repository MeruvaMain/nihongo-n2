import { describe, expect, it } from 'vitest';
import { forgotten, formatStats, weakFormats } from './weak';

const day = (date: string, formats?: Record<string, { correct: number; wrong: number }>) => ({ date, formats });

describe('điểm yếu', () => {
  it('cộng nhiều ngày, yếu nhất đứng đầu, bỏ ngày quá cũ', () => {
    const s = formatStats(
      [day('2026-12-01', { '3:context': { correct: 0, wrong: 9 } }), day('2026-12-20', { '3:context': { correct: 6, wrong: 4 }, '3:usage': { correct: 2, wrong: 6 } }), day('2026-12-21', { '3:context': { correct: 3, wrong: 0 } })],
      [], '2026-12-10'
    );
    expect(s.map((x) => [x.level, x.format, x.correct, x.total])).toEqual([['3', 'usage', 2, 8], ['3', 'context', 9, 13]]);
    expect(weakFormats(s).map((x) => x.format)).toEqual(['usage', 'context']);
  });
  it('ít câu quá hoặc đã khá thì không gọi là yếu', () => {
    const s = formatStats([day('2026-12-20', { '3:usage': { correct: 0, wrong: 2 }, '2:context': { correct: 9, wrong: 1 } })], []);
    expect(s).toHaveLength(2);
    expect(weakFormats(s)).toEqual([]);
  });
  it('lượt luyện đề cũ được tính, ngày đã ghi theo dạng thì không tính hai lần', () => {
    const a = (date: string) => ({ kind: 'drill' as const, refId: 'n2:paraphrase', date, correct: 4, total: 10 });
    expect(formatStats([], [a('2026-12-19')])[0]).toMatchObject({ level: '2', format: 'paraphrase', correct: 4, total: 10 });
    expect(formatStats([day('2026-12-20', { '2:paraphrase': { correct: 4, wrong: 6 } })], [a('2026-12-20')])[0].total).toBe(10);
  });
  it('mục hay quên: từ 3 lần, chưa thuộc, không tính mục đã biết', () => {
    const r = (itemId: string, n: number) => Array.from({ length: n }, (_, i) => ({ itemId, kind: 'vocab' as const, rating: 1, ts: 100 + i }));
    const c = (itemId: string, x = {}) => ({ itemId, state: 2, scheduled_days: 3, introducedOn: '2026-12-20', ...x });
    const out = forgotten([...r('a', 4), ...r('b', 2), ...r('c', 5), ...r('d', 3)], [c('a'), c('b'), c('c', { scheduled_days: 40 }), c('d', { introducedOn: 'known' })]);
    expect(out).toEqual([{ itemId: 'a', kind: 'vocab', times: 4 }]);
    expect(forgotten(r('a', 4), [c('a')], 200)).toEqual([]);
  });
});
