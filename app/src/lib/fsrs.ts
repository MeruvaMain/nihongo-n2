// Lịch ôn FSRS (F-10) dựa trên ts-fsrs. Thẻ lưu ngày dạng ISO để xuất/nhập JSON dễ dàng.
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';

export { Rating };
export type { Grade };

export type CardKind = 'vocab' | 'kanji' | 'grammar';
export type CardType = 'rec' | 'recall' | 'listen' | 'kanji' | 'compound' | 'grammar';

export interface StoredCard {
  id: string; // `${itemId}#${type}`
  itemId: string;
  kind: CardKind;
  type: CardType;
  week: number;
  introducedOn: string; // YYYY-MM-DD
  due: string;
  dueTs: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review?: string;
}

export interface ReviewEntry {
  id?: number;
  cardId: string;
  itemId: string;
  kind: CardKind;
  rating: number;
  stateBefore: number;
  ts: number;
  date: string;
  scheduledDays: number;
}

export function makeScheduler(enableFuzz = true) {
  return fsrs(generatorParameters({ enable_fuzz: enableFuzz, request_retention: 0.9, maximum_interval: 365 }));
}
let scheduler = makeScheduler(true);
export const setFuzz = (on: boolean) => (scheduler = makeScheduler(on));

const toCard = (c: StoredCard): Card => ({
  due: new Date(c.due),
  stability: c.stability,
  difficulty: c.difficulty,
  scheduled_days: c.scheduled_days,
  reps: c.reps,
  lapses: c.lapses,
  learning_steps: c.learning_steps,
  state: c.state,
  last_review: c.last_review ? new Date(c.last_review) : undefined
} as Card);

const fromCard = (base: Omit<StoredCard, keyof ReturnType<typeof fsrsFields>>, card: Card): StoredCard => ({ ...base, ...fsrsFields(card) });
function fsrsFields(card: Card) {
  return {
    due: card.due.toISOString(),
    dueTs: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined
  };
}

export function newCard(itemId: string, kind: CardKind, type: CardType, week: number, now: Date, introducedOn: string, dueOffsetDays = 0): StoredCard {
  const empty = createEmptyCard(now);
  if (dueOffsetDays) empty.due = new Date(now.getTime() + dueOffsetDays * 86400000);
  return fromCard({ id: `${itemId}#${type}`, itemId, kind, type, week, introducedOn }, empty);
}

export function reviewCard(c: StoredCard, rating: Grade, now: Date) {
  const { card, log } = scheduler.next(toCard(c), now, rating);
  const { id, itemId, kind, type, week, introducedOn } = c;
  return { card: fromCard({ id, itemId, kind, type, week, introducedOn }, card), log };
}

/** Khoảng cách tới lần ôn sau cho từng nút, để hiện trên nút bấm. */
export function previewIntervals(c: StoredCard, now: Date): Record<Grade, string> {
  const out = {} as Record<Grade, string>;
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]) {
    const due = scheduler.next(toCard(c), now, g).card.due.getTime();
    out[g] = humanInterval(due - now.getTime());
  }
  return out;
}

export function humanInterval(ms: number) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} phút`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} giờ`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d} ngày`;
  const m = Math.round(d / 30);
  return m < 12 ? `${m} tháng` : `${(d / 365).toFixed(1)} năm`;
}

/** "Đã thuộc": thẻ ở trạng thái Review với khoảng ôn ≥ 21 ngày. */
export const isMature = (c: StoredCard) => c.state === 2 && c.scheduled_days >= 21;
