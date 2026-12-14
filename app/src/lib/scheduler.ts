// Bộ lập lịch phiên học 60 phút (F-01 … F-06, F-61).
import { daysBetween, weekdayOf } from './dates';

export const PLAN_START = '2026-12-14';
/** Hai kỳ thi trong lộ trình: N2 tháng 7 (tuần 1–29) rồi N1 tháng 12 (tuần 30–51). */
export const EXAMS = [
  { level: 'N2', date: '2027-07-04', lastWeek: 29 },
  { level: 'N1', date: '2027-12-05', lastWeek: 51 }
] as const;
export const EXAM_DATE = EXAMS[0].date;
export const TOTAL_WEEKS = 51;
export const MISTAKE_WEEKS = [26, 28, 48, 50];

/** Kỳ thi gần nhất chưa qua (ngày thi tính là chưa qua); sau kỳ cuối trả về kỳ cuối. */
export function nextExam(date: string) {
  return EXAMS.find((e) => date <= e.date) ?? EXAMS[EXAMS.length - 1];
}

export type BlockType = 'vocab' | 'kanji' | 'due' | 'grammar' | 'reading' | 'listening' | 'check' | 'weekReview' | 'weekTest' | 'mistakes';

export const BLOCK_INFO: Record<BlockType, { title: string; icon: string; desc: string }> = {
  vocab: { icon: '語', title: 'Từ vựng', desc: 'Ôn thẻ đến hạn + từ mới của tuần' },
  kanji: { icon: '字', title: 'Kanji', desc: 'Ôn Kanji + đọc Kanji trong từ ghép' },
  due: { icon: '↻', title: 'Ôn thẻ đến hạn', desc: 'Mọi thẻ FSRS đến hạn hôm nay' },
  grammar: { icon: '文', title: 'Ngữ pháp', desc: 'Mẫu mới, ôn mẫu cũ, bài tập dạng JLPT' },
  reading: { icon: '読', title: 'Đọc hiểu', desc: 'Bài đọc của tuần, hẹn giờ' },
  listening: { icon: '聴', title: 'Nghe', desc: 'Nghe câu bằng giọng đọc máy' },
  check: { icon: '✓', title: 'Tự kiểm tra', desc: '5 câu nhanh về nội dung tuần' },
  weekReview: { icon: '週', title: 'Ôn toàn bộ tuần', desc: 'Câu hỏi trộn từ, Kanji, ngữ pháp của tuần' },
  weekTest: { icon: '試', title: 'Bài kiểm tra tuần', desc: 'Kiểm tra cuối tuần' },
  mistakes: { icon: '✗', title: 'Ôn lỗi sai', desc: 'Làm lại các câu trong sổ lỗi sai' }
};

export interface Block {
  type: BlockType;
  minutes: number;
}

export interface DayPlan {
  date: string;
  week: number; // tuần thực (có thể < 1 hoặc > TOTAL_WEEKS)
  weekClamped: number; // 1..TOTAL_WEEKS, dùng để lấy nội dung
  weekday: number;
  focus: string;
  rest: boolean;
  tired: boolean;
  mistakesReview: boolean;
  examPassed: boolean;
  blocks: Block[];
  totalMinutes: number;
}

type DayTemplate = { focus: string; blocks: [BlockType, number][] };

/** Lịch luân phiên trong tuần (F-02). Tổng mỗi ngày học = 60 phút. */
export const WEEK_TEMPLATE: Record<number, DayTemplate> = {
  1: { focus: 'Từ vựng + Kanji + ngữ pháp', blocks: [['vocab', 20], ['kanji', 15], ['grammar', 20], ['check', 5]] },
  2: { focus: 'Từ vựng + Kanji + đọc hiểu', blocks: [['vocab', 20], ['kanji', 15], ['reading', 20], ['check', 5]] },
  3: { focus: 'Ngữ pháp + đọc hiểu + nghe', blocks: [['due', 10], ['grammar', 20], ['reading', 15], ['listening', 15]] },
  4: { focus: 'Từ vựng + Kanji + ngữ pháp', blocks: [['vocab', 20], ['kanji', 15], ['grammar', 20], ['check', 5]] },
  5: { focus: 'Đọc hiểu + ngữ pháp + nghe', blocks: [['due', 10], ['reading', 20], ['grammar', 15], ['listening', 15]] },
  6: { focus: 'Ôn toàn bộ tuần, bài kiểm tra tuần', blocks: [['due', 15], ['weekReview', 20], ['weekTest', 25]] },
  0: { focus: 'Nghỉ hoặc nghe nhẹ (không bắt buộc)', blocks: [['listening', 15]] }
};

