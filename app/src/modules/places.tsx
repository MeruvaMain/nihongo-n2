// Chọn khung cảnh nổi tiếng ở Nhật làm chủ đề: đổi cảnh trang Hôm nay và tông màu của app.
import { Page } from '../components';
import { LandmarkView } from '../landmarks';
import { useApp } from '../lib/app-context';
import { landmarkOf, LANDMARKS } from '../lib/landmarks';
import { updateSettings } from '../lib/settings';
import { Ja, plain } from '../lib/text';
import { speak } from '../lib/tts';

export function PlacesPage() {
  const { settings, today } = useApp();
  const cur = landmarkOf(settings.landmark, today);
  const daily = !LANDMARKS.some((l) => l.id === settings.landmark);
  return (
    <Page title="Khung cảnh" back="" wide>
      <div className="places">
        <section className="card place-now">
          <LandmarkView l={cur} />
          <h2>
            <Ja text={cur.ja} furigana={settings.furigana} />
          </h2>
          <div className="muted small">
            {cur.vi} · {cur.where}
          </div>
          <div className="row place-say">
            <div className="grow">
              <Ja text={cur.say} furigana={settings.furigana} />
              <div className="small muted">{cur.sayVi}</div>
            </div>
            <button className="btn icon ghost" aria-label="Nghe câu này" onClick={() => speak(plain(cur.say), settings.ttsRate)}>
              🔊
            </button>
          </div>
        </section>
        <div>
          <label className="card field place-daily">
            <span className="grow">
              Mỗi ngày một nơi<span className="small muted"> – tự đổi cảnh và màu</span>
            </span>
            <input type="checkbox" checked={daily} onChange={(e) => void updateSettings({ landmark: e.target.checked ? 'daily' : cur.id })} />
          </label>
          <div className="place-grid">
            {LANDMARKS.map((l) => (
              <button key={l.id} className={l.id === cur.id ? 'on' : ''} aria-pressed={!daily && l.id === cur.id} onClick={() => void updateSettings({ landmark: l.id })}>
                <LandmarkView l={l} />
                <span>{l.vi}</span>
              </button>
            ))}
          </div>
          <p className="small muted">Ở trang Hôm nay, mặt trời lên theo phần đã học, cây nở thêm một cụm hoa sau mỗi ngày học (nghỉ cũng không rụng), xong bài thì Daruma có đủ hai mắt.</p>
        </div>
      </div>
    </Page>
  );
}
