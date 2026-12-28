// Dữ liệu và tiến độ của mục tiếng Trung. Database riêng (zhDb), không đụng tới thẻ, phiên học hay thống kê tiếng Nhật.
import { useEffect, useState } from 'react';
import { todayKey } from '../lib/dates';
import { zhDb } from '../lib/db';
import { newCard, Rating, reviewCard, type Grade, type StoredCard } from '../lib/fsrs';
import { plainPinyin, plainVi } from './pinyin';
import type { ZhLesson, ZhStrokes, ZhWord } from './types';

export { zhDb };

export interface Course { lessons: ZhLesson[]; words: ZhWord[]; byId: Map<string, ZhWord> }
let course: Course | null = null;
let loading: Promise<Course> | null = null;
export function loadCourse(): Promise<Course> {
  loading ??= fetch('./data/zh/course.json')
    .then((r) => (r.ok ? (r.json() as Promise<ZhLesson[]>) : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((lessons) => {
      const words = lessons.flatMap((l) => l.words);
      return (course = { lessons, words, byId: new Map(words.map((w) => [w.id, w])) });
    })
    .catch((e) => {
      loading = null; // lần sau thử lại
      throw e;
    });
  return loading;
}
export function useCourse() {
  const [c, set] = useState(course);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!c) loadCourse().then(set, (e: Error) => setError(e.message));
  }, [c]);
  return { course: c, error };
}

let strokes: Promise<ZhStrokes> | null = null;
export const loadZhStrokes = (char: string): Promise<string[]> => {
  strokes ??= fetch('./data/zh/strokes.json')
    .then((r) => (r.ok ? (r.json() as Promise<ZhStrokes>) : Promise.reject(new Error(`HTTP ${r.status}`))))
    .catch((e) => {
      strokes = null;
      throw e;
    });
  return strokes.then((s) => s[char] ?? Promise.reject(new Error('không có nét')));
};

