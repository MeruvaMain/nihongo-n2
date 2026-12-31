// Bảng nhóm: 11 khung, ai đang ở trình độ nào (N5 → N1) và chuyên cần 7 ngày qua. Mỗi khung là một bộ tiến độ riêng.
import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Page } from '../components';
import { downloadBackup } from '../lib/backup';
import { todayKey } from '../lib/dates';
import { db, zhDb } from '../lib/db';
import { HOME, TEAM, type Lang } from '../lib/lang';
import { knownHere, memberId } from '../lib/member';
import { setStartLevel } from '../lib/settings';
import { isStudied } from '../lib/stats';
import { claim, editMine, errorText, leaveMine, mySummary, myRow, openSlot, sync, useLink, useTeam } from '../lib/team';
import { lastWeek, LEVELS, SLOTS, warmth, type Level, type MemberRow } from '../lib/team-logic';

/** Đã thấy bảng một lần: không tự mở lại nữa. */
export const TEAM_SEEN = 'team-seen';
const seen = () => localStorage.setItem(TEAM_SEEN, '1');

/** Bảng, với số liệu của mình tính ngay từ máy này. */
function useBoard() {
  const team = useTeam();
  const mine = useLiveQuery(mySummary, []);
  return { ...team, rows: team.rows.map((r) => (r.id === memberId && mine ? { ...r, ...mine } : r)) };
}

/** Chặng N5 → N1, chấm lớn là chỗ đang đứng. */
function Track({ level }: { level?: Level | null }) {
  const at = level ? LEVELS.indexOf(level) : -1;
  return (
    <span className="track" aria-hidden="true">
      {LEVELS.map((l, i) => (
        <i key={l} className={i === at ? 'at' : i < at ? 'past' : ''}>
          <small>{l}</small>
        </i>
      ))}
    </span>
  );
}

/** Mỗi tiếng một bảng: tiếng Nhật theo N5–N1, tiếng Trung theo số bài HSK đã xong (`total`: tổng số bài). */
interface Board { lang?: Lang; total?: number }
const daysOf = (r: MemberRow, lang: Lang) => (lang === 'zh' ? (r.zh?.days ?? []) : r.days);
const started = (r: MemberRow, lang: Lang) => (lang === 'zh' ? !!r.zh && r.zh.learned + r.zh.days.length > 0 : !!r.level);

function Where({ r, lang, total }: { r: MemberRow; lang: Lang; total: number }) {
  if (!started(r, lang)) return <span className="small muted slot-none">{lang === 'zh' ? 'Chưa học' : 'Chưa chọn trình độ'}</span>;
  if (lang === 'ja')
    return (
      <>
        <b className="slot-level">{r.level}</b>
        <Track level={r.level} />
      </>
    );
  return (
    <>
      <b className="slot-level">
        {r.zh!.lessons}
        <small>/{total} bài</small>
      </b>
      <div className="progress-line"><div style={{ width: `${(100 * r.zh!.lessons) / total}%` }} /></div>
      <span className="small muted">{r.zh!.learned} từ</span>
    </>
  );
}

