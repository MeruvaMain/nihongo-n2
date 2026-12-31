// M1: Hôm nay – phiên học 15/30/60 phút sinh tự động theo nhịp học (F-01 … F-06).
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Ring, useStopwatch } from '../components';
import { Scene } from '../scene';
import { go, useApp } from '../lib/app-context';
import { db, type SessionRow } from '../lib/db';
import { addDays, daysBetween, fmtVi, WEEKDAY_VI } from '../lib/dates';
import { addStudySeconds, finishSession, getSession, setBlock, setMode } from '../lib/progress';
import { BLOCK_INFO, COMEBACK_AFTER_DAYS, COMEBACK_CARDS, daysAway, planDay, registrationReminder, type Block } from '../lib/scheduler';
import { landmarkOf } from '../lib/landmarks';
import { PACES, setPace, updateSettings } from '../lib/settings';
import { plain } from '../lib/text';
import { computeStreak, isStudied, tiktokLimit } from '../lib/stats';
import { CheckBlock, ListeningBlock, MistakesBlock, WeekTestBlock } from './quizzes';
import { partName, useCourse } from './lesson';
import { SrsSession } from './srs';

const SKILL_VI: Record<string, string> = { vocab: 'Từ vựng', kanji: 'Kanji', grammar: 'Ngữ pháp', reading: 'Đọc', listening: 'Nghe' };

function useSession() {
  const { today } = useApp();
  return useLiveQuery(() => getSession(today), [today]);
}

/** Kế hoạch hôm nay theo nhịp học; nghỉ từ 3 ngày trở lên mà còn thẻ chờ thì chuyển sang phiên quay lại 5 phút. */
function usePlan() {
  const { today, settings } = useApp();
  const session = useSession();
  const course = useCourse();
  const data = useLiveQuery(async () => ({
    studied: new Set((await db.sessions.toArray()).filter(isStudied).map((s) => s.date)),
    cards: await db.cards.count(),
    due: await db.cards.where('dueTs').belowOrEqual(Date.now()).count()
  }), []);
  if (!session || !course || !data) return null;
  const away = daysAway(data.studied, today) ?? 0;
  const comeback = away >= COMEBACK_AFTER_DAYS && session.mode !== 'regular' && (data.due > 0 || !!session.blocks['0-due']);
  const plan = planDay(today, { tired: session.mode === 'tired', pace: settings.pace, comeback });
  // thẻ ôn còn lại hôm nay, trong trần
  const reviews = Math.min(data.due, comeback ? COMEBACK_CARDS : Math.max(0, settings.maxReviewsPerDay - session.reviewed));
  const steps = plan.blocks
    .map((b, i) => ({
      ...b,
      i,
      done: !!session.blocks[`${i}-${b.type}`] || (b.type === 'lesson' && (course.today >= course.goal || !course.next)),
      // không có thẻ nào chờ thì không bắt mở phần ôn
      empty: b.type === 'due' && !reviews
    }))
    .filter((b) => b.done || !b.empty);
  return { ...data, session, course, away, plan, reviews, steps };
}

const hrefOf = (b: { type: string; i: number }) => (b.type === 'lesson' ? '/learn' : `/block/${b.i}`);

/** Lối tắt "Học ngay" từ biểu tượng app: vào thẳng phần chưa xong, xong hết thì về Hôm nay. */
export function StartPage() {
  const data = usePlan();
  useEffect(() => {
    if (!data) return;
    const next = data.steps.find((b) => !b.done);
    location.replace('#' + (next ? hrefOf(next) : '/'));
  }, [data]);
  return null;
}

