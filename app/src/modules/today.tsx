// M1: Hôm nay – phiên học 15/30/60 phút sinh tự động theo nhịp học (F-01 … F-06).
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { mmss, useStopwatch } from '../components';
import { go, useApp } from '../lib/app-context';
import { db, type SessionRow } from '../lib/db';
import { daysBetween, fmtVi, WEEKDAY_VI } from '../lib/dates';
import { addStudySeconds, finishSession, getSession, setBlock, setMode } from '../lib/progress';
import { BLOCK_INFO, COMEBACK_AFTER_DAYS, COMEBACK_CARDS, daysAway, planDay, registrationReminder, type BlockType } from '../lib/scheduler';
import type { StoredCard } from '../lib/fsrs';
import { PACES, setPace, updateSettings } from '../lib/settings';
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

const isStudied = (s: SessionRow) => s.seconds >= 60 || s.reviewed > 0;

/** Kế hoạch hôm nay theo nhịp học; nghỉ từ 3 ngày trở lên thì chuyển sang phiên quay lại 5 phút. */
function usePlan() {
  const { today, settings } = useApp();
  const session = useSession();
  const studied = useLiveQuery(async () => new Set((await db.sessions.toArray()).filter(isStudied).map((s) => s.date)), []);
  if (!session || !studied) return null;
  const away = daysAway(studied, today) ?? 0;
  const comeback = away >= COMEBACK_AFTER_DAYS && session.mode !== 'regular';
  return { session, studied, away, plan: planDay(today, { tired: session.mode === 'tired', pace: settings.pace, comeback }) };
}

