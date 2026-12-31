// Giáo trình theo cấp: chia toàn bộ từ, Kanji, ngữ pháp, bài đọc và câu hỏi JLPT của một cấp thành các bài học nối tiếp.
// N5 và N4 có sẵn danh sách bài (50 bài, xem scripts/basic-source.ts); N3–N1 thì app tự chia.
// Hàm thuần, không đụng tới tiến độ: bài nào xong hay chưa được suy từ thẻ đã có và lượt làm bài.
import { addDays } from './dates';
import type { ContentStore } from './data-loader';
import type { AttemptRow } from './db';
import { questionLevel } from './quiz';
import { byStudyOrder } from './scheduler';
import type { BasicUnit, Level, Question } from './types';

export const COURSE_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type CourseLevel = Level;
/** Bài 1–25 là N5, 26–50 là N4. */
export const N5_UNITS = 25;
export const isBasic = (level: string) => level === 'N5' || level === 'N4';

export const WORDS_PER_LESSON = 10;
const WORDS_PER_PART = 8;
const PATTERNS_PER_PART = 2;

/** Một phần khoảng 5–8 phút. 'exam' = luyện đề, có thể kèm mẫu ngữ pháp mới. */
export interface LessonPart {
  kind: 'words' | 'grammar' | 'exam';
  vocab: string[];
  kanji: string[];
  grammar: string[];
  /** Câu hỏi soạn sẵn theo dạng đề JLPT (không lấy câu của đề thi thử). */
  questions: string[];
}
export interface Lesson {
  id: string; // vd 'n2-14'
  level: CourseLevel;
  no: number;
  /** Số bài hiện cho người học. N4 đếm tiếp từ N5 (26–50) cho khớp sách. */
  label: number;
  /** Bài N5–N4 có tên riêng. */
  title?: { vi: string; ja: string };
  /** N3–N1: hai phần từ + Kanji, một phần ngữ pháp và luyện đề. N5–N4: từ và ngữ pháp xen kẽ, phần cuối luyện đề. */
  parts: LessonPart[];
}
export const itemsIn = (l: Lesson, k: 'vocab' | 'kanji' | 'grammar' | 'questions') => l.parts.flatMap((p) => p[k]);
export interface Course {
  level: CourseLevel;
  lessons: Lesson[];
  totals: { vocab: number; kanji: number; grammar: number; questions: number };
}

type Leveled = Pick<Question, 'id' | 'set' | 'refId'> & { unit?: number; jlpt?: Level; level?: Level };
/** Mục thuộc giáo trình cấp nào. Mục N4 không có số bài là phần kính ngữ soạn trước đây, học cùng N3. */
export function courseLevelOf(x: Leveled): CourseLevel {
  if (x.unit) return x.unit <= N5_UNITS ? 'N5' : 'N4';
  const l = x.jlpt ?? x.level ?? (`N${questionLevel(x)}` as Level);
  return l === 'N4' ? 'N3' : l;
}
export const inLevel = (x: Leveled, level: CourseLevel) => courseLevelOf(x) === level;

/** Chia `xs` đều cho n bài, giữ thứ tự. */
const spread = <T>(xs: T[], n: number, i: number) => xs.slice(Math.round((xs.length * i) / n), Math.round((xs.length * (i + 1)) / n));