export function TodayPage() {
  const { today, settings, course } = useApp();
  const data = usePlan();
  const [summary, setSummary] = useState(false);
  if (!data) return null;

  const { session, studied, away, plan, steps, reviews, course: c } = data;
  const { streak } = computeStreak(studied, today);
  const reminder = registrationReminder(today);
  const needBackup = data.cards > 0 && (settings.lastBackup ? daysBetween(settings.lastBackup, today) >= 14 : studied.size >= 7);
  const next = steps.find((b) => !b.done);
  const suggestRamp = settings.pace === 'light' && streak >= 7 && !settings.rampDismissed && !plan.comeback;

  // Vòng tiến độ theo số phút; phần đang dở tính theo số thẻ đã ôn hoặc số phần bài đã học
  const part = (b: (typeof steps)[number]) =>
    b.done ? 1 : b.type === 'lesson' ? c.today / c.goal : b.type === 'due' && session.reviewed ? session.reviewed / (session.reviewed + reviews) : 0;
  const total = steps.reduce((n, b) => n + b.minutes, 0);
  const progress = next ? steps.reduce((n, b) => n + b.minutes * part(b), 0) / total : 1;
  const lesson = c.next;
  const place = landmarkOf(settings.landmark, today);

  return (
    <div className={`page wide today ${settings.pictures ? 'with-view' : ''}`}>
      {settings.pictures && <Scene id={place.id} progress={progress} days={studied.size} className="back" />}
      <header className="today-head">
        <div className="grow">
          <div className="small">
            {WEEKDAY_VI[plan.weekday]}, {fmtVi(today)}
          </div>
          <h1>{plan.comeback ? 'Mừng bạn quay lại!' : next ? 'Hôm nay' : 'Xong hôm nay!'}</h1>
        </div>
        {settings.pictures && (
          <a className="place-tag ja" lang="ja" href="#/places" aria-label={`${place.vi}. Chạm để đổi khung cảnh`}>
            {plain(place.ja)}
          </a>
        )}
      </header>

      <div className="today-cards">
        {plan.examPassed && <div className="banner info">Kỳ thi N1 đã qua. Bạn vẫn có thể tiếp tục học và ôn thẻ.</div>}
        {reminder?.level === 'urgent' && <div className="banner warn">📅 {reminder.text}</div>}

        <section className="card hero">
          <div className="hero-now">
            <div className="grow">
              <div className="small muted">
                {!next ? (studied.size ? `${studied.size} ngày đã học` : 'Đủ cho hôm nay') : next.type === 'lesson' ? `${settings.level} · Bài ${lesson!.lesson.label}/${course.lessons.at(-1)!.label}` : `Còn ${Math.max(1, Math.round(total * (1 - progress)))} phút`}
              </div>
              <h2>{!next ? 'Hẹn gặp bạn ngày mai' : next.type === 'lesson' ? partName(lesson!) : next.type === 'due' ? `Ôn ${reviews} thẻ` : BLOCK_INFO[next.type].title}</h2>
              {(plan.comeback || plan.rest) && next && (
                <div className="muted">{plan.comeback ? `Nghỉ ${away} ngày không sao cả, ôn vài thẻ là đủ.` : 'Chủ nhật là ngày nghỉ. Muốn thì nghe nhẹ một chút.'}</div>
              )}
            </div>
            <Ring value={progress} size={84}>
              {next ? <b>{Math.round(progress * 100)}%</b> : <b>✓</b>}
            </Ring>
          </div>
          {next ? (
            <button className="btn primary block big-start" onClick={() => go(hrefOf(next))}>
              {progress > 0 ? 'Học tiếp' : 'Học ngay'}
            </button>
          ) : (
            <div className="row wrap done-more">
              {lesson && (
                <button className="btn small" onClick={() => go('/learn')}>
                  Học thêm một phần
                </button>
              )}
              <button className="btn small" onClick={() => go('/review')}>
                Ôn thêm 20 thẻ
              </button>
              <button className="btn ghost small" onClick={() => void finishSession().then(() => setSummary(true))}>
                Xem kết quả
              </button>
            </div>
          )}
          {steps.length > 1 && (
            <div className="steps">
              {steps.map((b) => (
                <button key={b.i} className={`step ${b.done ? 'done' : b === next ? 'next' : ''}`} onClick={() => go(hrefOf(b))}>
                  {b.done ? '✓ ' : ''}
                  {BLOCK_INFO[b.type].title}
                  {b.type === 'lesson' && !b.done && ` ${c.today}/${c.goal}`}
                </button>
              ))}
            </div>
          )}
          {plan.comeback && !progress && (
            <button className="btn ghost small" onClick={() => void setMode('regular')}>
              Học phiên thường ({PACES[settings.pace].minutes} phút)
            </button>
          )}
          {!plan.comeback && !plan.rest && settings.pace !== 'light' && next && (
            <label className="switch small">
              <input type="checkbox" checked={session.mode === 'tired'} onChange={(e) => void setMode(e.target.checked ? 'tired' : 'regular')} />
              Hôm nay mệt: chỉ ôn thẻ 15 phút
            </label>
          )}
        </section>

        <section className="card week-card">
          <WeekStrip today={today} weekday={plan.weekday} studied={studied} />
        </section>

        <a className="card course-card" href="#/library">
          <span className="row">
            <b className="grow">Giáo trình {settings.level}</b>
            <span className="small muted">
              {c.doneLessons}/{course.lessons.length} bài
            </span>
          </span>
          <span className="progress-line thick">
            <i style={{ width: `${100 * c.share.all}%` }} />
          </span>
        </a>

        {summary && <SessionSummary s={session} onClose={() => setSummary(false)} />}

        {suggestRamp && (
          <div className="banner info">
            Bạn đã học {streak} ngày liền. Muốn tăng lên nhịp Vừa ({PACES.normal.minutes} phút) để đi nhanh hơn không?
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
        {needBackup && !next && (
          <div className="banner info">
            Nên sao lưu tiến độ một lần để không mất khi đổi máy.{' '}
            <button className="btn small" onClick={() => go('/settings')}>
              Sao lưu
            </button>
          </div>
        )}
        {settings.tiktokStart && <TiktokQuick />}
      </div>
    </div>
  );
}

const DAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
/** Bảy ngày trong tuần: ngày đã học được tô đậm, ngày bỏ trống để trống, không phạt. */
export function WeekStrip({ today, weekday, studied }: { today: string; weekday: number; studied: Set<string> }) {
  const offset = (weekday + 6) % 7;
  return (
    <div className="week-strip area-week">
      {DAY_SHORT.map((label, i) => {
        const d = addDays(today, i - offset);
        const on = studied.has(d);
        return (
          <div key={label} className={`${on ? 'on' : ''} ${d === today ? 'today' : ''}`} aria-label={`${label}${on ? ', đã học' : ''}`}>
            <small>{label}</small>
            <span>{on ? '✓' : ''}</span>
          </div>
        );
      })}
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
  if (!block || block.type === 'lesson') {
    location.replace(block ? '#/learn' : '#/');
    return null;
  }
  return <BlockInner key={`${index}-${block.type}`} index={index} blocks={plan.blocks} comeback={plan.comeback} />;
}

function BlockInner({ index, blocks, comeback }: { index: number; blocks: Block[]; comeback: boolean }) {
  const { type, minutes } = blocks[index];
  const next = blocks[index + 1];
  const [finished, setFinished] = useState(false);
  const [more, setMore] = useState(false);
  const watch = useStopwatch();
  const saved = useRef(false);
  const overtime = watch.sec > minutes * 60 && !finished && !more;

  useEffect(
    () => () => {
      // rời giữa chừng: vẫn cộng thời gian đã học
      if (!saved.current && watch.get() > 5) void addStudySeconds(watch.get());
    },
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const leave = async (status: 'done' | 'skipped') => {
    if (saved.current) return;
    saved.current = true;
    await setBlock(`${index}-${type}`, status, watch.get());
    go(next ? `/block/${index + 1}` : '/');
  };
  const done = () => setFinished(true);

  return (
    <div className="page">
      <header className="block-head">
        <button className="btn icon ghost" onClick={() => go('/')} aria-label="Về Hôm nay">
          ✕
        </button>
        <b className="grow">{BLOCK_INFO[type].title}</b>
        {blocks.length > 1 && (
          <span className="small muted">
            {index + 1}/{blocks.length}
          </span>
        )}
        {!finished && (
          <button className="btn ghost small" onClick={() => void leave(watch.get() >= 60 ? 'done' : 'skipped')}>
            Bỏ qua
          </button>
        )}
      </header>
      {overtime && (
        <div className="banner info small">
          Đủ {minutes} phút cho phần này rồi, thẻ còn lại để hôm sau cũng được.
          <div className="row">
            <button className="btn primary small" onClick={() => void leave('done')}>
              Dừng ở đây
            </button>
            <button className="btn ghost small" onClick={() => setMore(true)}>
              Học thêm
            </button>
          </div>
        </div>
      )}
      <div className="block-body">
        {type === 'due' && <SrsSession limit={comeback ? COMEBACK_CARDS : undefined} onEmpty={done} />}
        {type === 'listening' && <ListeningBlock onFinished={done} />}
        {type === 'check' && <CheckBlock onFinished={done} />}
        {type === 'weekReview' && <CheckBlock onFinished={done} n={15} kind="weekReview" />}
        {type === 'weekTest' && <WeekTestBlock onFinished={done} />}
        {type === 'mistakes' && <MistakesBlock onFinished={done} />}
      </div>
      {finished && (
        <footer className="block-foot">
          <button className="btn primary" onClick={() => void leave('done')}>
            {next ? `Tiếp: ${BLOCK_INFO[next.type].title} →` : 'Hoàn thành ✓'}
          </button>
        </footer>
      )}
    </div>
  );
}