export function TodayPage() {
  const ctx = useApp();
  const { today, settings, store, week } = ctx;
  const data = usePlan();
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const [summary, setSummary] = useState(false);
  if (!data || !cards) return null;

  const { session, studied, away, plan } = data;
  const { streak } = computeStreak(studied, today);
  const reminder = registrationReminder(today);
  // Chỉ đếm mục nháp đã tới trình độ đang học (N1 còn nháp nhưng chưa dùng tới).
  const draftCount = [...store.vocab.values(), ...store.grammar.values(), ...store.kanji.values()].filter((x) => !x.reviewed && x.week <= week).length;
  const needBackup = cards.length > 0 && (settings.lastBackup ? daysBetween(settings.lastBackup, today) >= 14 : studied.size >= 7);
  const firstOpen = plan.blocks.findIndex((b, i) => !session.blocks[`${i}-${b.type}`]);
  const started = firstOpen !== 0;
  const due = cards.filter((c) => c.dueTs <= Date.now()).length;
  const cap = plan.comeback ? COMEBACK_CARDS : Math.max(0, settings.maxReviewsPerDay - session.reviewed);
  const suggestRamp = settings.pace === 'light' && streak >= 7 && !settings.rampDismissed && !plan.comeback;

  return (
    <div className="page">
      <header className="today-head">
        <div>
          <div className="muted small">
            {WEEKDAY_VI[plan.weekday]}, {fmtVi(today)}
          </div>
          <h1>{plan.comeback ? 'Mừng bạn quay lại!' : 'Hôm nay'}</h1>
        </div>
        {studied.size > 0 && (
          <div className="countdown">
            <b>{studied.size}</b>
            <span>
              ngày đã học
              <br />
              {streak > 1 ? `chuỗi ${streak} ngày` : 'cộng dồn, không mất'}
            </span>
          </div>
        )}
      </header>

      {plan.examPassed && <div className="banner info">Kỳ thi N1 đã qua. Bạn vẫn có thể tiếp tục học và ôn thẻ.</div>}
      {reminder?.level === 'urgent' && <div className="banner warn">📅 {reminder.text}</div>}

      <section className="card">
        {plan.comeback ? (
          <p className="today-lead">
            Nghỉ {away} ngày không sao cả. Hôm nay chỉ cần {due || started ? `ôn lại tối đa ${COMEBACK_CARDS} thẻ` : 'học vài từ mới'}, khoảng 5 phút là xong.
          </p>
        ) : plan.rest ? (
          <p className="today-lead">Chủ nhật là ngày nghỉ. Muốn thì nghe nhẹ một chút, không bắt buộc.</p>
        ) : (
          <p className="today-lead">
            {due ? `${Math.min(due, cap)} thẻ cần ôn` : started ? 'Không còn thẻ cần ôn' : `${settings.newVocabPerDay} từ mới và ${settings.newKanjiPerDay} Kanji mới`}
            {due > cap && cap > 0 && <span className="small muted"> (còn {due - cap} thẻ để dành hôm sau)</span>}
          </p>
        )}
        <ol className="blocks">
          {plan.blocks.map((b, i) => {
            const st = session.blocks[`${i}-${b.type}`];
            return (
              <li key={i} className={st ? `done ${st.status}` : ''} onClick={() => go(`/block/${i}`)}>
                <span className="block-icon ja">{BLOCK_INFO[b.type].icon}</span>
                <span className="grow">
                  <b>{BLOCK_INFO[b.type].title}</b>
                  <span className="small muted">{plan.comeback && (due || started) ? 'Ôn lại vài thẻ cũ' : BLOCK_INFO[b.type].desc}</span>
                </span>
                <span className="mins">{b.minutes}′</span>
                <span className="status">{st ? (st.status === 'done' ? '✓' : '↷') : '›'}</span>
              </li>
            );
          })}
        </ol>
        {firstOpen >= 0 ? (
          <button className="btn primary block big-start" onClick={() => go(`/block/${firstOpen}`)}>
            {started ? 'Học tiếp' : `Học ngay · ${plan.totalMinutes} phút`}
          </button>
        ) : (
          <div className="center">
            <p className="ok">
              <b>✓ Xong hôm nay. Vậy là đủ rồi!</b>
            </p>
            <div className="row wrap done-more">
              <button className="btn small" onClick={() => go('/review')}>
                Ôn thêm 20 thẻ
              </button>
              <button className="btn small" onClick={() => go('/library')}>
                Tự chọn bài
              </button>
              <button className="btn small" onClick={() => void finishSession().then(() => setSummary(true))}>
                Xem kết quả
              </button>
            </div>
          </div>
        )}
        {plan.comeback && !started && (
          <button className="btn ghost small block" onClick={() => void setMode('regular')}>
            Tôi muốn học phiên thường ({PACES[settings.pace].minutes} phút)
          </button>
        )}
        {!plan.comeback && !plan.rest && settings.pace !== 'light' && (
          <label className="switch small">
            <input type="checkbox" checked={session.mode === 'tired'} onChange={(e) => void setMode(e.target.checked ? 'tired' : 'regular')} />
            Hôm nay mệt: chỉ ôn thẻ 15 phút
          </label>
        )}
      </section>

      {summary && <SessionSummary s={session} onClose={() => setSummary(false)} />}

      {suggestRamp && (
        <div className="banner info">
          Bạn đã học {streak} ngày liền. Muốn tăng lên nhịp Vừa ({PACES.normal.minutes} phút) để tới N2 nhanh hơn không?
          <div className="row">
            <button className="btn primary small" onClick={() => void setPace('normal')}>
              Tăng lên {PACES.normal.minutes} phút
            </button>
            <button className="btn ghost small" onClick={() => void updateSettings({ rampDismissed: true })}>
              Giữ nhịp nhẹ
            </button>
          </div>
        </div>
      )}

      <LevelProgress cards={cards} />

      {!settings.includeDraft && draftCount > 0 && !settings.draftPromptDismissed && (
        <div className="banner warn">
          Có {draftCount} mục ở trình độ này đang là <b>nháp</b> (AI soạn, chưa duyệt) nên chưa được đưa vào bài học.
          <div className="row">
            <button className="btn primary small" onClick={() => void updateSettings({ includeDraft: true })}>
              Học cả mục nháp
            </button>
            <button className="btn ghost small" onClick={() => void updateSettings({ draftPromptDismissed: true })}>
              Để sau
            </button>
          </div>
        </div>
      )}
      {needBackup && firstOpen < 0 && (
        <div className="banner info">
          Nên sao lưu tiến độ một lần để không mất khi đổi máy.{' '}
          <button className="btn small" onClick={() => go('/settings')}>
            Sao lưu
          </button>
        </div>
      )}
      {settings.tiktokStart && <TiktokQuick />}
    </div>
  );
}

