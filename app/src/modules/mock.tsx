// Thi thử: đề rút gọn soạn sẵn (câu hỏi có set "mock-…") và đề đầy đủ ghép từ kho câu hỏi theo đúng số câu từng dạng của đề JLPT.
// Làm theo thứ tự phần thi như đề thật, bấm giờ và quy đổi điểm theo thang 60/phần.
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Empty, McqView, Page, mmss, useStopwatch } from '../components';
import { ownKey } from '../lib/member';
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
/** Điểm đỗ theo cấp: tổng / tối thiểu mỗi phần thang 60. Đề N5, N4 gộp kiến thức ngôn ngữ và đọc thành một phần 120 điểm, cần 38. */
const PASS: Record<string, { total: number; min: number; joined?: number }> = { N5: { total: 80, min: 19, joined: 38 }, N4: { total: 90, min: 19, joined: 38 }, N3: { total: 95, min: 19 }, N2: { total: 90, min: 19 }, N1: { total: 100, min: 19 } };

type Score = Record<SectionKey, { ok: number; n: number }>;
/** Quy điểm theo cách chia phần của đề thật. */
function scale(level: string, score: Score) {
  const row = (title: string, ok: number, n: number, max: number, min: number) => ({ title, ok, n, max, min, pts: n ? Math.round((max * ok) / n) : 0 });
  const pass = PASS[level] ?? PASS.N3;
  const { lang, read, listen } = score;
  const rows = pass.joined
    ? [row('言語知識・読解', lang.ok + read.ok, lang.n + read.n, 120, pass.joined), row(SECTIONS[2].title, listen.ok, listen.n, 60, pass.min)]
    : SECTIONS.map((s) => row(s.title, score[s.key].ok, score[s.key].n, 60, pass.min));
  const total = rows.reduce((a, r) => a + r.pts, 0);
  return { rows, total, need: pass.total, passed: total >= pass.total && rows.every((r) => !r.n || r.pts >= r.min) };
}

/** Thứ tự dạng câu trong đề JLPT. */
const FORMAT_ORDER = [
  'kanji-reading', 'kanji-write', 'word-formation', 'context', 'paraphrase', 'usage',
  'grammar-select', 'grammar-order', 'grammar-passage',
  'reading-short', 'reading-medium', 'reading-integrated', 'reading-long', 'reading-thematic', 'reading-info',
  'listen-task', 'listen-point', 'listen-gist', 'listen-say', 'listen-reply', 'listen-integrated'
];
const fmtIndex = (f: string) => (FORMAT_ORDER.indexOf(f) + 1 || 99);
/** Số câu mỗi dạng của đề JLPT (bản 2010–nay). N5, N4 chưa có câu đoạn văn điền từ và tìm thông tin nên bù bằng dạng gần nhất. */
const BLUEPRINT: Record<string, [string, number][]> = {
  N5: [
    ['kanji-reading', 7], ['kanji-write', 5], ['context', 8], ['paraphrase', 1],
    ['grammar-select', 12], ['grammar-order', 5],
    ['reading-short', 6],
    ['listen-task', 7], ['listen-point', 6], ['listen-say', 5], ['listen-reply', 6]
  ],
  N4: [
    ['kanji-reading', 8], ['kanji-write', 6], ['context', 10], ['paraphrase', 3],
    ['grammar-select', 17], ['grammar-order', 5],
    ['reading-short', 8],
    ['listen-task', 8], ['listen-point', 7], ['listen-say', 4], ['listen-reply', 8]
  ],
  N3: [
    ['kanji-reading', 8], ['kanji-write', 6], ['context', 11], ['paraphrase', 5], ['usage', 5],
    ['grammar-select', 13], ['grammar-order', 5], ['grammar-passage', 5],
    ['reading-short', 4], ['reading-medium', 6], ['reading-long', 4], ['reading-info', 2],
    ['listen-task', 6], ['listen-point', 6], ['listen-gist', 3], ['listen-say', 4], ['listen-reply', 9]
  ],
  N2: [
    ['kanji-reading', 5], ['kanji-write', 5], ['word-formation', 5], ['context', 7], ['paraphrase', 5], ['usage', 5],
    ['grammar-select', 12], ['grammar-order', 5], ['grammar-passage', 5],
    ['reading-short', 5], ['reading-medium', 9], ['reading-integrated', 2], ['reading-thematic', 3], ['reading-info', 2],
    ['listen-task', 5], ['listen-point', 6], ['listen-gist', 5], ['listen-reply', 12], ['listen-integrated', 4]
  ],
  N1: [
    ['kanji-reading', 6], ['context', 7], ['paraphrase', 6], ['usage', 6],
    ['grammar-select', 10], ['grammar-order', 5], ['grammar-passage', 5],
    ['reading-short', 4], ['reading-medium', 9], ['reading-long', 4], ['reading-integrated', 2], ['reading-thematic', 4], ['reading-info', 2],
    ['listen-task', 5], ['listen-point', 6], ['listen-gist', 5], ['listen-reply', 11], ['listen-integrated', 3]
  ]
};
/** Số đề đầy đủ mỗi cấp; câu hỏi chia luân phiên giữa các đề để ít trùng nhau. N1 mới đủ câu cho một đề. */
const FULL_COUNT: Record<string, number> = { N5: 1, N4: 1, N3: 2, N2: 2, N1: 1 };

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
/** Cấp của câu hỏi, cùng quy tắc với scripts/build-content.ts. */
function levelOfQ(q: Question, store: ReturnType<typeof useApp>['store']) {
  const m = q.id.match(/-(n\d)-/)?.[1] ?? q.set?.match(/^mock-(n\d)/)?.[1] ?? (q.id.match(/^q-m(\d)/) ? `n${q.id[3]}` : undefined);
  if (m) return m.toUpperCase();
  return (q.refId && (store.reading.get(q.refId)?.level ?? q.refId.match(/-(n\d)-/)?.[1]?.toUpperCase())) || 'N3';
}

