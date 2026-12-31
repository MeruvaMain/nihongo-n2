// Nghe (M5 – bản MVP), tự kiểm tra, ôn tuần, kiểm tra tuần, ôn lỗi sai (F-61).
import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Empty, QuizRunner } from '../components';
import { useApp } from '../lib/app-context';
import { inLevel, isBasic } from '../lib/course';
import { addDays } from '../lib/dates';
import { db } from '../lib/db';
import { recordAttempt } from '../lib/progress';
import { fromQuestion, grammarMeaningQ, kanjiQ, shuffle, shuffleOptions, vocabMeaningQ, type Mcq } from '../lib/quiz';
import { verbQFromId } from '../lib/conjugate';
import { hasJapaneseVoice } from '../lib/tts';
import { fileQuestions, listeningSet, mixedQuiz } from './content-helpers';

function useIntroduced() {
  return useLiveQuery(async () => new Set((await db.cards.toArray()).map((c) => c.itemId)), []);
}
/** Mục mới học trong 7 ngày qua; ít quá thì lấy mọi mục đã học. */
function useRecent() {
  const { today } = useApp();
  return useLiveQuery(async () => {
    const cards = (await db.cards.toArray()).filter((c) => c.reps > 0);
    const week = new Set(cards.filter((c) => c.introducedOn !== 'known' && c.introducedOn > addDays(today, -7)).map((c) => c.itemId));
    return week.size >= 10 ? week : new Set(cards.map((c) => c.itemId));
  }, [today]);
}

export function ListeningBlock({ onFinished }: { onFinished: () => void }) {
  const ctx = useApp();
  const intro = useIntroduced();
  const short = ctx.settings.pace === 'light';
  const qs = useMemo(() => {
    if (!intro) return [];
    // Bài nghe soạn sẵn theo 5 dạng đề (tới tuần hiện tại, không lấy câu dành cho đề thi thử), rồi bù bằng câu ví dụ
    const files = shuffle(fileQuestions(ctx, (q) => q.skill === 'listening' && !q.set && inLevel(q, ctx.settings.level) && q.week <= ctx.week)).slice(0, short ? 2 : 3);
    return [...files, ...listeningSet(ctx, (short ? 3 : 6) - files.length, intro)];
  }, [intro === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!intro) return null;
  return (
    <div>
      <p className="small muted">
        Đọc câu hỏi, nghe rồi chọn. Chạm vào các vạch dưới hình để nghe lại từ lượt đó. Lời thoại hiện sau khi trả lời.
        {!hasJapaneseVoice() && <span className="warn"> Trình duyệt chưa có giọng tiếng Nhật.</span>}
      </p>
      <QuizRunner questions={qs} title="Nghe" onFinish={(r) => void recordAttempt({ kind: 'listening', ...r, seconds: 0 }).then(onFinished)} />
    </div>
  );
}

export function CheckBlock({ onFinished, n = 5, kind = 'check' as const }: { onFinished: () => void; n?: number; kind?: 'check' | 'weekReview' }) {
  const ctx = useApp();
  const intro = useRecent();
  const qs = useMemo(() => (intro ? mixedQuiz(ctx, n, intro) : []), [intro === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!intro) return null;
  return <QuizRunner questions={qs} title={kind === 'check' ? 'Tự kiểm tra' : 'Ôn tuần'} onFinish={(r) => void recordAttempt({ kind, ...r, seconds: 0 }).then(onFinished)} />;
}

export function WeekTestBlock({ onFinished }: { onFinished: () => void }) {
  const ctx = useApp();
  const intro = useRecent();
  const set = `test-w${String(ctx.week).padStart(2, '0')}`;
  const qs = useMemo(() => {
    if (!intro) return [];
    // bài kiểm tra soạn sẵn theo tuần chỉ có cho N3–N1
    const fromFile = isBasic(ctx.settings.level) ? [] : fileQuestions(ctx, (q) => q.set === set);
    return fromFile.length ? fromFile : mixedQuiz(ctx, 10, intro);
  }, [intro === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!intro) return null;
  return (
    <div>
      <QuizRunner questions={qs} title="Kiểm tra tuần" onFinish={(r) => void recordAttempt({ kind: 'weekTest', refId: set, ...r, seconds: 0 }).then(onFinished)} />
    </div>
  );
}

/** Sinh lại câu hỏi từ sổ lỗi: câu từ file giữ nguyên, từ/Kanji/ngữ pháp sinh câu mới. */
export function mistakeQuestions(ctx: ReturnType<typeof useApp>, rows: import('../lib/db').MistakeRow[], n = 15): Mcq[] {
  const { store } = ctx;
  const out: Mcq[] = [];
  const sorted = [...rows].sort((a, b) => b.count - b.fixedCount - (a.count - a.fixedCount) || b.lastTs - a.lastTs);
  for (const m of sorted) {
    let q: Mcq | null = null;
    if (m.questionId && store.questions.has(m.questionId)) q = shuffleOptions(fromQuestion(store.questions.get(m.questionId)!));
    else if (m.skill === 'vocab' && store.vocab.has(m.refId)) q = vocabMeaningQ(store.vocab.get(m.refId)!, [...store.vocab.values()]);
    else if (m.skill === 'kanji' && store.kanji.has(m.refId)) q = kanjiQ(store.kanji.get(m.refId)!, [...store.kanji.values()]);
    else if (/^(conj|keigo):/.test(m.refId)) q = verbQFromId(m.refId);
    else if (m.skill === 'grammar' && store.grammar.has(m.refId)) q = grammarMeaningQ(store.grammar.get(m.refId)!, [...store.grammar.values()]);
    // câu đọc hiểu cần cả bài đọc nên ôn lại trong mục Đọc hiểu
    if (q && !q.format.startsWith('reading')) out.push(q);
    if (out.length >= n) break;
  }
  return out;
}

export function MistakesBlock({ onFinished }: { onFinished: () => void }) {
  const ctx = useApp();
  const rows = useLiveQuery(() => db.mistakes.toArray(), []);
  const qs = useMemo(() => (rows ? mistakeQuestions(ctx, rows) : []), [rows === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows) return null;
  if (!qs.length) return <Empty>Sổ lỗi sai đang trống – tuyệt!</Empty>;
  return <QuizRunner questions={qs} title="Ôn lỗi sai" onFinish={(r) => void recordAttempt({ kind: 'mistakes', ...r, seconds: 0 }).then(onFinished)} />;
}
