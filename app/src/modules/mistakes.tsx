// M7: sổ lỗi sai (F-60, F-61).
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Empty, Page, QuizRunner } from '../components';
import { useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { recordAttempt } from '../lib/progress';
import type { Mcq } from '../lib/quiz';
import type { Skill } from '../lib/types';
import { mistakeQuestions } from './quizzes';

const SKILL_VI: Record<Skill, string> = { vocab: 'Từ vựng', kanji: 'Kanji', grammar: 'Ngữ pháp', reading: 'Đọc', listening: 'Nghe' };

export function MistakesPage() {
  const ctx = useApp();
  const [filter, setFilter] = useState<Skill | 'all'>('all');
  // Chụp danh sách câu lúc bắt đầu: mỗi câu trả lời đều cập nhật sổ, nếu sinh lại thì câu đang làm bị đổi.
  const [practice, setPractice] = useState<Mcq[] | null>(null);
  const rows = useLiveQuery(() => db.mistakes.orderBy('lastTs').reverse().toArray(), []);
  if (!rows) return null;
  const list = rows.filter((r) => filter === 'all' || r.skill === filter);
  const qs = practice ?? mistakeQuestions(ctx, list);
  return (
    <Page title="Sổ lỗi sai" back="/library" wide>
      <div className="tabs">
        {(['all', 'vocab', 'kanji', 'grammar', 'reading', 'listening'] as const).map((s) => (
          <button key={s} className={filter === s ? 'on' : ''} onClick={() => (setFilter(s), setPractice(null))}>
            {s === 'all' ? 'Tất cả' : SKILL_VI[s]} ({s === 'all' ? rows.length : rows.filter((r) => r.skill === s).length})
          </button>
        ))}
      </div>
      {ctx.store.curriculum.weeks.find((w) => w.week === ctx.calWeek)?.mistakesReview && ctx.settings.pace === 'full' && (
        <div className="banner info">Tuần {ctx.calWeek} là tuần ôn lỗi sai – phiên Hôm nay đã có khối "Ôn lỗi sai".</div>
      )}
      {practice ? (
        <QuizRunner questions={qs} title="Ôn lỗi sai" onFinish={(r) => void recordAttempt({ kind: 'mistakes', ...r, seconds: 0 })} />
      ) : (
        qs.length > 0 && (
          <button className="btn primary block" onClick={() => setPractice(qs)}>
            Ôn lỗi sai ({qs.length} câu)
          </button>
        )
      )}
      {!list.length && !practice && <Empty>Chưa có lỗi sai nào ở mục này.</Empty>}
      <ul className="mistakes">
        {/* đang ôn thì giấu danh sách vì trong đó có đáp án */}
        {(practice ? [] : list).map((m) => (
          <li key={m.id} className="card">
            <div className="row wrap">
              <span className="tag">{SKILL_VI[m.skill]}</span>
              <span className="ja grow mistake-label">{m.label}</span>
              <span className="small muted">
                sai {m.count} · đúng lại {m.fixedCount}
              </span>
            </div>
            {m.detail && <div className="small">{m.detail}</div>}
            <textarea
              className="note"
              placeholder="Ghi chú: vì sao sai, mẹo nhớ…"
              defaultValue={m.note}
              onBlur={(e) => void db.mistakes.update(m.id, { note: e.target.value })}
            />
            <div className="row end">
              <button className="btn ghost small" onClick={() => void db.mistakes.delete(m.id)}>
                Xóa khỏi sổ
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}
