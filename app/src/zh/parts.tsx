// Mảnh giao diện dùng chung trong mục tiếng Trung.
import { useEffect, useState, type ReactNode } from 'react';
import { ttsSupported } from '../lib/tts';
import { syllables } from './pinyin';
import type { ZhQuestion } from './quiz';
import { hasChineseVoice, onVoices, speakZh } from './speech';
import type { ZhSentence, ZhWord } from './types';

export const Han = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <span className={`han ${className}`} lang="zh-CN">
    {children}
  </span>
);

/** Phiên âm, mỗi thanh một màu. */
export const Pinyin = ({ py, className = '' }: { py: string; className?: string }) => (
  <span className={`py ${className}`} lang="zh-Latn">
    {syllables(py).map((s, i) => (s.tone ? <span key={i} className={`t${s.tone}`}>{s.text}</span> : s.text))}
  </span>
);

export function useVoice() {
  const [on, set] = useState(hasChineseVoice);
  useEffect(() => onVoices(() => set(hasChineseVoice())), []);
  return on;
}
export function Say({ text, rate, label = 'Nghe', big }: { text: string; rate: number; label?: string; big?: boolean }) {
  if (!ttsSupported()) return null;
  return (
    <button type="button" className={big ? 'say-big' : 'btn icon'} aria-label={`${label}: ${text}`} onClick={(e) => (e.stopPropagation(), speakZh(text, rate))}>
      🔊
    </button>
  );
}
export function VoiceNote() {
  const voice = useVoice();
  if (voice) return null;
  return (
    <div className="banner warn small">
      Máy này chưa có giọng đọc tiếng Trung phổ thông, nên phần nghe đang ẩn. iPhone: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Trung. Android: cài giọng Trung Quốc trong Google Text-to-speech. Windows: thêm ngôn ngữ Chinese (Simplified).
    </div>
  );
}

export function Sentence({ s, rate, className = '' }: { s: ZhSentence; rate: number; className?: string }) {
  return (
    <div className={`zh-line ${className}`}>
      <div className="grow">
        <Han>{s.zh}</Han>
        <Pinyin py={s.py} />
        <div className="small muted">{s.vi}</div>
      </div>
      <Say text={s.zh} rate={rate} />
    </div>
  );
}

export function WordFace({ w, rate, open = true, pictures }: { w: ZhWord; rate: number; open?: boolean; pictures: boolean }) {
  return (
    <div className="zh-face">
      {open && pictures && w.icon && (
        <span className="pic big" aria-hidden="true">
          <span className="pic-e">{w.icon}</span>
        </span>
      )}
      <Han className="zh-big">{w.w}</Han>
      {open && (
        <>
          <div className="row center-v">
            <Pinyin py={w.py} className="big" />
            <Say text={w.w} rate={rate} />
          </div>
          <div className="meaning">{w.vi}</div>
          <div className="hanviet small">{w.hv}</div>
          <Sentence s={w.ex} rate={rate} className="ex" />
        </>
      )}
    </div>
  );
}

