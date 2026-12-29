// Giáo trình theo cấp: chia toàn bộ từ, Kanji, ngữ pháp, bài đọc và câu hỏi JLPT của một cấp thành các bài học nối tiếp.
// Hàm thuần, không đụng tới tiến độ: bài nào xong hay chưa được suy từ thẻ đã có và lượt làm bài.
import { addDays } from './dates';
import type { ContentStore } from './data-loader';
import type { AttemptRow } from './db';
import { questionLevel } from './quiz';
import { byStudyOrder } from './scheduler';
import type { Question } from './types';

export const COURSE_LEVELS = ['N3', 'N2', 'N1'] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

export const WORDS_PER_LESSON = 10;
/** Mỗi bài ba phần, mỗi phần khoảng 5–8 phút: hai phần từ + Kanji, một phần ngữ pháp và luyện đề. */
export const PARTS = 3;

export interface Lesson {
  id: string; // vd 'n2-14'
  level: CourseLevel;
  no: number;
  /** Từ và Kanji của phần 1 và phần 2. */
  study: { vocab: string[]; kanji: string[] }[];
  grammar: string[];
  /** Câu hỏi soạn sẵn theo dạng đề JLPT (không lấy câu của đề thi thử). */
  questions: string[];
}
export interface Course {
  level: CourseLevel;
  lessons: Lesson[];
  totals: { vocab: number; kanji: number; grammar: number; questions: number };
}

/** N4 trong kho là phần kính ngữ, học cùng N3. */
export const inLevel = (jlpt: string, level: CourseLevel) => jlpt === level || (level === 'N3' && jlpt === 'N4');

/** Chia `xs` đều cho n bài, giữ thứ tự. */
const spread = <T>(xs: T[], n: number, i: number) => xs.slice(Math.round((xs.length * i) / n), Math.round((xs.length * (i + 1)) / n));

export function buildCourse(store: Pick<ContentStore, 'vocab' | 'kanji' | 'grammar' | 'questions'>, level: CourseLevel, usable: (x: { reviewed: boolean }) => boolean = () => true): Course {
  const vocab = [...store.vocab.values()].filter((v) => inLevel(v.jlpt, level) && usable(v)).sort(byStudyOrder);
  const kanji = [...store.kanji.values()].filter((k) => inLevel(k.jlpt, level) && usable(k)).sort(byStudyOrder);
  const grammar = [...store.grammar.values()].filter((g) => inLevel(g.level, level) && usable(g)).sort(byStudyOrder);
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
      study: [
        { vocab: words.slice(0, half).map((v) => v.id), kanji: picked.slice(0, halfK) },
        { vocab: words.slice(half).map((v) => v.id), kanji: picked.slice(halfK) }
      ],
      grammar: gs.map((g) => g.id),
      questions: []
    });
  }

  // Câu hỏi: câu của cùng một bài đọc đi liền nhau; câu của mẫu ngữ pháp nào thì chỉ ra sau khi đã học mẫu đó
  const units = new Map<string, Question[]>();
  for (const q of store.questions.values()) {
    if (q.set || !usable(q) || !inLevel(`N${questionLevel(q)}`, level)) continue;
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
      lessons[at]?.questions.push(...u.map((q) => q.id));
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
  const parts = course.lessons.map((lesson) => {
    const row = lesson.study.map((s, i) => {
      const ids = [...s.vocab, ...s.kanji];
      const got = ids.filter((id) => have.has(id)).length;
      count.lang[0] += got;
      count.lang[1] += ids.length;
      return got === ids.length || refs.has(partRef(lesson, i));
    });
    const last = refs.has(partRef(lesson, PARTS - 1));
    count.lang[1] += lesson.grammar.length;
    count.lang[0] += lesson.grammar.filter((id) => have.has(id)).length;
    for (const id of lesson.questions) {
      const skill = questions.get(id)?.skill;
      const c = skill === 'reading' ? count.read : skill === 'listening' ? count.listen : count.lang;
      c[1]++;
      if (last) c[0]++;
    }
    row.push(last);
    const open = row.indexOf(false);
    if (open < 0) doneLessons++;
    else next ??= { lesson, part: open };
    doneParts += row.filter(Boolean).length;
    return row;
  });
  const pct = ([a, b]: number[]) => (b ? a / b : 0);
  return { parts, doneLessons, next, share: { lang: pct(count.lang), read: pct(count.read), listen: pct(count.listen), all: doneParts / Math.max(1, course.lessons.length * PARTS) } };
}

/** Ngày học xong nếu mỗi ngày học `perDay` phần. Mỗi tuần 5 ngày học bài mới, thứ 7 kiểm tra lại, Chủ nhật nghỉ. */
export const finishDate = (partsLeft: number, perDay: number, today: string) => addDays(today, Math.ceil((partsLeft / (perDay * 5)) * 7));

/** Số phần bài học đã làm trong một ngày (mỗi phần tính một lần). */
export const partsOn = (attempts: Pick<AttemptRow, 'kind' | 'refId' | 'date'>[], date: string) => new Set(attempts.filter((a) => a.kind === 'lesson' && a.date === date).map((a) => a.refId)).size;
