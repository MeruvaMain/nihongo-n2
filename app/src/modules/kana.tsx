// Bảng chữ cái hiragana và katakana cho người mới: chạm để nghe, đố nhanh 10 câu. Không tính vào bài hôm nay.
import { useState } from 'react';
import { Page, QuizRunner, useStopwatch } from '../components';
import { KANA, kanaQuiz, toKatakana, type KanaScript } from '../lib/kana';
import { useApp } from '../lib/app-context';
import { addStudySeconds } from '../lib/progress';
import type { Mcq } from '../lib/quiz';
import { speak } from '../lib/tts';

const NAMES: Record<KanaScript, string> = { hira: 'Hiragana', kata: 'Katakana' };

export function KanaPage() {
  const { settings } = useApp();
  const [script, setScript] = useState<KanaScript>('hira');
  const [run, setRun] = useState<{ key: number; qs: Mcq[]; done?: boolean } | null>(null);
  const start = () => setRun((r) => ({ key: (r?.key ?? 0) + 1, qs: kanaQuiz(script) }));
  if (run)
    return (
      <Page title={NAMES[script]} back="/kana" right={!run.done && <button className="btn small" onClick={() => setRun(null)}>Xem lại bảng</button>}>
        <Round key={run.key} qs={run.qs} onDone={() => setRun({ ...run, done: true })} />
        {run.done && (
          <div className="row end-actions">
            <button className="btn grow" onClick={() => setRun(null)}>Xem lại bảng</button>
            <button className="btn primary grow" onClick={start}>Làm lượt nữa</button>
          </div>
        )}
      </Page>
    );
  return (
    <Page title="Bảng chữ cái" back="/library" wide right={<button className="btn primary small" onClick={start}>Đố nhanh</button>}>
      <div className="tabs">
        {(Object.keys(NAMES) as KanaScript[]).map((s) => (
          <button key={s} className={script === s ? 'on' : ''} onClick={() => setScript(s)}>
            {NAMES[s]}
          </button>
        ))}
      </div>
      <p className="small muted">Chạm vào chữ để nghe. {script === 'hira' ? 'Hiragana dùng cho từ gốc Nhật và đuôi từ, học trước.' : 'Katakana dùng cho từ mượn và tên nước ngoài, cùng âm với hiragana.'}</p>
      <div className="kana-groups">
        {KANA.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <div className="kana-grid" style={{ gridTemplateColumns: `repeat(${g.cols}, 1fr)` }}>
              {g.cells.map(([k, r], i) =>
                k ? (
                  <button key={i} onClick={() => speak(k, settings.ttsRate)}>
                    <span className="ja" lang="ja">{script === 'hira' ? k : toKatakana(k)}</span>
                    <small>{r}</small>
                  </button>
                ) : (
                  <span key={i} />
                )
              )}
            </div>
          </section>
        ))}
      </div>
    </Page>
  );
}

function Round({ qs, onDone }: { qs: Mcq[]; onDone: () => void }) {
  const clock = useStopwatch();
  return <QuizRunner questions={qs} title="Đố nhanh" onFinish={() => (onDone(), void addStudySeconds(clock.get()))} />;
}
