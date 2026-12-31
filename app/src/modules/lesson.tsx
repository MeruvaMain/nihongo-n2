// Học theo giáo trình: chọn cấp, bấm "Học tiếp", mỗi lần một phần ngắn. Mỗi màn hình một việc.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Page, QuizRunner, SpeakButton, useStopwatch } from '../components';
import { GrammarScenes } from '../grammar-scene';
import { go, useApp, type AppCtx } from '../lib/app-context';
import { COURSE_LEVELS, courseProgress, finishDate, isBasic, itemsIn, partRef, partsOn, type CourseLevel, type CourseProgress, type Lesson, type LessonPart } from '../lib/course';
import { db } from '../lib/db';
import type { CardKind } from '../lib/fsrs';
import { addStudySeconds, closeEmptyReview, gradeNew, introduce, markKnown, recordAttempt } from '../lib/progress';
import { grammarMeaningQ, kanjiQ, vocabMeaningQ, vocabReadingQ, type Mcq } from '../lib/quiz';
import { PARTS_PER_DAY } from '../lib/scheduler';
import { updateSettings } from '../lib/settings';
import { Ja } from '../lib/text';
import { speak } from '../lib/tts';
import { Daruma, Petals, Picture, StrokeWriter } from '../visuals';
import { fileQuestions } from './content-helpers';

const KIND_NAME: Record<LessonPart['kind'], string> = { words: 'Từ mới', grammar: 'Ngữ pháp', exam: 'Luyện đề' };
export const partName = (x: { lesson: Lesson; part: number }) => KIND_NAME[x.lesson.parts[x.part].kind];

export interface CourseState extends CourseProgress {
  have: ReadonlySet<string>;
  /** Số phần đã học hôm nay và số phần của một ngày theo nhịp. */
  today: number;
  goal: number;
}

/** Tiến độ giáo trình cấp đang chọn, tự cập nhật khi học. */
export function useCourse(): CourseState | null {
  const { course, store, today, settings } = useApp();
  const data = useLiveQuery(async () => {
    const [cards, attempts] = await Promise.all([db.cards.toArray(), db.attempts.where('kind').equals('lesson').toArray()]);
    return {
      // thẻ đã đưa vào lịch mà chưa xem lần nào thì vẫn phải dạy
      have: new Set(cards.filter((c) => c.reps > 0).map((c) => c.itemId)),
      refs: new Set(attempts.map((a) => a.refId ?? '')),
      today: partsOn(attempts, today)
    };
  }, [today]);
  return useMemo(
    () => (data ? { ...courseProgress(course, data.have, data.refs, store.questions), have: data.have, today: data.today, goal: PARTS_PER_DAY[settings.pace] } : null),
    [data, course, store, settings.pace]
  );
}

// ----- Trang Học -----

