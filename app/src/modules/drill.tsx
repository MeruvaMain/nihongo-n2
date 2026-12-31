// Luyện đề theo dạng: chọn cấp độ và dạng câu JLPT, làm 10 câu ngẫu nhiên từ câu soạn sẵn (không lấy câu của đề thi thử).
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Empty, Page, QuizRunner } from '../components';
import { useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { recordAttempt } from '../lib/progress';
import { formatLabel, questionLevel as levelOf, shuffle } from '../lib/quiz';
import { fileQuestions, isMockQ } from './content-helpers';

const SECTIONS: { key: string; label: string; formats: string[] }[] = [
  { key: 'vocab', label: 'Từ vựng', formats: ['kanji-reading', 'kanji-write', 'word-formation', 'context', 'paraphrase', 'usage'] },
  { key: 'grammar', label: 'Ngữ pháp', formats: ['grammar-select', 'grammar-order', 'grammar-passage'] },
  { key: 'reading', label: 'Đọc hiểu', formats: ['reading-short', 'reading-medium', 'reading-long', 'reading-integrated', 'reading-thematic', 'reading-info'] },
  { key: 'listening', label: 'Nghe', formats: ['listen-task', 'listen-point', 'listen-gist', 'listen-say', 'listen-reply', 'listen-integrated'] }
];
const N = 10;

export function DrillPage() {
  const ctx = useApp();
  const [level, setLevel] = useState(ctx.settings.level.slice(1));
  const [run, setRun] = useState<{ format: string; key: number; done?: boolean } | null>(null);
  const wrongIds = useLiveQuery(async () => new Set((await db.mistakes.toArray()).flatMap((m) => (m.questionId ? [m.questionId] : []))), []);

  const pool = useMemo(() => [...ctx.store.questions.values()].filter((q) => !isMockQ(q) && ctx.usable(q)), [ctx]);
  const count = (lv: string, f: string) => pool.filter((q) => levelOf(q) === lv && q.format === f).length;

  const questions = useMemo(() => {
    if (!run) return [];
    const all = fileQuestions(ctx, (q) => !isMockQ(q) && levelOf(q) === level && q.format === run.format);
    // Ưu tiên câu từng làm sai, phần còn lại ngẫu nhiên
    const wrong = all.filter((m) => wrongIds?.has(m.questionId ?? m.id));
    const rest = all.filter((m) => !wrong.includes(m));
    return [...shuffle(wrong), ...shuffle(rest)].slice(0, N);
  }, [run?.format, run?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (run)
    return (
      <Page title={`Luyện ${formatLabel(run.format)} – N${level}`} back="/drill" wide right={<button className="btn small" onClick={() => setRun(null)}>Đổi dạng</button>}>
        <QuizRunner
          key={run.key}
          questions={questions}
          title="Luyện đề"
          onFinish={(r) => {
            setRun({ ...run, done: true });
            void recordAttempt({ kind: 'drill', refId: `n${level}:${run.format}`, ...r, seconds: 0 });
          }}
        />
        {run.done && (
          <button className="btn primary block" onClick={() => setRun({ format: run.format, key: run.key + 1 })}>
            Làm thêm {N} câu dạng này
          </button>
        )}
      </Page>
    );

  return (
    <Page title="Luyện đề theo dạng" back="/more" wide>
      <p className="small muted">
        Luyện riêng từng dạng câu của đề JLPT, mỗi lượt {N} câu (câu từng làm sai được đưa lên trước). Không lấy câu trong đề thi thử, nên đề thi thử vẫn giữ được giá trị đánh giá.
      </p>
      <div className="tabs">
        {['5', '4', '3', '2', '1'].filter((lv) => pool.some((q) => levelOf(q) === lv)).map((lv) => (
          <button key={lv} className={level === lv ? 'on' : ''} onClick={() => setLevel(lv)}>
            N{lv}
          </button>
        ))}
      </div>
      <div className="cards2">
      {SECTIONS.map((s) => {
        const fs = s.formats.filter((f) => count(level, f) > 0);
        return (
          <section key={s.key}>
            <h3>{s.label}</h3>
            {!fs.length && <Empty>Chưa có câu dạng này.</Empty>}
            <ul className="list">
              {fs.map((f) => (
                <li key={f} onClick={() => setRun({ format: f, key: 0 })}>
                  <span className="grow">{formatLabel(f)}</span>
                  <span className="small muted">{count(level, f)} câu</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      </div>
    </Page>
  );
}
