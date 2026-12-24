// Phân tích điểm yếu: dạng câu nào hay sai, mục nào hay quên. Hàm thuần, không đụng DB.
import type { AttemptRow, SessionRow, SkillStat } from './db';
import type { ReviewEntry, StoredCard } from './fsrs';

export interface FormatStat { key: string; level: string; format: string; correct: number; total: number; rate: number }

/** Dưới số câu này thì chưa kết luận gì. */
export const MIN_ANSWERS = 5;
const WEAK_RATE = 0.8;

/** Cộng kết quả theo từng dạng từ ngày `since`, yếu nhất đứng đầu. */
export function formatStats(sessions: Pick<SessionRow, 'date' | 'formats'>[], attempts: Pick<AttemptRow, 'kind' | 'refId' | 'date' | 'correct' | 'total'>[], since = ''): FormatStat[] {
  const sum = new Map<string, SkillStat>();
  const add = (key: string, correct: number, wrong: number) => {
    const s = sum.get(key) ?? { correct: 0, wrong: 0 };
    sum.set(key, { correct: s.correct + correct, wrong: s.wrong + wrong });
  };
  const counted = new Set<string>();
  for (const s of sessions) {
    if (!s.formats || s.date < since) continue;
    counted.add(s.date);
    for (const [k, v] of Object.entries(s.formats)) add(k, v.correct, v.wrong);
  }
  // các lượt Luyện đề làm trước khi app ghi theo từng dạng
  for (const a of attempts) if (a.kind === 'drill' && a.refId && a.date >= since && !counted.has(a.date)) add(a.refId.replace(/^n/, ''), a.correct, a.total - a.correct);
  return [...sum.entries()]
    .map(([key, v]) => {
      const i = key.indexOf(':');
      const total = v.correct + v.wrong;
      return { key, level: key.slice(0, i), format: key.slice(i + 1), correct: v.correct, total, rate: total ? v.correct / total : 0 };
    })
    .filter((x) => x.total > 0)
    .sort((a, b) => score(a) - score(b) || b.total - a.total);
}
/** Ít câu thì kéo về giữa, để sai 1/1 không đứng trên sai 12/20. */
const score = (x: FormatStat) => (x.correct + 1.5) / (x.total + 2);

export const weakFormats = (stats: FormatStat[], n = 3) => stats.filter((x) => x.total >= MIN_ANSWERS && x.rate < WEAK_RATE).slice(0, n);

/** Mục bấm "Quên" từ 3 lần trong khoảng đang xét mà vẫn chưa thuộc. */
export function forgotten(reviews: Pick<ReviewEntry, 'itemId' | 'kind' | 'rating' | 'ts'>[], cards: Pick<StoredCard, 'itemId' | 'scheduled_days' | 'state' | 'introducedOn'>[], sinceTs = 0) {
  const n = new Map<string, { itemId: string; kind: ReviewEntry['kind']; times: number }>();
  for (const r of reviews) {
    if (r.rating !== 1 || r.ts < sinceTs) continue;
    const x = n.get(r.itemId) ?? { itemId: r.itemId, kind: r.kind, times: 0 };
    x.times++;
    n.set(r.itemId, x);
  }
  const open = new Set(cards.filter((c) => c.introducedOn !== 'known' && !(c.state === 2 && c.scheduled_days >= 21)).map((c) => c.itemId));
  return [...n.values()].filter((x) => x.times >= 3 && open.has(x.itemId)).sort((a, b) => b.times - a.times);
}
