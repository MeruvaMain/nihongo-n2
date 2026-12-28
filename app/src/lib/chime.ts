// Tiếng báo ngắn mở đầu bài nghe (chuông điện thoại, chuông trường, chuông cửa hàng…), tự tạo bằng Web Audio, không dùng file.
import { whenAwake } from './audio-out';
import type { Place } from './listen-places';

/** [tần số Hz, lúc bắt đầu, độ dài] tính bằng giây. */
type Note = [number, number, number];
const TUNES: Partial<Record<Place, Note[]>> = {
  phone: [[440, 0, 0.45], [480, 0, 0.45], [440, 0.65, 0.45], [480, 0.65, 0.45]],
  school: [[659, 0, 0.45], [523, 0.28, 0.45], [587, 0.56, 0.45], [392, 0.84, 0.6]],
  shop: [[1319, 0, 0.5], [1047, 0.3, 0.7]],
  food: [[1568, 0, 0.5], [2093, 0.12, 0.6]],
  train: [[784, 0, 0.3], [988, 0.18, 0.3], [1175, 0.36, 0.3], [1568, 0.54, 0.6]],
  counter: [[1760, 0, 0.8]],
  talk: [[523, 0, 0.5], [659, 0.25, 0.5], [784, 0.5, 0.5], [1047, 0.75, 0.7]],
  office: [[587, 0, 0.35], [880, 0.16, 0.5]]
};

/** Phát tiếng mở đầu rồi gọi `then` (gọi luôn nếu không có tiếng nào để phát). Trả về hàm hủy. */
export function chime(place: Place, then: () => void): () => void {
  const tune = TUNES[place];
  if (!tune) {
    then();
    return () => {};
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = whenAwake((ctx) => {
    timer = setTimeout(then, ctx ? play(ctx, tune, place) : 0);
  });
  return () => (cancel(), clearTimeout(timer));
}
/** Trả về số mili giây tới khi hết tiếng. */
function play(ctx: AudioContext, tune: Note[], place: Place): number {
  const t0 = ctx.currentTime + 0.03;
  let end = 0;
  for (const [f, at, len] of tune) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = place === 'phone' ? 'sine' : 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(0.09, t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    o.connect(g).connect(ctx.destination);
    o.start(t0 + at);
    o.stop(t0 + at + len + 0.05);
    end = Math.max(end, at + len);
  }
  return end * 1000 + 120;
}
