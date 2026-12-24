// Điểm yếu: dạng câu hay sai và mục hay quên trong 60 ngày qua, kèm một lượt luyện đúng chỗ đó.
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Empty, Page, QuizRunner, useStopwatch } from '../components';
import { go, useApp, type AppCtx } from '../lib/app-context';
import { verbFormatLabel, verbQuiz, type VerbSet } from '../lib/conjugate';
import { addDays, keyToUtc } from '../lib/dates';
import { db } from '../lib/db';
import { addStudySeconds, recordAttempt } from '../lib/progress';
import { formatLabel, grammarMeaningQ, kanjiQ, questionLevel, shuffle, vocabMeaningQ, vocabReadingQ, type Mcq } from '../lib/quiz';
import { forgotten, formatStats, MIN_ANSWERS, weakFormats, type FormatStat } from '../lib/weak';
import { fileQuestions, isMockQ } from './content-helpers';

const DAYS = 60;
const N = 10;
const label = (s: FormatStat) => verbFormatLabel(s.format) ?? `N${s.level} · ${formatLabel(s.format)}`;

/** Lấy đều từ các dạng yếu; trong mỗi dạng, câu từng sai đứng trước. */
function weakQuiz(ctx: AppCtx, spots: FormatStat[], wrong: Set<string>): Mcq[] {
  const pools = spots.map((s) => {
    if (s.level === 'v') return verbQuiz(s.format.replace(/^(conj|keigo)-/, '') as VerbSet, N);
    const all = shuffle(fileQuestions(ctx, (q) => !isMockQ(q) && questionLevel(q) === s.level && q.format === s.format));
    return [...all.filter((q) => wrong.has(q.id)), ...all.filter((q) => !wrong.has(q.id))];
  });
  const out: Mcq[] = [];
  for (let i = 0; out.length < N && pools.some((p) => p[i]); i++) for (const p of pools) if (p[i] && out.length < N) out.push(p[i]);
  return out;
}

export function WeakPage() {
  const ctx = useApp();
  const { store, today } = ctx;
  const [run, setRun] = useState<{ title: string; qs: Mcq[] } | null>(null);
  const since = addDays(today, -DAYS);
  const data = useLiveQuery(async () => {
    const [sessions, attempts, reviews, cards, mistakes] = await Promise.all([db.sessions.toArray(), db.attempts.toArray(), db.reviews.toArray(), db.cards.toArray(), db.mistakes.toArray()]);
    return { stats: formatStats(sessions, attempts, since), items: forgotten(reviews, cards, keyToUtc(since)), wrong: new Set(mistakes.flatMap((m) => (m.questionId ? [m.questionId] : []))) };
  }, [since]);
  if (!data) return null;

  const spots = weakFormats(data.stats);
  const items = data.items.flatMap((x) => {
    const v = store.vocab.get(x.itemId);
    const k = store.kanji.get(x.itemId);
    const g = store.grammar.get(x.itemId);
    const title = v?.word ?? k?.char ?? g?.pattern;
    return title ? [{ ...x, title, sub: v ? `${v.reading} · ${v.meaningVi[0]}` : k ? `${k.hanViet} · ${k.meaningVi}` : g!.meaningVi, v, k, g }] : [];
  }).slice(0, 12);
  const itemQuiz = () =>
    shuffle(items).flatMap((x, i) => {
      const q = x.v ? ((i % 2 ? vocabReadingQ(x.v, [...store.vocab.values()]) : null) ?? vocabMeaningQ(x.v, [...store.vocab.values()])) : x.k ? kanjiQ(x.k, [...store.kanji.values()]) : grammarMeaningQ(x.g!, [...store.grammar.values()]);
      return q ? [q] : [];
    }).slice(0, N);
  const begin = (title: string, qs: Mcq[]) => (setRun({ title, qs }), scrollTo(0, 0));

  if (run)
    return (
      <Page title={run.title} back="/library" wide right={<button className="btn small" onClick={() => setRun(null)}>Xong</button>}>
        <Round qs={run.qs} title={run.title} />
      </Page>
    );

  return (
    <Page title="Điểm yếu" back="/library" wide>
      <div className="cards2">
        <section>
          <h3>Dạng câu hay sai</h3>
          {spots.length ? (
            <>
              <button className="btn primary block" onClick={() => begin('Luyện chỗ yếu', weakQuiz(ctx, spots, data.wrong))}>
                Luyện {N} câu đúng chỗ yếu
              </button>
              <Stats rows={spots} />
            </>
          ) : (
            <Empty>
              {data.stats.some((s) => s.total >= MIN_ANSWERS) ? 'Chưa có dạng nào yếu hẳn. Đang tốt.' : `Chưa đủ câu để biết. Mỗi dạng cần ít nhất ${MIN_ANSWERS} câu.`}
              <div>
                <button className="btn" onClick={() => go('/drill')}>
                  Luyện đề theo dạng
                </button>
              </div>
            </Empty>
          )}
          {data.stats.length > spots.length && (
            <details className="weak-all">
              <summary>Mọi dạng đã làm trong {DAYS} ngày</summary>
              <Stats rows={data.stats} />
            </details>
          )}
        </section>
        <section>
          <h3>Mục hay quên</h3>
          {items.length ? (
            <>
              <button className="btn block" onClick={() => begin('Mục hay quên', itemQuiz())}>
                Kiểm tra nhanh {Math.min(N, items.length)} mục
              </button>
              <ul className="list">
                {items.map((x) => (
                  <li key={x.itemId} onClick={() => go(`/${x.kind}/${x.itemId}`)}>
                    <span className="grow">
                      <span className="ja" lang="ja">{x.title}</span>
                      <span className="small muted hit-sub">{x.sub}</span>
                    </span>
                    <span className="small muted">quên {x.times} lần</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Empty>Chưa có mục nào bị quên từ 3 lần trở lên.</Empty>
          )}
        </section>
      </div>
    </Page>
  );
}

function Stats({ rows }: { rows: FormatStat[] }) {
  return (
    <ul className="list weak-list">
      {rows.map((s) => (
        <li key={s.key} className="plain">
          <span className="grow">{label(s)}</span>
          <span className="weak-bar" aria-hidden="true">
            <i style={{ width: `${Math.round(s.rate * 100)}%` }} />
          </span>
          <span className="small muted">
            đúng {s.correct}/{s.total}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Round({ qs, title }: { qs: Mcq[]; title: string }) {
  const clock = useStopwatch();
  return (
    <QuizRunner
      questions={qs}
      title={title}
      onFinish={(r) => {
        void recordAttempt({ kind: 'weak', ...r, seconds: clock.get() });
        void addStudySeconds(clock.get());
      }}
    />
  );
}
