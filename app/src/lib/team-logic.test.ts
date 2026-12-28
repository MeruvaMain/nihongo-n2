import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { codeIn, freeSlot, lastWeek, mergeBoard, recentDays, warmth, type MemberRow } from './team-logic';

const today = '2026-12-25';
const ago = (...n: number[]) => n.map((x) => addDays(today, -x));
const row = (id: string, slot: number, more: Partial<MemberRow> = {}): MemberRow => ({ id, slot, name: id, level: 'N3', days: [], learned: 0, ...more });

describe('chuyên cần', () => {
  it('chỉ tính 7 ngày gần nhất, kể cả hôm nay', () => {
    expect(lastWeek(ago(0, 6, 7), today)).toEqual([true, false, false, false, false, false, true]);
  });
  it('bốn bậc sát nhau, đủ 5 ngày là cao nhất', () => {
    expect([[], ago(0), ago(0, 1, 2), ago(0, 1, 2, 3, 4), ago(0, 1, 2, 3, 4, 5, 6)].map((d) => warmth(d, today))).toEqual([0, 1, 2, 3, 3]);
    expect(warmth(ago(7, 8, 9, 10, 11), today)).toBe(0);
  });
  it('giữ 28 ngày, bỏ trùng và ngày ở tương lai', () => {
    expect(recentDays([...ago(0, 0, 27, 28), addDays(today, 1)], today)).toEqual(ago(27, 0));
  });
});

describe('khung', () => {
  it('tìm khung trống', () => {
    expect(freeSlot([row('a', 1), row('b', 3)], 3)).toBe(2);
    expect(freeSlot([row('a', 1)], 7)).toBe(7);
    expect(freeSlot(Array.from({ length: 11 }, (_, i) => row(`${i}`, i + 1)))).toBeNull();
  });
  it('theo bản Supabase, người mới trên máy dời sang khung trống', () => {
    const b = mergeBoard([row('a', 1, { name: 'An mới' })], [row('a', 5, { name: 'An cũ' }), row('b', 1, { local: true }), row('xoa', 4)]);
    expect(b.map((r) => [r.id, r.slot, r.name])).toEqual([['a', 1, 'An mới'], ['b', 2, 'b']]);
  });
  it('vừa đổi trên máy mà chưa gửi thì giữ bản trên máy, không thì theo Supabase', () => {
    const s = [row('a', 1, { level: 'N3', learned: 9 })];
    expect(mergeBoard(s, [row('a', 1, { level: 'N2', dirty: true })])[0]).toMatchObject({ level: 'N2', dirty: true, learned: 9 });
    expect(mergeBoard(s, [row('a', 1, { level: 'N2' })])[0].level).toBe('N3');
  });
  it('giữ số liệu tiếng Trung khi Supabase có, không bịa ra khi Supabase chưa có', () => {
    const zh = { days: ago(0), learned: 30, lessons: 2 };
    expect(mergeBoard([row('a', 1, { zh, level: null })], [])[0]).toEqual(row('a', 1, { zh, level: null }));
    expect('zh' in mergeBoard([row('a', 1)], [row('a', 1, { zh })])[0]).toBe(false);
  });
  it('mình không còn trên Supabase thì đánh dấu, không quên', () => {
    expect(mergeBoard([], [row('a', 3), row('b', 4)], 'a')).toEqual([row('a', 3, { gone: true })]);
  });
  it('khung bị để trống ở máy khác: vẫn nhớ người đó, không chiếm chỗ', () => {
    const b = mergeBoard([row('c', 4)], [row('a', 4, { gone: true }), row('b', 4, { local: true })]);
    expect(b.find((r) => r.id === 'a')?.gone).toBe(true);
    expect(b.find((r) => r.id === 'b')?.slot).toBe(1);
  });
});

it('nhận link nhóm hoặc riêng mã', () => {
  const c = '0123456789abcdef0123456789ABCDEF';
  expect(codeIn(` https://x.io/n/#/team/${c} `)).toBe(c.toLowerCase());
  expect(codeIn(c)).toBe(c.toLowerCase());
  expect(codeIn('https://x.io/n/#/team/3')).toBeNull();
  expect(codeIn(c + '0')).toBeNull();
});
