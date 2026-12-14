import { describe, expect, it } from 'vitest';
import { computeStreak, estimateSection, passCheck, retention, tiktokLimit } from './stats';

describe('chuỗi ngày học (F-73)', () => {
  it('đếm ngày học liên tiếp, chủ nhật không làm đứt chuỗi', () => {
    // 14–19/12 học (T2–T7), 20/12 CN nghỉ, 21/12 học
    const s = new Set(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21']);
    expect(computeStreak(s, '2026-12-21').streak).toBe(7);
  });
  it('bỏ tối đa 2 ngày liên tiếp vẫn giữ chuỗi; bỏ 3 ngày thì đứt', () => {
    const keep = new Set(['2026-12-14', '2026-12-17']); // bỏ 15, 16
    expect(computeStreak(keep, '2026-12-17').streak).toBe(2);
    const broken = new Set(['2026-12-14', '2026-12-18']); // bỏ 15, 16, 17
    expect(computeStreak(broken, '2026-12-18').streak).toBe(1);
  });
  it('hôm nay chưa học thì chưa đứt chuỗi; báo đã nghỉ mấy ngày', () => {
    const s = new Set(['2026-12-14', '2026-12-15']);
    const r = computeStreak(s, '2026-12-17');
    expect(r.streak).toBe(2);
    expect(r.missedInRow).toBe(1);
  });
});

describe('giới hạn TikTok (F-72)', () => {
  it('tuần 1 ghi nhận, tuần 2 45 phút, từ tuần 3 30 phút', () => {
    expect(tiktokLimit(null, '2026-12-14')).toBeNull();
    expect(tiktokLimit('2026-12-14', '2026-12-20')).toBeNull();
    expect(tiktokLimit('2026-12-14', '2026-12-21')).toBe(45);
    expect(tiktokLimit('2026-12-14', '2026-12-28')).toBe(30);
    expect(tiktokLimit('2026-12-14', '2027-02-01')).toBe(30);
  });
});

describe('tỉ lệ nhớ & điểm ước lượng', () => {
  it('chỉ tính lượt ôn thẻ đã ở trạng thái Review', () => {
    const r = [
      { rating: 3, stateBefore: 2, ts: 10 },
      { rating: 1, stateBefore: 2, ts: 11 },
      { rating: 1, stateBefore: 0, ts: 12 }
    ];
    expect(retention(r)).toBe(0.5);
    expect(retention([])).toBeNull();
  });
  it('đạt khi tổng ≥ 90/180 và mỗi phần ≥ 19 (F-51)', () => {
    expect(estimateSection(30, 60)).toBe(30);
    expect(passCheck([40, 30, 25])).toEqual({ total: 95, pass: true });
    expect(passCheck([60, 18, 30]).pass).toBe(false);
    expect(passCheck([30, 30, 29]).pass).toBe(false);
  });
});