export function TeamPage({ lang = 'ja', total = 0 }: Board) {
  const today = todayKey();
  const team = useBoard();
  useEffect(seen, []);
  const live = team.rows.filter((r) => !r.gone);
  const me = myRow(team.rows);
  const steady = live.filter((r) => started(r, lang));
  const old = team.status === 'on' && lang === 'zh' && live.some((r) => r.id !== memberId && !r.zh);
  const slots = Array.from({ length: SLOTS }, (_, i) => live.find((r) => r.slot === i + 1) ?? i + 1);
  return (
    <Page title={lang === 'zh' ? 'Nhóm tiếng Trung' : 'Nhóm tiếng Nhật'} wide>
      {me?.gone && <div className="banner warn">Khung của bạn đã được để trống ở máy khác. Tiến độ trên máy này vẫn còn: chọn một khung trống để học tiếp.</div>}
      {team.status === 'link' && <LinkBox />}
      {team.error && <div className="banner warn">{team.error}</div>}
      {old && <div className="banner info">Chưa xem được phần tiếng Trung của người khác: database của nhóm cần chạy lại file schema.sql một lần.</div>}
      {!me && (
        <p className="team-hint">
          Chọn khung của bạn để bắt đầu. <a href={HOME[lang]}>Để sau</a>
        </p>
      )}
      <div className="team">
        <section>
          <h2>{lang === 'zh' ? 'HSK 1' : 'Trình độ'}</h2>
          <ul className="slots">
            {slots.map((r) =>
              typeof r === 'number' ? (
                <li key={r}>
                  <a className="slot free" href={`${TEAM[lang]}/${r}`}>
                    <span className="slot-name">Khung {r}</span>
                    <span className="slot-plus" aria-hidden="true">＋</span>
                    <span className="small">Còn trống</span>
                  </a>
                </li>
              ) : (
                <li key={r.slot}>
                  <a className={`slot ${r.id === memberId ? 'mine' : ''}`} href={`${TEAM[lang]}/${r.slot}`} aria-label={`${r.name}, ${!started(r, lang) ? 'chưa học' : lang === 'zh' ? `đã xong ${r.zh!.lessons} bài` : `đang ở ${r.level}`}`}>
                    <Name r={r} />
                    <Where r={r} lang={lang} total={total} />
                  </a>
                </li>
              )
            )}
          </ul>
        </section>
        {steady.length > 0 && (
          <section>
            <h2>
              Chuyên cần <small>7 ngày qua</small>
            </h2>
            <ul className="steady">
              {steady.map((r) => {
                const week = lastWeek(daysOf(r, lang), today);
                const n = week.filter(Boolean).length;
                return (
                  <li key={r.id} className={`warm${warmth(daysOf(r, lang), today)}`} aria-label={`${r.name}: học ${n} trên 7 ngày`}>
                    <Name r={r} />
                    <span className="week-dots" aria-hidden="true">
                      {week.map((on, i) => (
                        <i key={i} className={on ? 'on' : ''} />
                      ))}
                    </span>
                    <span className="small steady-n">{n} ngày</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
      <p className="small muted">
        {team.status === 'on'
          ? lang === 'zh' ? 'Cả nhóm thấy tên, số bài đã xong và ngày học của nhau. Bài làm và lỗi sai nằm riêng trong khung của từng người.' : 'Cả nhóm thấy tên, trình độ và ngày học của nhau. Bài làm và lỗi sai nằm riêng trong khung của từng người.'
          : 'Các khung này đang nằm trên máy này. Mỗi khung giữ tiến độ riêng, không lẫn vào nhau.'}
      </p>
    </Page>
  );
}

function Name({ r }: { r: MemberRow }) {
  return (
    <span className="slot-name">
      {r.name}
      {r.id === memberId && <small> · bạn</small>}
    </span>
  );
}

/** Máy chưa mở link nhóm. App cài trên màn hình iPhone không dùng chung dữ liệu với Safari nên cần ô dán này. */
function LinkBox() {
  const [text, setText] = useState('');
  const { busy, error, run } = useRun();
  return (
    <form
      className="card link-box"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void run(async () => {
          if (!(await useLink(text))) throw new Error('team-code');
        });
      }}
    >
      <label className="input">
        <span>Link nhóm</span>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Dán link người quản lý gửi" autoComplete="off" autoCapitalize="none" spellCheck={false} />
        <small className="muted">Chỉ cần làm một lần trên mỗi máy để thấy cả nhóm.</small>
      </label>
      {error && <p className="ng">{error}</p>}
      <button className="btn primary" disabled={busy || !text.trim()}>
        {busy ? 'Đang nối…' : 'Nối với nhóm'}
      </button>
    </form>
  );
}

function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (f: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await f();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

/** Tiến độ có sẵn trên máy mà chưa thuộc khung nào. */
function useLoose() {
  return (
    useLiveQuery(async () => {
      if (memberId) return 0;
      const days = new Set([...(await db.sessions.toArray()), ...(await zhDb.sessions.toArray())].filter(isStudied).map((s) => s.date));
      return Math.max(days.size, (await db.cards.count()) + (await zhDb.cards.count()) ? 1 : 0);
    }, []) ?? 0
  );
}

export function SlotPage({ slot, lang = 'ja', total = 0 }: Board & { slot: number }) {
  const team = useBoard();
  const row = team.rows.find((r) => r.slot === slot && !r.gone);
  const loose = useLoose();
  return (
    <Page title={row ? row.name : `Khung ${slot}`} back={TEAM[lang]}>
      <section className="card slot-card">{!row ? <Claim slot={slot} loose={loose} lang={lang} /> : row.id === memberId ? <Mine key={row.id} r={row} lang={lang} total={total} /> : <Other r={row} loose={loose} lang={lang} total={total} />}</section>
    </Page>
  );
}

/** Mục tiếng Trung không hỏi trình độ N5–N1 (không truyền onLevel). */
function Fields({ name, level, onName, onLevel }: { name: string; level?: Level | null; onName: (s: string) => void; onLevel?: (l: Level) => void }) {
  return (
    <>
      <label className="input">
        <span>Tên của bạn</span>
        <input value={name} onChange={(e) => onName(e.target.value)} maxLength={40} autoComplete="off" required />
      </label>
      {onLevel && <div className="input" role="radiogroup" aria-label="Đang ở trình độ">
        <span>Đang ở trình độ</span>
        <div className="levels">
          {LEVELS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={level === l} className={`btn ${level === l ? 'primary' : ''}`} onClick={() => onLevel(l)}>
              {l}
            </button>
          ))}
        </div>
      </div>}
    </>
  );
}

function Adopt({ loose, on, set }: { loose: number; on: boolean; set: (b: boolean) => void }) {
  if (!loose) return null;
  return (
    <label className="agree">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span>Tiến độ đang có trên máy này ({loose} ngày học) là của mình, đưa vào khung này.</span>
    </label>
  );
}

function Claim({ slot, loose, lang }: { slot: number; loose: number; lang: Lang }) {
  const team = useTeam();
  const back = myRow(team.rows)?.gone ? myRow(team.rows) : undefined;
  const [name, setName] = useState(back?.name ?? '');
  const [level, setLevel] = useState<Level | null>(back?.level ?? null);
  const ready = !!name.trim() && (lang === 'zh' || !!level);
  const [adopt, setAdopt] = useState(true);
  const { busy, error, run } = useRun();
  if (team.status === 'link') return <p>Máy này chưa nối với nhóm. <a href={TEAM[lang]}>Dán link nhóm</a> trước rồi chọn khung.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        // khung mới toanh thì bắt đầu ở cấp vừa chọn; đã có tiến độ thì giữ cấp đang học
        const fresh = lang === 'ja' && !back && !(adopt && loose > 0);
        void run(async () => {
          setStartLevel(fresh ? level : null);
          try {
            await claim(slot, name, level, adopt && loose > 0);
          } catch (e) {
            setStartLevel(null);
            throw e;
          }
        });
      }}
    >
      <Fields name={name} level={level} onName={setName} onLevel={lang === 'ja' ? setLevel : undefined} />
      <Adopt loose={loose} on={adopt} set={setAdopt} />
      {error && <p className="ng">{error}</p>}
      <button className="btn primary block" disabled={busy || !ready}>
        {busy ? 'Đang mở khung…' : 'Nhận khung này'}
      </button>
    </form>
  );
}

