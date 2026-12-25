// Hàm thuần cho tiến độ & thói quen (F-70 … F-74). Không đụng DB để dễ test.
import { addDays, daysBetween, weekdayOf } from './dates';
import type { ReviewEntry } from './fsrs';
import { PLAN_START, weekOf } from './scheduler';

/** F-73: chuỗi ngày học, luật "không bỏ quá 2 ngày liên tiếp". Chủ nhật là ngày nghỉ, không tính là bỏ. */
export function computeStreak(studied: Set<string>, today: string): { streak: number; missedInRow: number } {
  let d = studied.has(today) ? today : addDays(today, -1);
  let streak = 0;
  let missed = 0;
  let missedInRow = -1;
  for (let i = 0; i < 800; i++, d = addDays(d, -1)) {
    if (studied.has(d)) {
      if (missedInRow < 0) missedInRow = missed;
      streak++;
      missed = 0;
    } else if (weekdayOf(d) !== 0) {
      missed++;
      if (missed > 2) break;
    }
  }
  return { streak, missedInRow: missedInRow < 0 ? missed : missedInRow };
}

/** Ngày có học: từ 1 phút hoặc có ôn thẻ. */
export const isStudied = (s: { seconds: number; reviewed: number }) => s.seconds >= 60 || s.reviewed > 0;

/** F-72: giới hạn TikTok theo chương trình 28 ngày. null = tuần 1 chỉ ghi nhận. */
export function tiktokLimit(start: string | null, date: string): number | null {
  if (!start) return null;
  const d = daysBetween(start, date);
  if (d < 7) return null;
  if (d < 14) return 45;
  return 30;
}

/** Tỉ lệ nhớ: trong các lần ôn thẻ đã ở trạng thái Review, tỉ lệ không bấm "Quên". */
export function retention(reviews: Pick<ReviewEntry, 'rating' | 'stateBefore' | 'ts'>[], sinceTs = 0): number | null {
  const rs = reviews.filter((r) => r.stateBefore === 2 && r.ts >= sinceTs);
  if (!rs.length) return null;
  return rs.filter((r) => r.rating !== 1).length / rs.length;
}

export function minutesByWeek(sessions: { date: string; seconds: number }[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const s of sessions) {
    const w = weekOf(s.date);
    m.set(w, (m.get(w) ?? 0) + s.seconds / 60);
  }
  return m;
}

/** Số tháng để học hết `remaining` từ mới với `perDay` từ mỗi ngày, 6 ngày/tuần. */
export const monthsToLearn = (remaining: number, perDay: number) => (perDay > 0 ? remaining / (perDay * 6 * (365.25 / 12 / 7)) : Infinity);

export const weekRange = (week: number) => {
  const from = addDays(PLAN_START, (week - 1) * 7);
  return { from, to: addDays(from, 6) };
};

/** F-71: 5 cột mốc. */
export const MILESTONES = [
  { date: '2027-01-10', title: 'Xong giai đoạn 1 – nền N3', week: 4 },
  { date: '2027-03-07', title: 'Xong giai đoạn 2 – từ vựng & ngữ pháp N2', week: 12 },
  { date: '2027-05-02', title: 'Xong giai đoạn 3 – đọc hiểu N2', week: 20 },
  { date: '2027-06-13', title: 'Xong giai đoạn 4 – nghe & thi thử', week: 26 },
  { date: '2027-06-30', title: 'Cuối tháng 6 – sẵn sàng thi N2 (04/07)', week: 29 },
  { date: '2027-08-29', title: 'Xong giai đoạn 6 – từ vựng & Kanji N1', week: 37 },
  { date: '2027-10-17', title: 'Xong giai đoạn 7 – ngữ pháp & đọc N1', week: 44 },
  { date: '2027-11-21', title: 'Xong giai đoạn 8 – nghe & thi thử N1', week: 49 },
  { date: '2027-12-04', title: 'Sẵn sàng thi N1 (05/12)', week: 51 }
];

/** F-51/F-52: điểm ước lượng theo tỉ lệ đúng (điểm thật là điểm quy đổi). */
export function estimateSection(correct: number, total: number) {
  return total ? Math.round((60 * correct) / total) : 0;
}
export function passCheck(sections: [number, number, number]) {
  const total = sections.reduce((a, b) => a + b, 0);
  return { total, pass: total >= 90 && sections.every((s) => s >= 19) };
}
