// Giọng đọc tiếng Trung phổ thông bằng giọng có sẵn trong máy.
import { speakWhenReady, stopSpeaking, ttsSupported } from '../lib/tts';

let voices: SpeechSynthesisVoice[] = [];
const subs = new Set<() => void>();
/** Chỉ nhận giọng phổ thông. Bỏ zh-HK (tiếng Quảng Đông) và giọng địa phương như zh-CN-liaoning vì đọc khác phiên âm trong bài. */
export const isMandarin = (lang: string) => /^(zh|cmn)([-_]han[st])?([-_](cn|tw|sg))?$/i.test(lang);
const order = (v: SpeechSynthesisVoice) => (/cn|hans/i.test(v.lang) ? 0 : 2) + (/xiaoxiao|tingting|ting-ting|huihui|google|siri/i.test(v.name) ? 0 : 1);
function refresh() {
  if (!ttsSupported()) return;
  voices = speechSynthesis.getVoices().filter((v) => isMandarin(v.lang)).sort((a, b) => order(a) - order(b));
  subs.forEach((f) => f());
}
if (ttsSupported()) {
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}
export const hasChineseVoice = () => voices.length > 0;
export const onVoices = (f: () => void) => (subs.add(f), () => void subs.delete(f));

let turn = 0;
/** Đọc lần lượt từng câu. `onLine` báo câu đang đọc (-1 khi xong), để làm nổi câu đó. */
export function speakZh(text: string | string[], rate = 1, onLine?: (i: number) => void) {
  if (!ttsSupported()) return;
  stopSpeaking();
  const mine = ++turn;
  const lines = Array.isArray(text) ? text : [text];
  const queue = lines.map((line, i) => {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = 'zh-CN';
    u.rate = rate * 0.9; // người mới học: chậm hơn một chút
    if (voices[0]) u.voice = voices[0];
    // hai người nói luân phiên: đổi cao độ cho dễ phân biệt
    if (lines.length > 1) u.pitch = i % 2 ? 0.8 : 1.1;
    u.onstart = () => mine === turn && onLine?.(i);
    u.onend = u.onerror = () => mine === turn && i === lines.length - 1 && onLine?.(-1);
    return u;
  });
  speakWhenReady(() => queue.forEach((u) => speechSynthesis.speak(u)));
}
export const stopZh = () => (turn++, stopSpeaking());
