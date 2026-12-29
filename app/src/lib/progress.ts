// Ghi tiến độ: phiên học (F-05), thẻ FSRS, sổ lỗi sai (F-60), lượt làm bài.
import { db, type AttemptRow, type MistakeRow, type SessionRow } from './db';
import { todayKey } from './dates';
import { newCard, reviewCard, type CardKind, type CardType, type Grade, type StoredCard } from './fsrs';
import type { Settings } from './settings';
import type { Skill } from './types';
import type { ContentStore } from './data-loader';

export async function getSession(date = todayKey()): Promise<SessionRow> {
  return (
    (await db.sessions.get(date)) ?? {
      date,
      mode: 'normal',
      blocks: {},
      stats: {},
      reviewed: 0,
      seconds: 0,
      finished: false,
      updatedAt: Date.now()
    }
  );
}

async function patchSession(fn: (s: SessionRow) => void, date = todayKey()) {
  await db.transaction('rw', db.sessions, async () => {
    const s = await getSession(date);
    fn(s);
    s.updatedAt = Date.now();
    await db.sessions.put(s);
  });
}

export const setMode = (mode: SessionRow['mode']) => patchSession((s) => void (s.mode = mode));
export const finishSession = () => patchSession((s) => void (s.finished = true));

export function setBlock(key: string, status: 'done' | 'skipped', seconds: number) {
  return patchSession((s) => {
    const prev = s.blocks[key]?.seconds ?? 0;
    s.blocks[key] = { status, seconds: prev + seconds };
    s.seconds += seconds;
  });
}

/** Thời gian học ngoài phiên (ôn tự do, đọc từ thư viện…) vẫn cộng vào nhật ký ngày. */
export const addStudySeconds = (seconds: number) => patchSession((s) => void (s.seconds += Math.round(seconds)));

export interface AnswerInfo {
  skill: Skill;
  correct: boolean;
  refId: string;
  label: string;
  detail?: string;
  questionId?: string;
  /** Dạng câu để tính điểm yếu, vd '3:context'. */
  format?: string;
}

/** Ghi một câu trả lời: cộng thống kê phiên, câu sai vào sổ lỗi. Câu đúng ở chế độ ôn lỗi thì tăng fixedCount. */
export async function logAnswer(a: AnswerInfo) {
  await patchSession((s) => {
    const st = (s.stats[a.skill] ??= { correct: 0, wrong: 0 });
    if (a.correct) st.correct++;
    else st.wrong++;
    if (a.format) {
      const f = ((s.formats ??= {})[a.format] ??= { correct: 0, wrong: 0 });
      f[a.correct ? 'correct' : 'wrong']++;
    }
  });
  const id = `${a.skill}:${a.questionId ?? a.refId}`;
  const now = Date.now();
  if (!a.correct) {
    const prev = await db.mistakes.get(id);
    const row: MistakeRow = prev
      ? { ...prev, count: prev.count + 1, lastTs: now, label: a.label, detail: a.detail ?? prev.detail }
      : { id, skill: a.skill, refId: a.refId, questionId: a.questionId, label: a.label, detail: a.detail, count: 1, firstTs: now, lastTs: now, fixedCount: 0, note: '' };
    await db.mistakes.put(row);
  } else {
    const prev = await db.mistakes.get(id);
    if (prev) await db.mistakes.update(id, { fixedCount: prev.fixedCount + 1 });
  }
}

export async function recordAttempt(a: Omit<AttemptRow, 'id' | 'ts' | 'date'>) {
  await db.attempts.add({ ...a, ts: Date.now(), date: todayKey() });
}

// ----- Thẻ FSRS -----

/** Loại thẻ cho một mục (F-12). Thẻ phụ đến hạn từ ngày mai để không dồn vào cùng buổi. */
export function cardTypesFor(kind: CardKind, settings: Settings, hasWords = false): CardType[] {
  if (kind === 'vocab') return ['rec', ...(settings.cardRecall ? (['recall'] as const) : []), ...(settings.cardListen ? (['listen'] as const) : [])];
  if (kind === 'kanji') return ['kanji', ...(settings.cardCompound && hasWords ? (['compound'] as const) : [])];
  return ['grammar'];
}

export async function introduce(store: ContentStore, settings: Settings, kind: CardKind, itemId: string, now = new Date()): Promise<StoredCard[]> {
  const item = kind === 'vocab' ? store.vocab.get(itemId) : kind === 'kanji' ? store.kanji.get(itemId) : store.grammar.get(itemId);
  if (!item) return [];
  const hasWords = kind === 'kanji' && (store.kanji.get(itemId)?.words.length ?? 0) > 0;
  const types = cardTypesFor(kind, settings, hasWords);
  const today = todayKey();
  const existing = new Set((await db.cards.where('itemId').equals(itemId).toArray()).map((c) => c.id));
  const cards = types.map((t, i) => newCard(itemId, kind, t, item.week, now, today, i === 0 ? 0 : 1)).filter((c) => !existing.has(c.id));
  if (cards.length) await db.cards.bulkPut(cards);
  return cards;
}

