// M9: dữ liệu & cài đặt (F-80 … F-82).
import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Page } from '../components';
import { useApp } from '../lib/app-context';
import { downloadBackup, importBackup, resetProgress } from '../lib/backup';
import { checkForUpdate } from '../lib/data-loader';
import { db, zhDb } from '../lib/db';
import { fmtVi } from '../lib/dates';
import { googleCalendarUrl, reminderIcs } from '../lib/reminder';
import { CHOOSE, TEAM, type Lang } from '../lib/lang';
import { LANDMARKS } from '../lib/landmarks';
import { PACES, setPace, updateSettings, type Pace, type Settings } from '../lib/settings';
import { monthsToLearn } from '../lib/stats';
import { myRow, useTeam } from '../lib/team';

/** Nhắc học qua lịch của máy. App không tự gửi thông báo và không bật sẵn. */
export function Reminder({ lang, time, onTime }: { lang: Lang; time: string; onTime: (t: string) => void }) {
  const home = location.origin + location.pathname;
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([reminderIcs(time, home, lang)], { type: 'text/calendar;charset=utf-8' }));
    a.download = lang === 'zh' ? 'nhac-hoc-tieng-trung.ics' : 'nhac-hoc-tieng-nhat.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <section className="card">
      <b>Nhắc học</b>
      <label className="field">
        <span className="grow">Giờ nhắc mỗi ngày</span>
        <input className="num-input time" type="time" value={time} onChange={(e) => e.target.value && onTime(e.target.value)} />
      </label>
      <div className="grid2">
        <a className="btn" href={googleCalendarUrl(time, home, lang)} target="_blank" rel="noreferrer">
          Google Calendar
        </a>
        <button className="btn" onClick={download}>
          Lịch iPhone, Outlook
        </button>
      </div>
      <p className="small muted">Thêm một lời nhắc lặp hằng ngày vào lịch của bạn. Đổi giờ hoặc thôi nhắc thì sửa, xóa ngay trong lịch.</p>
    </section>
  );
}

/** Khung đang mở và tiếng đang học. */
export function AccountLink({ lang }: { lang: Lang }) {
  const team = useTeam();
  const me = myRow(team.rows);
  const online = team.status === 'on' && !!me && !me.gone;
  return (
    <div className="account-links">
    <a className="card account-link" href={me ? `${TEAM[lang]}/${me.slot}` : TEAM[lang]}>
      <span className="grow">
        <b>{me ? me.name : 'Chọn khung của bạn'}</b>
        <span className="small muted">{me ? `Khung ${me.slot}${lang === 'ja' && me.level ? ` · ${me.level}` : ''}${online ? ' · lưu trên Supabase' : ''}` : 'Mỗi người một khung, tiến độ tách riêng'}</span>
      </span>
      <span aria-hidden="true">›</span>
    </a>
    <a className="card account-link" href={CHOOSE}>
      <span className="grow">
        <b>Đang học {lang === 'zh' ? 'tiếng Trung' : 'tiếng Nhật'}</b>
        <span className="small muted">Bấm để chọn tiếng khác. Tiến độ mỗi tiếng giữ riêng.</span>
      </span>
      <span aria-hidden="true">›</span>
    </a>
    </div>
  );
}

