import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { buildCourse, COURSE_LEVELS, courseLevelOf, courseProgress, finishDate, inLevel, isBasic, itemsIn, partRef, partsOn, type Course, type CourseLevel } from './course';
import type { ContentStore } from './data-loader';
import { byStudyOrder } from './scheduler';
import { isStudied } from './stats';

const read = (f: string) => JSON.parse(readFileSync(`data/build/${f}.json`, 'utf8'));
const all = (k: string) => new Map(['n5', 'n4', 'n3', 'n2', 'n1'].flatMap((l) => read(`${k}-${l}`)).map((x: { id: string }) => [x.id, x]));
let store: Pick<ContentStore, 'vocab' | 'kanji' | 'grammar' | 'questions' | 'curriculum'>;
const courses = {} as Record<CourseLevel, Course>;
beforeAll(() => {
  store = { vocab: all('vocab'), kanji: all('kanji'), grammar: all('grammar'), questions: all('questions'), curriculum: read('curriculum') } as typeof store;
  for (const l of COURSE_LEVELS) courses[l] = buildCourse(store, l);
});

describe.each(COURSE_LEVELS)('giáo trình %s', (level) => {
  it('mỗi từ, Kanji, mẫu ngữ pháp, câu hỏi của cấp có đúng một lần', () => {
    const { lessons } = courses[level];
    for (const k of ['vocab', 'kanji', 'grammar', 'questions'] as const) {
      const ids = lessons.flatMap((l) => itemsIn(l, k));
      const want = [...(store[k] as Map<string, { id: string; set?: string }>).values()].filter((x) => !x.set && inLevel(x, level)).map((x) => x.id);
      expect(new Set(ids).size, k).toBe(ids.length);
      // bài N5–N4 còn dùng lại một số từ, mẫu đã có ở cấp khác
      if (isBasic(level)) expect(want.filter((x) => !ids.includes(x)), k).toEqual([]);
      else expect([...ids].sort(), k).toEqual([...want].sort());
      for (const id of ids) expect(store[k].has(id), id).toBe(true);
    }
  });
  it('bài nào cũng vừa sức: ít từ, ít mẫu, ít câu hỏi trong một phần', () => {
    for (const l of courses[level].lessons) {
      if (!isBasic(level)) expect(l.parts.map((p) => p.kind)).toEqual(['words', 'words', 'exam']);
      expect(l.parts.at(-1)!.kind).toBe('exam');
      for (const p of l.parts) {
        expect(p.vocab.length, l.id).toBeLessThanOrEqual(isBasic(level) ? 8 : 5);
        expect(p.kanji.length, l.id).toBeLessThanOrEqual(3);
        expect(p.grammar.length, l.id).toBeLessThanOrEqual(isBasic(level) ? 2 : 1);
        expect(p.questions.length, l.id).toBeLessThanOrEqual(9);
        if (isBasic(level)) expect(p.vocab.length + p.kanji.length + p.grammar.length + p.questions.length, l.id).toBeGreaterThan(0);
      }
    }
  });
  it('không hỏi mẫu ngữ pháp trước khi dạy', () => {
    const parts = courses[level].lessons.flatMap((l) => l.parts);
    const at = new Map(parts.flatMap((p, i) => p.grammar.map((g) => [g, i] as const)));
    parts.forEach((p, i) => {
      for (const id of p.questions) expect(at.get(store.questions.get(id)!.refId ?? '') ?? 0, id).toBeLessThanOrEqual(i);
    });
  });
});

describe('giáo trình N5–N4', () => {
  it('50 bài theo thứ tự, bài nào cũng có tên, từ, ngữ pháp, đọc và nghe', () => {
    expect(store.curriculum.basic!.map((u) => u.unit)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    for (const level of ['N5', 'N4'] as const) {
      expect(courses[level].lessons).toHaveLength(25);
      expect(courses[level].lessons.map((l) => l.label)).toEqual(Array.from({ length: 25 }, (_, i) => i + (level === 'N5' ? 1 : 26)));
      for (const l of courses[level].lessons) {
        expect(l.title?.vi).toBeTruthy();
        const skills = l.parts.at(-1)!.questions.map((q) => store.questions.get(q)!.skill);
        for (const s of ['kanji', 'vocab', 'reading', 'listening']) expect(skills, l.id).toContain(s);
        // mẫu nào cũng có câu hỏi ngay sau khi dạy
        for (const p of l.parts.filter((x) => x.kind === 'grammar')) for (const g of p.grammar) expect(p.questions.some((q) => store.questions.get(q)!.refId === g), `${l.id} ${g}`).toBe(true);
      }
    }
  });
  it('dữ liệu cũ còn trong máy chưa có danh sách bài thì không hỏng', () => {
    const c = buildCourse({ ...store, curriculum: {} }, 'N5');
    expect(c.lessons).toEqual([]);
    expect(courseProgress(c, new Set(), new Set(), store.questions)).toMatchObject({ next: null, share: { all: 0 } });
  });
  it('thêm N5–N4 không làm đổi bài học N3–N1 của người đang học', () => {
    const old = { ...store, vocab: new Map([...store.vocab].filter(([, v]) => !v.unit)), kanji: new Map([...store.kanji].filter(([, v]) => !v.unit)), grammar: new Map([...store.grammar].filter(([, v]) => !v.unit)), questions: new Map([...store.questions].filter(([, v]) => !v.unit)) };
    const sign = (c: Course) => createHash('sha256').update(JSON.stringify(c.lessons)).digest('hex');
    for (const l of ['N3', 'N2', 'N1'] as const) expect(sign(buildCourse(old, l))).toBe(sign(courses[l]));
  });
  it('kính ngữ N4 soạn trước vẫn thuộc N3', () => {
    expect(courseLevelOf({ id: 'v-n4-0001', jlpt: 'N4' })).toBe('N3');
    expect(courseLevelOf({ id: 'v-n4-1001', jlpt: 'N4', unit: 26 })).toBe('N4');
    expect(courseLevelOf({ id: 'q-b01-n5-01', unit: 1 })).toBe('N5');
  });
});

describe('tiến độ giáo trình', () => {
  it('người đã học theo thứ tự cũ thì tiếp đúng chỗ, không mất gì', () => {
    const c = courses.N3;
    const old = [...store.vocab.values()].filter((v) => inLevel(v, 'N3')).sort(byStudyOrder).slice(0, 7).map((v) => v.id);
    const p = courseProgress(c, new Set([...old, ...c.lessons[0].parts[0].kanji]), new Set(), store.questions);
    expect(p.parts[0]).toEqual([true, false, false]);
    expect(p.next).toMatchObject({ part: 1 });
    expect(p.next!.lesson.no).toBe(1);
  });
  it('xong ba phần thì sang bài sau; hết giáo trình thì không còn bài tiếp', () => {
    const c = courses.N2;
    const refs = (n: number) => new Set(c.lessons.slice(0, n).flatMap((l) => l.parts.map((_, i) => partRef(l, i))));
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