/** Đèn lồng, sáng lên khi xong việc. */
export const Lantern = ({ size = 96, lit = true }: { size?: number; lit?: boolean }) => (
  <svg className={`lantern ${lit ? 'lit' : ''}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <LanternShape />
  </svg>
);
export const LanternShape = () => (
  <g className="lantern-body">
    <path d="M50 4V16" stroke="#c9952c" strokeWidth="2.5" />
    <ellipse className="lantern-glow" cx="50" cy="44" rx="46" ry="38" fill="#ffd77a" />
    <rect x="37" y="14" width="26" height="7" rx="2" fill="#d9a53a" />
    <ellipse cx="50" cy="44" rx="34" ry="25" fill="#d6362b" />
    <path d="M50 19C32 26 32 62 50 69M50 19C68 26 68 62 50 69M50 19V69" fill="none" stroke="#a92119" strokeWidth="2" />
    <rect x="37" y="67" width="26" height="7" rx="2" fill="#d9a53a" />
    <path d="M50 74V82M44 82H56M45 82V95M50 82V97M55 82V95" stroke="#d6362b" strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </g>
);

/** Cảnh Vạn Lý Trường Thành trên trang đầu: mặt trời lên dần theo phần đã học, đèn lồng sáng khi xong. */
export function WallScene({ progress, done }: { progress: number; done: boolean }) {
  return (
    <div className={`scene zh-scene ${done ? 'done' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice">
        <rect width="360" height="150" className="zs-sky" />
        <circle cx="112" cy={92 - 52 * progress} r="17" className="zs-sun" />
        <g className="zs-cloud"><path d="M40 40h46a8 8 0 0 0 0-14h-6a12 12 0 0 0-23-3a9 9 0 0 0-15 6a7 7 0 0 0-2 11Z" /></g>
        <g className="zs-cloud slow"><path d="M214 30h40a7 7 0 0 0 0-12h-5a11 11 0 0 0-21-2a8 8 0 0 0-13 5a6 6 0 0 0-1 9Z" /></g>
        <path className="zs-far" d="M0 104L38 74L70 96L112 62L160 98L206 66L252 96L300 60L360 100V150H0Z" />
        <path className="zs-mid" d="M0 124C40 100 72 110 104 98S168 82 204 98S292 116 360 86V150H0Z" />
        <g className="zs-wall">
          <path d="M-4 128C40 104 72 114 104 102S168 86 204 102S292 120 364 90V101C292 131 240 124 204 113S140 100 104 113S40 116 -4 140Z" />
          <path className="zs-teeth" d="M-4 126C40 102 72 112 104 100S168 84 204 100S292 118 364 88" />
          {[[96, 82, 1], [196, 80, 1.05], [312, 80, 1.2]].map(([x, y, k]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
              <path d="M0 6H22V32H0Z" />
              <path d="M-2 6V0H3V3H8V0H14V3H19V0H24V6Z" />
              <path className="zs-door" d="M8 32V21A3 3 0 0 1 14 21V32ZM4 11h3v4H4ZM15 11h3v4h-3Z" />
            </g>
          ))}
        </g>
        <path className="zs-near" d="M0 146C60 126 110 140 170 132S300 146 360 126V150H0Z" />
        <g transform="translate(18 -4) scale(.46)"><LanternShape /></g>
        <g transform="translate(296 -10) scale(.56)"><LanternShape /></g>
      </svg>
    </div>
  );
}

// ----- Làm bài -----

export function Quiz({ questions, rate, onAnswer, onDone }: { questions: ZhQuestion[]; rate: number; onAnswer?: (q: ZhQuestion, ok: boolean) => void; onDone: (correct: number) => void }) {
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const q = questions[i];
  if (!q) return null;
  const next = (ok: boolean) => {
    const n = right + (ok ? 1 : 0);
    setRight(n);
    if (i + 1 < questions.length) setI(i + 1);
    else onDone(n);
  };
  const props = { rate, onAnswer: (ok: boolean) => onAnswer?.(q, ok), onNext: next };
  return (
    <div className="zh-quiz">
      <div className="progress-line"><div style={{ width: `${(100 * i) / questions.length}%` }} /></div>
      <div className="muted small">Câu {i + 1}/{questions.length}</div>
      {q.type === 'choice' ? <Choice key={i} q={q} {...props} /> : <Order key={i} q={q} {...props} />}
    </div>
  );
}
interface QProps { rate: number; onAnswer: (ok: boolean) => void; onNext: (ok: boolean) => void }

function Feedback({ ok, onNext, children }: { ok: boolean; onNext: () => void; children?: ReactNode }) {
  return (
    <div className={`feedback ${ok ? 'ok' : 'ng'}`} role="status">
      <strong>{ok ? 'Đúng!' : 'Chưa đúng.'}</strong>
      {children}
      <div className="row end">
        <button className="btn primary" autoFocus onClick={onNext}>
          Tiếp →
        </button>
      </div>
    </div>
  );
}

function Choice({ q, rate, onAnswer, onNext }: QProps & { q: Extract<ZhQuestion, { type: 'choice' }> }) {
  const [picked, setPicked] = useState<number | null>(null);
  const done = picked !== null;
  const ok = picked === q.answer;
  const audio = q.form === 'listen' || q.form === 'tone';
  useEffect(() => {
    if (audio) speakZh(q.word.w, rate);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (n: number) => {
    if (done) return;
    setPicked(n);
    onAnswer(n === q.answer);
    if (!audio) speakZh(q.word.w, rate);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!done && !e.ctrlKey && !e.metaKey && !e.altKey && n >= 1 && n <= q.options.length) choose(n - 1);
      if (audio && e.key === 'r') speakZh(q.word.w, rate);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  return (
    <div className="mcq">
      <div className="mcq-q">
        <div className="muted small">{q.prompt}</div>
        <div className="zh-stem">{audio ? <Say big text={q.word.w} rate={rate} label="Nghe lại" /> : q.form === 'hanzi' ? <span className="zh-ask">{q.word.vi}</span> : <Han className="zh-big">{q.word.w}</Han>}</div>
      </div>
      <div className="mcq-a">
        <div className={`options ${q.form}`}>
          {q.options.map((o, n) => (
            <button key={o} className={`option ${done && n === q.answer ? 'right' : ''} ${done && n === picked && !ok ? 'wrong' : ''}`} onClick={() => choose(n)} aria-disabled={done}>
              <span className="num">{n + 1}</span> {q.form === 'hanzi' || q.form === 'listen' ? <Han>{o}</Han> : <span>{o}</span>}
            </button>
          ))}
        </div>
        {done && (
          <Feedback ok={ok} onNext={() => onNext(ok)}>
            <div className="zh-answer">
              <Han>{q.word.w}</Han> <Pinyin py={q.word.py} /> {q.word.vi && <span>{q.word.vi}</span>}
            </div>
          </Feedback>
        )}
      </div>
    </div>
  );
}

/** Xếp các mảnh thành câu. Chạm để đưa vào câu, chạm lại để bỏ ra. */
function Order({ q, rate, onAnswer, onNext }: QProps & { q: Extract<ZhQuestion, { type: 'order' }> }) {
  const [used, setUsed] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const put = (n: number) => {
    if (result !== null) return;
    const now = [...used, n];
    setUsed(now);
    if (now.length < q.tiles.length) return;
    const ok = now.map((x) => q.tiles[x]).join('') === q.parts.join('');
    setResult(ok);
    onAnswer(ok);
    speakZh(q.sentence.zh, rate);
  };
  return (
    <div className="mcq">
      <div className="mcq-q">
        <div className="muted small">Xếp thành câu</div>
        <div className="zh-stem"><span className="zh-ask">{q.sentence.vi}</span></div>
      </div>
      <div className="mcq-a">
        <div className="zh-slots" aria-label="Câu đang xếp">
          {used.map((n, at) => (
            <button key={n} className="zh-tile" disabled={result !== null} onClick={() => setUsed(used.filter((_, x) => x !== at))}>
              <Han>{q.tiles[n]}</Han>
            </button>
          ))}
        </div>
        <div className="zh-tiles">
          {q.tiles.map((t, n) => (
            <button key={n} className="zh-tile" disabled={used.includes(n)} onClick={() => put(n)}>
              <Han>{t}</Han>
            </button>
          ))}
        </div>
        {result !== null && (
          <Feedback ok={result} onNext={() => onNext(result)}>
            <div className="zh-answer">
              <Han>{q.sentence.zh}</Han> <Pinyin py={q.sentence.py} />
            </div>
          </Feedback>
        )}
      </div>
    </div>
  );
}