/** Bài N5–N4: từ và ngữ pháp xen kẽ để học tới đâu dùng tới đó, cuối bài làm vài câu theo dạng đề, đọc và nghe. */
function basicLesson(u: BasicUnit, no: number, level: CourseLevel, store: Pick<ContentStore, 'vocab' | 'kanji' | 'questions'>): Lesson {
  const n = Math.max(1, Math.ceil(u.vocab.length / WORDS_PER_PART));
  const words = Array.from({ length: n }, (_, i): LessonPart => ({ kind: 'words', vocab: spread(u.vocab, n, i), kanji: [], grammar: [], questions: [] }));
  // Kanji đi cùng phần có từ chứa chữ đó, chia đều các phần
  const cap = Math.ceil(u.kanji.length / n);
  for (const id of u.kanji) {
    const char = store.kanji.get(id)?.char ?? '';
    const free = words.filter((w) => w.kanji.length < cap);
    (free.find((w) => w.vocab.some((v) => store.vocab.get(v)?.word.includes(char))) ?? free[0]).kanji.push(id);
  }
  const g = Math.ceil(u.grammar.length / PATTERNS_PER_PART);
  const seen = new Set<string>();
  const about = (ids: string[]) => u.questions.filter((q) => ids.includes(store.questions.get(q)?.refId ?? '') && !seen.has(q) && seen.add(q));
  const patterns = Array.from({ length: g }, (_, i): LessonPart => {
    const ids = spread(u.grammar, g, i);
    return { kind: 'grammar', vocab: [], kanji: [], grammar: ids, questions: about(ids) };
  });
  const parts: LessonPart[] = [];
  words.forEach((w, i) => {
    parts.push(w);
    patterns.forEach((p, j) => Math.ceil(((j + 1) * n) / g) === i + 1 && parts.push(p));
  });
  parts.push({ kind: 'exam', vocab: [], kanji: [], grammar: [], questions: u.questions.filter((q) => !seen.has(q)) });
  return { id: `${level.toLowerCase()}-${no}`, level, no, label: u.unit, title: { vi: u.vi, ja: u.ja }, parts };
}
function buildBasic(store: Pick<ContentStore, 'vocab' | 'kanji' | 'questions'>, units: BasicUnit[], level: CourseLevel): Course {
  const mine = units.filter((u) => u.unit <= N5_UNITS === (level === 'N5'));
  const has = (m: ReadonlyMap<string, unknown>) => (id: string) => m.has(id);
  const lessons = mine.map((u, i) => basicLesson({ ...u, vocab: u.vocab.filter(has(store.vocab)), kanji: u.kanji.filter(has(store.kanji)), questions: u.questions.filter(has(store.questions)) }, i + 1, level, store));
  const sum = (k: 'vocab' | 'kanji' | 'grammar' | 'questions') => lessons.reduce((n, l) => n + itemsIn(l, k).length, 0);
  return { level, lessons, totals: { vocab: sum('vocab'), kanji: sum('kanji'), grammar: sum('grammar'), questions: sum('questions') } };
}

export function buildCourse(store: Pick<ContentStore, 'vocab' | 'kanji' | 'grammar' | 'questions'> & { curriculum?: Pick<ContentStore['curriculum'], 'basic'> }, level: CourseLevel, usable: (x: { reviewed: boolean }) => boolean = () => true): Course {
  if (isBasic(level)) return buildBasic(store, store.curriculum?.basic ?? [], level);
  const vocab = [...store.vocab.values()].filter((v) => inLevel(v, level) && usable(v)).sort(byStudyOrder);
  const kanji = [...store.kanji.values()].filter((k) => inLevel(k, level) && usable(k)).sort(byStudyOrder);
  const grammar = [...store.grammar.values()].filter((g) => inLevel(g, level) && usable(g)).sort(byStudyOrder);
  const n = Math.ceil(vocab.length / WORDS_PER_LESSON);
  const lessons: Lesson[] = [];

  // Kanji: ưu tiên chữ có mặt trong từ của chính bài đó, đi cùng nhịp với cả cấp
  const left = new Map(kanji.map((k) => [k.char, k]));
  const grammarAt = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const words = vocab.slice(i * WORDS_PER_LESSON, (i + 1) * WORDS_PER_LESSON);
    let need = left.size - Math.round((kanji.length * (n - 1 - i)) / n);
    const picked: string[] = [];
    const take = (c: string) => {
      const k = left.get(c);
      if (!k || need <= 0) return;
      left.delete(c);
      picked.push(k.id);
      need--;
    };
    for (const v of words) v.kanji.forEach(take);
    for (const c of [...left.keys()].slice(0, Math.max(0, need))) take(c);
    const gs = spread(grammar, n, i);
    gs.forEach((g) => grammarAt.set(g.id, i));
    const half = Math.ceil(words.length / 2);
    const halfK = Math.ceil(picked.length / 2);
    lessons.push({
      id: `${level.toLowerCase()}-${i + 1}`,
      level,
      no: i + 1,
      label: i + 1,
      parts: [
        { kind: 'words', vocab: words.slice(0, half).map((v) => v.id), kanji: picked.slice(0, halfK), grammar: [], questions: [] },
        { kind: 'words', vocab: words.slice(half).map((v) => v.id), kanji: picked.slice(halfK), grammar: [], questions: [] },
        { kind: 'exam', vocab: [], kanji: [], grammar: gs.map((g) => g.id), questions: [] }
      ]
    });
  }

  // Câu hỏi: câu của cùng một bài đọc đi liền nhau; câu của mẫu ngữ pháp nào thì chỉ ra sau khi đã học mẫu đó
  const units = new Map<string, Question[]>();
  for (const q of store.questions.values()) {
    if (q.set || !usable(q) || !inLevel(q, level)) continue;
    const key = (q.skill === 'reading' || q.format === 'grammar-passage') && q.refId ? q.refId : q.id;
    units.set(key, [...(units.get(key) ?? []), q]);
  }
  const byKind = new Map<string, Question[][]>();
  for (const u of units.values()) {
    const kind = u[0].skill === 'grammar' && u[0].refId && grammarAt.has(u[0].refId) ? 'pattern' : u[0].skill;
    byKind.set(kind, [...(byKind.get(kind) ?? []), u]);
  }
  let total = 0;
  for (const [kind, list] of byKind) {
    list.sort((a, b) => a[0].week - b[0].week || a[0].id.localeCompare(b[0].id));
    if (kind === 'pattern') list.sort((a, b) => grammarAt.get(a[0].refId!)! - grammarAt.get(b[0].refId!)!);
    list.forEach((u, i) => {
      let at = Math.min(n - 1, Math.floor(((i + 0.5) * n) / list.length));
      if (kind === 'pattern') at = Math.max(at, grammarAt.get(u[0].refId!)!);
      lessons[at]?.parts.at(-1)!.questions.push(...u.map((q) => q.id));
      total += u.length;
    });
  }
  return { level, lessons, totals: { vocab: vocab.length, kanji: kanji.length, grammar: grammar.length, questions: total } };
}

