import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useEffect } from 'react';
import { App, useHash } from './App';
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
  history.replaceState(null, '', location.pathname + (text ? '#/search' : location.hash));
}

startTeam();
// Mục tiếng Trung là một phần riêng: chỉ tải khi mở, và mở nó thì không phải nạp bài tiếng Nhật.
const ZhApp = lazy(() => import('./zh/app'));
const LANG = 'lang';
// mở app lại thì về đúng tiếng đang học
if (/^#?\/?$/.test(location.hash) && localStorage.getItem(LANG) === 'zh') history.replaceState(null, '', location.pathname + '#/zh');

function Root() {
  const path = useHash();
  const zh = path === '/zh' || path.startsWith('/zh/');
  useEffect(() => {
    if (zh) localStorage.setItem(LANG, 'zh');
    else if (path === '/') localStorage.setItem(LANG, 'ja');
  }, [zh, path]);
  return zh ? (
    <Suspense fallback={<div className="splash"><span lang="zh-CN">中文</span></div>}>
      <ZhApp path={path.slice(3) || '/'} />
    </Suspense>
  ) : (
    <App />
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
