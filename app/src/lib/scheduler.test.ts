import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { daysAway, pickNew, planDay, registrationReminder, selectDue, studyWeek, weekOf, WEEK_TEMPLATE } from './scheduler';
import { PACES, resolveSettings, type Pace } from './settings';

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
  it('pickNew học theo thứ tự N3 → N2 → N1, trong cấp thì theo tuần, không phụ thuộc lịch', () => {
    const items = [
      { id: 'v-n1-1', week: 30 },
      { id: 'v-n2-1', week: 5 },
      { id: 'v-n3-2', week: 12 },
      { id: 'v-n4-1', week: 1 },
      { id: 'v-n3-1', week: 1 }
    ];
    expect(pickNew(items, new Set(), 9).map((i) => i.id)).toEqual(['v-n3-1', 'v-n4-1', 'v-n3-2', 'v-n2-1', 'v-n1-1']);
    expect(pickNew(items, new Set(['v-n3-1']), 1).map((i) => i.id)).toEqual(['v-n4-1']);
    expect(pickNew(items, new Set(), 0)).toEqual([]);
  });
  it('studyWeek là tuần của mẫu ngữ pháp kế tiếp chưa học', () => {
    const g = [
      { id: 'g-n3-1', week: 1 },
      { id: 'g-n3-2', week: 2 },
      { id: 'g-n2-1', week: 5 }
    ];
    expect(studyWeek(g, new Set())).toBe(1);
    expect(studyWeek(g, new Set(['g-n3-1']))).toBe(2);
    expect(studyWeek(g, new Set(g.map((x) => x.id)))).toBe(5);
    expect(studyWeek([], new Set())).toBe(1);
  });
});

describe('nhịp học', () => {
  it('Nhẹ 15 phút, Vừa 30 phút, Đủ 60 phút, thứ 2 → thứ 7', () => {
    for (const [pace, { minutes }] of Object.entries(PACES))
      for (let i = 0; i < 6; i++) {
        const p = planDay(addDays('2026-12-14', i), { pace: pace as Pace });
        expect(p.totalMinutes).toBe(minutes);
      }
  });
  it('mỗi tuần nhịp Nhẹ và Vừa đều có ngữ pháp, đọc, nghe', () => {
    for (const pace of ['light', 'normal'] as const) {
      const types = Array.from({ length: 6 }, (_, i) => planDay(addDays('2026-12-14', i), { pace })).flatMap((p) => p.blocks.map((b) => b.type));
      expect(types).toEqual(expect.arrayContaining(['due', 'grammar', 'reading', 'listening']));
    }
  });
  it('nghỉ dài thì phiên quay lại chỉ 5 phút, kể cả chủ nhật', () => {
    for (const d of ['2026-12-23', '2026-12-20']) {
      const p = planDay(d, { pace: 'full', comeback: true });
      expect(p.blocks).toEqual([{ type: 'due', minutes: 5 }]);
      expect(p.rest).toBe(false);
    }
  });
  it('daysAway đếm ngày trống trước hôm nay, không đổi sau khi đã học hôm nay', () => {
    expect(daysAway([], '2026-12-23')).toBeNull();
    expect(daysAway(['2026-12-22'], '2026-12-23')).toBe(0);
    expect(daysAway(['2026-12-15', '2026-12-18'], '2026-12-23')).toBe(4);
    expect(daysAway(['2026-12-18', '2026-12-23'], '2026-12-23')).toBe(4);
  });
});

describe('chuyển cài đặt cũ sang nhịp học', () => {
  it('người mới: nhịp Nhẹ', () => expect(resolveSettings(undefined)).toMatchObject({ pace: 'light', ...PACES.light.numbers }));
  it('số còn đúng mặc định cũ thì giảm, số tự chỉnh thì giữ', () => {
    const s = resolveSettings({ ...PACES.full.numbers, newVocabPerDay: 20, furigana: false });
    expect(s).toMatchObject({ ...PACES.light.numbers, pace: 'light', newVocabPerDay: 20, furigana: false });
  });
  it('đã chọn nhịp thì không đụng vào nữa', () => {
    const s = resolveSettings({ pace: 'full', ...PACES.full.numbers });
    expect(s).toMatchObject({ pace: 'full', ...PACES.full.numbers });
  });
});
