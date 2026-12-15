// M1: Hôm nay – phiên học 60 phút sinh tự động (F-01 … F-06).
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { mmss, useStopwatch } from '../components';
import { go, useApp } from '../lib/app-context';
import { db, type SessionRow } from '../lib/db';
import { daysBetween, fmtVi, WEEKDAY_VI } from '../lib/dates';
import { addStudySeconds, finishSession, getSession, setBlock, setMode } from '../lib/progress';
import { BLOCK_INFO, daysToExam, nextExam, planDay, registrationReminder, TOTAL_WEEKS, type BlockType } from '../lib/scheduler';
import { updateSettings } from '../lib/settings';
import { computeStreak, tiktokLimit } from '../lib/stats';
import { GrammarBlock } from './grammar';
import { CheckBlock, ListeningBlock, MistakesBlock, WeekTestBlock } from './quizzes';
import { ReadingBlock } from './reading';
import { SrsSession } from './srs';

const SKILL_VI: Record<string, string> = { vocab: 'Từ vựng', kanji: 'Kanji', grammar: 'Ngữ pháp', reading: 'Đọc', listening: 'Nghe' };

function useSession() {
  const { today } = useApp();
  return useLiveQuery(() => getSession(today), [today]);
}

export function TodayPage() {
  const ctx = useApp();
  const { today, settings, store, week } = ctx;
  const session = useSession();
  const studied = useLiveQuery(async () => new Set((await db.sessions.toArray()).filter((s) => s.seconds >= 60 || s.reviewed > 0).map((s) => s.date)), []);
  const hasProgress = useLiveQuery(async () => (await db.cards.count()) > 0, []);
  const tiktok = useLiveQuery(() => db.tiktok.get(today), [today]);
  const [summary, setSummary] = useState(false);
  if (!session) return null;

  const plan = planDay(today, { tired: session.mode === 'tired' });
  const curWeek = store.curriculum.weeks.find((w) => w.week === plan.weekClamped);
  const phase = store.curriculum.phases.find((p) => p.phase === curWeek?.phase);
  const reminder = registrationReminder(today);
  const streak = studied ? computeStreak(studied, today) : null;
  // Chỉ đếm mục nháp đã tới tuần học (N1 còn nháp nhưng từ tuần 30 mới dùng tới).
  const draftCount = [...store.vocab.values(), ...store.grammar.values(), ...store.kanji.values()].filter((x) => !x.reviewed && x.week <= plan.week).length;
  const needBackup = hasProgress && (!settings.lastBackup || daysBetween(settings.lastBackup, today) >= 7);
  const limit = tiktokLimit(settings.tiktokStart, today);
  const doneCount = plan.blocks.filter((b, i) => session.blocks[`${i}-${b.type}`]).length;
  const firstOpen = plan.blocks.findIndex((b, i) => !session.blocks[`${i}-${b.type}`]);

  return (
    <div className="page">
      <header className="today-head">
        <div>
          <div className="muted small">
            {WEEKDAY_VI[plan.weekday]}, {fmtVi(today)}
          </div>
          <h1>
            Tuần {plan.week < 1 ? 1 : Math.min(plan.week, TOTAL_WEEKS)}/{TOTAL_WEEKS}
          </h1>
          <div className="muted small">
            Giai đoạn {curWeek?.phase}: {phase?.name}
          </div>
        </div>
        <div className="countdown">
          <b>{Math.max(0, daysToExam(today))}</b>
          <span>ngày tới JLPT {nextExam(today).level}
            <br />
            {fmtVi(nextExam(today).date)}
          </span>
        </div>
      </header>

      {plan.week < 1 && <div className="banner info">Lộ trình bắt đầu thứ 2, 14/12/2026. Bạn có thể học thử trước.</div>}
      {plan.examPassed && <div className="banner info">Kỳ thi N1 đã qua – chúc mừng bạn đã đi hết lộ trình! Có thể tiếp tục ôn thẻ.</div>}
      {plan.week === 30 && <div className="banner info">Đã xong kỳ thi N2 – bắt đầu giai đoạn N1 (thi 05/12/2027). Nên tăng thời gian học lên khoảng 2 giờ/ngày và số từ mới trong Cài đặt.</div>}
      {!settings.includeDraft && draftCount > 0 && !settings.draftPromptDismissed && (
        <div className="banner warn">
          Có {draftCount} mục dữ liệu đang là <b>nháp</b> (AI soạn, chưa duyệt) nên chưa được đưa vào bài học. Duyệt trong repo (đổi reviewed: true) hoặc bật học nháp:
          <div className="row">
            <button className="btn primary small" onClick={() => void updateSettings({ includeDraft: true })}>
              Bật học dữ liệu nháp
            </button>
            <button className="btn ghost small" onClick={() => void updateSettings({ draftPromptDismissed: true })}>
              Để sau
            </button>
          </div>
        </div>
      )}
      {reminder && <div className={`banner ${reminder.level === 'urgent' ? 'warn' : 'info'}`}>📅 {reminder.text}</div>}
      {needBackup && (
        <div className="banner warn">
          Đã hơn 7 ngày chưa sao lưu tiến độ.{' '}
          <button className="btn small" onClick={() => go('/settings')}>
            Sao lưu
          </button>
        </div>
      )}
      {streak && streak.missedInRow === 2 && <div className="banner warn">Bạn đã nghỉ 2 ngày liền – học hôm nay để giữ chuỗi (15 phút cũng được tính).</div>}

      <section className="card">
        <div className="row center-v">
          <div className="grow">
            <div className="muted small">Trọng tâm hôm nay</div>
            <b>{plan.focus}</b>
            {curWeek && <div className="small muted">Tuần này: {curWeek.focus}</div>}
          </div>
          {!plan.rest && (
            <label className="switch small">
              <input type="checkbox" checked={session.mode === 'tired'} onChange={(e) => void setMode(e.target.checked ? 'tired' : 'normal')} />
              Ngày mệt (15′)
            </label>
          )}
        </div>
        {plan.rest && <p className="small muted">Chủ nhật là ngày nghỉ. Nếu muốn, nghe nhẹ 15 phút – không bắt buộc, không ảnh hưởng chuỗi ngày học.</p>}
        <ol className="blocks">
          {plan.blocks.map((b, i) => {
            const st = session.blocks[`${i}-${b.type}`];
            return (
              <li key={i} className={st ? `done ${st.status}` : ''} onClick={() => go(`/block/${i}`)}>
                <span className="block-icon ja">{BLOCK_INFO[b.type].icon}</span>
                <span className="grow">
                  <b>{BLOCK_INFO[b.type].title}</b>
                  <span className="small muted">{BLOCK_INFO[b.type].desc}</span>
                </span>
                <span className="mins">{b.minutes}′</span>
                <span className="status">{st ? (st.status === 'done' ? '✓' : '↷') : '›'}</span>
              </li>
            );
          })}
        </ol>
        <div className="row">
          {firstOpen >= 0 ? (
            <button className="btn primary grow" onClick={() => go(`/block/${firstOpen}`)}>
              {doneCount ? 'Tiếp tục' : 'Bắt đầu'} phiên {plan.totalMinutes} phút
            </button>
          ) : (
            <div className="grow ok">✓ Đã xong mọi khối hôm nay</div>
          )}
          {(session.seconds > 0 || session.reviewed > 0) && (
            <button className="btn" onClick={() => void finishSession().then(() => setSummary(true))}>
              Kết thúc phiên
            </button>
          )}
        </div>
      </section>

      {(summary || session.finished) && <SessionSummary s={session} onClose={() => setSummary(false)} />}

      <section className="grid2">
        <div className="card stat">
          <span className="muted small">Chuỗi ngày học</span>
          <b>{streak?.streak ?? 0} ngày</b>
        </div>
        <div className="card stat">
          <span className="muted small">Hôm nay</span>
          <b>{Math.round(session.seconds / 60)} phút · {session.reviewed} thẻ</b>
        </div>
      </section>

      <TiktokQuick value={tiktok?.minutes} limit={limit} programStarted={!!settings.tiktokStart} week={week} />
    </div>
  );
}

