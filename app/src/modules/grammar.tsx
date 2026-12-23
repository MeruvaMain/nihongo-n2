// M3: ngữ pháp – thẻ mẫu, bài tập 3 dạng JLPT (F-20 … F-22).
import { useMemo, useState } from 'react';
import { DraftTag, Empty, Page, QuizRunner, SpeakButton } from '../components';
import { go, useApp } from '../lib/app-context';
import { recordAttempt } from '../lib/progress';
import { shuffle } from '../lib/quiz';
import { Ja } from '../lib/text';
import { fileQuestions, isMockQ } from './content-helpers';
import { GrammarScenes } from '../grammar-scene';
import { SrsSession } from './srs';

const FORMAT_LABEL: Record<string, string> = {
  'grammar-select': 'Chọn ngữ pháp đúng',
  'grammar-order': 'Sắp xếp câu (★)',
  'grammar-passage': 'Ngữ pháp trong đoạn văn'
};

export function GrammarBlock({ onFinished }: { onFinished: () => void }) {
  const ctx = useApp();
  const [stage, setStage] = useState<'cards' | 'quiz'>('cards');
  const [cardsDone, setCardsDone] = useState(false);
  const questions = useMemo(() => {
    const qs = fileQuestions(ctx, (q) => q.skill === 'grammar' && q.week <= ctx.week && !q.set);
    return shuffle(qs).slice(0, ctx.settings.pace === 'light' ? 3 : 6);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div className="tabs">
        <button className={stage === 'cards' ? 'on' : ''} onClick={() => setStage('cards')}>
          1. Thẻ ngữ pháp
        </button>
        <button className={stage === 'quiz' ? 'on' : ''} onClick={() => setStage('quiz')}>
          2. Bài tập ({questions.length})
        </button>
      </div>
      {stage === 'cards' ? (
        <>
          <SrsSession kinds={['grammar']} newKinds={['grammar']} onEmpty={() => (questions.length ? setCardsDone(true) : onFinished())} />
          {cardsDone && (
            <button className="btn primary block" onClick={() => setStage('quiz')}>
              Làm {questions.length} câu bài tập →
            </button>
          )}
        </>
      ) : (
        <QuizRunner questions={questions} title="Bài tập ngữ pháp" onFinish={(r) => void recordAttempt({ kind: 'grammarQuiz', ...r, seconds: 0 }).then(onFinished)} />
      )}
    </div>
  );
}

export function GrammarList({ sel }: { sel: string }) {
  const { store, usable } = useApp();
  const list = [...store.grammar.values()].sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
  return (
    <Page title="Ngữ pháp" back="/library">
      {!list.length && <Empty>Chưa có dữ liệu.</Empty>}
      <ul className="list">
        {list.map((g) => (
          <li key={g.id} onClick={() => go(`/grammar/${g.id}`)} className={`${usable(g) ? '' : 'dim'} ${sel === `/grammar/${g.id}` ? 'sel' : ''}`}>
            <span className="ja">{g.pattern}</span>
            <span className="muted grow">{g.meaningVi}</span>
            <span className="tag">{g.id.match(/n\d/)?.[0].toUpperCase()}</span>
            <DraftTag reviewed={g.reviewed} />
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function GrammarDetail({ id }: { id: string }) {
  const ctx = useApp();
  const g = ctx.store.grammar.get(id);
  const [practice, setPractice] = useState(false);
  if (!g) return <Page title="Không tìm thấy" back="/grammar">—</Page>;
  const qs = fileQuestions({ ...ctx, usable: () => true }, (q) => q.refId === g.id && !isMockQ(q));
  return (
    <Page title={g.pattern} back="/grammar">
      <div className="card stack">
        <div className="row">
          <span className="ja big">{g.pattern}</span>
          <span className="grow" />
          <span className="tag">{g.level}</span>
          <DraftTag reviewed={g.reviewed} />
        </div>
        <div className="meaning">{g.meaningVi}</div>
        <GrammarScenes id={g.id} />
        <div>
          <b>Cách nối</b>
          {g.connection.map((c) => (
            <div key={c} className="ja">
              {c}
            </div>
          ))}
        </div>
        <div>
          <b>Sắc thái:</b> {g.nuance}
        </div>
        {g.confusedWith.length > 0 && (
          <div>
            <b>Dễ nhầm với:</b>{' '}
            {g.confusedWith.map((cid) => {
              const o = ctx.store.grammar.get(cid);
              return (
                <a key={cid} href={`#/grammar/${cid}`} className="chip ja">
                  {o?.pattern ?? cid}
                </a>
              );
            })}
          </div>
        )}
      </div>
      <h3>Ví dụ</h3>
      {g.examples.map((e, i) => (
        <div key={i} className="example card">
          <div className="row center-v">
            <Ja text={e.ja} furigana={ctx.settings.furigana} />
            <SpeakButton text={e.ja} />
          </div>
          <div className="muted">{e.vi}</div>
        </div>
      ))}
      <h3>Luyện tập ({qs.length})</h3>
      {qs.length ? (
        practice ? (
          <QuizRunner questions={qs} onFinish={() => {}} />
        ) : (
          <button className="btn primary" onClick={() => setPractice(true)}>
            Làm {qs.length} câu: {[...new Set(qs.map((q) => FORMAT_LABEL[q.format] ?? q.format))].join(', ')}
          </button>
        )
      ) : (
        <p className="muted">Chưa có câu hỏi cho mẫu này.</p>
      )}
    </Page>
  );
}
