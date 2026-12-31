import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useEffect } from 'react';
import { App, useHash } from './App';
import { DIRECT, enterLang, lastLang, langOf, startHash } from './lib/lang';
import { sharedText } from './lib/share';
import { startTeam } from './lib/team';
import { QUERY_KEY } from './modules/library';
import './styles.css';

// Chặn phóng to bằng hai ngón (Safari iOS bỏ qua user-scalable=no); chạm đúp đã chặn bằng touch-action trong CSS.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// Mở từ nút Chia sẻ của app khác: đưa chữ vào ô tra cứu rồi dọn địa chỉ
if (location.search) {
  const text = sharedText(location.search);
  if (text) sessionStorage.setItem(QUERY_KEY, text);
  history.replaceState(null, '', location.pathname + (!text ? location.hash : lastLang() === 'zh' ? '#/zh/search' : '#/search'));
}

startTeam();
// Mỗi tiếng là một phần riêng: mở tiếng nào chỉ tải tiếng đó.
const ZhApp = lazy(() => import('./zh/app'));
const Choose = lazy(() => import('./choose'));
const openAt = () => {
  const to = startHash();
  if (to && to !== location.hash) history.replaceState(null, '', location.pathname + to);
};
openAt();
addEventListener('hashchange', () => location.hash === DIRECT.ja && openAt()); // app đang mở sẵn

function Root() {
  const path = useHash();
  const lang = langOf('#' + path);
  useEffect(() => {
    if (lang) enterLang(lang);
    document.title = lang === 'zh' ? 'Tiếng Trung HSK 1' : lang ? 'Nihongo N5 → N1' : 'Học tiếng Nhật, tiếng Trung';
  }, [lang]);
  if (lang === 'ja') return <App />;
  return <Suspense fallback={<div className="splash" />}>{lang ? <ZhApp path={path.slice(3) || '/'} /> : <Choose />}</Suspense>;
}

createRoot(document.getElementById('root')!).render(<Root />);