// ----- Tiến độ -----

export const partRef = (lesson: Pick<Lesson, 'id'>, part: number) => `${lesson.id}/${part + 1}`;

export interface CourseProgress {
  /** Phần đã xong của từng bài, cùng thứ tự với course.lessons. */
  parts: boolean[][];
  doneLessons: number;
  /** Bài và phần học tiếp theo; null = hết giáo trình. */
  next: { lesson: Lesson; part: number } | null;
  /** 0..1 theo ba phần thi. */
  share: { lang: number; read: number; listen: number; all: number };
}

/** `have`: id các mục đã có thẻ ôn. `refs`: refId các lượt học bài đã ghi. */
export function courseProgress(course: Course, have: ReadonlySet<string>, refs: ReadonlySet<string>, questions: ReadonlyMap<string, Pick<Question, 'skill'>>): CourseProgress {
  const count = { lang: [0, 0], read: [0, 0], listen: [0, 0] };
  let next: CourseProgress['next'] = null;
  let doneLessons = 0;
  let doneParts = 0;
  const allParts = course.lessons.reduce((n, l) => n + l.parts.length, 0);
  const parts = course.lessons.map((lesson) => {
    const row = lesson.parts.map((s, i) => {
      const ids = [...s.vocab, ...s.kanji, ...s.grammar];
      const got = ids.filter((id) => have.has(id)).length;
      count.lang[0] += got;
      count.lang[1] += ids.length;
      const done = refs.has(partRef(lesson, i));
      for (const id of s.questions) {
        const skill = questions.get(id)?.skill;
        const c = skill === 'reading' ? count.read : skill === 'listening' ? count.listen : count.lang;
        c[1]++;
        if (done) c[0]++;
      }
      // phần từ: đã có đủ thẻ ôn thì coi như xong; phần có câu hỏi thì phải làm rồi mới tính
      return done || (s.kind === 'words' && got === ids.length);
    });
    const open = row.indexOf(false);
    if (open < 0) doneLessons++;
    else next ??= { lesson, part: open };
    doneParts += row.filter(Boolean).length;
    return row;
  });
  const pct = ([a, b]: number[]) => (b ? a / b : 0);
  return { parts, doneLessons, next, share: { lang: pct(count.lang), read: pct(count.read), listen: pct(count.listen), all: doneParts / Math.max(1, allParts) } };
}

/** Ngày học xong nếu mỗi ngày học `perDay` phần. Mỗi tuần 5 ngày học bài mới, thứ 7 kiểm tra lại, Chủ nhật nghỉ. */
export const finishDate = (partsLeft: number, perDay: number, today: string) => addDays(today, Math.ceil((partsLeft / (perDay * 5)) * 7));

/** Số phần bài học đã làm trong một ngày (mỗi phần tính một lần). */
export const partsOn = (attempts: Pick<AttemptRow, 'kind' | 'refId' | 'date'>[], date: string) => new Set(attempts.filter((a) => a.kind === 'lesson' && a.date === date).map((a) => a.refId)).size;
