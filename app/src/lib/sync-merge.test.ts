import { describe, expect, it } from 'vitest';
import type { StoredCard } from './fsrs';
import { mergeTables, normalize, type Tables } from './sync-merge';

const empty = (): Tables => ({ cards: [], reviews: [], sessions: [], tiktok: [], mistakes: [], attempts: [], tracker: [], settings: [] });
const card = (id: string, last?: string, reps = 1) => ({ id, itemId: id, reps, last_review: last }) as StoredCard;
const review = (cardId: string, ts: number, id?: number) => ({ id, cardId, itemId: cardId, kind: 'vocab' as const, rating: 3, stateBefore: 0, ts, date: '2026-12-24', scheduledDays: 1 });

describe('gộp tiến độ hai máy', () => {
  it('thẻ lấy lần ôn sau cùng, thẻ chỉ có ở một máy vẫn còn', () => {
    const a = { ...empty(), cards: [card('x', '2026-12-24T10:00:00Z', 5), card('a', '2026-12-01T00:00:00Z')] };
    const b = { ...empty(), cards: [card('x', '2026-12-24T09:00:00Z', 9), card('b')] };
    const m = mergeTables(a, b);
    expect(m.cards.map((c) => c.id)).toEqual(['a', 'b', 'x']);
    expect(m.cards.find((c) => c.id === 'x')!.reps).toBe(5);
    expect(mergeTables(b, a).cards.find((c) => c.id === 'x')!.reps).toBe(5);
  });

  it('không mất và không đếm đôi lượt ôn', () => {
    const a = { ...empty(), reviews: [review('x', 1, 1), review('x', 2, 2)] };
    const b = { ...empty(), reviews: [review('x', 1, 7), review('y', 3, 8)] };
    const m = mergeTables(a, b);
    expect(m.reviews.map((r) => [r.cardId, r.ts])).toEqual([['x', 1], ['x', 2], ['y', 3]]);
    expect(m.reviews.every((r) => !('id' in r))).toBe(true);
  });

  it('phần đã học xong ở một máy thì vẫn là xong', () => {
    const s = (updatedAt: number, status: 'done' | 'skipped', reviewed: number) => ({ date: 'd', mode: 'normal' as const, blocks: { '0-due': { status, seconds: 9 } }, stats: {}, reviewed, seconds: 9, finished: false, updatedAt });
    const m = mergeTables({ ...empty(), sessions: [s(2, 'skipped', 3)] }, { ...empty(), sessions: [s(1, 'done', 8)] });
    expect(m.sessions[0].blocks['0-due'].status).toBe('done');
    expect(m.sessions[0].reviewed).toBe(8);
  });

  it('kết quả theo dạng đi cùng bản thống kê đầy đủ hơn', () => {
    const s = (updatedAt: number, wrong: number, formats?: object) => ({ date: '2026-12-24', mode: 'normal', blocks: {}, stats: { grammar: { correct: 0, wrong } }, reviewed: 0, seconds: 0, finished: false, updatedAt, ...(formats && { formats }) }) as never;
    const f = { '3:usage': { correct: 0, wrong: 9 } };
    expect(mergeTables({ ...empty(), sessions: [s(2, 1)] }, { ...empty(), sessions: [s(1, 9, f)] }).sessions[0].formats).toEqual(f);
    expect(mergeTables({ ...empty(), sessions: [s(2, 9)] }, { ...empty(), sessions: [s(1, 1, f)] }).sessions[0]).not.toHaveProperty('formats');
  });
  it('máy mới đăng nhập lấy cài đặt của tài khoản; từ đã lưu thì gộp', () => {
    const w = (word: string, ts: number) => ({ word, reading: '', meaning: '', ts });
    const a = { ...empty(), settings: [{ key: 'settings', value: { pace: 'light' } }, { key: 'saved-words', value: [w('猫', 1)] }] };
    const b = { ...empty(), settings: [{ key: 'settings', value: { pace: 'full' } }, { key: 'saved-words', value: [w('犬', 2)] }] };
    const get = (t: Tables, k: string) => t.settings.find((s) => s.key === k)!.value;
    expect(get(mergeTables(a, b, true), 'settings')).toEqual({ pace: 'full' });
    expect(get(mergeTables(a, b), 'settings')).toEqual({ pace: 'light' });
    expect((get(mergeTables(a, b), 'saved-words') as { word: string }[]).map((x) => x.word)).toEqual(['犬', '猫']);
  });

  it('gộp lại lần nữa không đổi gì', () => {
    const a = { ...empty(), cards: [card('b'), card('a')], reviews: [review('a', 5, 3), review('b', 5, 4)] };
    const m = mergeTables(a, empty());
    expect(m).toEqual(normalize(a));
    expect(JSON.stringify(mergeTables(m, m))).toBe(JSON.stringify(m));
  });
});
