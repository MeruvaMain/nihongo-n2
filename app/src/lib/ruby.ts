// Ghép cách đọc vào đúng phần Kanji của từ: 冷ます + さます → 冷[さ]ます. Đặt cả cụm [さます] sau đuôi kana thì không hiện được thành furigana.
const KANJI = /[㐀-䶿一-鿿々〆〇ヶ]+/g;
const hira = (s: string) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Mọi cách chia cách đọc cho các cụm Kanji (kana giữa các cụm phải khớp). */
function alignments(runs: string[], kana: string[], reading: string): string[][] {
  const out: string[][] = [];
  const go = (i: number, at: number, got: string[]) => {
    if (out.length > 200) return;
    if (!reading.startsWith(hira(kana[i]), at)) return;
    at += kana[i].length;
    if (i === runs.length) {
      if (at === reading.length) out.push(got);
      return;
    }
    for (let end = at + 1; end <= reading.length; end++) go(i + 1, end, [...got, reading.slice(at, end)]);
  };
  go(0, 0, []);
  return out;
}

/**
 * Có nhiều cách chia (鬼に金棒: お·にかなぼう hay おに·かなぼう) thì lấy cách chia đều nhất:
 * mỗi chữ Kanji thường đọc bằng 1–3 kana, cách chia sai luôn có cụm quá ngắn đi với cụm quá dài.
 */
function best(runs: string[], all: string[][]): string[] {
  const cost = (a: string[]) => a.reduce((n, r, i) => n + (r.length / runs[i].length - 2) ** 2 + (/^[んっゃゅょぁぃぅぇぉー]/.test(r) ? 9 : 0), 0);
  return all.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}

export function withRuby(word: string, reading: string): string {
  const runs = word.match(KANJI);
  if (!runs) return word;
  const kana = word.split(KANJI);
  const all = alignments(runs, kana, hira(reading));
  if (!all.length) return word;
  const got = best(runs, all);
  // lấy lại từ chuỗi gốc để giữ nguyên katakana trong cách đọc
  let at = 0;
  return kana.reduce((out, k, i) => {
    at += k.length;
    if (i >= runs.length) return out + k;
    const r = reading.slice(at, at + got[i].length);
    at += r.length;
    return `${out}${k}${runs[i]}[${r}]`;
  }, '');
}
