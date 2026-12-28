// Gộp tiến độ học của hai máy cùng mở một khung. Hàm thuần, không đụng database.
import type { AttemptRow, MistakeRow, SessionRow, SettingRow, TiktokRow, TrackerRow } from './db';
import type { ReviewEntry, StoredCard } from './fsrs';
import type { SavedWord } from './saved';

export interface Tables {
  cards: StoredCard[];
  reviews: ReviewEntry[];
  sessions: SessionRow[];
  tiktok: TiktokRow[];
  mistakes: MistakeRow[];
  attempts: AttemptRow[];
  tracker: TrackerRow[];
  settings: SettingRow[];
}

/** Gói tiến độ lưu trên Supabase: tiếng Nhật ở ngoài như trước giờ, tiếng Trung (nếu có học) trong `zh`. */
export type Payload = Tables & { zh?: Tables };
export const emptyTables = (): Tables => ({ cards: [], reviews: [], sessions: [], tiktok: [], mistakes: [], attempts: [], tracker: [], settings: [] });
export function pack(ja: Tables, zh: Tables): Payload {
  // chưa học tiếng Trung thì gói giữ nguyên dạng cũ
  return { ...normalize(ja), ...(Object.values(zh).some((rows) => rows.length) && { zh: normalize(zh) }) };
}
export function unpack(p: Partial<Payload>): { ja: Tables; zh: Tables } {
  return { ja: normalize({ ...emptyTables(), ...p }), zh: normalize({ ...emptyTables(), ...p.zh }) };
}

const reviewKey = (r: ReviewEntry) => `${r.cardId}|${r.ts}`;
const attemptKey = (a: AttemptRow) => `${a.kind}|${a.refId ?? ''}|${a.ts}`;
const cmp = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);

/** Bỏ số thứ tự riêng của từng máy và xếp theo thứ tự cố định, để so sánh hai bản được. */
export function normalize(t: Tables): Tables {
  const noId = <T extends { id?: number }>(r: T) => {
    const { id: _, ...rest } = r;
    return rest as T;
  };
  return {
    cards: [...t.cards].sort((a, b) => cmp(a.id, b.id)),
    reviews: t.reviews.map(noId).sort((a, b) => a.ts - b.ts || cmp(a.cardId, b.cardId)),
    sessions: [...t.sessions].sort((a, b) => cmp(a.date, b.date)),
    tiktok: [...t.tiktok].sort((a, b) => cmp(a.date, b.date)),
    mistakes: [...t.mistakes].sort((a, b) => cmp(a.id, b.id)),
    attempts: t.attempts.map(noId).sort((a, b) => a.ts - b.ts || cmp(attemptKey(a), attemptKey(b))),
    tracker: [...t.tracker].sort((a, b) => a.week - b.week),
    settings: [...t.settings].sort((a, b) => cmp(a.key, b.key))
  };
}

function mergeBy<T>(mine: T[], theirs: T[], key: (x: T) => string | number, both: (m: T, t: T) => T): T[] {
  const out = new Map(theirs.map((x) => [key(x), x]));
  for (const m of mine) {
    const t = out.get(key(m));
    out.set(key(m), t === undefined ? m : both(m, t));
  }
  return [...out.values()];
}

const reviewedAt = (c: StoredCard) => (c.last_review ? Date.parse(c.last_review) : 0);

function mergeSession(m: SessionRow, t: SessionRow): SessionRow {
  const [late, early] = m.updatedAt >= t.updatedAt ? [m, t] : [t, m];
  const blocks = { ...early.blocks };
  for (const [k, v] of Object.entries(late.blocks)) if (blocks[k]?.status !== 'done') blocks[k] = v;
  const size = (s: SessionRow) => Object.values(s.stats).reduce((n, x) => n + (x?.correct ?? 0) + (x?.wrong ?? 0), 0);
  const { formats: _, ...rest } = late;
  const more = size(early) > size(late) ? early : late;
  return {
    ...rest,
    blocks,
    stats: more.stats,
    ...(more.formats && { formats: more.formats }),
    reviewed: Math.max(m.reviewed, t.reviewed),
    seconds: Math.max(m.seconds, t.seconds),
    finished: m.finished || t.finished
  };
}

function mergeSetting(m: SettingRow, t: SettingRow, preferTheirs: boolean): SettingRow {
  if (m.key === 'saved-words' && Array.isArray(m.value) && Array.isArray(t.value)) {
    const words = mergeBy(m.value as SavedWord[], t.value as SavedWord[], (w) => `${w.word}|${w.reading}`, (a, b) => (a.ts >= b.ts ? a : b));
    return { key: m.key, value: words.sort((a, b) => b.ts - a.ts) };
  }
  return preferTheirs ? t : m;
}

/**
 * Gộp bản trên máy (`mine`) với bản trên Supabase (`theirs`): không bỏ lượt ôn nào, thẻ thì lấy lần ôn sau cùng.
 * `preferTheirs`: máy vừa mở khung này lần đầu, cài đặt lấy theo Supabase.
 */
export function mergeTables(mine: Tables, theirs: Tables, preferTheirs = false): Tables {
  return normalize({
    cards: mergeBy(mine.cards, theirs.cards, (c) => c.id, (m, t) => {
      const d = reviewedAt(m) - reviewedAt(t) || m.reps - t.reps;
      return d > 0 || (d === 0 && !preferTheirs) ? m : t;
    }),
    reviews: mergeBy(mine.reviews, theirs.reviews, reviewKey, (m) => m),
    sessions: mergeBy(mine.sessions, theirs.sessions, (s) => s.date, mergeSession),
    tiktok: mergeBy(mine.tiktok, theirs.tiktok, (x) => x.date, (m, t) => (preferTheirs ? t : m)),
    mistakes: mergeBy(mine.mistakes, theirs.mistakes, (x) => x.id, (m, t) => {
      const [late, early] = m.lastTs >= t.lastTs ? [m, t] : [t, m];
      return { ...late, note: late.note || early.note, count: Math.max(m.count, t.count), fixedCount: Math.max(m.fixedCount, t.fixedCount), firstTs: Math.min(m.firstTs, t.firstTs) };
    }),
    attempts: mergeBy(mine.attempts, theirs.attempts, attemptKey, (m) => m),
    tracker: mergeBy(mine.tracker, theirs.tracker, (x) => x.week, (m, t) => ({ week: m.week, overrides: { ...t.overrides, ...m.overrides } })),
    settings: mergeBy(mine.settings, theirs.settings, (x) => x.key, (m, t) => mergeSetting(m, t, preferTheirs))
  });
}
