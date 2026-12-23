// M1: Hôm nay – phiên học 15/30/60 phút sinh tự động theo nhịp học (F-01 … F-06).
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Ring, useStopwatch } from '../components';
import { DayScene } from '../visuals';
import { go, useApp } from '../lib/app-context';
import { db, type SessionRow } from '../lib/db';
import { addDays, daysBetween, fmtVi, WEEKDAY_VI } from '../lib/dates';
import { addStudySeconds, finishSession, getSession, setBlock, setMode } from '../lib/progress';
import { BLOCK_INFO, COMEBACK_AFTER_DAYS, COMEBACK_CARDS, daysAway, planDay, registrationReminder, type Block } from '../lib/scheduler';
import { isMature, type StoredCard } from '../lib/fsrs';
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

/** Lối tắt "Học ngay" từ biểu tượng app: vào thẳng phần chưa xong, xong hết thì về Hôm nay. */
export function StartPage() {
  const data = usePlan();
  useEffect(() => {
    if (!data) return;
    const i = data.plan.blocks.findIndex((b, n) => !data.session.blocks[`${n}-${b.type}`]);
    location.replace(i < 0 ? '#/' : `#/block/${i}`);
  }, [data]);
  return null;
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
  const isDone = (i: number) => !!session.blocks[`${i}-${plan.blocks[i].type}`];
  const firstOpen = plan.blocks.findIndex((_, i) => !isDone(i));
  const allDone = firstOpen < 0;
  const next = allDone ? null : plan.blocks[firstOpen];
  const suggestRamp = settings.pace === 'light' && streak >= 7 && !settings.rampDismissed && !plan.comeback;

  // Số thẻ của phần thẻ sắp học: thẻ đến hạn (trong trần) + mục mới còn lại hôm nay
  const due = cards.filter((c) => c.dueTs <= Date.now()).length;
  const cap = plan.comeback ? COMEBACK_CARDS : Math.max(0, settings.maxReviewsPerDay - session.reviewed);
  const introduced = (kind: StoredCard['kind']) => new Set(cards.filter((c) => c.kind === kind && c.introducedOn === today).map((c) => c.itemId)).size;
  const quota = Math.max(0, settings.newVocabPerDay - introduced('vocab')) + Math.max(0, settings.newKanjiPerDay - introduced('kanji'));
  const fresh = (plan.comeback ? due > 0 : due > settings.maxReviewsPerDay) ? 0 : quota;
  const cardsLeft = Math.min(due, cap) + fresh;
  const isCards = next && ['due', 'vocab', 'kanji'].includes(next.type);

  // Vòng tiến độ: theo số phút các phần đã xong, phần thẻ đang dở tính theo số thẻ đã ôn
  const doneMinutes = plan.blocks.reduce((n, b, i) => n + (isDone(i) ? b.minutes : 0), 0);
  const partial = isCards && firstOpen === 0 && session.reviewed ? (next.minutes * session.reviewed) / (session.reviewed + cardsLeft) : 0;
  const progress = allDone ? 1 : (doneMinutes + partial) / plan.totalMinutes;
  const minutesLeft = Math.max(1, Math.round(plan.totalMinutes - doneMinutes - partial));

  return (
    <div className="page wide today">
      <header className="today-head">
        <div>
          <div className="muted small">
            {WEEKDAY_VI[plan.weekday]}, {fmtVi(today)}
          </div>
          <h1>{plan.comeback ? 'Mừng bạn quay lại!' : allDone ? 'Xong hôm nay!' : 'Hôm nay'}</h1>
        </div>
        {studied.size > 0 && (
          <div className="streak">
            <b>{studied.size}</b> <span className="small">ngày đã học</span>
          </div>
        )}
      </header>

      <WeekStrip today={today} weekday={plan.weekday} studied={studied} />

      {plan.examPassed && <div className="banner info">Kỳ thi N1 đã qua. Bạn vẫn có thể tiếp tục học và ôn thẻ.</div>}
      {reminder?.level === 'urgent' && <div className="banner warn">📅 {reminder.text}</div>}

      <section className="card hero area-main">
        <DayScene progress={progress} days={studied.size} done={allDone} />
        <Ring value={progress} size={156}>
          {allDone ? (
            <b className="ring-big">✓</b>
          ) : isCards ? (
            <>
              <b className="ring-big">{cardsLeft}</b>
              <span className="muted">thẻ</span>
            </>
          ) : (
            <>
              <span className="ring-big ja">{BLOCK_INFO[next!.type].icon}</span>
              <span className="muted">{BLOCK_INFO[next!.type].title}</span>
            </>
          )}
        </Ring>
        <p className="hero-text">
          {allDone
            ? 'Vậy là đủ rồi. Hẹn gặp bạn ngày mai.'
            : plan.comeback
              ? `Nghỉ ${away} ngày không sao cả. ${due ? 'Ôn lại vài thẻ' : 'Học vài từ mới'} là đủ cho hôm nay.`
              : plan.rest
                ? 'Chủ nhật là ngày nghỉ. Muốn thì nghe nhẹ một chút.'
                : isCards && fresh > 0
                  ? due
                    ? `${Math.min(due, cap)} thẻ ôn, ${fresh} mục mới`
                    : `${fresh} mục mới, chưa có thẻ cần ôn`
                  : BLOCK_INFO[next!.type].desc}
        </p>
        {next ? (
          <button className="btn primary block big-start" onClick={() => go(`/block/${firstOpen}`)}>
            {progress > 0 ? 'Học tiếp' : 'Học ngay'} <small>{minutesLeft} phút</small>
          </button>
        ) : (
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
        )}
        {plan.blocks.length > 1 && (
          <div className="steps">
            {plan.blocks.map((b, i) => (
              <button key={i} className={`step ${isDone(i) ? 'done' : i === firstOpen ? 'next' : ''}`} onClick={() => go(`/block/${i}`)}>
                {isDone(i) ? '✓ ' : ''}
                {BLOCK_INFO[b.type].title}
              </button>
            ))}
          </div>
        )}
        {plan.comeback && !progress && (
          <button className="btn ghost small" onClick={() => void setMode('regular')}>
            Học phiên thường ({PACES[settings.pace].minutes} phút)
          </button>
        )}
        {!plan.comeback && !plan.rest && settings.pace !== 'light' && !allDone && (
          <label className="switch small">
            <input type="checkbox" checked={session.mode === 'tired'} onChange={(e) => void setMode(e.target.checked ? 'tired' : 'regular')} />
            Hôm nay mệt: chỉ ôn thẻ 15 phút
          </label>
        )}
      </section>

      <div className="area-side">
      {plan.blocks.length > 1 && (
        <section className="card plan-list">
          <b>Bài hôm nay</b>
          <ul className="blocks">
            {plan.blocks.map((b, i) => (
              <li key={i} className={isDone(i) ? 'done' : ''} onClick={() => go(`/block/${i}`)}>
                <span className="block-icon ja">{BLOCK_INFO[b.type].icon}</span>
                <span className="grow">
                  <b>{BLOCK_INFO[b.type].title}</b>
                  <span className="small muted">{BLOCK_INFO[b.type].desc}</span>
                </span>
                <span className={isDone(i) ? 'status' : 'mins small'}>{isDone(i) ? '✓' : `${b.minutes} phút`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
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
      {needBackup && allDone && (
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
function WeekStrip({ today, weekday, studied }: { today: string; weekday: number; studied: Set<string> }) {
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

/** Đã đi được bao nhiêu ở cấp đang học (N3 → N2 → N1). */
function LevelProgress({ cards }: { cards: StoredCard[] }) {
  const { store } = useApp();
  const learned = new Set(cards.map((c) => c.itemId));
  const mature = new Set(cards.filter(isMature).map((c) => c.itemId));
  const vocab = [...store.vocab.values()];
  const levels = (['N3', 'N2', 'N1'] as const).map((level) => {
    // N4 kính ngữ học cùng N3
    const items = vocab.filter((v) => v.jlpt === level || (level === 'N3' && v.jlpt === 'N4'));
    return { level, total: items.length, done: items.filter((v) => learned.has(v.id)).length, known: items.filter((v) => mature.has(v.id)).length };
  });
  const cur = levels.find((l) => l.done < l.total) ?? levels[2];
  return (
    <section className="card">
      <div className="row">
        <b className="grow">Đường tới hết từ {cur.level}</b>
        <span className="small muted">
          {cur.done}/{cur.total}
        </span>
      </div>
      <div className="progress-line thick">
        <div style={{ width: `${(100 * cur.done) / Math.max(1, cur.total)}%` }} />
      </div>
      <div className="small muted">
        {cur.known ? `${cur.known} từ đã thuộc lâu.` : 'Gặp từ đã thuộc thì bấm “Đã biết” để đi nhanh hơn.'}
      </div>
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
