// F-40: giọng đọc máy bằng Web Speech API tiếng Nhật.
import { whenAwake } from './audio-out';
import { plain } from './text';

let voices: SpeechSynthesisVoice[] = [];
function refresh() {
  if (typeof speechSynthesis === 'undefined') return;
  voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ja'));
}
if (typeof speechSynthesis !== 'undefined') {
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

export const ttsSupported = () => typeof speechSynthesis !== 'undefined';
export const hasJapaneseVoice = () => (refresh(), voices.length > 0);

const FEMALE = /google|kyoko|nanami|haruka|ayumi|sayaka|mizuki/i;
const MALE = /ichiro|keita|otoya|daichi|naoki|male/i;
const FEMALE_LABEL = /女|母|妻|姉|妹|娘|店員B/;

/** Tách "男：…" thành người nói và lời; dòng không ghi người nói thì who rỗng. */
export function parseLine(line: string): { who: string; text: string; male: boolean } {
  const m = line.match(/^([^：:「」\s]{1,6})[：:]\s*(.+)$/);
  const who = m ? m[1] : '';
  return { who, text: m ? m[2] : line, male: who !== '' && !FEMALE_LABEL.test(who) };
}

// Báo ai đang nói để hình nhân vật cử động: tên người nói ('' khi đọc câu thường, null khi im lặng) và số thứ tự lượt lời.
type Listener = (who: string | null, line: number) => void;
const listeners = new Set<Listener>();
const emit = (who: string | null, line = -1) => listeners.forEach((f) => f(who, line));
export function onSpeaking(f: Listener): () => void {
  listeners.add(f);
  return () => void listeners.delete(f);
}
let turn = 0;

export const hasVietnameseVoice = () => ttsSupported() && speechSynthesis.getVoices().some((v) => /^vi\b|^vi[-_]/i.test(v.lang));

/** Lượt đọc đang chờ loa thức. */
let waiting: { cancel: () => void; drop?: () => void } | null = null;
/** Dừng mọi tiếng đang đọc hoặc sắp đọc. */
function hush() {
  if (waiting) {
    const { cancel, drop } = waiting;
    waiting = null;
    cancel();
    drop?.();
  }
  speechSynthesis.cancel();
}
/** Dừng tiếng cũ, chờ loa thức hẳn rồi mới đọc để âm đầu không bị nhỏ. `drop`: bị dừng trong lúc chờ. */
export function speakWhenReady(run: () => void, drop?: () => void) {
  hush();
  let ran = false;
  const cancel = whenAwake(() => {
    ran = true;
    waiting = null;
    run();
  });
  if (!ran) waiting = { cancel, drop };
}

let speaking: SpeechSynthesisUtterance | null = null; // giữ tham chiếu, Chrome có thể dọn mất trước khi báo xong
/** Đọc một câu và chờ đọc xong (hoặc bị dừng). Có hạn chót vì vài máy không báo sự kiện kết thúc. */
export function say(text: string, lang: 'ja' | 'vi', rate = 1): Promise<void> {
  if (!ttsSupported()) return Promise.resolve();
  turn++;
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    speaking = u;
    u.lang = lang === 'ja' ? 'ja-JP' : 'vi-VN';
    u.rate = rate;
    const v = lang === 'ja' ? (refresh(), voices.find((x) => FEMALE.test(x.name)) ?? voices[0]) : speechSynthesis.getVoices().find((x) => /^vi/i.test(x.lang));
    if (v) u.voice = v;
    const end = () => {
      clearTimeout(limit);
      if (speaking === u) speaking = null;
      resolve();
    };
    let limit: ReturnType<typeof setTimeout> | undefined;
    u.onend = u.onerror = end;
    speakWhenReady(() => {
      limit = setTimeout(end, 4000 + (text.length * 450) / rate);
      speechSynthesis.speak(u);
    }, end);
  });
}
export function stopSpeaking() {
  if (!ttsSupported()) return;
  turn++;
  hush();
  emit(null);
}

/** Đọc câu hoặc lời thoại nhiều lượt: mỗi dòng "男：…" / "女：…" là một lượt, giọng nam trầm hơn giọng nữ. `from`: đọc từ lượt đó, `only`: chỉ lượt đó. */
export function speak(text: string, rate = 1, { from = 0, only = false }: { from?: number; only?: boolean } = {}) {
  if (!ttsSupported()) return;
  const mine = ++turn; // lần đọc cũ bị hủy vẫn có thể báo sự kiện muộn
  const queue: SpeechSynthesisUtterance[] = [];
  let left = 0;
  emit(null);
  const female = voices.find((x) => FEMALE.test(x.name)) ?? voices[0];
  const male = voices.find((x) => MALE.test(x.name));
  // câu N5–N4 viết cách từ cho dễ đọc; đọc thành tiếng thì phải liền mạch
  const all = plain(text).replace(/(?<=[ぁ-ヿ一-鿿、。]) +(?=[ぁ-ヿ一-鿿])/g, '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
  for (let i = from; i < (only ? from + 1 : all.length); i++) {
    const line = all[i];
    const { who, text: words, male: isMale } = parseLine(line);
    const u = new SpeechSynthesisUtterance(words);
    u.lang = 'ja-JP';
    u.rate = rate;
    const v = isMale && male ? male : female;
    if (v) u.voice = v;
    if (isMale && !male) u.pitch = 0.6;
    if (/[2２]$/.test(who)) u.pitch *= isMale ? 0.8 : 1.25; // người thứ hai cùng giới: giọng khác đi cho dễ phân biệt
    left++;
    u.onstart = () => mine === turn && emit(who, i);
    u.onend = u.onerror = () => {
      if (--left === 0 && mine === turn) emit(null);
    };
    queue.push(u);
  }
  speakWhenReady(() => queue.forEach((u) => speechSynthesis.speak(u)));
}