/** Tuần ôn lỗi sai (26, 28 trước N2; 48, 50 trước N1). */
const MISTAKE_TEMPLATE: Record<'weekday' | 'saturday', DayTemplate> = {
  weekday: { focus: 'Tuần ôn lỗi sai', blocks: [['due', 15], ['mistakes', 30], ['listening', 10], ['check', 5]] },
  saturday: { focus: 'Ôn lỗi sai + kiểm tra tuần', blocks: [['due', 15], ['mistakes', 20], ['weekTest', 25]] }
};

/** F-04: chế độ "ngày mệt" 15 phút, chỉ ôn thẻ đến hạn. */
const TIRED_TEMPLATE: DayTemplate = { focus: 'Ngày mệt: chỉ ôn thẻ đến hạn', blocks: [['due', 15]] };

/** F-03: Tuần = số ngày kể từ 14/12/2026 chia 7, cộng 1. */
export function weekOf(date: string, start = PLAN_START) {
  return Math.floor(daysBetween(start, date) / 7) + 1;
}

export function daysToExam(date: string) {
  return daysBetween(date, nextExam(date).date);
}

export function planDay(date: string, opts: { tired?: boolean } = {}): DayPlan {
  const week = weekOf(date);
  const weekClamped = Math.min(TOTAL_WEEKS, Math.max(1, week));
  const weekday = weekdayOf(date);
  const rest = weekday === 0;
  const mistakesReview = MISTAKE_WEEKS.includes(week);
  let tpl: DayTemplate;
  if (opts.tired && !rest) tpl = TIRED_TEMPLATE;
  else if (mistakesReview && !rest) tpl = weekday === 6 ? MISTAKE_TEMPLATE.saturday : MISTAKE_TEMPLATE.weekday;
  else tpl = WEEK_TEMPLATE[weekday];
  const blocks = tpl.blocks.map(([type, minutes]) => ({ type, minutes }));
  return {
    date,
    week,
    weekClamped,
    weekday,
    focus: tpl.focus,
    rest,
    tired: !!opts.tired && !rest,
    mistakesReview,
    examPassed: date > EXAMS[EXAMS.length - 1].date,
    blocks,
    totalMinutes: blocks.reduce((n, b) => n + b.minutes, 0)
  };
}

/** F-06: nhắc mốc đăng ký thi (đăng ký ngoài Nhật thường mở khoảng tháng 3–4). */
export function registrationReminder(date: string): { level: 'info' | 'urgent'; text: string } | null {
  if (date < '2027-03-01') return { level: 'info', text: 'Đăng ký JLPT kỳ 7/2027 (N2) thường mở khoảng tháng 3–4/2027. Theo dõi thông báo của đơn vị tổ chức tại TP.HCM.' };
  if (date <= '2027-04-30') return { level: 'urgent', text: 'Đang vào mùa đăng ký JLPT kỳ 7/2027 (N2) – kiểm tra thông báo tại TP.HCM và đăng ký ngay!' };
  if (date < '2027-07-05') return null;
  if (date < '2027-08-01') return { level: 'info', text: 'Đăng ký JLPT kỳ 12/2027 (N1) thường mở khoảng tháng 8–9/2027. Theo dõi thông báo tại TP.HCM.' };
  if (date <= '2027-09-30') return { level: 'urgent', text: 'Đang vào mùa đăng ký JLPT kỳ 12/2027 (N1) – kiểm tra thông báo và đăng ký ngay!' };
  return null;
}

// ----- Chọn thẻ (thuần, để test) -----

export interface CardLike {
  id: string;
  itemId: string;
  kind: 'vocab' | 'kanji' | 'grammar';
  dueTs: number;
}

/** Thẻ đến hạn theo loại, sắp theo hạn, có trần số lượng (F-11). */
export function selectDue<T extends CardLike>(cards: T[], kinds: CardLike['kind'][], nowTs: number, limit: number): T[] {
  return cards
    .filter((c) => kinds.includes(c.kind) && c.dueTs <= nowTs)
    .sort((a, b) => a.dueTs - b.dueTs)
    .slice(0, Math.max(0, limit));
}

/** Mục mới: ưu tiên tuần hiện tại, rồi các tuần trước còn sót; không lấy tuần sau. */
export function pickNew<T extends { id: string; week: number }>(items: T[], introduced: Set<string>, currentWeek: number, quota: number): T[] {
  if (quota <= 0) return [];
  const pending = items.filter((i) => !introduced.has(i.id) && i.week <= currentWeek);
  pending.sort((a, b) => {
    const pa = a.week === currentWeek ? 0 : 1;
    const pb = b.week === currentWeek ? 0 : 1;
    return pa - pb || a.week - b.week || a.id.localeCompare(b.id);
  });
  return pending.slice(0, quota);
}
