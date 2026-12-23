import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from './lib/app-context';
import { logAnswer } from './lib/progress';
import type { Mcq } from './lib/quiz';
import { Ja, plain } from './lib/text';
import { hasJapaneseVoice, speak } from './lib/tts';
import { savedKey, toggleSaved, useSaved, type SavedWord } from './lib/saved';
import { Daruma, Petals, Picture, Speakers } from './visuals';

export function SpeakButton({ text, rate, label = '🔊' }: { text: string; rate?: number; label?: string }) {
  const { settings } = useApp();
  return (
    <button className="btn icon" type="button" aria-label="Phát âm" onClick={(e) => (e.stopPropagation(), speak(text, rate ?? settings.ttsRate))}>
      {label}
    </button>
  );
}

/** ☆ lưu từ để xem lại và nghe; không đưa vào lịch ôn. */
export function SaveButton({ word, className = 'btn icon' }: { word: Omit<SavedWord, 'ts'>; className?: string }) {
  const on = useSaved()?.some((s) => savedKey(s) === savedKey(word)) ?? false;
  return (
    <button className={`${className} star ${on ? 'on' : ''}`} type="button" aria-label={on ? 'Bỏ lưu' : 'Lưu từ'} aria-pressed={on} onClick={(e) => (e.stopPropagation(), void toggleSaved(word))}>
      {on ? '★' : '☆'}
    </button>
  );
}

export function DraftTag({ reviewed }: { reviewed: boolean }) {
  return reviewed ? null : <span className="tag draft" title="Chưa duyệt (reviewed: false)">nháp</span>;
}

export function Page({ title, back, children, right }: { title: string; back?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="page">
      <header className="page-head">
        {back !== undefined && (
          <button className="btn icon ghost" onClick={() => (back ? (location.hash = back) : history.back())} aria-label="Quay lại">
            ←
          </button>
        )}
        <h1>{title}</h1>
        <div className="grow" />
        {right}
      </header>
      {children}
    </div>
  );
}

/** Vòng tròn tiến độ (0..1), nội dung nằm giữa. */
export function Ring({ value, size = 176, children }: { value: number; size?: number; children?: ReactNode }) {
  const r = 44;
  const len = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div className={`ring ${v >= 1 ? 'full' : ''}`} style={{ width: size, height: size }} role="img" aria-label={`Đã xong ${Math.round(v * 100)}%`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="ring-track" />
        {v > 0 && <circle cx="50" cy="50" r={r} className="ring-bar" strokeDasharray={`${len * v} ${len}`} />}
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

// ----- Trắc nghiệm -----

export function McqView({ q, onDone }: { q: Mcq; onDone: (correct: boolean) => void }) {
  const { settings, store } = useApp();
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const correct = picked === q.answer;
  const word = q.skill === 'vocab' && q.refId ? store.vocab.get(q.refId)?.word : undefined;
  const noVoice = q.audio && !hasJapaneseVoice();

  useEffect(() => {
    setPicked(null);
    if (q.audio) speak(q.audio, settings.ttsRate);
  }, [q.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (i: number) => {
    if (answered) return;
    setPicked(i);
    const ok = i === q.answer;
    void logAnswer({
      skill: q.skill,
      correct: ok,
      refId: q.refId ?? q.id,
      questionId: q.questionId,
      label: plain(q.stem).slice(0, 80),
      detail: `Đáp án: ${q.options[q.answer]} – ${q.explanationVi}`
    });
  };

  return (
    <div className="mcq">
      {q.prompt && <div className="muted small">{q.prompt}</div>}
      {q.audio && <Speakers text={q.audio} />}
      {q.audio ? (
        <div className="audio-row">
          <button className="btn" onClick={() => speak(q.audio!, 0.8)}>▶ 0.8x</button>
          <button className="btn" onClick={() => speak(q.audio!, 1)}>▶ 1x</button>
          {noVoice && <span className="warn small">Máy chưa có giọng tiếng Nhật – cài thêm giọng "Japanese" trong cài đặt hệ điều hành.</span>}
        </div>
      ) : null}
      {q.passage && (
        <details className="passage" open>
          <summary>{q.passage.title}</summary>
          <div className="passage-body">
            <Ja text={q.passage.body} furigana={settings.furigana} />
          </div>
        </details>
      )}
      {(!q.audio || q.transcript || answered) && (
        <div data-nopop={answered ? undefined : ''} className={`stem ${q.format === 'meaning' || q.format === 'kanji-reading' || q.format === 'kanji-meaning' || q.format === 'grammar-meaning' ? 'big' : ''}`}>
          <Ja text={q.stem} furigana={settings.furigana && q.format !== 'kanji-reading'} />
        </div>
      )}
      <div className="options" data-nopop={answered ? undefined : ''}>
        {q.options.map((o, i) => (
          <button
            key={i}
            className={`option ${answered && i === q.answer ? 'right' : ''} ${answered && i === picked && !correct ? 'wrong' : ''}`}
            onClick={() => choose(i)}
            aria-disabled={answered}
          >
            <span className="num">{i + 1}</span> <span lang={/[\u3040-\u9fff]/.test(o) ? 'ja' : undefined}>{o}</span>
          </button>
        ))}
      </div>
      {answered && word && (
        <div className="center">
          <Picture word={word} />
        </div>
      )}
      {answered && (
        <div className={`feedback ${correct ? 'ok' : 'ng'}`}>
          <strong>{correct ? 'Đúng!' : 'Chưa đúng.'}</strong> {q.explanationVi}
          {q.transcript && (
            <details className="transcript">
              <summary>Xem lời thoại</summary>
              <Ja text={q.transcript} furigana={settings.furigana} />
            </details>
          )}
          <div className="row end">
            <button className="btn primary" autoFocus onClick={() => onDone(correct)}>
              Tiếp →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function QuizRunner({ questions, onFinish, title }: { questions: Mcq[]; onFinish: (r: { correct: number; total: number }) => void; title?: string }) {
  const [i, setI] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  if (!questions.length) return <Empty>Chưa có câu hỏi phù hợp. Hãy học thêm vài mục mới hoặc bật dữ liệu nháp trong Cài đặt.</Empty>;
  if (done)
    return (
      <div className="card center session-end">
        <Petals />
        <Daruma done />
        <div className="score">
          {correct}/{questions.length}
        </div>
        <p className="muted">{title ?? 'Kết quả'}: đúng {Math.round((100 * correct) / questions.length)}%. Câu sai đã vào sổ lỗi sai.</p>
      </div>
    );
  return (
    <div>
      <div className="progress-line">
        <div style={{ width: `${(100 * i) / questions.length}%` }} />
      </div>
      <div className="muted small">
        Câu {i + 1}/{questions.length}
      </div>
      <McqView
        key={i}
        q={questions[i]}
        onDone={(ok) => {
          const c = correct + (ok ? 1 : 0);
          setCorrect(c);
          if (i + 1 >= questions.length) {
            setDone(true);
            onFinish({ correct: c, total: questions.length });
          } else setI(i + 1);
        }}
      />
    </div>
  );
}

// ----- Đồng hồ khối (F-04) -----

export function useStopwatch(running = true) {
  const [sec, setSec] = useState(0);
  const ref = useRef(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      ref.current += 1;
      setSec(ref.current);
    }, 1000);
    return () => clearInterval(t);
  }, [running]);
  return { sec, get: () => ref.current };
}

export const mmss = (s: number) => `${s < 0 ? '-' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