function SessionSummary({ s, onClose }: { s: SessionRow; onClose: () => void }) {
  const entries = Object.entries(s.stats);
  return (
    <section className="card">
      <div className="row">
        <b className="grow">Nhật ký phiên hôm nay</b>
        <button className="btn ghost small" onClick={onClose}>
          Ẩn
        </button>
      </div>
      <div>
        {Math.round(s.seconds / 60)} phút · {s.reviewed} thẻ đã ôn
      </div>
      {entries.length ? (
        <table className="table small">
          <tbody>
            {entries.map(([k, v]) => (
              <tr key={k}>
                <td>{SKILL_VI[k] ?? k}</td>
                <td className="ok">{v!.correct} đúng</td>
                <td className="ng">{v!.wrong} sai</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="muted small">Chưa có câu trả lời nào.</div>
      )}
    </section>
  );
}

function TiktokQuick({ value, limit, programStarted }: { value?: number; limit: number | null; programStarted: boolean; week: number }) {
  const { today } = useApp();
  const [v, setV] = useState<string>(value?.toString() ?? '');
  useEffect(() => setV(value?.toString() ?? ''), [value]);
  const save = async () => {
    const n = Math.max(0, Number(v) || 0);
    await db.tiktok.put({ date: today, minutes: n });
    if (!programStarted) await updateSettings({ tiktokStart: today });
  };
  const over = limit !== null && value !== undefined && value > limit;
  return (
    <section className="card">
      <div className="row center-v">
        <span className="grow">
          📱 TikTok hôm nay{' '}
          <span className="small muted">{limit === null ? '(tuần 1: chỉ ghi nhận)' : `(giới hạn ${limit} phút)`}</span>
        </span>
        <input className="num-input" type="number" min={0} inputMode="numeric" value={v} placeholder="phút" onChange={(e) => setV(e.target.value)} onBlur={() => void save()} />
        <button className="btn small" onClick={() => void save()}>
          Lưu
        </button>
      </div>
      {over && <div className="warn small">Vượt giới hạn {value! - limit!} phút – mai thử mở app học trước khi mở TikTok nhé.</div>}
    </section>
  );
}

// ----- Chạy từng khối -----

export function BlockRunner({ index }: { index: number }) {
  const { today } = useApp();
  const session = useSession();
  if (!session) return null;
  const plan = planDay(today, { tired: session.mode === 'tired' });
  const block = plan.blocks[index];
  if (!block) {
    go('/');
    return null;
  }
  return <BlockInner key={`${index}-${block.type}`} index={index} type={block.type} minutes={block.minutes} total={plan.blocks.length} />;
}

function BlockInner({ index, type, minutes, total }: { index: number; type: BlockType; minutes: number; total: number }) {
  const [extra, setExtra] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const watch = useStopwatch(!paused);
  const saved = useRef(false);
  const key = `${index}-${type}`;
  const remaining = minutes * 60 + extra - watch.sec;

  useEffect(
    () => () => {
      // rời khối giữa chừng: vẫn cộng thời gian đã học
      if (!saved.current && watch.get() > 5) void addStudySeconds(watch.get());
    },
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const leave = async (status: 'done' | 'skipped') => {
    saved.current = true;
    await setBlock(key, status, watch.get());
    go(index + 1 < total ? `/block/${index + 1}` : '/');
  };

  const info = BLOCK_INFO[type];
  const done = () => setFinished(true);
  return (
    <div className="page">
      <header className="block-head">
        <button className="btn icon ghost" onClick={() => go('/')} aria-label="Về Hôm nay">
          ←
        </button>
        <div className="grow">
          <div className="muted small">
            Khối {index + 1}/{total}
          </div>
          <b>{info.title}</b>
        </div>
        <div className={`timer ${remaining < 0 ? 'over' : ''}`} onClick={() => setPaused(!paused)} title="Chạm để tạm dừng">
          {paused ? '⏸ ' : ''}
          {mmss(remaining)}
        </div>
      </header>
      {remaining < 0 && !finished && <div className="banner info small">Hết giờ khối này. Có thể kết thúc hoặc học thêm.</div>}
      <div className="block-body">
        {type === 'vocab' && <SrsSession kinds={['vocab']} newKinds={['vocab']} />}
        {type === 'kanji' && <SrsSession kinds={['kanji']} newKinds={['kanji']} />}
        {type === 'due' && <SrsSession kinds={['vocab', 'kanji', 'grammar']} newKinds={['vocab', 'kanji']} />}
        {type === 'grammar' && <GrammarBlock />}
        {type === 'reading' && <ReadingBlock onFinished={done} />}
        {type === 'listening' && <ListeningBlock onFinished={done} />}
        {type === 'check' && <CheckBlock onFinished={done} />}
        {type === 'weekReview' && <CheckBlock onFinished={done} n={15} kind="weekReview" />}
        {type === 'weekTest' && <WeekTestBlock onFinished={done} />}
        {type === 'mistakes' && <MistakesBlock onFinished={done} />}
      </div>
      <footer className="block-foot">
        <button className="btn ghost" onClick={() => setExtra(extra + 300)}>
          +5 phút
        </button>
        <button className="btn ghost" onClick={() => void leave('skipped')}>
          Bỏ qua
        </button>
        <button className={`btn ${finished || remaining < 0 ? 'primary' : ''}`} onClick={() => void leave('done')}>
          Xong khối →
        </button>
      </footer>
    </div>
  );
}
