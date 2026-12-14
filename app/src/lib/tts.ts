// F-40: giọng đọc máy bằng Web Speech API tiếng Nhật.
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

/** Đọc câu hoặc lời thoại nhiều lượt: mỗi dòng "男：…" / "女：…" là một lượt, giọng nam trầm hơn giọng nữ. */
export function speak(text: string, rate = 1) {
  if (!ttsSupported()) return;
  speechSynthesis.cancel();
  const female = voices.find((x) => FEMALE.test(x.name)) ?? voices[0];
  const male = voices.find((x) => MALE.test(x.name));
  for (const raw of plain(text).split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([^：:「」\s]{1,6})[：:]\s*(.+)$/);
    const who = m ? m[1] : '';
    const u = new SpeechSynthesisUtterance(m ? m[2] : line);
    u.lang = 'ja-JP';
    u.rate = rate;
    const isMale = who !== '' && !FEMALE_LABEL.test(who);
    const v = isMale && male ? male : female;
    if (v) u.voice = v;
    if (isMale && !male) u.pitch = 0.6;
    speechSynthesis.speak(u);
  }
}