export function LevelPick() {
  const { settings } = useApp();
  return (
    <div className="level-pick" role="group" aria-label="Chọn trình độ">
      {COURSE_LEVELS.map((l) => (
        <button key={l} className={settings.level === l ? 'on' : ''} aria-pressed={settings.level === l} onClick={() => void updateSettings({ level: l })}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Các phần của một bài: phần đã xong, phần đang tới, phần còn lại. */
export function PartDots({ parts, at }: { parts: boolean[]; at?: number }) {
  return (
    <span className={`part-dots ${parts.length > 5 ? 'many' : ''}`} aria-hidden="true">
      {parts.map((d, i) => (
        <i key={i} className={i === at ? 'on' : d ? 'past' : ''} />
      ))}
    </span>
  );
}

const summary = (l: Lesson) =>
  (
    [
      ['vocab', 'từ'],
      ['kanji', 'Kanji'],
      ['grammar', 'ngữ pháp'],
      ['questions', 'câu đề']
    ] as const
  )
    .map(([k, name]) => itemsIn(l, k).length > 0 && `${itemsIn(l, k).length} ${name}`)
    .filter(Boolean)
    .join(' · ');

const NEXT_LEVEL: Partial<Record<CourseLevel, CourseLevel>> = { N5: 'N4', N4: 'N3', N3: 'N2', N2: 'N1' };

export function LearnHome() {
  const { settings, course, today } = useApp();
  const c = useCourse();
  const mock = useLiveQuery(async () => {
    const lv = settings.level.toLowerCase();
    return (await db.attempts.where('kind').equals('mock').toArray()).filter((a) => a.refId?.includes(`-${lv}-`)).sort((a, b) => b.ts - a.ts)[0] ?? null;
  }, [settings.level]);
  if (!c) return null;
  const total = course.lessons.length;
  const up = NEXT_LEVEL[settings.level];
  const partsLeft = c.parts.flat().filter((d) => !d).length;
  const end = finishDate(partsLeft, c.goal, today);
  return (
    <Page title="Học" wide>
      <div className="learn-home">
        <section className="card learn-now">
          <LevelPick />
          {c.next ? (
            <>
              <div className="lesson-no">
                Bài <b>{c.next.lesson.label}</b>
                <span className="muted">/{course.lessons[total - 1].label}</span>
              </div>
              {c.next.lesson.title && <LessonTitle t={c.next.lesson.title} />}
              <PartDots parts={c.parts[c.next.lesson.no - 1]} at={c.next.part} />
              <p className="muted">{summary(c.next.lesson)}</p>
              <button className="btn primary block big-start" onClick={() => go('/learn')}>
                {c.share.all > 0 ? 'Học tiếp' : 'Bắt đầu học'}
              </button>
            </>
          ) : !total ? (
            <p className="muted">Đang tải bài học {settings.level}. Lần đầu cần có mạng.</p>
          ) : (
            <>
              <div className="lesson-no">Đã học hết {settings.level}</div>
              <p className="muted">Giờ là lúc làm đề thi thử và ôn chỗ còn sai.</p>
              <button className="btn primary block big-start" onClick={() => go('/mock')}>
                Thi thử
              </button>
              {up && (
                <button className="btn ghost" onClick={() => void updateSettings({ level: up })}>
                  Học lên {up}
                </button>
              )}
            </>
          )}
          <div className="learn-links small">
            <a href="#/lessons">Xem tất cả {total} bài</a>
            {settings.level === 'N5' && <a href="#/kana">Bảng chữ cái</a>}
          </div>
        </section>

        <section className="card goal">
          <div className="row center-v">
            <b className="grow">Mục tiêu {settings.level}</b>
            <span className="goal-pts">
              180<span className="muted">/180</span>
            </span>
          </div>
          {(
            [
              ['Từ, Kanji, ngữ pháp', c.share.lang],
              ['Đọc hiểu', c.share.read],
              ['Nghe hiểu', c.share.listen]
            ] as const
          ).map(([label, v]) => (
            <div key={label} className="goal-row">
              <span>{label}</span>
              <span className="small muted">đã học {v > 0 && v < 0.01 ? '1' : Math.floor(v * 100)}%</span>
              <div className="progress-line">
                <div style={{ width: `${100 * v}%` }} />
              </div>
            </div>
          ))}
          <a className="row center-v goal-mock" href="#/mock">
            <span className="grow">{mock ? 'Điểm thi thử gần nhất' : 'Thi thử để biết điểm'}</span>
            {mock && <b>{mock.score ?? Math.round((180 * mock.correct) / Math.max(1, mock.total))}/180</b>}
            <span aria-hidden="true">›</span>
          </a>
          {c.next && (
            <p className="small muted">
              Mỗi ngày {c.goal} phần thì học hết {settings.level} khoảng tháng {Number(end.slice(5, 7))}/{end.slice(0, 4)}. Từ nào đã biết thì bấm “Đã biết” để đi nhanh hơn.
            </p>
          )}
        </section>

        <a className="card account-link learn-more" href="#/more">
          <span className="grow">
            <b>Luyện thêm</b>
            <span className="small muted">Kho từ, Kanji, bài đọc, sổ lỗi sai, viết chữ…</span>
          </span>
          <span aria-hidden="true">›</span>
        </a>
      </div>
    </Page>
  );
}

const LessonTitle = ({ t }: { t: NonNullable<Lesson['title']> }) => (
  <div className="lesson-title">
    <b>{t.vi}</b>
    <span className="ja muted" lang="ja">{t.ja}</span>
  </div>
);

export function LessonsPage() {
  const { settings, course } = useApp();
  const c = useCourse();
  const at = useRef<HTMLButtonElement>(null);
  const ready = !!c;
  useEffect(() => {
    at.current?.scrollIntoView({ block: 'center' });
  }, [ready, course]);
  if (!c) return null;
  const basic = isBasic(settings.level);
  const size = basic ? 5 : 10; // số bài mỗi chặng
  const stages = Math.ceil(course.lessons.length / size);
  return (
    <Page title={`Giáo trình ${settings.level}`} back="/library" wide right={<span className="small muted">{c.doneLessons}/{course.lessons.length} bài</span>}>
      {basic && <p className="small muted">Thứ tự bài khớp sách Minna no Nihongo Sơ cấp {settings.level === 'N5' ? 'I' : 'II (bài 26–50)'}. Câu, từ và hội thoại do app tự soạn, không lấy từ sách.</p>}
      <div className={`stages ${basic ? 'named' : ''}`}>
        {Array.from({ length: stages }, (_, s) => {
          const list = course.lessons.slice(s * size, (s + 1) * size);
          return (
            <section key={s}>
              <h3>Chặng {s + 1}</h3>
              <div className={basic ? 'lesson-rows' : 'lesson-grid'}>
                {list.map((l) => {
                  const p = c.parts[l.no - 1];
                  const done = p.every(Boolean);
                  const now = c.next?.lesson.id === l.id;
                  if (l.title)
                    return (
                      <button key={l.id} ref={now ? at : undefined} className={`${done ? 'done' : ''} ${now ? 'now' : ''}`} onClick={() => go(`/lesson/${l.id}`)}>
                        <span className={`no ${done ? 'ok' : ''}`}>{l.label}</span>
                        <LessonTitle t={l.title} />
                        {done ? <span className="ok" aria-label="Đã xong">✓</span> : p.some(Boolean) && <span className="small muted">{p.filter(Boolean).length}/{p.length}</span>}
                      </button>
                    );
                  return (
                    <button key={l.id} ref={now ? at : undefined} className={`${done ? 'done' : ''} ${now ? 'now' : ''}`} aria-label={`Bài ${l.no}${done ? ', đã xong' : now ? ', đang học' : ''}`} onClick={() => go(`/learn/${l.id}`)}>
                      {done ? '✓' : l.no}
                      <PartDots parts={p} />
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </Page>
  );
}

/** Một bài N5–N4: các phần để học, rồi toàn bộ từ, chữ, mẫu câu và bài đọc để xem lại như lật sách. */
export function LessonPage({ id }: { id: string }) {
  const { course, store, settings } = useApp();
  const c = useCourse();
  if (!c) return null;
  const lesson = course.lessons.find((l) => l.id === id);
  if (!lesson) return <Page title="Không tìm thấy bài" back="/lessons">—</Page>;
  const done = c.parts[lesson.no - 1];
  const at = done.indexOf(false);
  const words = itemsIn(lesson, 'vocab').flatMap((v) => store.vocab.get(v) ?? []);
  const kanji = itemsIn(lesson, 'kanji').flatMap((k) => store.kanji.get(k) ?? []);
  const grammar = itemsIn(lesson, 'grammar').flatMap((g) => store.grammar.get(g) ?? []);
  const readings = [...new Set(itemsIn(lesson, 'questions').map((q) => store.questions.get(q)?.refId))].flatMap((r) => store.reading.get(r ?? '') ?? []);
  const inside = (p: LessonPart) =>
    p.kind === 'words' ? p.vocab.slice(0, 4).map((v) => store.vocab.get(v)?.word).join('、') + '…' : p.kind === 'grammar' ? p.grammar.map((g) => store.grammar.get(g)?.pattern).join(' · ') : `${p.questions.length} câu: chữ, đọc, nghe`;
  return (
    <Page title={`${settings.level} · Bài ${lesson.label}`} back="/lessons" wide>
      <div className="lesson-page">
        <section>
          <div className="card learn-now">
            {lesson.title && <LessonTitle t={lesson.title} />}
            <p className="muted">{summary(lesson)}</p>
            <button className="btn primary block big-start" onClick={() => go(`/learn/${id}`)}>
              {at < 0 ? 'Học lại từ đầu' : at ? 'Học tiếp' : 'Bắt đầu học'}
            </button>
          </div>
          <ul className="list part-list">
            {lesson.parts.map((p, i) => (
              <li key={i} className={i === at ? 'now' : ''} onClick={() => go(`/learn/${id}/${i + 1}`)}>
                <span className={`no ${done[i] ? 'ok' : 'muted'}`}>{done[i] ? '✓' : i + 1}</span>
                <span className="grow">
                  {KIND_NAME[p.kind]}
                  <span className="ja small muted hit-sub" lang={p.kind === 'exam' ? undefined : 'ja'}>{inside(p)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="lesson-book">
          <details>
            <summary>Từ mới · {words.length}</summary>
            <ul className="list">
              {words.map((v) => (
                <li key={v.id} onClick={() => go(`/vocab/${v.id}`)}>
                  <span className="grow">
                    <span className="ja" lang="ja">{v.word}</span> {v.reading !== v.word && <span className="ja small muted" lang="ja">{v.reading}</span>}
                    <span className="small muted hit-sub">{v.meaningVi.join('; ')}</span>
                  </span>
                  <SpeakButton text={v.reading} />
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary>Kanji · {kanji.length}</summary>
            <div className="kanji-grid">
              {kanji.map((k) => (
                <button key={k.id} className="kanji-cell" onClick={() => go(`/kanji/${k.id}`)}>
                  <span className="ja">{k.char}</span>
                  <small>{k.hanViet}</small>
                </button>
              ))}
            </div>
          </details>
          <details open>
            <summary>Ngữ pháp · {grammar.length}</summary>
            <ul className="list">
              {grammar.map((g) => (
                <li key={g.id} onClick={() => go(`/grammar/${g.id}`)}>
                  <span className="grow">
                    <span className="ja" lang="ja">{g.pattern}</span>
                    <span className="small muted hit-sub">{g.meaningVi}</span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
          {readings.map((r) => (
            <details key={r.id}>
              <summary>Bài đọc</summary>
              <div className="card">
                <b className="ja" lang="ja"><Ja text={r.title} furigana={settings.furigana} /></b>
                <div className="reading-body ja"><Ja text={r.body} furigana={settings.furigana} /></div>
                <SpeakButton text={r.body} />
              </div>
            </details>
          ))}
        </section>
      </div>
    </Page>
  );
}

// ----- Chạy bài -----

/** Toàn màn hình. Không có `id` thì học tiếp chỗ đang dừng. */
export function LearnPage({ id, part: from }: { id?: string; /** Phần muốn học, đếm từ 1. Không có thì tiếp phần chưa xong đầu tiên. */ part?: number }) {
  const { course, settings } = useApp();
  const c = useCourse();
  const [cur, setCur] = useState<{ lesson: Lesson; part: number } | null>(null);
  const [run, setRun] = useState(0);
  const [ended, setEnded] = useState<{ correct: number; total: number } | null>(null);
  const clock = useStopwatch(!ended);
  const saved = useRef(0);
  const flush = () => {
    const s = clock.get() - saved.current;
    saved.current = clock.get();
    if (s > 5) void addStudySeconds(s);
    return s;
  };
  useEffect(() => {
    void closeEmptyReview();
    return () => void flush();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !!c;
  useEffect(() => {
    // chốt bài lúc mở; tiến độ đổi trong lúc học thì không nhảy sang bài khác
    if (!c || cur) return;
    const lesson = id && course.lessons.find((l) => l.id === id);
    if (lesson) setCur({ lesson, part: from && lesson.parts[from - 1] ? from - 1 : Math.max(0, c.parts[lesson.no - 1].indexOf(false)) });
    else if (c.next) setCur(c.next);
    else location.replace('#/library');
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c || !cur) return null;
  const { lesson, part } = cur;
  const parts = c.parts[lesson.no - 1];

  const finish = (r: { correct: number; total: number }) => {
    const seconds = flush();
    void recordAttempt({ kind: 'lesson', refId: partRef(lesson, part), ...r, seconds });
    setEnded(r);
  };
  const next = part + 1 < lesson.parts.length && id ? { lesson, part: part + 1 } : c.next;
  const cont = () => {
    if (!next) return go('/library');
    setCur(next);
    setEnded(null);
    setRun(run + 1);
    scrollTo(0, 0);
  };
  const enough = c.today >= c.goal;
  const whole = parts.every(Boolean);
  return (
    <div className="page lesson-run">
      <header className="block-head">
        <button className="btn icon ghost" onClick={() => go(!id ? '/' : lesson.title ? `/lesson/${id}` : '/lessons')} aria-label="Thoát">
          ✕
        </button>
        <b className="grow">
          {settings.level} · Bài {lesson.label}
        </b>
        <PartDots parts={parts} at={ended ? undefined : part} />
      </header>
      {!ended ? (
        <PartRun key={run} part={lesson.parts[part]} have={c.have} onFinish={finish} />
      ) : (
        <div className="session-end center">
          <Petals />
          <Daruma done size={132} />
          <h2>{enough ? 'Đủ bài hôm nay!' : whole ? `Xong bài ${lesson.label}!` : 'Xong một phần!'}</h2>
          {ended.total > 0 && (
            <p className="muted">
              Đúng {ended.correct}/{ended.total} câu.{ended.correct < ended.total && ' Câu sai sẽ được hỏi lại.'}
            </p>
          )}
          <div className="end-actions">
            {enough || !next ? (
              <>
                <button className="btn primary block" autoFocus onClick={() => go('/')}>
                  Về Hôm nay
                </button>
                {next && (
                  <button className="btn ghost" onClick={cont}>
                    Học thêm một phần
                  </button>
                )}
              </>
            ) : (
              <>
                <button className="btn primary block" autoFocus onClick={cont}>
                  Học tiếp: {partName(next)}
                </button>
                <button className="btn ghost" onClick={() => go('/')}>
                  Nghỉ ở đây
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type Item = { kind: CardKind; id: string };

const itemsOf = (p: LessonPart): Item[] => [...p.vocab.map((id): Item => ({ kind: 'vocab', id })), ...p.kanji.map((id): Item => ({ kind: 'kanji', id })), ...p.grammar.map((id): Item => ({ kind: 'grammar', id }))];

/** Mỗi mục vừa học một câu hỏi. Từ có Kanji thì xen kẽ hỏi nghĩa và cách đọc. */
function itemQuiz({ store }: AppCtx, items: Item[]): Mcq[] {
  const same = <T,>(m: Map<string, T>, lv: (x: T) => string, level: string) => [...m.values()].filter((x) => lv(x) === level);
  return items.flatMap((it, i) => {
    if (it.kind === 'vocab') {
      const v = store.vocab.get(it.id)!;
      const pool = same(store.vocab, (x) => x.jlpt, v.jlpt);
      return (i % 2 ? vocabReadingQ(v, pool) : null) ?? vocabMeaningQ(v, pool) ?? [];
    }
    if (it.kind === 'kanji') return kanjiQ(store.kanji.get(it.id)!, [...store.kanji.values()]) ?? [];
    return grammarMeaningQ(store.grammar.get(it.id)!, [...store.grammar.values()]) ?? [];
  });
}

function PartRun({ part, have, onFinish }: { part: LessonPart; have: ReadonlySet<string>; onFinish: (r: { correct: number; total: number }) => void }) {
  const ctx = useApp();
  const { store, settings } = ctx;
  const all = useMemo(() => itemsOf(part), [part]);
  // chốt lúc mở phần: mục đã có thẻ ôn thì không dạy lại
  const [teach] = useState(() => all.filter((it) => !have.has(it.id)));
  const exam = useMemo(() => {
    if (!part.questions.length) return [];
    const at = new Map(part.questions.map((id, i) => [id, i]));
    const order = { vocab: 0, kanji: 0, grammar: 1, listening: 2, reading: 3 };
    return fileQuestions(ctx, (q) => at.has(q.id)).sort((a, b) => order[a.skill] - order[b.skill] || at.get(a.id)! - at.get(b.id)!);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [asked, setAsked] = useState(0);
  const learned = useRef<Item[]>([]);
  const busy = useRef(false);
  // học lại bài cũ: không còn gì để dạy thì hỏi lại cả phần
  const [quiz, setQuiz] = useState<Mcq[] | null>(() => (teach.length ? null : [...itemQuiz(ctx, part.kind === 'exam' ? [] : all), ...exam]));

  useEffect(() => {
    if (quiz && !quiz.length) onFinish({ correct: 0, total: 0 });
  }, [quiz]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = async (known: boolean) => {
    if (busy.current) return;
    busy.current = true;
    const it = teach[i];
    await introduce(store, settings, it.kind, it.id);
    if (known) await markKnown(it.id);
    else learned.current.push(it);
    busy.current = false;
    scrollTo(0, 0);
    if (i + 1 < teach.length) setI(i + 1);
    else setQuiz([...itemQuiz(ctx, learned.current), ...exam]);
  };
  useEffect(() => {
    if (quiz) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('a, summary')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        void next(false);
      } else if (e.key === '1') void next(true);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const onAnswer = (q: Mcq, ok: boolean) => {
    setAsked((n) => n + 1);
    const it = learned.current.find((x) => x.id === q.refId);
    if (it && !q.questionId) void gradeNew(it.id, ok);
  };
  const steps = teach.length + (quiz ? quiz.length : teach.length + exam.length);
  const pos = quiz ? teach.length + asked : i;
  return (
    <>
      <div className="progress-line">
        <div style={{ width: `${(100 * pos) / Math.max(1, steps)}%` }} />
      </div>
      {quiz ? (
        quiz.length > 0 && <QuizRunner questions={quiz} embed onAnswer={onAnswer} onFinish={onFinish} />
      ) : (
        <>
          <div key={teach[i].id} className="teach">
            <Teach item={teach[i]} near={all} />
          </div>
          <div className="card-actions">
            <div className="grades two">
              <button className="btn grade" onClick={() => void next(true)}>
                <span>
                  Đã biết <kbd>1</kbd>
                </span>
              </button>
              <button className="btn grade primary" onClick={() => void next(false)}>
                <span>
                  Tiếp <kbd>Space</kbd>
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

const More = ({ children }: { children: ReactNode }) => (
  <details className="teach-more">
    <summary>Xem thêm</summary>
    {children}
  </details>
);
const Ex = ({ e }: { e: { ja: string; vi: string } }) => {
  const { settings } = useApp();
  return (
    <div className="example">
      <div className="row center-v">
        <Ja text={e.ja} furigana={settings.furigana} />
        <SpeakButton text={e.ja} />
      </div>
      <div className="muted">{e.vi}</div>
    </div>
  );
};

/** Thẻ dạy: chỉ thứ cần nhớ, phần còn lại nằm trong "Xem thêm". */
function Teach({ item, near }: { item: Item; near: Item[] }) {
  const { store, settings } = useApp();
  const word = item.kind === 'vocab' ? store.vocab.get(item.id) : undefined;
  useEffect(() => {
    if (word) speak(word.reading, settings.ttsRate);
  }, [word?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (word)
    return (
      <>
        <div className="teach-main">
          <Picture word={word.word} />
          <div className="reading-line ja">{word.reading !== word.word ? word.reading : ''}</div>
          <div className="card-word ja">{word.word}</div>
          <SpeakButton text={word.reading} />
          <div className="teach-vi">{word.meaningVi.slice(0, 2).join('; ')}</div>
        </div>
        {word.examples[0] && <Ex e={word.examples[0]} />}
        {(word.hanViet || word.examples.length > 1 || word.meaningVi.length > 2) && (
          <More>
            {word.meaningVi.length > 2 && <div>{word.meaningVi.join('; ')}</div>}
            {word.hanViet && <div className="hanviet">{word.hanViet}</div>}
            {word.examples.slice(1).map((e) => <Ex key={e.ja} e={e} />)}
          </More>
        )}
      </>
    );
  if (item.kind === 'kanji') {
    const k = store.kanji.get(item.id)!;
    // từ ví dụ: ưu tiên từ vừa học trong bài
    const mine = new Set(near.map((x) => x.id));
    const words = [
      ...[...k.words].sort((a, b) => Number(mine.has(b)) - Number(mine.has(a))).map((id) => store.vocab.get(id)).flatMap((v) => (v ? [{ word: v.word, reading: v.reading, vi: v.meaningVi[0] }] : [])),
      ...(k.basicWords ?? []).map((b) => ({ word: b.word, reading: b.reading, vi: b.meaningVi }))
    ].slice(0, 2);
    return (
      <>
        <div className="teach-main">
          <StrokeWriter k={k} size={170} />
          <div className="teach-vi">{k.hanViet}</div>
          <div>{k.meaningVi}</div>
        </div>
        {words.map((w) => (
          <div key={w.word} className="example row center-v">
            <span className="grow">
              <span className="ja">{w.word}</span> <span className="ja muted">{w.reading}</span>
              <span className="muted teach-word-vi">{w.vi}</span>
            </span>
            <SpeakButton text={w.reading} />
          </div>
        ))}
        <More>
          <div>
            On: <span className="ja">{k.on.join('、') || '—'}</span>
          </div>
          <div>
            Kun: <span className="ja">{k.kun.join('、') || '—'}</span>
          </div>
          <div>{k.strokes} nét</div>
        </More>
      </>
    );
  }
  const g = store.grammar.get(item.id)!;
  const basic = isBasic(settings.level);
  return (
    <>
      <div className="teach-main">
        <div className="card-word ja">{g.pattern}</div>
        <div className="teach-vi">{g.meaningVi}</div>
        <div className="muted">
          {g.connection.map((c) => (
            <div key={c} className="ja">
              {c}
            </div>
          ))}
        </div>
      </div>
      <GrammarScenes id={g.id} />
      {/* người mới cần lời giải thích ngay, cấp trên thì để trong "Xem thêm" */}
      {basic && <p className="teach-note">{g.nuance}</p>}
      {g.examples.slice(0, basic ? 2 : 1).map((e) => <Ex key={e.ja} e={e} />)}
      <More>
        {!basic && <div>{g.nuance}</div>}
        {g.examples.slice(basic ? 2 : 1).map((e) => <Ex key={e.ja} e={e} />)}
      </More>
    </>
  );
}
