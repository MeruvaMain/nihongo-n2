// M8: tiến độ & thói quen – bảng tuần 8 mục, cột mốc, TikTok, thống kê (F-70 … F-74).
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Page } from '../components';
import { useApp } from '../lib/app-context';
import { db } from '../lib/db';
import { addDays, fmtShort, fmtVi, keyToUtc } from '../lib/dates';
import { isMature } from '../lib/fsrs';
import { PACES, updateSettings } from '../lib/settings';
import { computeStreak, MILESTONES, minutesByWeek, retention, tiktokLimit, weekRange } from '../lib/stats';
import { daysToExam, nextExam, registrationReminder, TOTAL_WEEKS } from '../lib/scheduler';

export function ProgressPage() {
  const { calWeek: week } = useApp();
  const [w, setW] = useState(week);
  return (
    <Page title="Tiến độ" wide>
      <div className="cols">
        <div>
          <WeekTracker week={w} setWeek={setW} />
          <Stats />
        </div>
        <div>
          <Milestones />
          <TiktokLog />
        </div>
      </div>
    </Page>
  );
}

function WeekTracker({ week, setWeek }: { week: number; setWeek: (w: number) => void }) {
  const { store, settings } = useApp();
  const data = useLiveQuery(async () => {
    const { from, to } = weekRange(week);
    const inRange = (d: string) => d >= from && d <= to;
    const sessions = (await db.sessions.toArray()).filter((s) => inRange(s.date));
    const cards = (await db.cards.toArray()).filter((c) => inRange(c.introducedOn));
    const attempts = (await db.attempts.toArray()).filter((a) => inRange(a.date));
    const tiktok = (await db.tiktok.toArray()).filter((t) => inRange(t.date));
    const override = (await db.tracker.get(week))?.overrides ?? {};
    return { sessions, cards, attempts, tiktok, override, from, to };
  }, [week]);
  if (!data) return null;
  const raw = store.curriculum.weeks.find((x) => x.week === week)?.targets ?? { vocab: 0, kanji: 0, grammar: 0, reading: 0 };
  // mục tiêu khả thi: không vượt hạn mức mới mỗi ngày × số ngày có học loại đó trong tuần
  const light = settings.pace === 'light';
  const dayGoal = light ? 4 : 6;
  const readingGoal = settings.pace === 'full' ? Math.max(1, raw.reading) : 1;
  const grammarDays = settings.pace === 'full' ? 4 : 3;
  const t = {
    ...raw,
    vocab: Math.min(raw.vocab, settings.newVocabPerDay * 6),
    kanji: Math.min(raw.kanji, settings.newKanjiPerDay * 6),
    grammar: Math.min(raw.grammar, settings.newGrammarPerDay * grammarDays)
  };
  const items = (kind: string) => new Set(data.cards.filter((c) => c.kind === kind).map((c) => c.itemId)).size;
  const studyDays = data.sessions.filter((s) => s.seconds >= 60 || s.reviewed > 0).length;
  const count = (k: string) => data.attempts.filter((a) => a.kind === k).length;
  const overDays = data.tiktok.filter((x) => {
    const lim = tiktokLimit(settings.tiktokStart, x.date);
    return lim !== null && x.minutes > lim;
  }).length;
  const rows: { key: string; label: string; value: string; auto: boolean }[] = [
    { key: 'sessions', label: `Học ít nhất ${dayGoal} buổi`, value: `${studyDays}/${dayGoal}`, auto: studyDays >= dayGoal },
    { key: 'vocab', label: 'Từ mới theo mục tiêu', value: `${items('vocab')}/${t.vocab}`, auto: items('vocab') >= t.vocab && t.vocab > 0 },
    { key: 'kanji', label: 'Kanji mới theo mục tiêu', value: `${items('kanji')}/${t.kanji}`, auto: items('kanji') >= t.kanji && t.kanji > 0 },
    { key: 'grammar', label: 'Mẫu ngữ pháp mới', value: `${items('grammar')}/${t.grammar}`, auto: items('grammar') >= t.grammar && t.grammar > 0 },
    { key: 'reading', label: 'Bài đọc', value: `${count('reading')}/${readingGoal}`, auto: count('reading') >= readingGoal },
    { key: 'listening', label: 'Bài nghe', value: `${count('listening')}/${settings.pace === 'full' ? 2 : 1}`, auto: count('listening') >= (settings.pace === 'full' ? 2 : 1) },
    light
      ? { key: 'weekTest', label: 'Tự kiểm tra', value: count('check') + count('weekTest') ? 'đã làm' : 'chưa', auto: count('check') + count('weekTest') > 0 }
      : { key: 'weekTest', label: 'Bài kiểm tra tuần', value: count('weekTest') ? 'đã làm' : 'chưa', auto: count('weekTest') > 0 }
  ];
  if (settings.tiktokStart)
    rows.push({ key: 'tiktok', label: 'TikTok trong giới hạn', value: `${data.tiktok.length} ngày ghi, ${overDays} ngày vượt`, auto: data.tiktok.length >= 5 && overDays === 0 });
  const toggle = async (key: string, cur: boolean) => {
    await db.tracker.put({ week, overrides: { ...data.override, [key]: !cur } });
  };
  const reset = async (key: string) => {
    const o = { ...data.override };
    delete o[key];
    await db.tracker.put({ week, overrides: o });
  };
  const doneN = rows.filter((r) => data.override[r.key] ?? r.auto).length;
  return (
    <section className="card">
      <div className="row center-v">
        <button className="btn icon ghost" disabled={week <= 1} onClick={() => setWeek(week - 1)}>
          ‹
        </button>
        <div className="grow center">
          <b>Bảng theo dõi tuần {week}</b>
          <div className="small muted">
            {fmtShort(data.from)} – {fmtShort(data.to)} · {doneN}/{rows.length} mục
          </div>
        </div>
        <button className="btn icon ghost" disabled={week >= TOTAL_WEEKS} onClick={() => setWeek(week + 1)}>
          ›
        </button>
      </div>
      <ul className="tracker">
        {rows.map((r) => {
          const manual = r.key in data.override;
          const checked = data.override[r.key] ?? r.auto;
          return (
            <li key={r.key}>
              <label className="grow">
                <input type="checkbox" checked={checked} onChange={() => void toggle(r.key, checked)} /> {r.label}
              </label>
              <span className="small muted">{r.value}</span>
              {manual ? (
                <button className="tag" title="Về chế độ tự đo" onClick={() => void reset(r.key)}>
                  tay ✕
                </button>
              ) : (
                <span className="tag auto">tự đo</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stats() {
  const { calWeek: week, today, settings } = useApp();
  const goal = PACES[settings.pace].minutes * 6;
  const s = useLiveQuery(async () => {
    const sessions = await db.sessions.toArray();
    const cards = await db.cards.toArray();
    const reviews = await db.reviews.toArray();
    const studied = new Set(sessions.filter((x) => x.seconds >= 60 || x.reviewed > 0).map((x) => x.date));
    return {
      byWeek: minutesByWeek(sessions),
      items: new Set(cards.map((c) => c.itemId)).size,
      mature: new Set(cards.filter(isMature).map((c) => c.itemId)).size,
      ret: retention(reviews, keyToUtc(addDays(today, -30))),
      reviews: reviews.length,
      streak: computeStreak(studied, today).streak
    };
  }, [today]);
  if (!s) return null;
  const weeks = Array.from({ length: Math.max(1, Math.min(TOTAL_WEEKS, week)) }, (_, i) => i + 1);
  const max = Math.max(goal, ...weeks.map((w) => s.byWeek.get(w) ?? 0));
  return (
    <section className="card">
      <b>Thống kê</b>
      <div className="grid4">
        <div className="stat">
          <b>{s.items}</b>
          <span className="small muted">mục đã học</span>
        </div>
        <div className="stat">
          <b>{s.mature}</b>
          <span className="small muted">đã thuộc (≥21 ngày)</span>
        </div>
        <div className="stat">
          <b>{s.ret === null ? '—' : `${Math.round(s.ret * 100)}%`}</b>
          <span className="small muted">tỉ lệ nhớ 30 ngày</span>
        </div>
        <div className="stat">
          <b>{s.streak}</b>
          <span className="small muted">chuỗi ngày</span>
        </div>
      </div>
      <div className="small muted">Số phút học mỗi tuần (mục tiêu {goal} phút)</div>
      <div className="bars">
        {weeks.map((w) => {
          const m = Math.round(s.byWeek.get(w) ?? 0);
          return (
            <div key={w} className="bar" title={`Tuần ${w}: ${m} phút`}>
              <div style={{ height: `${(100 * m) / max}%` }} className={m >= goal ? 'full' : ''} />
              <span>{w}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Milestones() {
  const { store, today } = useApp();
  const data = useLiveQuery(async () => ({ cards: await db.cards.toArray(), reviews: await db.reviews.toArray() }), []);
  if (!data) return null;
  return (
    <section className="card">
      <b>Cột mốc</b>
      <div className="small muted">
        Còn {Math.max(0, daysToExam(today))} ngày tới JLPT {nextExam(today).level} ({fmtVi(nextExam(today).date)}). {registrationReminder(today)?.text} Các mốc dưới đây là của lịch luyện thi 60 phút/ngày, chỉ để tham khảo.
      </div>
      <ul className="milestones">
        {MILESTONES.map((m) => {
          const passed = today > m.date;
          const target = store.curriculum.weeks.filter((w) => w.week <= m.week).reduce((n, w) => n + w.targets.vocab, 0);
          const cards = data.cards.filter((c) => c.introducedOn <= m.date);
          const vocab = new Set(cards.filter((c) => c.kind === 'vocab').map((c) => c.itemId)).size;
          const end = keyToUtc(m.date) + 86400000;
          const ret = retention(data.reviews.filter((r) => r.ts < end), end - 30 * 86400000);
          return (
            <li key={m.date} className={passed ? 'passed' : ''}>
              <span className="date">{fmtVi(m.date)}</span>
              <div className="grow">
                <b>{m.title}</b>
                <div className="small muted">
                  Từ vựng: {vocab}/{target} · Kanji: {new Set(cards.filter((c) => c.kind === 'kanji').map((c) => c.itemId)).size} · Ngữ pháp:{' '}
                  {new Set(cards.filter((c) => c.kind === 'grammar').map((c) => c.itemId)).size} · Tỉ lệ nhớ: {ret === null ? '—' : `${Math.round(ret * 100)}%`}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TiktokLog() {
  const { today, settings } = useApp();
  const rows = useLiveQuery(() => db.tiktok.toArray(), []);
  if (!rows) return null;
  const map = new Map(rows.map((r) => [r.date, r.minutes]));
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, -i));
  return (
    <section className="card">
      <div className="row center-v">
        <b className="grow">Nhật ký TikTok (14 ngày)</b>
        <label className="small">
          Bắt đầu chương trình 28 ngày{' '}
          <input type="date" value={settings.tiktokStart ?? ''} onChange={(e) => void updateSettings({ tiktokStart: e.target.value || null })} />
        </label>
      </div>
      <p className="small muted">Web app không đọc được Screen Time nên nhập tay. Tuần 1: chỉ ghi nhận · tuần 2: tối đa 45 phút · tuần 3 trở đi: 30 phút.</p>
      <table className="table small">
        <tbody>
          {days.map((d) => {
            const v = map.get(d);
            const lim = tiktokLimit(settings.tiktokStart, d);
            return (
              <tr key={d}>
                <td>{fmtShort(d)}</td>
                <td>
                  <input
                    className="num-input"
                    type="number"
                    min={0}
                    defaultValue={v ?? ''}
                    placeholder="—"
                    onBlur={(e) => {
                      const n = e.target.value === '' ? null : Math.max(0, Number(e.target.value));
                      void (n === null ? db.tiktok.delete(d) : db.tiktok.put({ date: d, minutes: n }));
                    }}
                  />{' '}
                  phút
                </td>
                <td className={v !== undefined && lim !== null && v > lim ? 'ng' : 'muted'}>{lim === null ? 'ghi nhận' : `≤ ${lim}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