export function BackupCard({ lang, lastBackup, online, onMsg, onRestored }: { lang: Lang; lastBackup: string | null; online: boolean; onMsg: (s: string) => void; onRestored?: () => Promise<void> }) {
  const file = useRef<HTMLInputElement>(null);
  const d = lang === 'zh' ? zhDb : db;
  const counts = useLiveQuery(async () => ({ cards: await d.cards.count(), reviews: await d.reviews.count(), sessions: await d.sessions.count() }), [d]);
  return (
    <section className="card">
      <b>Sao lưu tiến độ {lang === 'zh' ? 'tiếng Trung' : 'tiếng Nhật'}</b>
      <div className="small muted">
        {online ? 'Tiến độ đang được lưu trên Supabase' : 'Tiến độ chỉ nằm trên máy này'}: {counts?.cards ?? 0} thẻ, {counts?.reviews ?? 0} lượt ôn, {counts?.sessions ?? 0} ngày học. Lần sao lưu gần nhất:{' '}
        {lastBackup ? fmtVi(lastBackup) : 'chưa có'}. Trên iPhone hãy cài app lên màn hình chính để dữ liệu không bị xóa.
      </div>
      <div className="row wrap">
        <button className="btn primary" onClick={() => void downloadBackup(lang).then(() => onMsg('Đã xuất file sao lưu.'))}>
          Xuất file JSON
        </button>
        <button className="btn" onClick={() => file.current?.click()}>
          Nhập từ file…
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const input = e.target;
            const f = input.files?.[0];
            input.value = ''; // để chọn lại đúng file đó vẫn nhận
            if (!f) return;
            if (!confirm('Nhập file sẽ thay tiến độ hiện tại trên máy này bằng tiến độ trong file. Tiếp tục?')) return;
            try {
              const n = await importBackup(await f.text());
              onMsg(`Đã khôi phục ${n.langs}: ${n.cards} thẻ, ${n.reviews} lượt ôn, ${n.sessions} ngày học.`);
              await onRestored?.();
            } catch (err) {
              onMsg(`Lỗi: ${(err as Error).message}`);
            }
          }}
        />
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { settings, store, calWeek, reload } = useApp();
  const team = useTeam();
  const me = myRow(team.rows);
  const online = team.status === 'on' && !!me && !me.gone;
  const [msg, setMsg] = useState('');
  const set = (patch: Partial<Settings>) => void updateSettings(patch);
  const num = (key: keyof Settings, label: string, min: number, max: number) => (
    <label className="field">
      <span className="grow">{label}</span>
      {/* chỉ lưu khi gõ xong; ép giới hạn lúc đang gõ thì không nhập được số như 100 */}
      <input
        key={settings[key] as number}
        className="num-input"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        defaultValue={settings[key] as number}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const v = e.target.value === '' ? (settings[key] as number) : Math.min(max, Math.max(min, Math.round(Number(e.target.value)) || 0));
          e.target.value = String(v);
          if (v !== settings[key]) set({ [key]: v });
        }}
      />
    </label>
  );
  const check = (key: keyof Settings, label: string, hint?: string) => (
    <label className="field">
      <span className="grow">
        {label}
        {hint && <span className="small muted"> – {hint}</span>}
      </span>
      <input type="checkbox" checked={settings[key] as boolean} onChange={(e) => set({ [key]: e.target.checked })} />
    </label>
  );
  const learned = useLiveQuery(async () => new Set((await db.cards.where('kind').equals('vocab').toArray()).map((c) => c.itemId)), []);
  const left = (levels: string[]) => [...store.vocab.values()].filter((v) => levels.includes(v.jlpt) && !learned?.has(v.id)).length;
  const months = (levels: string[]) => {
    const m = monthsToLearn(left(levels), settings.newVocabPerDay);
    return Number.isFinite(m) ? `${Math.max(1, Math.round(m))} tháng` : '—';
  };
  const drafts = [...store.vocab.values(), ...store.kanji.values(), ...store.grammar.values(), ...store.reading.values(), ...store.questions.values()].filter((x) => !x.reviewed).length;

  return (
    <Page title="Cài đặt" wide>
      <AccountLink lang="ja" />
      <div className="cols">
      <div>
      <section className="card">
        <b>Nhịp học</b>
        <div className="paces">
          {(Object.keys(PACES) as Pace[]).map((p) => (
            <button key={p} className={`btn ${settings.pace === p ? 'primary' : ''}`} aria-pressed={settings.pace === p} onClick={() => void setPace(p)}>
              {PACES[p].label}
              <small>{PACES[p].minutes} phút</small>
            </button>
          ))}
        </div>
        <p className="small muted">
          {PACES[settings.pace].label}: {PACES[settings.pace].hint}. Với {settings.newVocabPerDay} từ mới/ngày, gặp hết từ N3 sau khoảng {months(['N4', 'N3'])}, hết N2 sau{' '}
          {months(['N4', 'N3', 'N2'])}, hết N1 sau {months(['N4', 'N3', 'N2', 'N1'])}. Từ bấm “Đã biết” không tính, nên thực tế sẽ nhanh hơn.
        </p>
      </section>
      <section className="card">
        <b>Chỉnh chi tiết</b>
        {num('newVocabPerDay', 'Từ mới mỗi ngày', 0, 50)}
        {num('newKanjiPerDay', 'Kanji mới mỗi ngày', 0, 20)}
        {num('newGrammarPerDay', 'Mẫu ngữ pháp mới mỗi ngày', 0, 10)}
        {num('maxReviewsPerDay', 'Trần thẻ ôn mỗi ngày', 20, 500)}
        {check('simpleGrades', 'Chấm thẻ bằng 2 nút', 'tắt để dùng 4 nút Quên/Khó/Được/Dễ')}
        {check('cardRecall', 'Thẻ nhớ lại (nghĩa → chữ)')}
        {check('cardCompound', 'Thẻ đọc Kanji trong từ ghép')}
        {check('cardListen', 'Thẻ nghe (âm thanh → từ)', 'cần giọng tiếng Nhật')}
      </section>
      <Reminder lang="ja" time={settings.reminderTime} onTime={(reminderTime) => set({ reminderTime })} />
      </div>
      <div>
      <section className="card">
        <b>Hiển thị</b>
        {check('furigana', 'Hiện furigana')}
        {check('pictures', 'Hình minh họa', 'cho từ, Kanji, ngữ pháp, bài nghe')}
        {settings.pictures && (
          <a className="field" href="#/places">
            <span className="grow">Khung cảnh Nhật</span>
            <span className="small">{LANDMARKS.find((l) => l.id === settings.landmark)?.vi ?? 'Mỗi ngày một nơi'} ›</span>
          </a>
        )}
        {check('motion', 'Hoạt ảnh', 'tắt thì hình đứng yên')}
        {check('sounds', 'Tiếng mở đầu bài nghe', 'chuông điện thoại, chuông trường…')}
        <label className="field">
          <span className="grow">Giao diện</span>
          <select value={settings.theme} onChange={(e) => set({ theme: e.target.value as Settings['theme'] })}>
            <option value="auto">Theo hệ thống</option>
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
          </select>
        </label>
        <label className="field">
          <span className="grow">Tốc độ giọng đọc</span>
          <select value={settings.ttsRate} onChange={(e) => set({ ttsRate: Number(e.target.value) })}>
            <option value={0.8}>0.8x</option>
            <option value={1}>1x</option>
          </select>
        </label>
      </section>
      <section className="card">
        <b>Dữ liệu học</b>
        <div className="small muted">
          Phiên bản dữ liệu {store.version} · cấp: {store.levels.join(', ').toUpperCase()} · {store.vocab.size} từ, {store.kanji.size} Kanji, {store.grammar.size} ngữ pháp, {store.reading.size} bài đọc,{' '}
          {store.questions.size} câu hỏi
        </div>
        {drafts > 0 && check('includeDraft', `Học cả ${drafts} mục nháp chưa duyệt`)}
        <button
          className="btn"
          onClick={async () => {
            setMsg('Đang kiểm tra…');
            try {
              const v = await checkForUpdate(calWeek);
              if (v) await reload();
              setMsg(v ? `Đã cập nhật dữ liệu ${v}. Tiến độ ôn được giữ nguyên.` : 'Dữ liệu đã là bản mới nhất.');
            } catch (e) {
              setMsg(`Không kiểm tra được: ${(e as Error).message}`);
            }
          }}
        >
          Kiểm tra dữ liệu mới
        </button>
      </section>
      <BackupCard lang="ja" lastBackup={settings.lastBackup} online={online} onMsg={setMsg} onRestored={reload} />
      {msg && <div className="banner info">{msg}</div>}
      <section className="card">
        <b>Vùng nguy hiểm</b>
        <button
          className="btn danger"
          onClick={async () => {
            if (confirm(`Xóa toàn bộ tiến độ tiếng Nhật (thẻ, lịch sử, nhật ký)${me ? ` của ${me.name}` : ''} trên máy này${online ? ' và trên Supabase' : ''}? Không thể hoàn tác nếu chưa sao lưu.`)) {
              await resetProgress('ja');
              setMsg('Đã xóa tiến độ.');
            }
          }}
        >
          Xóa tiến độ
        </button>
      </section>
      </div>
      </div>
      <p className="small muted center">
        Nihongo N3 → N1 · Dữ liệu: JMdict, KANJIDIC2 (CC BY-SA 4.0), KanjiVG (CC BY-SA 3.0), Tatoeba (CC BY 2.0 FR), Unihan. Không dùng công cụ phân tích.
      </p>
    </Page>
  );
}
