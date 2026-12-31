import type { AppCtx } from '../lib/app-context';
import { isBasic } from '../lib/course';
import { fromQuestion, grammarMeaningQ, kanjiQ, listeningQ, shuffle, shuffleOptions, vocabMeaningQ, vocabReadingQ, type Mcq } from '../lib/quiz';
import type { Example, Skill } from '../lib/types';

/** Câu hỏi thuộc đề thi thử: không đưa vào phần luyện tập để đề không bị lộ. */
export const isMockQ = (q: { set?: string }) => !!q.set?.startsWith('mock-');
/** Bài đọc không hiện trong danh sách Đọc hiểu: bài chỉ dùng trong đề thi thử và đoạn văn của câu ngữ pháp đoạn văn. */
export function mockReadingIds(store: AppCtx['store']) {
  return new Set(
    [...store.questions.values()].filter((q) => q.refId && ((isMockQ(q) && q.skill === 'reading') || q.format === 'grammar-passage')).map((q) => q.refId!)
  );
}

/** Nội dung của tuần (đã lọc nháp). Nếu tuần chưa có dữ liệu thì dùng mọi mục tới tuần hiện tại. */
export function weekItems(ctx: AppCtx, week = ctx.week) {
  const { store, usable } = ctx;
  // số bài N5–N4 và số tuần N3–N1 là hai thang khác nhau
  const basic = isBasic(ctx.settings.level);
  const pick = <T extends { week: number; unit?: number; reviewed: boolean }>(m: Map<string, T>) => {
    const all = [...m.values()].filter((x) => !!x.unit === basic && usable(x));
    const exact = all.filter((x) => x.week === week);
    return exact.length ? exact : all.filter((x) => x.week <= week);
  };
  const mock = mockReadingIds(store);
  return { vocab: pick(store.vocab), kanji: pick(store.kanji), grammar: pick(store.grammar), reading: pick(store.reading).filter((r) => !mock.has(r.id)) };
}

/** Câu hỏi sinh tự động trộn nhiều kỹ năng. */
export function mixedQuiz(ctx: AppCtx, n: number, introducedIds?: Set<string>): Mcq[] {
  let { vocab, kanji, grammar } = weekItems(ctx);
  // đã học đủ nhiều thì chỉ hỏi những mục đã học
  if (introducedIds && introducedIds.size >= n) {
    const mine = <T extends { id: string }>(m: Map<string, T>) => [...m.values()].filter((x) => introducedIds.has(x.id));
    ({ vocab, kanji, grammar } = { vocab: mine(ctx.store.vocab), kanji: mine(ctx.store.kanji), grammar: mine(ctx.store.grammar) });
  }
  const prefer = <T extends { id: string }>(xs: T[]) => {
    if (!introducedIds?.size) return shuffle(xs);
    const a = xs.filter((x) => introducedIds.has(x.id));
    return [...shuffle(a), ...shuffle(xs.filter((x) => !introducedIds.has(x.id)))];
  };
  const allV = [...ctx.store.vocab.values()];
  const allK = [...ctx.store.kanji.values()];
  const allG = [...ctx.store.grammar.values()];
  const gens: (() => Mcq | null)[] = [];
  const v = prefer(vocab);
  const k = prefer(kanji);
  const g = prefer(grammar);
  for (let i = 0; gens.length < n * 2 && i < 50; i++) {
    if (v[i]) gens.push(() => (i % 2 ? vocabReadingQ(v[i], allV) : vocabMeaningQ(v[i], allV)));
    if (k[i]) gens.push(() => kanjiQ(k[i], allK));
    if (g[i]) gens.push(() => grammarMeaningQ(g[i], allG));
    if (!v[i] && !k[i] && !g[i]) break;
  }
  const out: Mcq[] = [];
  for (const f of gens) {
    const q = f();
    if (q) out.push(q);
    if (out.length >= n) break;
  }
  return shuffle(out);
}

export function fileQuestions(ctx: AppCtx, filter: (q: import('../lib/types').Question) => boolean): Mcq[] {
  return [...ctx.store.questions.values()]
    .filter((q) => ctx.usable(q) && filter(q))
    .map((q) => {
      const m = shuffleOptions(fromQuestion(q));
      // Câu đọc hiểu / ngữ pháp đoạn văn làm ngoài trang bài đọc: kèm đoạn văn
      const r = (q.skill === 'reading' || q.format === 'grammar-passage') && q.refId ? ctx.store.reading.get(q.refId) : undefined;
      if (r) m.passage = { title: r.title, body: r.body };
      return m;
    });
}

/** Câu ví dụ để luyện nghe: từ vựng + ngữ pháp tới tuần hiện tại. */
export function listeningSet(ctx: AppCtx, n: number, introducedIds?: Set<string>): Mcq[] {
  const { vocab, grammar } = weekItems(ctx);
  type Ex = Example & { refId: string; skill: Skill };
  const exs: Ex[] = [
    ...vocab.flatMap((v) => v.examples.map((e) => ({ ...e, refId: v.id, skill: 'listening' as Skill }))),
    ...grammar.flatMap((g) => g.examples.map((e) => ({ ...e, refId: g.id, skill: 'listening' as Skill })))
  ];
  const ordered = introducedIds?.size ? [...shuffle(exs.filter((e) => introducedIds.has(e.refId))), ...shuffle(exs.filter((e) => !introducedIds.has(e.refId)))] : shuffle(exs);
  const out: Mcq[] = [];
  ordered.forEach((e, i) => {
    if (out.length >= n) return;
    const q = listeningQ(e, exs, i);
    if (q) out.push(q);
  });
  return out;
}
