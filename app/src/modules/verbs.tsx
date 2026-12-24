// Luyện chia động từ và kính ngữ, mỗi lượt 10 câu.
import { useState } from 'react';
import { Page, QuizRunner, useStopwatch } from '../components';
import { conjugate, FORMS, HONOR, VERBS, verbQuiz, type Form, type Honor, type VerbSet } from '../lib/conjugate';
import { addStudySeconds, recordAttempt } from '../lib/progress';
import type { Mcq } from '../lib/quiz';

const N = 10;
const SAMPLE = VERBS[0];

export function VerbsPage() {
  const [run, setRun] = useState<{ set: VerbSet; key: number; qs: Mcq[]; done?: boolean } | null>(null);
  const start = (set: VerbSet) => (setRun((r) => ({ set, key: (r?.key ?? 0) + 1, qs: verbQuiz(set, N) })), scrollTo(0, 0));

  if (run)
    return (
      <Page title={run.set === 'forms' ? 'Chia động từ' : run.set === 'keigo' ? 'Kính ngữ' : run.set in FORMS ? FORMS[run.set as Form].vi : HONOR[run.set as Honor].vi} back="/verbs" wide right={<button className="btn small" onClick={() => setRun(null)}>Đổi bài</button>}>
        <Round key={run.key} qs={run.qs} set={run.set} onDone={() => setRun({ ...run, done: true })} />
        {run.done && (
          <button className="btn primary block" onClick={() => start(run.set)}>
            Làm thêm một lượt
          </button>
        )}
      </Page>
    );

  return (
    <Page title="Chia động từ" back="/library" wide>
      <div className="grid2 verbs-start">
        <button className="btn primary" onClick={() => start('forms')}>
          Trộn 9 thể
        </button>
        <button className="btn primary" onClick={() => start('keigo')}>
          Kính ngữ
        </button>
      </div>
      <div className="cards2">
        <section>
          <h3>Luyện riêng một thể</h3>
          <ul className="list">
            {(Object.keys(FORMS) as Form[]).map((f) => (
              <li key={f} onClick={() => start(f)}>
                <span className="grow">
                  {FORMS[f].vi} <span className="ja small muted" lang="ja">{FORMS[f].ja}</span>
                </span>
                <span className="ja" lang="ja">{conjugate(SAMPLE, f)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Luyện riêng kính ngữ</h3>
          <ul className="list">
            {(Object.keys(HONOR) as Honor[]).map((h) => (
              <li key={h} onClick={() => start(h)}>
                <span className="grow">
                  {HONOR[h].vi} <span className="ja small muted" lang="ja">{HONOR[h].ja}</span>
                  <span className="small muted hit-sub">{HONOR[h].when}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}

function Round({ qs, set, onDone }: { qs: Mcq[]; set: VerbSet; onDone: () => void }) {
  const clock = useStopwatch();
  return (
    <QuizRunner
      questions={qs}
      title="Chia động từ"
      onFinish={(r) => {
        onDone();
        void recordAttempt({ kind: 'verbs', refId: set, ...r, seconds: clock.get() });
        void addStudySeconds(clock.get());
      }}
    />
  );
}