// ----- Từ điển CC-CEDICT -----
export interface DictHit { w: string; trad: string; py: string; en: string; hv: string }
export type Dict = (q: string) => DictHit[];
let dict: Promise<Dict> | null = null;
export function loadDict(): Promise<Dict> {
  dict ??= fetch('./data/zh/dict.txt')
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((text) => makeDict(text))
    .catch((e) => {
      dict = null;
      throw e;
    });
  return dict;
}
export function makeDict(text: string): Dict {
  const [, hvLine, ...lines] = text.split('\n');
  const hv = new Map([...hvLine.matchAll(/(\p{Script=Han})(\p{Lu}+)/gu)].map((m) => [m[1], m[2]]));
  const rows = lines.map((l) => {
    const [w, trad, py, en] = l.split('|');
    return { w, trad: trad || w, py, en, key: plainPinyin(py), low: en.toLowerCase() };
  });
  return (q) => {
    const han = /\p{Script=Han}/u.test(q);
    const key = plainPinyin(q);
    const word = q.trim().toLowerCase();
    const re = word.length >= 2 ? new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`) : null;
    const hits: [number, (typeof rows)[number]][] = [];
    for (const r of rows) {
      let s = 0;
      if (han) {
        const t = q.trim();
        if (r.w === t || r.trad === t) s = 100;
        else if (r.w.startsWith(t) || r.trad.startsWith(t)) s = 60;
        else if (r.w.includes(t) || r.trad.includes(t)) s = 30;
        else if (t.length > 1 && t.includes(r.w) && r.w.length > 1) s = 20 + r.w.length;
      } else if (key && r.key === key && key.length === word.replace(/[\s'’]/g, '').length) s = 80;
      else if (re?.test(r.low)) s = r.low === word || r.low.startsWith(word + ';') || r.low.startsWith(`to ${word};`) ? 70 : 25;
      else if (key.length >= 3 && r.key.startsWith(key)) s = 20;
      if (s) hits.push([s - r.w.length, r]);
    }
    return hits
      .sort((a, b) => b[0] - a[0])
      .slice(0, 40)
      .map(([, r]) => ({ w: r.w, trad: r.trad, py: r.py, en: r.en, hv: hanViet(r, hv) }));
  };
}
function hanViet(r: { w: string; trad: string }, hv: Map<string, string>) {
  const t = [...r.trad];
  const out = [...r.w].map((c, i) => hv.get(c) ?? hv.get(t[i]) ?? '');
  return out.every(Boolean) ? out.join(' ') : ''; // thiếu một chữ thì bỏ hẳn, không ghi nửa vời
}
/** Tìm trong các từ của bài học: chữ Hán, phiên âm (có dấu hay không), nghĩa tiếng Việt, âm Hán Việt. */
export function searchCourse(words: ZhWord[], q: string): ZhWord[] {
  const t = q.trim();
  if (!t) return [];
  if (/\p{Script=Han}/u.test(t)) return words.filter((w) => w.w.includes(t) || (w.w.length > 1 && t.includes(w.w)) || t === w.w).sort((a, b) => Number(b.w === t) - Number(a.w === t) || a.w.length - b.w.length);
  const accented = plainVi(t) !== t.toLowerCase();
  const low = t.toLowerCase();
  const vi = (s: string) => (accented ? s.toLowerCase().normalize('NFC') : plainVi(s));
  const want = accented ? low.normalize('NFC') : plainVi(t);
  const key = plainPinyin(t);
  const score = (w: ZhWord) => {
    const parts = vi(w.vi).split(/[,;()]\s*|\s+\(/).map((x) => x.trim());
    if (w.py.toLowerCase() === low || (!accented && plainPinyin(w.py) === key)) return 5;
    if (parts.includes(want) || vi(w.hv) === want) return 4;
    if (new RegExp(`(^|[\\s,(])${want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[\\s,)])`).test(vi(w.vi))) return 3;
    if (!accented && key.length >= 2 && plainPinyin(w.py).startsWith(key)) return 2;
    return 0;
  };
  return words.map((w) => [score(w), w] as const).filter(([s]) => s).sort((a, b) => b[0] - a[0]).map(([, w]) => w);
}

// ----- Tiến độ -----
async function patchDay(fn: (s: { reviewed: number; seconds: number; finished: boolean }) => void) {
  const date = todayKey();
  await zhDb.transaction('rw', zhDb.sessions, async () => {
    const s = (await zhDb.sessions.get(date)) ?? { date, mode: 'normal' as const, blocks: {}, stats: {}, reviewed: 0, seconds: 0, finished: false, updatedAt: 0 };
    fn(s);
    await zhDb.sessions.put({ ...s, updatedAt: Date.now() });
  });
}
export const addSeconds = (n: number) => (n > 0 ? patchDay((s) => void (s.seconds += Math.round(n))) : Promise.resolve());

export async function rateZh(card: StoredCard, rating: Grade, now = new Date()): Promise<StoredCard> {
  const { card: next } = reviewCard(card, rating, now);
  await zhDb.transaction('rw', zhDb.cards, zhDb.reviews, async () => {
    await zhDb.cards.put(next);
    await zhDb.reviews.add({ cardId: card.id, itemId: card.itemId, kind: card.kind, rating, stateBefore: card.state, ts: now.getTime(), date: todayKey(), scheduledDays: next.scheduled_days });
  });
  await patchDay((s) => void s.reviewed++);
  return next;
}
export async function learnWord(w: ZhWord): Promise<StoredCard> {
  const id = `${w.id}#rec`;
  return (await zhDb.cards.get(id)) ?? rateZh(newCard(w.id, 'vocab', 'rec', w.lesson, new Date(), todayKey()), Rating.Good as Grade);
}
/** Đã biết từ trước: không hỏi lại trong 4 tháng, không tính vào số từ mới hôm nay. */
export async function knowWords(words: ZhWord[]) {
  const now = new Date();
  const due = new Date(now.getTime() + 120 * 86400000);
  const have = new Set((await zhDb.cards.toArray()).map((c) => c.itemId));
  await zhDb.cards.bulkPut(
    words
      .filter((w) => !have.has(w.id))
      .map((w) => ({ ...newCard(w.id, 'vocab', 'rec', w.lesson, now, 'known'), state: 2, stability: 120, difficulty: 3, scheduled_days: 120, reps: 1, due: due.toISOString(), dueTs: due.getTime(), last_review: now.toISOString() }))
  );
}
// Bài đã học xong phần mẫu câu và hội thoại: dùng bảng tracker (gộp hai máy là hợp lại, không bao giờ mất dấu)
export const finishLesson = async (no: number) => {
  const row = await zhDb.tracker.get(no);
  await zhDb.tracker.put({ week: no, overrides: { ...row?.overrides, done: true } });
};

export interface Plan { due: StoredCard[]; fresh: ZhWord[]; talk: ZhLesson | null; lesson: ZhLesson; learnedToday: number }
/** Việc của một lượt học: thẻ đến hạn, vài từ mới theo thứ tự bài, và mẫu câu khi vừa học hết từ của một bài. */
export function planZh(c: Course, cards: StoredCard[], done: Set<number>, today: string, perDay: number, maxReviews: number, more = false, now = Date.now()): Plan {
  const have = new Set(cards.map((x) => x.itemId));
  const due = cards.filter((x) => x.dueTs <= now && c.byId.has(x.itemId)).sort((a, b) => a.dueTs - b.dueTs).slice(0, maxReviews);
  const learnedToday = cards.filter((x) => x.introducedOn === today).length;
  const lesson = c.lessons.find((l) => !done.has(l.no) || l.words.some((w) => !have.has(w.id))) ?? c.lessons.at(-1)!;
  const quota = more ? perDay : Math.max(0, perDay - learnedToday);
  const left = lesson.words.filter((w) => !have.has(w.id));
  // còn 1–2 từ là hết bài thì học nốt luôn, không để lẻ sang hôm sau
  const fresh = quota ? left.slice(0, left.length - quota <= 2 ? left.length : quota) : [];
  const talk = !done.has(lesson.no) && fresh.length === left.length ? lesson : null;
  return { due, fresh, talk, lesson, learnedToday };
}
