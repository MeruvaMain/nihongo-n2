// Tính toán cho bảng 11 khung. Hàm thuần, không đụng database.
import { addDays } from './dates';

export const SLOTS = 11;
/** Từ thấp lên cao, đúng chiều đi trên bảng. */
export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type Level = (typeof LEVELS)[number];

/** Số liệu của mục tiếng Trung. */
export interface ZhStats { days: string[]; learned: number; lessons: number }

export interface MemberRow {
  id: string;
  /** Số khung, 1–11. */
  slot: number;
  name: string;
  /** null: chỉ học tiếng Trung, chưa chọn trình độ tiếng Nhật. */
  level: Level | null;
  /** Những ngày có học tiếng Nhật trong 28 ngày gần đây. */
  days: string[];
  /** Số mục tiếng Nhật đã học. */
  learned: number;
  /** Không có: Supabase chưa chạy bản schema.sql có tiếng Trung. */
  zh?: ZhStats;
  /** Mới có trên máy này, chưa đưa lên Supabase. */
  local?: boolean;
  /** Vừa đổi tên hoặc trình độ trên máy này, Supabase chưa nhận. */
  dirty?: boolean;
  /** Khung đã bị để trống ở máy khác; tiến độ trên máy này vẫn còn. */
  gone?: boolean;
}

export const KEEP_DAYS = 28;
export const recentDays = (days: Iterable<string>, today: string) => {
  const from = addDays(today, 1 - KEEP_DAYS);
  return [...new Set(days)].filter((d) => d >= from && d <= today).sort();
};

/** 7 ngày gần nhất, cũ → mới: ngày nào có học. */
export const lastWeek = (days: string[], today: string) => Array.from({ length: 7 }, (_, i) => days.includes(addDays(today, i - 6)));

/**
 * Độ nổi bật của ô chuyên cần, 0–3. Chỉ bốn bậc sát nhau và chạm mức cao nhất từ 5 ngày,
 * để người học đều được nhận ra mà không ai bị bỏ xa.
 */
export function warmth(days: string[], today: string): 0 | 1 | 2 | 3 {
  const n = lastWeek(days, today).filter(Boolean).length;
  return n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
}

export function freeSlot(rows: Pick<MemberRow, 'slot'>[], want = 1): number | null {
  const used = new Set(rows.map((r) => r.slot));
  if (!used.has(want)) return want;
  for (let s = 1; s <= SLOTS; s++) if (!used.has(s)) return s;
  return null;
}

/**
 * Bảng từ Supabase cộng với người mới chỉ có trên máy này. Trùng khung thì người trên máy dời sang khung trống.
 * Tên và trình độ vừa đổi trên máy mà chưa gửi được thì giữ bản trên máy.
 * `me` không còn trên Supabase: khung đã bị để trống ở máy khác, đánh dấu chứ không quên, vì tiến độ vẫn nằm trên máy.
 */
export function mergeBoard(server: MemberRow[], here: MemberRow[], me: string | null = null): MemberRow[] {
  const out = server.map(({ id, slot, name, level, days, learned, zh }): MemberRow => ({ id, slot, name, level, days, learned, ...(zh && { zh }) }));
  for (const r of here) {
    const same = out.find((x) => x.id === r.id);
    if (same && r.dirty) Object.assign(same, { name: r.name, level: r.level, dirty: true });
    if (same) continue;
    if (r.local) out.push({ ...r, slot: freeSlot(out.filter((x) => !x.gone), r.slot) ?? r.slot });
    else if (r.gone || r.id === me) out.push({ ...r, gone: true });
  }
  return out.sort((a, b) => a.slot - b.slot);
}

/** Link nhóm hoặc riêng mã nhóm, người dùng dán kiểu nào cũng nhận. */
export const codeIn = (text: string) => /(?:^|\/)([0-9a-f]{32})\s*$/i.exec(text.trim())?.[1].toLowerCase() ?? null;