/** Đã đi được bao nhiêu ở cấp đang học (N3 → N2 → N1). */
function LevelProgress({ cards }: { cards: StoredCard[] }) {
  const { store } = useApp();
  const learned = new Set(cards.map((c) => c.itemId));
  const vocab = [...store.vocab.values()];
  const levels = (['N3', 'N2', 'N1'] as const).map((level) => {
    // N4 kính ngữ học cùng N3
    const items = vocab.filter((v) => v.jlpt === level || (level === 'N3' && v.jlpt === 'N4'));
    return { level, total: items.length, done: items.filter((v) => learned.has(v.id)).length };
  });
  const cur = levels.find((l) => l.done < l.total) ?? levels[2];
  return (
    <section className="card">
      <div className="row">
        <b className="grow">Từ vựng {cur.level}</b>
        <span className="small muted">
          {cur.done}/{cur.total} từ
        </span>
      </div>
      <div className="progress-line">
        <div style={{ width: `${(100 * cur.done) / Math.max(1, cur.total)}%` }} />
      </div>
      <p className="small muted">Gặp từ đã thuộc thì bấm “Đã biết – bỏ qua” để đi nhanh hơn.</p>
    </section>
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

function TiktokQuick() {
  const { today, settings } = useApp();
  const value = useLiveQuery(() => db.tiktok.get(today), [today])?.minutes;
  const limit = tiktokLimit(settings.tiktokStart, today);
  const [v, setV] = useState<string>(value?.toString() ?? '');
  useEffect(() => setV(value?.toString() ?? ''), [value]);
  const save = async () => {
    const n = Math.max(0, Number(v) || 0);
    await db.tiktok.put({ date: today, minutes: n });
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
  const data = usePlan();
  if (!data) return null;
  const { plan } = data;
  const block = plan.blocks[index];
  if (!block) {
    go('/');
    return null;
  }
  return <BlockInner key={`${index}-${block.type}`} index={index} type={block.type} minutes={block.minutes} total={plan.blocks.length} comeback={plan.comeback} />;
}

function BlockInner({ index, type, minutes, total, comeback }: { index: number; type: BlockType; minutes: number; total: number; comeback: boolean }) {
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
            Phần {index + 1}/{total}
          </div>
          <b>{info.title}</b>
        </div>
        <div className={`timer ${remaining < 0 ? 'over' : ''}`} onClick={() => setPaused(!paused)} title="Chạm để tạm dừng">
          {paused ? '⏸ ' : ''}
          {mmss(remaining)}
        </div>
      </header>
      {remaining < 0 && !finished && <div className="banner info small">Đủ thời gian cho phần này rồi. Dừng ở đây cũng được, thẻ còn lại để hôm sau.</div>}
      <div className="block-body">
        {type === 'vocab' && <SrsSession kinds={['vocab']} newKinds={['vocab']} onEmpty={done} />}
        {type === 'kanji' && <SrsSession kinds={['kanji']} newKinds={['kanji']} onEmpty={done} />}
        {type === 'due' && (
          <SrsSession kinds={['vocab', 'kanji', 'grammar']} newKinds={['vocab', 'kanji']} limit={comeback ? COMEBACK_CARDS : undefined} onEmpty={done} />
        )}
        {type === 'grammar' && <GrammarBlock onFinished={done} />}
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
          {index + 1 < total ? 'Xong, tiếp →' : 'Xong hôm nay ✓'}
        </button>
      </footer>
    </div>
  );
}
