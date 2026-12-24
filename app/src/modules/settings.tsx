// M9: dữ liệu & cài đặt (F-80 … F-82).
import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Page } from '../components';
import { useAccount } from '../lib/account';
import { useApp } from '../lib/app-context';
import { downloadBackup, importBackup, resetProgress } from '../lib/backup';
import { checkForUpdate } from '../lib/data-loader';
import { db } from '../lib/db';
import { fmtVi } from '../lib/dates';
import { googleCalendarUrl, reminderIcs } from '../lib/reminder';
import { LANDMARKS } from '../lib/landmarks';
import { PACES, setPace, updateSettings, type Pace, type Settings } from '../lib/settings';
import { monthsToLearn } from '../lib/stats';

/** Nhắc học qua lịch của máy. App không tự gửi thông báo và không bật sẵn. */
function Reminder() {
  const { settings } = useApp();
  const home = location.origin + location.pathname;
  const time = settings.reminderTime;
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([reminderIcs(time, home)], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'nhac-hoc-tieng-nhat.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <section className="card">
      <b>Nhắc học</b>
      <label className="field">
        <span className="grow">Giờ nhắc mỗi ngày</span>
        <input className="num-input time" type="time" value={time} onChange={(e) => e.target.value && void updateSettings({ reminderTime: e.target.value })} />
      </label>
      <div className="grid2">
        <a className="btn" href={googleCalendarUrl(time, home)} target="_blank" rel="noreferrer">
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

export function SettingsPage() {
  const { settings, store, calWeek, reload } = useApp();
  const account = useAccount();
  const signedIn = account.status === 'in';
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const counts = useLiveQuery(async () => ({ cards: await db.cards.count(), reviews: await db.reviews.count(), sessions: await db.sessions.count() }), []);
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
      {account.status !== 'off' && (
        <a className="card account-link" href="#/account">
          <span className="grow">
            <b>{account.status === 'out' || account.status === 'loading' ? 'Đăng nhập' : account.name || 'Tài khoản'}</b>
            <span className="small muted mail">
              {signedIn ? account.email : account.status === 'unverified' ? 'Còn một bước: xác nhận email' : account.status === 'out' ? 'Giữ tiến độ khi đổi máy hoặc mất máy' : account.email}
            </span>
          </span>
          <span aria-hidden="true">›</span>
        </a>
      )}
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
      <Reminder />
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
      <section className="card">
        <b>Sao lưu tiến độ</b>
        <div className="small muted">
          {signedIn ? 'Tiến độ đang được lưu vào tài khoản' : 'Tiến độ chỉ nằm trên máy này'}: {counts?.cards ?? 0} thẻ, {counts?.reviews ?? 0} lượt ôn, {counts?.sessions ?? 0} ngày học. Lần sao lưu gần nhất:{' '}
          {settings.lastBackup ? fmtVi(settings.lastBackup) : 'chưa có'}. Trên iPhone hãy cài app lên màn hình chính để dữ liệu không bị xóa.
        </div>
        <div className="row wrap">
          <button className="btn primary" onClick={() => void downloadBackup().then(() => setMsg('Đã xuất file sao lưu.'))}>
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
              if (!confirm('Nhập file sẽ thay toàn bộ tiến độ hiện tại trên máy này. Tiếp tục?')) return;
              try {
                const n = await importBackup(await f.text());
                setMsg(`Đã khôi phục: ${n.cards} thẻ, ${n.reviews} lượt ôn, ${n.sessions} ngày học.`);
                await reload();
              } catch (err) {
                setMsg(`Lỗi: ${(err as Error).message}`);
              }
            }}
          />
        </div>
      </section>
      {msg && <div className="banner info">{msg}</div>}
      <section className="card">
        <b>Vùng nguy hiểm</b>
        <button
          className="btn danger"
          onClick={async () => {
            if (confirm(`Xóa toàn bộ tiến độ học (thẻ, lịch sử, nhật ký) trên máy này${signedIn ? ' và trong tài khoản' : ''}? Không thể hoàn tác nếu chưa sao lưu.`)) {
              await resetProgress();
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
        Nihongo N3 → N1 · Dữ liệu: JMdict, KANJIDIC2 (CC BY-SA 4.0), KanjiVG (CC BY-SA 3.0), Tatoeba (CC BY 2.0 FR), Unihan. Không dùng công cụ phân tích. <a href="#/privacy">Quyền riêng tư</a>
      </p>
    </Page>
  );
}
