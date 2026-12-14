// Thi thử: đề soạn sẵn (câu hỏi có set "mock-…"), làm theo thứ tự phần thi như đề JLPT, bấm giờ và quy đổi điểm theo thang 60/phần.
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Empty, McqView, Page, mmss, useStopwatch } from '../components';
import { go, useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { recordAttempt } from '../lib/progress';
import { fromQuestion, shuffleOptions, type Mcq } from '../lib/quiz';
import type { Question } from '../lib/types';

type SectionKey = 'lang' | 'read' | 'listen';
const SECTIONS: { key: SectionKey; title: string; vi: string }[] = [
  { key: 'lang', title: '言語知識（文字・語彙・文法）', vi: 'Kiến thức ngôn ngữ' },
  { key: 'read', title: '読解', vi: 'Đọc hiểu' },
  { key: 'listen', title: '聴解', vi: 'Nghe hiểu' }
];
const sectionOf = (q: Question): SectionKey => (q.skill === 'reading' ? 'read' : q.skill === 'listening' ? 'listen' : 'lang');
/** Phút gợi ý: ~1 phút/câu kiến thức, ~2,5 phút/câu đọc, ~2 phút/câu nghe. */
const minutesFor = (qs: Question[]) => Math.round(qs.reduce((s, q) => s + (sectionOf(q) === 'read' ? 2.5 : sectionOf(q) === 'listen' ? 2 : 1), 0));
/** Điểm đỗ theo cấp: tổng / tối thiểu mỗi phần (thang 180, 3 phần × 60). */
const PASS: Record<string, { total: number; min: number }> = { N3: { total: 95, min: 19 }, N2: { total: 90, min: 19 }, N1: { total: 100, min: 19 } };

function mockSets(questions: Iterable<Question>) {
  const m = new Map<string, Question[]>();
  for (const q of questions) if (q.set?.startsWith('mock-')) m.set(q.set, [...(m.get(q.set) ?? []), q]);
  return m;
}
const levelOf = (set: string) => (set.match(/mock-(n\d)/)?.[1] ?? 'n3').toUpperCase();
const setTitle = (set: string) => `Đề thi thử ${levelOf(set)} – số ${set.split('-').pop()}`;

export function MockPage({ id }: { id?: string }) {
  const { store } = useApp();
  const sets = useMemo(() => mockSets(store.questions.values()), [store]);
  const attempts = useLiveQuery(() => db.attempts.where('kind').equals('mock').toArray(), []);
  if (id && sets.has(id)) return <MockRun set={id} questions={sets.get(id)!} />;
  return (
    <Page title="Thi thử" back="/library">
      <p className="small muted">
        Đề rút gọn theo đúng thứ tự và dạng câu của đề JLPT. Làm liền một lượt, không xem lại tài liệu. Điểm quy đổi về thang 60 điểm mỗi phần để so với điểm đỗ. Phần nghe dùng giọng đọc của máy.
      </p>
      {!sets.size && <Empty>Chưa có đề thi thử.</Empty>}
      <ul className="list">
        {[...sets.entries()].map(([set, qs]) => {
          const last = attempts?.filter((a) => a.refId === set).sort((a, b) => b.ts - a.ts)[0];
          return (
            <li key={set} onClick={() => go(`/mock/${set}`)}>
              <b>{setTitle(set)}</b>
              <span className="small muted">
                {' '}
                · {qs.length} câu · khoảng {minutesFor(qs)} phút{last ? ` · lần gần nhất ${last.correct}/${last.total} (${last.date})` : ''}
              </span>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}

function MockRun({ set, questions }: { set: string; questions: Question[] }) {
  const { store } = useApp();
  const items = useMemo(() => {
    const order = { lang: 0, read: 1, listen: 2 };
    const skillOrder = { kanji: 0, vocab: 1, grammar: 2, reading: 3, listening: 4 };
    return [...questions]
      .sort((a, b) => order[sectionOf(a)] - order[sectionOf(b)] || skillOrder[a.skill] - skillOrder[b.skill] || a.id.localeCompare(b.id))
      .map((q) => {
        const m: Mcq = shuffleOptions(fromQuestion(q));
        const r = (q.skill === 'reading' || q.format === 'grammar-passage') && q.refId ? store.reading.get(q.refId) : undefined;
        if (r) m.passage = { title: r.title, body: r.body };
        return { q, m };
      });
  }, [questions, store]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState<Record<SectionKey, { ok: number; n: number }>>({ lang: { ok: 0, n: 0 }, read: { ok: 0, n: 0 }, listen: { ok: 0, n: 0 } });
  const [done, setDone] = useState(false);
  const clock = useStopwatch(!done);
  const limit = minutesFor(questions) * 60;

  if (done) {
    const scaled = SECTIONS.map((s) => ({ ...s, ...score[s.key], pts: score[s.key].n ? Math.round((60 * score[s.key].ok) / score[s.key].n) : 0 }));
    const total = scaled.reduce((a, s) => a + s.pts, 0);
    const pass = PASS[levelOf(set)] ?? PASS.N3;
    const passed = total >= pass.total && scaled.every((s) => !s.n || s.pts >= pass.min);
    return (
      <Page title={setTitle(set)} back="/mock">
        <div className="card center">
          <div className="score">{total}/180</div>
          <p className={passed ? 'ok' : 'warn'}>
            {passed ? 'Đạt' : 'Chưa đạt'} – cần tổng ≥ {pass.total} và mỗi phần ≥ {pass.min}. Thời gian: {mmss(clock.get())} / gợi ý {mmss(limit)}.
          </p>
          <table className="mock-result">
            <tbody>
              {scaled.map((s) => (
                <tr key={s.key}>
                  <th lang="ja">{s.title}</th>
                  <td>
                    {s.ok}/{s.n} câu
                  </td>
                  <td>
                    <b>{s.pts}</b>/60
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">Câu sai đã vào sổ lỗi sai. Đề rút gọn nên điểm chỉ mang tính tham khảo.</p>
        </div>
      </Page>
    );
  }

  const cur = items[i];
  const sec = SECTIONS.find((s) => s.key === sectionOf(cur.q))!;
  return (
    <Page title={setTitle(set)} back="/mock">
      <div className="mock-head">
        <span className="mock-section" lang="ja">
          {sec.title}
        </span>
        <span className="small muted">({sec.vi})</span>
        <div className="grow" />
        <span className={`badge ${clock.sec > limit ? 'warn' : ''}`}>
          ⏱ {mmss(clock.sec)} / {mmss(limit)}
        </span>
      </div>
      <div className="progress-line">
        <div style={{ width: `${(100 * i) / items.length}%` }} />
      </div>
      <div className="muted small">
        Câu {i + 1}/{items.length}
      </div>
      <McqView
        key={cur.m.id}
        q={cur.m}
        onDone={(ok) => {
          const k = sectionOf(cur.q);
          const next = { ...score, [k]: { ok: score[k].ok + (ok ? 1 : 0), n: score[k].n + 1 } };
          setScore(next);
          if (i + 1 >= items.length) {
            setDone(true);
            const correct = Object.values(next).reduce((a, s) => a + s.ok, 0);
            void recordAttempt({ kind: 'mock', refId: set, correct, total: items.length, seconds: clock.get() });
          } else setI(i + 1);
        }}
      />
    </Page>
  );
}
