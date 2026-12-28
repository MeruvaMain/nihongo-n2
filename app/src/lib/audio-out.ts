// Giữ đường ra loa luôn thức. Loa điện thoại, tai nghe Bluetooth và laptop tự ngủ khi im lặng, lúc có tiếng lại thì to dần lên,
// nên âm đầu của từ nghe rất nhỏ. Ở đây phát một tín hiệu 30 Hz cực khẽ (tai không nghe thấy) và chờ loa lên đủ rồi mới đọc.

/** Loa bắt đầu chạy rồi còn cần chừng này mili giây để lên đủ âm lượng. */
export const WARM = 450;
/** Chờ lâu nhất. Quá thì đọc luôn, thà nhỏ còn hơn im. */
export const LIMIT = 1200;
/** Không nghe, không chạm trong chừng này thì cho loa ngủ lại, đỡ tốn pin. */
export const IDLE = 60_000;

let ctx: AudioContext | null = null;
let since: number | null = null; // lúc loa bắt đầu chạy; null: đang ngủ
let watching = false;
let idle: ReturnType<typeof setTimeout> | undefined;

const talking = () => typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending);
function sleep() {
  clearTimeout(idle);
  if (talking()) return stay();
  void ctx?.suspend().catch(() => {});
}
function stay() {
  clearTimeout(idle);
  idle = setTimeout(sleep, IDLE);
}
function track() {
  const on = ctx?.state === 'running';
  if (!on) since = null;
  else since ??= performance.now();
}

function open(): AudioContext {
  const c = new AudioContext();
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = 30;
  g.gain.value = 0.002;
  o.connect(g).connect(c.destination);
  o.start();
  c.onstatechange = track;
  if (watching) return c;
  watching = true;
  // từ lần nghe đầu tiên: chạm vào đâu trong app cũng giữ loa thức, nên bấm nghe là có tiếng ngay
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => void wake(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && sleep());
  return c;
}

/** Đánh thức loa; null nếu máy hoặc trình duyệt chưa cho phát. */
function wake(): AudioContext | null {
  // trình duyệt chỉ cho phát tiếng sau khi người dùng đã chạm vào trang
  if (typeof AudioContext === 'undefined' || navigator.userActivation?.hasBeenActive === false) return null;
  try {
    ctx ??= open();
    // đang ngủ, hoặc bị ngắt vì cuộc gọi hay app khác
    if (ctx.state !== 'running') void ctx.resume().then(track, () => {});
    track();
    stay();
    return ctx;
  } catch {
    return null;
  }
}

function drop(c: AudioContext) {
  if (ctx === c) ctx = null;
  void c.close().catch(() => {});
}

/** Gọi `run` khi loa đã thức hẳn (đang thức sẵn thì gọi ngay), kèm bộ phát nếu dùng được. Trả về hàm hủy. */
export function whenAwake(run: (out: AudioContext | null) => void): () => void {
  const out = wake();
  const asked = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    const now = performance.now();
    if (!out || (since !== null && now >= since + WARM)) run(out);
    else if (now >= asked + LIMIT) {
      if (since === null) drop(out); // không chịu chạy: lần sau dựng cái mới
      run(since === null ? null : out);
    }
    else timer = setTimeout(check, since === null ? 25 : Math.min(since + WARM, asked + LIMIT) - now);
  };
  check();
  return () => clearTimeout(timer);
}
