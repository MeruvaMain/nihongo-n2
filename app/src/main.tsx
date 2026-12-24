import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startAccount } from './lib/account';
import { cloudReady } from './lib/cloud-config';
import { takeMailLink } from './lib/mail-link';
import { sharedText } from './lib/share';
import { QUERY_KEY } from './modules/library';
import './styles.css';

// Chặn phóng to bằng hai ngón (Safari iOS bỏ qua user-scalable=no); chạm đúp đã chặn bằng touch-action trong CSS.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// Mở từ nút Chia sẻ của app khác: đưa chữ vào ô tra cứu rồi dọn địa chỉ
if (!(cloudReady && takeMailLink()) && location.search) {
  const text = sharedText(location.search);
  if (text) sessionStorage.setItem(QUERY_KEY, text);
  history.replaceState(null, '', location.pathname + (text ? '#/search' : location.hash));
}

startAccount();
createRoot(document.getElementById('root')!).render(<App />);
