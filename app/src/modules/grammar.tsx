// M3: ngữ pháp – thẻ mẫu, bài tập 3 dạng JLPT (F-20 … F-22).
import { useState } from 'react';
import { DraftTag, Empty, Page, QuizRunner, SpeakButton } from '../components';
import { go, useApp } from '../lib/app-context';
import { useExtra } from '../lib/extra';
import { Ja } from '../lib/text';
import type { Grammar } from '../lib/types';
import { fileQuestions, isMockQ } from './content-helpers';
import { CompareLinks } from './extra';
import { useLevel } from './library';
import { GrammarScenes } from '../grammar-scene';

const FORMAT_LABEL: Record<string, string> = {
  'grammar-select': 'Chọn ngữ pháp đúng',
  'grammar-order': 'Sắp xếp câu (★)',
  'grammar-passage': 'Ngữ pháp trong đoạn văn'
};

/** Mẫu thêm N4 đã được dạy trong giáo trình N5–N4 thì không liệt kê lại; chỉ còn những mẫu giáo trình không có. */
const N4_ONLY_EXTRA = ['x-n4-aida', 'x-n4-tekuru-teiku', 'x-n4-koto-ga-aru', 'x-n4-meirei'];

export function GrammarList({ sel }: { sel: string }) {
  const { store, usable } = useApp();
  const { x } = useExtra();
  const { level, tabs } = useLevel('grammar-level');
  const list = [...store.grammar.values()].filter((g) => g.level === level).sort((a, b) => (a.unit ?? 99) - (b.unit ?? 99) || a.week - b.week || a.id.localeCompare(b.id));
  const more = x?.grammar.filter((g) => g.level === level && (level !== 'N4' || N4_ONLY_EXTRA.includes(g.id))) ?? [];
  const row = (g: Grammar, extra = false) => (
    <li key={g.id} onClick={() => go(`/grammar/${g.id}`)} className={`${extra || usable(g) ? '' : 'dim'} ${sel === `/grammar/${g.id}` ? 'sel' : ''}`}>
      <span className="grow">
        <span className="ja" lang="ja">{g.pattern}</span>
        <span className="small muted hit-sub">{g.meaningVi}</span>
      </span>
      {!extra && <DraftTag reviewed={g.reviewed} />}
    </li>
  );
  return (
    <Page title="Ngữ pháp" back="/more">
      {tabs}
      {!list.length && <Empty>Chưa có dữ liệu.</Empty>}
      {list.length > 0 && <h3>Trong giáo trình · {list.length} mẫu</h3>}
      <ul className="list cols">{list.map((g) => row(g))}</ul>
      {more.length > 0 && <h3>Mẫu thêm · {more.length} mẫu</h3>}
      <ul className="list cols">{more.map((g) => row(g, true))}</ul>
    </Page>
  );
}

export function GrammarDetail({ id }: { id: string }) {
  const ctx = useApp();
  const { x } = useExtra();
  const own = ctx.store.grammar.get(id);
  const g = own ?? x?.grammar.find((e) => e.id === id);
  const [practice, setPractice] = useState(false);
  if (!g) return <Page title={!x && id.startsWith('x-') ? 'Ngữ pháp' : 'Không tìm thấy'} back="/grammar">{!x && id.startsWith('x-') ? 'Đang mở…' : '—'}</Page>;
  const qs = fileQuestions({ ...ctx, usable: () => true }, (q) => q.refId === g.id && !isMockQ(q));
  return (
    <Page title={g.pattern} back="/grammar">
      <div className="card stack">
        <div className="row">
          <span className="ja big">{g.pattern}</span>
          <span className="grow" />
          <span className="tag">{g.level}</span>
          {own ? <DraftTag reviewed={g.reviewed} /> : <span className="tag auto">ngoài giáo trình</span>}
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
      <CompareLinks id={g.id} />
      {own && <h3>Luyện tập ({qs.length})</h3>}
      {!own ? null : qs.length ? (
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
