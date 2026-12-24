// Ghép cách đọc vào đúng phần Kanji của từ: 冷ます + さます → 冷[さ]ます. Đặt cả cụm [さます] sau đuôi kana thì không hiện được thành furigana.
const KANJI = /[㐀-䶿一-鿿々〆ヶ]+/g;
const hira = (s: string) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export function withRuby(word: string, reading: string): string {
  const runs = word.match(KANJI);
  if (!runs) return word;
  const kana = word.split(KANJI);
  const re = new RegExp('^' + kana.map((k) => hira(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$');
  const m = hira(reading).match(re);
  if (!m) return word;
  // lấy lại từ chuỗi gốc để giữ nguyên katakana trong cách đọc
  let at = 0;
  return kana.reduce((out, k, i) => {
    at += k.length;
    if (i >= runs.length) return out + k;
    const r = reading.slice(at, at + m[i + 1].length);
    at += r.length;
    return `${out}${k}${runs[i]}[${r}]`;
  }, '');
}
