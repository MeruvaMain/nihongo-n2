// M4: đọc hiểu – hẹn giờ, "đoán trước, tra sau", giải thích, thêm từ vào lịch ôn (F-30 … F-33).
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DraftTag, Empty, Page, mmss, useStopwatch } from '../components';
import { go, useApp } from '../lib/app-context';
import { COURSE_LEVELS } from '../lib/course';
import { db } from '../lib/db';
import { addStudySeconds, introduce, logAnswer, recordAttempt } from '../lib/progress';
import { fromQuestion, shuffleOptions } from '../lib/quiz';
import { Ja, parseFurigana, plain } from '../lib/text';
import type { GlossaryEntry, Reading } from '../lib/types';
import { isMockQ, mockReadingIds } from './content-helpers';

export const READING_TYPE: Record<Reading['type'], string> = {
  short: 'Đoạn ngắn',
  medium: 'Đoạn trung bình',
  long: 'Đoạn dài',
  integrated: 'Đọc tổng hợp',
  thematic: 'Đọc chủ đề',
  info: 'Tìm thông tin'
};

type Token = { t: string; rt?: string; start: number; end: number };
type Span = { tokens: Token[]; gloss?: GlossaryEntry; key: string };

/** Tách văn bản thành các cụm, đánh dấu từ có trong glossary (khớp dài nhất). */
function tokenize(body: string, glossary: GlossaryEntry[]): Span[] {
  const tokens: Token[] = [];
  let pos = 0;
  for (const s of parseFurigana(body)) {
    if (s.rt) {
      tokens.push({ t: s.t, rt: s.rt, start: pos, end: pos + s.t.length });
      pos += s.t.length;
    } else
      for (const ch of s.t) {
        tokens.push({ t: ch, start: pos, end: pos + ch.length });
        pos += ch.length;
      }
  }
  const text = plain(body);
  const words = [...glossary].sort((a, b) => b.word.length - a.word.length);
  const marks: { start: number; end: number; g: GlossaryEntry }[] = [];
  for (let i = 0; i < text.length; ) {
    const g = words.find((w) => text.startsWith(w.word, i));
    if (g) {
      marks.push({ start: i, end: i + g.word.length, g });
      i += g.word.length;
    } else i++;
  }
  const spans: Span[] = [];
  let mi = 0;
  for (const tk of tokens) {
    while (mi < marks.length && marks[mi].end <= tk.start) mi++;
    const m = marks[mi] && marks[mi].start < tk.end && marks[mi].end > tk.start ? marks[mi] : undefined;
    const last = spans[spans.length - 1];
    if (m && last?.gloss === m.g && last.key === `m${m.start}`) last.tokens.push(tk);
    else spans.push({ tokens: [tk], gloss: m?.g, key: m ? `m${m.start}` : `t${tk.start}` });
  }
  return spans;
}

