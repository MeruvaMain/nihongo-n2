// Chọn khung cảnh nổi tiếng ở Nhật làm chủ đề: đổi cảnh trang Hôm nay và tông màu của app.
import { Page } from '../components';
import { Scene, SceneThumb } from '../scene';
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
          <Scene id={cur.id} />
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
          {[true, false].map((street) => (
            <section key={String(street)}>
              <h2>{street ? 'Con đường' : 'Danh thắng'}</h2>
              <div className="place-grid">
                {LANDMARKS.filter((l) => !!l.street === street).map((l) => (
                  <button key={l.id} className={l.id === cur.id ? 'on' : ''} aria-pressed={!daily && l.id === cur.id} onClick={() => void updateSettings({ landmark: l.id })}>
                    <SceneThumb id={l.id} />
                    <span>{l.vi}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <p className="small muted">Cảnh nằm phía sau trang Hôm nay, sáng dần theo phần đã học và thêm một cánh hoa sau mỗi ngày học. Giao diện tối thì cảnh chuyển sang đêm.</p>
        </div>
      </div>
    </Page>
  );
}
