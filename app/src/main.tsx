import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Chặn phóng to bằng hai ngón (Safari iOS bỏ qua user-scalable=no); chạm đúp đã chặn bằng touch-action trong CSS.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

createRoot(document.getElementById('root')!).render(<App />);