/** Ghép đề đầy đủ số n cho một cấp: mỗi dạng lấy đủ số câu; bài đọc và đoạn văn ngữ pháp lấy trọn cả bài. */
function fullMock(level: string, n: number, store: ReturnType<typeof useApp>['store']): Question[] {
  const all = [...store.questions.values()].filter((q) => levelOfQ(q, store) === level);
  const out: Question[] = [];
  for (const [format, count] of BLUEPRINT[level] ?? []) {
    const grouped = format.startsWith('reading-') || format === 'grammar-passage';
    const units = new Map<string, Question[]>();
    for (const q of all.filter((x) => x.format === format)) {
      const key = grouped && q.refId ? q.refId : q.id;
      units.set(key, [...(units.get(key) ?? []), q]);
    }
    const sorted = [...units.entries()].sort((a, b) => hash(a[0]) - hash(b[0]) || a[0].localeCompare(b[0]));
    const mine = sorted.filter((_, i) => i % FULL_COUNT[level] === n - 1);
    const rest = sorted.filter((_, i) => i % FULL_COUNT[level] !== n - 1);
    let got = 0;
    for (const [, qs] of [...mine, ...rest]) {
      if (got >= count) break;
      out.push(...qs);
      got += qs.length;
    }
  }
  return out;
}

function mockSets(store: ReturnType<typeof useApp>['store']) {
  const m = new Map<string, Question[]>();
  for (const level of Object.keys(BLUEPRINT))
    for (let n = 1; n <= FULL_COUNT[level]; n++) {
      const qs = fullMock(level, n, store);
      const need = BLUEPRINT[level].reduce((a, [, c]) => a + c, 0);
      if (qs.length >= need * 0.8) m.set(`full-${level.toLowerCase()}-${n}`, qs);
    }
  for (const q of store.questions.values()) if (q.set?.startsWith('mock-')) m.set(q.set, [...(m.get(q.set) ?? []), q]);
  return m;
}
const levelOf = (set: string) => (set.match(/-(n\d)-/)?.[1] ?? 'n3').toUpperCase();
const setTitle = (set: string) => `${set.startsWith('full-') ? 'Đề đầy đủ' : 'Đề rút gọn'} ${levelOf(set)} – số ${set.split('-').pop()}`;

