import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { pickNew, planDay, registrationReminder, selectDue, weekOf, WEEK_TEMPLATE } from './scheduler';

describe('weekOf (F-03)', () => {
  it('tính tuần theo số ngày kể từ 14/12/2026 chia 7 cộng 1', () => {
    expect(weekOf('2026-12-14')).toBe(1);
    expect(weekOf('2026-12-20')).toBe(1);
    expect(weekOf('2026-12-21')).toBe(2);
    expect(weekOf('2027-01-10')).toBe(4); // mốc giai đoạn 1
    expect(weekOf('2027-01-11')).toBe(5);
    expect(weekOf('2027-07-04')).toBe(29); // ngày thi
  });
});

describe('planDay (F-01, F-02)', () => {
  it('thứ 2 → thứ 7 sinh đúng phiên 60 phút theo lịch luân phiên', () => {
    // 14/12/2026 là thứ 2
    for (let i = 0; i < 6; i++) {
      const p = planDay(addDays('2026-12-14', i));
      expect(p.weekday).toBe(i + 1);
      expect(p.rest).toBe(false);
      expect(p.totalMinutes).toBe(60);
      expect(p.blocks.map((b) => b.type)).toEqual(WEEK_TEMPLATE[i + 1].blocks.map(([t]) => t));
    }
  });

  it('trọng tâm đúng theo bảng luân phiên', () => {
    const types = (d: string) => planDay(d).blocks.map((b) => b.type);
    expect(types('2026-12-14')).toEqual(expect.arrayContaining(['vocab', 'kanji', 'grammar'])); // T2
    expect(types('2026-12-15')).toEqual(expect.arrayContaining(['vocab', 'kanji', 'reading'])); // T3
    expect(types('2026-12-16')).toEqual(expect.arrayContaining(['grammar', 'reading', 'listening'])); // T4
    expect(types('2026-12-18')).toEqual(expect.arrayContaining(['reading', 'grammar', 'listening'])); // T6
    expect(types('2026-12-19')).toEqual(expect.arrayContaining(['weekReview', 'weekTest'])); // T7
  });

  it('chủ nhật là chế độ nghỉ, chỉ nghe nhẹ', () => {
    const p = planDay('2026-12-20');
    expect(p.rest).toBe(true);
    expect(p.blocks).toEqual([{ type: 'listening', minutes: 15 }]);
  });

  it('chế độ ngày mệt: 15 phút chỉ ôn thẻ đến hạn (F-04)', () => {
    const p = planDay('2026-12-15', { tired: true });
    expect(p.blocks).toEqual([{ type: 'due', minutes: 15 }]);
    expect(planDay('2026-12-20', { tired: true }).rest).toBe(true);
  });

  it('tuần 26 và 28 là tuần ôn lỗi sai (F-61)', () => {
    const w26mon = addDays('2026-12-14', 25 * 7);
    expect(weekOf(w26mon)).toBe(26);
    expect(planDay(w26mon).blocks.some((b) => b.type === 'mistakes')).toBe(true);
    expect(planDay(addDays('2026-12-14', 26 * 7)).blocks.some((b) => b.type === 'mistakes')).toBe(false);
  });
});

describe('registrationReminder (F-06)', () => {
  it('nhắc nhẹ trước tháng 3, gấp trong tháng 3–4, tắt sau đó', () => {
    expect(registrationReminder('2026-12-14')?.level).toBe('info');
    expect(registrationReminder('2027-03-15')?.level).toBe('urgent');
    expect(registrationReminder('2027-05-10')).toBeNull();
  });
});

describe('chọn thẻ', () => {
  const cards = [
    { id: 'a', itemId: 'a', kind: 'vocab' as const, dueTs: 300 },
    { id: 'b', itemId: 'b', kind: 'vocab' as const, dueTs: 100 },
    { id: 'c', itemId: 'c', kind: 'kanji' as const, dueTs: 50 },
    { id: 'd', itemId: 'd', kind: 'vocab' as const, dueTs: 9999 }
  ];
  it('selectDue lọc theo loại, đến hạn, sắp theo hạn và có trần', () => {
    expect(selectDue(cards, ['vocab'], 1000, 10).map((c) => c.id)).toEqual(['b', 'a']);
    expect(selectDue(cards, ['vocab', 'kanji'], 1000, 2).map((c) => c.id)).toEqual(['c', 'b']);
    expect(selectDue(cards, ['vocab'], 1000, 0)).toEqual([]);
  });
  it('pickNew ưu tiên tuần hiện tại, bù tuần trước, không lấy tuần sau (F-11)', () => {
    const items = [
      { id: 'w1-a', week: 1 },
      { id: 'w2-a', week: 2 },
      { id: 'w2-b', week: 2 },
      { id: 'w3-a', week: 3 }
    ];
    expect(pickNew(items, new Set(), 2, 3).map((i) => i.id)).toEqual(['w2-a', 'w2-b', 'w1-a']);
    expect(pickNew(items, new Set(['w2-a']), 2, 1).map((i) => i.id)).toEqual(['w2-b']);
    expect(pickNew(items, new Set(), 2, 0)).toEqual([]);
  });
});