export function ReadingView({ reading }: { reading: Reading }) {
  const ctx = useApp();
  const { settings, store } = ctx;
  const [submitted, setSubmitted] = useState(false);
  const [unknown, setUnknown] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<GlossaryEntry | null>(null);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ correct: number; seconds: number } | null>(null);
  const watch = useStopwatch(!submitted);
  const spans = useMemo(() => reading.body.split(/\n\s*\n/).map((p) => tokenize(p, reading.glossary)), [reading]);
  const questions = useMemo(
    () => [...store.questions.values()].filter((q) => q.refId === reading.id && !isMockQ(q)).map((q) => shuffleOptions(fromQuestion(q))),
    [reading, store]
  );
  const added = useLiveQuery(async () => new Set((await db.cards.toArray()).map((c) => c.itemId)), []);

  const submit = async () => {
    const seconds = watch.get();
    let correct = 0;
    for (const q of questions) {
      const ok = picks[q.id] === q.answer;
      if (ok) correct++;
      await logAnswer({ skill: 'reading', correct: ok, refId: reading.id, questionId: q.questionId, label: plain(q.stem), detail: `Đáp án: ${plain(q.options[q.answer])} – ${q.explanationVi}` });
    }
    await recordAttempt({ kind: 'reading', refId: reading.id, correct, total: questions.length, seconds, unknownWords: [...unknown] });
    await addStudySeconds(seconds);
    setResult({ correct, seconds });
    setSubmitted(true);
  };

  const tapWord = (g: GlossaryEntry) => {
    if (!submitted) {
      // F-31: trong lúc làm bài chỉ đánh dấu, không hiện nghĩa
      setUnknown((prev) => {
        const n = new Set(prev);
        if (n.has(g.word)) n.delete(g.word);
        else n.add(g.word);
        return n;
      });
    } else setShown(g);
  };

  const target = reading.targetMinutes * 60;
  return (
    <div className="read">
      <div className="read-text">
      <div className="row small muted">
        <span className="tag">{READING_TYPE[reading.type]}</span>
        <span>{reading.charCount} chữ</span>
        <DraftTag reviewed={reading.reviewed} />
        <span className="grow" />
        <span className={!submitted && watch.sec > target ? 'warn' : ''}>
          ⏱ {mmss(submitted ? result!.seconds : watch.sec)} / {reading.targetMinutes}:00
        </span>
      </div>
      <h2 className="ja"><Ja text={reading.title} furigana={settings.furigana} /></h2>
      {!submitted && reading.glossary.length > 0 && <p className="small muted">Chế độ "đoán trước, tra sau": chạm vào từ không hiểu để đánh dấu. Nghĩa chỉ hiện sau khi nộp bài.</p>}
      <div className="reading-body ja" data-nopop={submitted ? undefined : ''}>
        {spans.map((para, pi) => (
          <p key={pi}>
            {para.map((sp) => {
              const inner = sp.tokens.map((tk, i) =>
                tk.t === "\n" ? <br key={i} /> :
                tk.rt && settings.furigana ? (
                  <ruby key={i}>
                    {tk.t}
                    <rt>{tk.rt}</rt>
                  </ruby>
                ) : (
                  <span key={i}>{tk.t}</span>
                )
              );
              if (!sp.gloss) return <span key={sp.key}>{inner}</span>;
              const g = sp.gloss;
              return (
                <span key={sp.key} className={`gloss ${unknown.has(g.word) ? 'marked' : ''}`} onClick={() => tapWord(g)}>
                  {inner}
                </span>
              );
            })}
          </p>
        ))}
      </div>
      {shown && (
        <div className="popover" onClick={() => setShown(null)}>
          <b className="ja">{shown.word}</b> <span className="ja muted">（{shown.reading}）</span>: {shown.meaningVi}
        </div>
      )}

      </div>
      <div className="read-q">
      <h3>Câu hỏi</h3>
      {questions.map((q, qi) => (
        <div key={q.id} className="card" data-nopop={submitted ? undefined : ''}>
          <div className="ja">
            {qi + 1}. <Ja text={q.stem} furigana={settings.furigana} />
          </div>
          <div className="options">
            {q.options.map((o, i) => {
              const cls = submitted ? (i === q.answer ? 'right' : picks[q.id] === i ? 'wrong' : '') : picks[q.id] === i ? 'picked' : '';
              return (
                <button key={i} className={`option ${cls}`} aria-disabled={submitted} onClick={() => !submitted && setPicks((p) => ({ ...p, [q.id]: i }))}>
                  <span className="num">{i + 1}</span> <Ja text={o} furigana={settings.furigana} />
                </button>
              );
            })}
          </div>
          {submitted && <div className="feedback">{q.explanationVi}</div>}
        </div>
      ))}
      {!submitted ? (
        <button className="btn primary block" disabled={Object.keys(picks).length < questions.length} onClick={() => void submit()}>
          Nộp bài
        </button>
      ) : (
        <>
          <div className="card center">
            <div className="score">
              {result!.correct}/{questions.length}
            </div>
            <div className="muted">
              Thời gian {mmss(result!.seconds)} (mục tiêu {reading.targetMinutes} phút)
            </div>
          </div>
          {reading.glossary.length > 0 && <h3>Từ trong bài</h3>}
          <ul className="list">
            {reading.glossary.map((g) => {
              const has = g.vocabId && added?.has(g.vocabId);
              return (
                <li key={g.word} className={unknown.has(g.word) ? 'marked-row' : ''}>
                  <span className="ja">{g.word}</span>
                  <span className="ja muted">{g.reading}</span>
                  <span className="grow">{g.meaningVi}</span>
                  {g.vocabId &&
                    (has ? (
                      <span className="tag">đã có lịch ôn</span>
                    ) : (
                      <button className="btn small" onClick={() => void introduce(store, settings, 'vocab', g.vocabId!)}>
                        + Ôn
                      </button>
                    ))}
                </li>
              );
            })}
          </ul>
        </>
      )}
      </div>
    </div>
  );
}

export function ReadingList() {
  const { store, usable, settings } = useApp();
  const mock = mockReadingIds(store);
  const list = [...store.reading.values()].filter((r) => !mock.has(r.id)).sort((a, b) => a.week - b.week);
  // cấp đang học đứng đầu
  const levels = [settings.level, ...COURSE_LEVELS.filter((l) => l !== settings.level)];
  return (
    <Page title="Đọc hiểu" back="/more" wide>
      {!list.length && <Empty>Chưa có bài đọc.</Empty>}
      {levels.map((lv) => {
        const mine = list.filter((r) => r.level === lv);
        return mine.length ? (
          <section key={lv}>
            <h3>{lv}</h3>
            <ul className="list cols">
              {mine.map((r) => (
                <li key={r.id} onClick={() => go(`/reading/${r.id}`)} className={usable(r) ? '' : 'dim'}>
                  <span className="ja grow"><Ja text={r.title} furigana={settings.furigana} /></span>
                  <span className="tag">{READING_TYPE[r.type]}</span>
                  <DraftTag reviewed={r.reviewed} />
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })}
    </Page>
  );
}

export function ReadingPage({ id }: { id: string }) {
  const { store } = useApp();
  const r = store.reading.get(id);
  return <Page title="Đọc hiểu" back="/reading" wide>{r ? <ReadingView reading={r} /> : <Empty>Không tìm thấy bài.</Empty>}</Page>;
}