export function MockPage({ id }: { id?: string }) {
  const { store, settings } = useApp();
  const sets = useMemo(() => mockSets(store), [store]);
  const attempts = useLiveQuery(() => db.attempts.where('kind').equals('mock').toArray(), []);
  if (id && sets.has(id)) return <MockRun set={id} questions={sets.get(id)!} />;
  return (
    <Page title="Thi thử" back="/more" wide>
      <p className="small muted">
        "Đề đầy đủ" có đúng số câu từng dạng như đề JLPT thật (khoảng 100 câu), ghép từ kho câu hỏi; riêng N5 và N4 gần đúng số câu, chưa có dạng đoạn văn điền từ và tìm thông tin. "Đề rút gọn" khoảng 45 câu. Làm liền một lượt, không xem lại tài liệu. Điểm quy đổi về thang 180 để so với điểm đỗ. Phần nghe dùng giọng đọc của máy.
      </p>
      {!sets.size && <Empty>Chưa có đề thi thử.</Empty>}
      <ul className="list cols">
        {[...sets.entries()].sort((a, b) => Number(levelOf(b[0]) === settings.level) - Number(levelOf(a[0]) === settings.level)).map(([set, qs]) => {
          const doing = loadSaved(set, qs.length);
          const last = attempts?.filter((a) => a.refId === set).sort((a, b) => b.ts - a.ts)[0];
          return (
            <li key={set} onClick={() => go(`/mock/${set}`)}>
              <b>{setTitle(set)}</b>
              <span className="small muted">
                {' '}
                · {qs.length} câu · khoảng {minutesFor(qs)} phút{doing ? ` · đang làm dở, câu ${doing.i + 1}` : ''}{last ? ` · lần gần nhất ${last.correct}/${last.total} (${last.date})` : ''}
              </span>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}

/** Bài thi đang làm dở, để lỡ thoát ra vẫn làm tiếp được. */
type Saved = { i: number; score: Score; sec: number };
const savedKey = (set: string) => ownKey(`mock-progress:${set}`);
function loadSaved(set: string, total: number): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(savedKey(set)) ?? 'null') as Saved | null;
    return s && s.i > 0 && s.i < total ? s : null;
  } catch {
    return null;
  }
}

function MockRun({ set, questions }: { set: string; questions: Question[] }) {
  const { store } = useApp();
  const items = useMemo(() => {
    const order = { lang: 0, read: 1, listen: 2 };
    return [...questions]
      .sort(
        (a, b) =>
          order[sectionOf(a)] - order[sectionOf(b)] ||
          fmtIndex(a.format) - fmtIndex(b.format) ||
          (a.refId ?? '').localeCompare(b.refId ?? '') ||
          a.id.localeCompare(b.id)
      )
      .map((q) => {
        const m: Mcq = shuffleOptions(fromQuestion(q));
        const r = (q.skill === 'reading' || q.format === 'grammar-passage') && q.refId ? store.reading.get(q.refId) : undefined;
        if (r) m.passage = { title: r.title, body: r.body };
        return { q, m };
      });
  }, [questions, store]);
  const [saved] = useState(() => loadSaved(set, questions.length));
  const [i, setI] = useState(saved?.i ?? 0);
  const [score, setScore] = useState<Score>(saved?.score ?? { lang: { ok: 0, n: 0 }, read: { ok: 0, n: 0 }, listen: { ok: 0, n: 0 } });
  const [done, setDone] = useState(false);
  const clock = useStopwatch(!done);
  const base = saved?.sec ?? 0;
  const limit = minutesFor(questions) * 60;

  if (done) {
    const { rows, total, need, passed } = scale(levelOf(set), score);
    return (
      <Page title={setTitle(set)} back="/mock">
        <div className="card center">
          <div className="score">{total}/180</div>
          <p className={passed ? 'ok' : 'warn'}>
            {passed ? 'Đạt' : 'Chưa đạt'} – cần tổng ≥ {need}{rows.length > 2 ? ` và mỗi phần ≥ ${rows[0].min}` : `, ngôn ngữ và đọc ≥ ${rows[0].min}, nghe ≥ ${rows[1].min}`}. Thời gian: {mmss(base + clock.get())} / gợi ý {mmss(limit)}.
          </p>
          <table className="mock-result">
            <tbody>
              {rows.map((s) => (
                <tr key={s.title}>
                  <th lang="ja">{s.title}</th>
                  <td>
                    {s.ok}/{s.n} câu
                  </td>
                  <td>
                    <b>{s.pts}</b>/{s.max}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">Câu sai đã vào sổ lỗi sai. Điểm quy đổi theo tỉ lệ câu đúng nên chỉ mang tính tham khảo.</p>
        </div>
      </Page>
    );
  }

  const cur = items[i];
  const sec = SECTIONS.find((s) => s.key === sectionOf(cur.q))!;
  return (
    <Page title={setTitle(set)} back="/mock" wide>
      <div className="mock-head">
        <span className="mock-section" lang="ja">
          {sec.title}
        </span>
        <span className="small muted">({sec.vi})</span>
        <div className="grow" />
        <span className={`badge ${base + clock.sec > limit ? 'warn' : ''}`}>
          ⏱ {mmss(base + clock.sec)} / {mmss(limit)}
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
            localStorage.removeItem(savedKey(set));
            const correct = Object.values(next).reduce((a, s) => a + s.ok, 0);
            void recordAttempt({ kind: 'mock', refId: set, correct, total: items.length, seconds: base + clock.get(), score: scale(levelOf(set), next).total });
          } else {
            setI(i + 1);
            localStorage.setItem(savedKey(set), JSON.stringify({ i: i + 1, score: next, sec: base + clock.get() } satisfies Saved));
          }
        }}
      />
    </Page>
  );
}
