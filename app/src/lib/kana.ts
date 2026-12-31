// Dữ liệu bảng chữ cái và câu đố nhanh.
import { shuffle, shuffleOptions, type Mcq } from './quiz';

export type KanaScript = 'hira' | 'kata';
type Cell = [kana: string, romaji: string] | ['', ''];
const rows = (s: string): Cell[] => s.trim().split(/\s+/).map((x): Cell => (x === '-' ? ['', ''] : (x.split(':') as [string, string])));

export const KANA: { title: string; cols: number; cells: Cell[] }[] = [
  {
    title: 'Âm cơ bản',
    cols: 5,
    cells: rows(`あ:a い:i う:u え:e お:o
か:ka き:ki く:ku け:ke こ:ko
さ:sa し:shi す:su せ:se そ:so
た:ta ち:chi つ:tsu て:te と:to
な:na に:ni ぬ:nu ね:ne の:no
は:ha ひ:hi ふ:fu へ:he ほ:ho
ま:ma み:mi む:mu め:me も:mo
や:ya - ゆ:yu - よ:yo
ら:ra り:ri る:ru れ:re ろ:ro
わ:wa - - - を:o
ん:n`)
  },
  {
    title: 'Âm đục, bán đục',
    cols: 5,
    cells: rows(`が:ga ぎ:gi ぐ:gu げ:ge ご:go
ざ:za じ:ji ず:zu ぜ:ze ぞ:zo
だ:da ぢ:ji づ:zu で:de ど:do
ば:ba び:bi ぶ:bu べ:be ぼ:bo
ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po`)
  },
  {
    title: 'Âm ghép',
    cols: 3,
    cells: rows(`きゃ:kya きゅ:kyu きょ:kyo
しゃ:sha しゅ:shu しょ:sho
ちゃ:cha ちゅ:chu ちょ:cho
にゃ:nya にゅ:nyu にょ:nyo
ひゃ:hya ひゅ:hyu ひょ:hyo
みゃ:mya みゅ:myu みょ:myo
りゃ:rya りゅ:ryu りょ:ryo
ぎゃ:gya ぎゅ:gyu ぎょ:gyo
じゃ:ja じゅ:ju じょ:jo
びゃ:bya びゅ:byu びょ:byo
ぴゃ:pya ぴゅ:pyu ぴょ:pyo`)
  }
];

export const toKatakana = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** Chữ → cách đọc và cách đọc → chữ, xen kẽ. Lựa chọn sai không bao giờ cùng âm với đáp án (を/お, ぢ/じ, づ/ず). */
export function kanaQuiz(script: KanaScript, n = 10, rnd = Math.random): Mcq[] {
  const all = KANA.flatMap((g) => g.cells).filter(([k]) => k);
  const show = (k: string) => (script === 'hira' ? k : toKatakana(k));
  return shuffle(all, rnd)
    .slice(0, n)
    .map(([k, r], i) => {
      // ưu tiên chữ cùng độ dài để không đoán được nhờ hình dạng
      const wrong = shuffle(all.filter(([a, b]) => b !== r && a.length === k.length), rnd).filter((x, j, xs) => xs.findIndex((y) => y[1] === x[1]) === j).slice(0, 3);
      const toRead = i % 2 === 0;
      return shuffleOptions(
        {
          id: `kana-${script}-${k}`, skill: 'vocab', format: toRead ? 'kanji-reading' : 'meaning', free: true,
          stem: toRead ? show(k) : r, prompt: toRead ? 'Chữ này đọc là?' : 'Âm này viết thế nào?',
          options: toRead ? [r, ...wrong.map((w) => w[1])] : [show(k), ...wrong.map((w) => show(w[0]))],
          answer: 0, explanationVi: `${show(k)} đọc là ${r}.`
        },
        rnd
      );
    });
}
