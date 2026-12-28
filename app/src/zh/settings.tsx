// Cài đặt của mục tiếng Trung. Lưu trong database tiếng Trung, không ảnh hưởng tới mục tiếng Nhật.
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Page } from '../components';
import { resetProgress } from '../lib/backup';
import { updateSettings, type Pace, type Settings } from '../lib/settings';
import { myRow, useTeam } from '../lib/team';
import { AccountLink, BackupCard, Reminder } from '../modules/settings';
import type { ZhCtx } from './app';
import { VoiceNote } from './parts';
import { zhDb } from './store';

const ZH_PACES: Record<Pace, { label: string; words: number; reviews: number }> = {
  light: { label: 'Nhẹ', words: 5, reviews: 50 },
  normal: { label: 'Vừa', words: 10, reviews: 100 },
  full: { label: 'Nhanh', words: 15, reviews: 150 }
};

export function ZhSettingsPage({ settings, course }: ZhCtx) {
  const team = useTeam();
  const me = myRow(team.rows);
  const online = team.status === 'on' && !!me && !me.gone;
  const [msg, setMsg] = useState('');
  const set = (patch: Partial<Settings>) => void updateSettings(patch, zhDb);
  const have = useLiveQuery(() => zhDb.cards.count(), []) ?? 0;
  const days = Math.ceil((course.words.length - have) / Math.max(1, settings.newVocabPerDay));
  const check = (key: 'pictures' | 'motion', label: string, hint: string) => (
    <label className="field">
      <span className="grow">{label}<span className="small muted"> – {hint}</span></span>
      <input type="checkbox" checked={settings[key]} onChange={(e) => set({ [key]: e.target.checked })} />
    </label>
  );
  return (
    <Page title="Cài đặt" wide>
      <AccountLink lang="zh" />
      <VoiceNote />
      <div className="cols">
        <div>
          <section className="card">
            <b>Nhịp học</b>
            <div className="paces">
              {(Object.keys(ZH_PACES) as Pace[]).map((p) => (
                <button key={p} className={`btn ${settings.newVocabPerDay === ZH_PACES[p].words ? 'primary' : ''}`} aria-pressed={settings.newVocabPerDay === ZH_PACES[p].words} onClick={() => set({ pace: p, newVocabPerDay: ZH_PACES[p].words, maxReviewsPerDay: ZH_PACES[p].reviews })}>
                  {ZH_PACES[p].label}
                  <small>{ZH_PACES[p].words} từ mới</small>
                </button>
              ))}
            </div>
            <p className="small muted">{days > 0 ? `Với nhịp này còn khoảng ${days} ngày học là hết từ HSK 1.` : 'Bạn đã gặp hết từ HSK 1.'}</p>
          </section>
          <Reminder lang="zh" time={settings.reminderTime} onTime={(reminderTime) => set({ reminderTime })} />
        </div>
        <div>
          <section className="card">
            <b>Hiển thị</b>
            {check('pictures', 'Hình minh họa', 'cho từ và trang Hôm nay')}
            {check('motion', 'Hoạt ảnh', 'tắt thì hình đứng yên')}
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
          <BackupCard lang="zh" lastBackup={settings.lastBackup} online={online} onMsg={setMsg} />
          {msg && <div className="banner info">{msg}</div>}
          <section className="card">
            <b>Vùng nguy hiểm</b>
            <p className="small muted">Chỉ xóa phần tiếng Trung.</p>
            <button className="btn danger" onClick={() => confirm(`Xóa toàn bộ tiến độ tiếng Trung${me ? ` của ${me.name}` : ''} trên máy này${online ? ' và trên Supabase' : ''}? Không thể hoàn tác nếu chưa sao lưu.`) && void resetProgress('zh').then(() => setMsg('Đã xóa tiến độ tiếng Trung.'))}>
              Xóa tiến độ
            </button>
          </section>
        </div>
      </div>
      <p className="small muted center">
        Bài HSK 1 tự soạn · Từ điển: CC-CEDICT (CC BY-SA 4.0) · Nét chữ: <a href="./data/zh/ARPHICPL.TXT">Make Me a Hanzi (Arphic Public License)</a>. Không dùng công cụ phân tích.
      </p>
    </Page>
  );
}
