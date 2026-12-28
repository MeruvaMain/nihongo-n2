// Câu hỏi luyện tập tiếng Trung. Hàm thuần: nhận bài học, trả về câu hỏi.
import { shuffle } from '../lib/quiz';
import { syllables, toneOf } from './pinyin';
import type { ZhLesson, ZhSentence, ZhWord } from './types';

export type ZhQuestion =
  | { type: 'choice'; id: string; form: 'meaning' | 'hanzi' | 'listen' | 'pinyin' | 'tone'; word: ZhWord; prompt: string; options: string[]; answer: number }
  | { type: 'order'; id: string; sentence: ZhSentence; parts: string[]; tiles: string[] };

const uniq = <T,>(xs: T[], key: (x: T) => string) => [...new Map(xs.map((x) => [key(x), x])).values()];

function choice(form: 'meaning' | 'hanzi' | 'listen' | 'pinyin', word: ZhWord, pool: ZhWord[]): ZhQuestion {
  const text = (w: ZhWord) => (form === 'meaning' ? w.vi : form === 'pinyin' ? w.py : w.w);
  // đáp án nhiễu: không trùng nghĩa hay trùng âm với đáp án đúng (他 và 她 đọc giống hệt nhau)
  const same = (w: ZhWord) => text(w) === text(word) || w.vi === word.vi || ((form === 'listen' || form === 'pinyin') && w.py === word.py);
  const near = pool.filter((w) => w.id !== word.id && !same(w));
  // ưu tiên từ cùng độ dài để không đoán được nhờ nhìn dài ngắn
  const ranked = [...shuffle(near.filter((w) => w.w.length === word.w.length)), ...shuffle(near.filter((w) => w.w.length !== word.w.length))];
  const others = uniq(ranked, text).slice(0, 3);
  const options = shuffle([word, ...others]).map(text);
  const prompt = { meaning: 'Từ này nghĩa là gì?', hanzi: 'Chọn chữ đúng', listen: 'Nghe rồi chọn chữ đúng', pinyin: 'Từ này đọc thế nào?' }[form];
  return { type: 'choice', id: `${form}:${word.id}`, form, word, prompt, options, answer: options.indexOf(text(word)) };
}

export function orderQuestion(s: ZhSentence & { parts: string[] }): ZhQuestion {
  let tiles = shuffle(s.parts);
  // xáo mà vẫn đúng thứ tự thì đảo lại cho có việc để làm
  if (tiles.join() === s.parts.join()) tiles = [...tiles.slice(1), tiles[0]];
  return { type: 'order', id: `order:${s.zh}`, sentence: s, parts: s.parts, tiles };
}

/** Câu hỏi cho từ mới: mỗi từ một câu nhìn chữ chọn nghĩa, rồi một câu ngược lại hoặc nghe. */
export function newWordQuiz(words: ZhWord[], pool: ZhWord[], voice: boolean): ZhQuestion[] {
  const first = shuffle(words).map((w) => choice('meaning', w, pool));
  const second = shuffle(words).map((w, i) => choice(voice && i % 2 === 0 ? 'listen' : 'hanzi', w, pool));
  return [...first, ...second];
}

/** Luyện cả bài: trộn các dạng, có xếp câu. */
export function lessonQuiz(l: ZhLesson, pool: ZhWord[], voice: boolean, n = 12): ZhQuestion[] {
  const forms = voice ? (['meaning', 'listen', 'hanzi', 'pinyin'] as const) : (['meaning', 'hanzi', 'pinyin'] as const);
  const orders = l.grammar.flatMap((g) => g.examples).filter((e) => e.parts.length >= 3).map(orderQuestion);
  const words = shuffle(l.words).slice(0, Math.max(0, n - orders.length)).map((w, i) => choice(forms[i % forms.length], w, pool));
  return shuffle([...words, ...orders]);
}

export const TONE_NAMES = ['Thanh 1 – ngang cao', 'Thanh 2 – đi lên', 'Thanh 3 – xuống rồi lên', 'Thanh 4 – rơi mạnh'];
/** Bộ bốn chữ cùng âm khác thanh, để nghe phân biệt. */
export const TONE_SETS = ['妈麻马骂 mā má mǎ mà', '八拔把爸 bā bá bǎ bà', '衣姨椅意 yī yí yǐ yì', '汤糖躺烫 tāng táng tǎng tàng', '书熟鼠树 shū shú shǔ shù', '飞肥匪费 fēi féi fěi fèi', '通同桶痛 tōng tóng tǒng tòng', '猫毛卯帽 māo máo mǎo mào', '灰回毁会 huī huí huǐ huì'].map((s) => {
  const [han, ...py] = s.split(' ');
  return [...han].map((c, i) => ({ c, py: py[i] }));
});
export function toneQuiz(n = 10): ZhQuestion[] {
  const all = shuffle(TONE_SETS.flat());
  // mỗi thanh xuất hiện gần đều nhau
  const byTone = [1, 2, 3, 4].map((t) => all.filter((x) => toneOf(x.py) === t));
  const picked = shuffle(Array.from({ length: n }, (_, i) => byTone[i % 4][Math.floor(i / 4)]));
  return picked.map(({ c, py }, i) => ({
    type: 'choice', id: `tone:${i}:${c}`, form: 'tone', prompt: 'Nghe rồi chọn thanh', options: TONE_NAMES, answer: toneOf(py) - 1,
    word: { id: `tone-${c}`, w: c, py, vi: '', icon: '', hv: '', lesson: 0, ex: { zh: c, py, vi: '' } }
  }));
}

export const countSyllables = (py: string) => syllables(py).filter((s) => s.tone).length;
