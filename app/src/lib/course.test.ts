import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildCourse, COURSE_LEVELS, courseProgress, finishDate, inLevel, partRef, PARTS, partsOn, type Course, type CourseLevel } from './course';
import type { ContentStore } from './data-loader';
import { questionLevel } from './quiz';
import { byStudyOrder } from './scheduler';
import { isStudied } from './stats';

const read = (f: string) => JSON.parse(readFileSync(`data/build/${f}.json`, 'utf8'));
const all = (k: string) => new Map(['n4', 'n3', 'n2', 'n1'].flatMap((l) => read(`${k}-${l}`)).map((x: { id: string }) => [x.id, x]));
let store: Pick<ContentStore, 'vocab' | 'kanji' | 'grammar' | 'questions'>;
const courses = {} as Record<CourseLevel, Course>;
beforeAll(() => {
  store = { vocab: all('vocab'), kanji: all('kanji'), grammar: all('grammar'), questions: all('questions') } as typeof store;
  for (const l of COURSE_LEVELS) courses[l] = buildCourse(store, l);
});

describe.each(COURSE_LEVELS)('giáo trình %s', (level) => {
  it('mỗi từ, Kanji, mẫu ngữ pháp, câu hỏi của cấp có đúng một lần', () => {
    const { lessons } = courses[level];
    const once = (ids: string[], want: string[]) => (expect(new Set(ids).size).toBe(ids.length), expect([...ids].sort()).toEqual([...want].sort()));
    const of = (m: Map<string, { id: string }>, f: (x: never) => boolean) => [...m.values()].filter(f as (x: { id: string }) => boolean).map((x) => x.id);
    once(lessons.flatMap((l) => l.study.flatMap((s) => s.vocab)), of(store.vocab, (v: { jlpt: string }) => inLevel(v.jlpt, level)));
    once(lessons.flatMap((l) => l.study.flatMap((s) => s.kanji)), of(store.kanji, (v: { jlpt: string }) => inLevel(v.jlpt, level)));
    once(lessons.flatMap((l) => l.grammar), of(store.grammar, (v: { level: string }) => inLevel(v.level, level)));
    once(lessons.flatMap((l) => l.questions), [...store.questions.values()].filter((q) => !q.set && inLevel(`N${questionLevel(q)}`, level)).map((q) => q.id));
  });
  it('bài nào cũng vừa sức: tối đa 5 từ một phần, 1 mẫu ngữ pháp, ít câu hỏi', () => {
    for (const l of courses[level].lessons) {
      expect(l.study).toHaveLength(2);
      for (const s of l.study) (expect(s.vocab.length).toBeLessThanOrEqual(5), expect(s.kanji.length).toBeLessThanOrEqual(3));
      expect(l.grammar.length).toBeLessThanOrEqual(1);
      expect(l.questions.length, l.id).toBeLessThanOrEqual(9);
    }
  });
  it('không hỏi mẫu ngữ pháp trước khi dạy', () => {
    const at = new Map(courses[level].lessons.flatMap((l) => l.grammar.map((g) => [g, l.no] as const)));
    for (const l of courses[level].lessons)
      for (const id of l.questions) {
        const g = at.get(store.questions.get(id)!.refId ?? '');
        if (g) expect(g).toBeLessThanOrEqual(l.no);
      }
  });
});

describe('tiến độ giáo trình', () => {
  it('người đã học theo thứ tự cũ thì tiếp đúng chỗ, không mất gì', () => {
    const c = courses.N3;
    const old = [...store.vocab.values()].filter((v) => inLevel(v.jlpt, 'N3')).sort(byStudyOrder).slice(0, 7).map((v) => v.id);
    const p = courseProgress(c, new Set([...old, ...c.lessons[0].study[0].kanji]), new Set(), store.questions);
    expect(p.parts[0]).toEqual([true, false, false]);
    expect(p.next).toMatchObject({ part: 1 });
    expect(p.next!.lesson.no).toBe(1);
  });
  it('xong ba phần thì sang bài sau; hết giáo trình thì không còn bài tiếp', () => {
    const c = courses.N2;
    const refs = (n: number) => new Set(c.lessons.slice(0, n).flatMap((l) => Array.from({ length: PARTS }, (_, i) => partRef(l, i))));
    const one = courseProgress(c, new Set(), refs(1), store.questions);
    expect([one.doneLessons, one.next!.lesson.no, one.next!.part]).toEqual([1, 2, 0]);
    const end = courseProgress(c, new Set(), refs(c.lessons.length), store.questions);
    expect([end.next, end.share.all, end.share.read, end.share.listen]).toEqual([null, 1, 1, 1]);
  });
  it('ngày học xong: 5 ngày học mỗi tuần', () => {
    expect(finishDate(10, 2, '2026-12-28')).toBe('2027-01-04');
    expect(finishDate(0, 2, '2026-12-28')).toBe('2026-12-28');
  });
  it('học lại một phần trong ngày chỉ tính một lần', () => {
    const a = (refId: string, date = 'd') => ({ kind: 'lesson' as const, refId, date });
    expect(partsOn([a('n2-1/1'), a('n2-1/1'), a('n2-1/2'), a('n2-1/3', 'x')], 'd')).toBe(2);
  });
});

it('học xong mục mới là tính ngày đã học, kể cả khi học nhanh dưới 1 phút', () => {
  expect(isStudied({ seconds: 20, reviewed: 0, learned: 5 })).toBe(true);
  expect(isStudied({ seconds: 20, reviewed: 0 })).toBe(false);
});
