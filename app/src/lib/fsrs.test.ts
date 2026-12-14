import { describe, expect, it } from 'vitest';
import { newCard, Rating, reviewCard, setFuzz, type Grade, type StoredCard } from './fsrs';

setFuzz(false);
const day = 86400000;
const start = new Date('2026-12-14T08:00:00+07:00');

function simulate(rating: Grade, days = 7) {
  let c = newCard('v-n3-0001', 'vocab', 'rec', 1, start, '2026-12-14');
  const intervals: number[] = [];
  let now = start;
  for (let i = 0; i < days; i++) {
    c = reviewCard(c, rating, now).card;
    intervals.push(c.dueTs - now.getTime());
    now = new Date(Math.max(c.dueTs, now.getTime() + 60000));
  }
  return { c, intervals };
}

describe('FSRS (F-10)', () => {
  it('thẻ mới đến hạn ngay', () => {
    const c = newCard('x', 'vocab', 'rec', 1, start, '2026-12-14');
    expect(c.dueTs).toBe(start.getTime());
    expect(c.state).toBe(0);
  });

  it('nút bấm khác nhau cho khoảng ôn tăng dần: Quên < Khó < Được < Dễ', () => {
    const c = newCard('x', 'vocab', 'rec', 1, start, '2026-12-14');
    const due = (g: Grade) => reviewCard(c, g, start).card.dueTs;
    expect(due(Rating.Again)).toBeLessThan(due(Rating.Hard));
    expect(due(Rating.Hard)).toBeLessThan(due(Rating.Good));
    expect(due(Rating.Good)).toBeLessThan(due(Rating.Easy));
  });

  it('7 lần ôn liên tục bấm "Được" → khoảng ôn tăng dần, vượt 1 tuần', () => {
    const { c, intervals } = simulate(Rating.Good, 7);
    for (let i = 2; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThanOrEqual(intervals[i - 1]);
    expect(intervals.at(-1)!).toBeGreaterThan(7 * day);
    expect(c.state).toBe(2);
    expect(c.reps).toBe(7);
  });

  it('bấm "Quên" ở thẻ đang ôn → về học lại, tăng lapses, hạn ngắn', () => {
    let { c } = simulate(Rating.Good, 4);
    const now = new Date(c.dueTs);
    const before: StoredCard = c;
    c = reviewCard(c, Rating.Again, now).card;
    expect(c.lapses).toBe(before.lapses + 1);
    expect(c.state).toBe(3);
    expect(c.dueTs - now.getTime()).toBeLessThan(day);
  });

  it('thẻ lưu được qua JSON (sao lưu/khôi phục) mà vẫn lên lịch đúng', () => {
    const { c } = simulate(Rating.Good, 3);
    const restored = JSON.parse(JSON.stringify(c)) as StoredCard;
    const now = new Date(c.dueTs);
    expect(reviewCard(restored, Rating.Good, now).card).toEqual(reviewCard(c, Rating.Good, now).card);
  });
});