export async function rate(card: StoredCard, rating: Grade, label: string, detail: string, now = new Date()) {
  const { card: next } = reviewCard(card, rating, now);
  const date = todayKey();
  await db.transaction('rw', db.cards, db.reviews, db.sessions, async () => {
    await db.cards.put(next);
    await db.reviews.add({ cardId: card.id, itemId: card.itemId, kind: card.kind, rating, stateBefore: card.state, ts: now.getTime(), date, scheduledDays: next.scheduled_days });
    const s = await getSession(date);
    s.reviewed++;
    s.updatedAt = Date.now();
    await db.sessions.put(s);
  });
  const skill: Skill = card.kind;
  await logAnswer({ skill, correct: rating !== 1, refId: card.itemId, label, detail });
  return next;
}

/** Trạng thái một mục ngay trước khi bấm nút, để hoàn tác khi lỡ tay. */
export interface Before { itemId: string; kind: CardKind; cards: StoredCard[]; mistake?: MistakeRow }
export async function snapshot(itemId: string, kind: CardKind): Promise<Before> {
  return { itemId, kind, cards: await db.cards.where('itemId').equals(itemId).toArray(), mistake: await db.mistakes.get(`${kind}:${itemId}`) };
}

/** Trả thẻ về như trước; `rated`: thẻ vừa chấm thì gỡ cả lượt ôn, thống kê và sổ lỗi. */
export async function undo(b: Before, rated?: { cardId: string; correct: boolean }) {
  await db.transaction('rw', db.cards, db.reviews, db.sessions, db.mistakes, async () => {
    await db.cards.bulkPut(b.cards);
    if (!rated) return;
    const last = await db.reviews.where('cardId').equals(rated.cardId).last();
    if (last) await db.reviews.delete(last.id!);
    const s = await getSession(last?.date);
    s.reviewed = Math.max(0, s.reviewed - 1);
    const st = s.stats[b.kind];
    if (st) {
      const k = rated.correct ? 'correct' : 'wrong';
      st[k] = Math.max(0, st[k] - 1);
      if (!st.correct && !st.wrong) delete s.stats[b.kind];
    }
    await db.sessions.put(s);
    if (b.mistake) await db.mistakes.put(b.mistake);
    else await db.mistakes.delete(`${b.kind}:${b.itemId}`);
  });
}

/** Mục mới vừa kiểm tra trong bài học: đúng thì hẹn ngày ôn, sai thì lát nữa hỏi lại. Không tính vào trần thẻ ôn hôm nay. */
export async function gradeNew(itemId: string, ok: boolean, now = new Date()) {
  const card = (await db.cards.where('itemId').equals(itemId).toArray()).find((c) => ['rec', 'kanji', 'grammar'].includes(c.type));
  if (!card || card.reps > 0) return;
  const seen = reviewCard(card, 3, now).card;
  const next = ok ? reviewCard(seen, 3, now).card : seen;
  await patchSession((s) => void (s.learned = (s.learned ?? 0) + 1));
  await db.cards.put(next);
  await db.reviews.add({ cardId: card.id, itemId, kind: card.kind, rating: ok ? 3 : 1, stateBefore: card.state, ts: now.getTime(), date: todayKey(), scheduledDays: next.scheduled_days });
}

/** Bắt đầu bài mới khi không có thẻ nào chờ ôn: coi như đã ôn xong, để thẻ của bài mới không bắt ôn lại ngay hôm nay. */
export async function closeEmptyReview() {
  const s = await getSession();
  if (s.blocks['0-due'] || (await db.cards.where('dueTs').belowOrEqual(Date.now()).count())) return;
  await patchSession((x) => void (x.blocks['0-due'] ??= { status: 'done', seconds: 0 }));
}

/**
 * "Đã biết": bỏ qua mục đã quen. Mọi thẻ của mục chuyển sang trạng thái ôn tập, hẹn 120 ngày sau,
 * và không tính vào chỉ tiêu mục mới hôm nay (introducedOn = 'known').
 */
export async function markKnown(itemId: string, now = new Date()) {
  const due = new Date(now.getTime() + 120 * 86400000);
  const cards = await db.cards.where('itemId').equals(itemId).toArray();
  await db.cards.bulkPut(
    cards.map((c) => ({
      ...c,
      introducedOn: 'known',
      state: 2,
      stability: 120,
      difficulty: Math.min(c.difficulty || 3, 3),
      scheduled_days: 120,
      reps: Math.max(1, c.reps),
      due: due.toISOString(),
      dueTs: due.getTime(),
      last_review: now.toISOString()
    }))
  );
  return cards.length;
}