function Other({ r, loose, lang, total }: { r: MemberRow; loose: number; lang: Lang; total: number }) {
  const [adopt, setAdopt] = useState(false);
  const { busy, error, run } = useRun();
  return (
    <>
      <div className="slot-open">
        <Where r={r} lang={lang} total={total} />
      </div>
      <p>
        Đây là khung của <b>{r.name}</b>. Chỉ mở nếu bạn là {r.name}: bài học và lịch ôn sẽ chuyển sang khung này.
      </p>
      {!knownHere(r.id) && <Adopt loose={loose} on={adopt} set={setAdopt} />}
      {error && <p className="ng">{error}</p>}
      <button className="btn primary block" disabled={busy} onClick={() => void run(() => openSlot(r.id, adopt && loose > 0))}>
        {busy ? 'Đang mở…' : `Mình là ${r.name}`}
      </button>
      <a className="btn" href={TEAM[lang]}>
        Không phải mình
      </a>
    </>
  );
}

function Mine({ r, lang, total }: { r: MemberRow; lang: Lang; total: number }) {
  const team = useTeam();
  const [name, setName] = useState(r.name);
  const [ask, setAsk] = useState(false);
  const { busy, error, run } = useRun();
  const where = team.status === 'on' ? 'trên máy này và trên Supabase' : 'trên máy này';
  const saveName = () => (name.trim() ? name.trim() !== r.name && void run(() => editMine({ name: name.trim(), level: r.level })) : setName(r.name));
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
        onBlur={(e) => e.target instanceof HTMLInputElement && saveName()}
      >
        <Fields name={name} level={r.level} onName={setName} onLevel={lang === 'ja' ? (level) => void run(() => editMine({ name: r.name, level })) : undefined} />
      </form>
      <p className="small muted">
        {lang === 'zh' ? `Đã học ${r.zh?.learned ?? 0} từ, xong ${r.zh?.lessons ?? 0}/${total} bài.` : `${r.learned} mục đã học.`}{' '}
        {team.status === 'on' ? (team.syncing ? 'Đang lưu lên Supabase…' : team.syncedAt ? `Đã lưu lên Supabase lúc ${new Date(team.syncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.` : 'Chưa lưu lần nào trong hôm nay.') : 'Tiến độ đang nằm trên máy này.'}
      </p>
      {(error || team.error) && <p className="ng">{error || team.error}</p>}
      <a className="btn primary" href={HOME[lang]}>
        Vào học
      </a>
      {team.status === 'on' && (
        <button className="btn block" disabled={team.syncing} onClick={() => void sync()}>
          Lưu ngay
        </button>
      )}
      {!ask ? (
        <button className="btn ghost block muted" onClick={() => setAsk(true)}>
          Để trống khung này…
        </button>
      ) : (
        <div className="banner warn">
          Xóa {r.name} và toàn bộ tiến độ cả tiếng Nhật lẫn tiếng Trung {where}, nhường khung cho người khác. Không khôi phục được nếu chưa có file sao lưu.
          <div className="row wrap">
            <button className="btn small" onClick={() => void downloadBackup()}>
              Tải file sao lưu
            </button>
            <button className="btn small danger" disabled={busy} onClick={() => void run(leaveMine)}>
              Xóa và để trống
            </button>
            <button className="btn small" onClick={() => setAsk(false)}>
              Thôi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
