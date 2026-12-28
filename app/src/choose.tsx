// Màn hình đầu khi mở app: chọn tiếng muốn học. Vào rồi thì mỗi bên chỉ còn đúng tiếng đó.
import { useState, type ReactNode } from 'react';
import { useTheme } from './App';
import { LandmarkView } from './landmarks';
import { todayKey } from './lib/dates';
import { autoLang, choose, lastLang, type Lang } from './lib/lang';
import { landmarkOf } from './lib/landmarks';
import { useSettings } from './lib/settings';
import { WallScene } from './zh/parts';
import './zh/zh.css';

export default function Choose() {
  const settings = useSettings();
  useTheme(settings);
  const [always, setAlways] = useState(!!autoLang());
  const last = lastLang();
  if (!settings) return null;
  const card = (l: Lang, own: string, name: string, level: string, art: ReactNode) => (
    <button type="button" className={`choose-card ${l === 'zh' ? 'zh' : ''}`} onClick={() => (location.hash = choose(l, always))}>
      <span className="choose-art">{art}</span>
      <span className="choose-text">
        <b lang={l === 'ja' ? 'ja' : 'zh-CN'}>{own}</b>
        <span className="choose-name">{name}</span>
        <span className="small muted">{level}{last === l && ' · học gần nhất'}</span>
      </span>
    </button>
  );
  return (
    <main className="choose">
      <h1>Hôm nay học tiếng gì?</h1>
      <div className="choose-cards">
        {card('ja', '日本語', 'Tiếng Nhật', 'N5 → N1', <span className="scene"><LandmarkView l={landmarkOf(settings.landmark, todayKey())} /></span>)}
        {card('zh', '中文', 'Tiếng Trung', 'HSK 1, từ số 0', <WallScene progress={0.75} done={false} />)}
      </div>
      <label className="choose-always">
        <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} />
        <span>Lần sau vào thẳng tiếng mình chọn<small className="muted">Muốn đổi thì vào Cài đặt.</small></span>
      </label>
    </main>
  );
}
