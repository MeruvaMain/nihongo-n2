// Câu luyện nhanh cho kho mở rộng. Không ghi vào thống kê hay sổ lỗi sai (free), mỗi câu chỉ có một đáp án đúng:
// lựa chọn sai lấy trong cùng nhóm nên luôn khác nghĩa, và bỏ những mục có chung một nét nghĩa.
import type { AlikeGroup, Counter, KanjiAlike, KanjiSound, LifeScene, MultiSense, Paraphrase, PhraseGroup, SetItem, VerbPair, Word3 } from './extra-types';
import { shuffle, shuffleOptions, type Mcq } from './quiz';
import { withRuby } from './ruby';
import { plain } from './text';

type Rnd = () => number;
const HAS_KANJI = /[㐀-䶿一-鿿々]/;
let serial = 0;
function ask(q: Pick<Mcq, 'format' | 'stem' | 'prompt' | 'explanationVi'>, right: string, wrong: string[], rnd: Rnd): Mcq | null {
  const options = [right, ...wrong.filter((w, i) => w !== right && wrong.indexOf(w) === i).slice(0, 3)];
  if (options.length < 2) return null;
  return shuffleOptions({ id: `x-${++serial}`, skill: 'vocab', free: true, ...q, options, answer: 0 }, rnd);
}
/** Soạn lần lượt tới khi đủ n câu, không soạn cả trăm mục rồi bỏ. */
function some<T>(list: T[], n: number, make: (t: T, i: number) => Mcq | null): Mcq[] {
  const out: Mcq[] = [];
  for (let i = 0; i < list.length && out.length < n; i++) { const q = make(list[i], i); if (q) out.push(q); }
  return out;
}
const once = <T>(fn: (s: string) => T) => { const seen = new Map<string, T>(); return (s: string) => { let v = seen.get(s); if (v === undefined) seen.set(s, (v = fn(s))); return v; }; };

/** Các nét nghĩa của một mục: "bực bội, sốt ruột" → bực bội | sốt ruột. */
const senses = once((vi) => vi.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;:/]/).map((s) => s.trim()).filter(Boolean));
/** Chung nét nghĩa, hoặc nét nghĩa này nằm trong nét nghĩa kia ("nhưng" và "thế nhưng"). */
export const overlap = (a: string, b: string) => senses(a).some((s) => senses(b).some((t) => ` ${s} `.includes(` ${t} `) || ` ${t} `.includes(` ${s} `)));

/** Số tiếng chung của hai nghĩa: "đi khám" và "khám bệnh" chung một tiếng, đứng cạnh nhau thì khó chọn. */
const tokens = once((vi) => new Set(senses(vi).flatMap((s) => s.split(/\s+/))));
const common = (a: string, b: string) => { const t = tokens(b); return [...tokens(a)].filter((x) => t.has(x)).length; };
/** Bỏ mục trùng nghĩa với đáp án, đưa mục khác hẳn lên đầu để làm lựa chọn sai. */
const apart = <T>(list: T[], vi: (t: T) => string, answer: string) => list.filter((o) => !overlap(vi(o), answer)).sort((a, b) => common(vi(a), answer) - common(vi(b), answer));

export function wordsQuiz(words: Word3[], n = 8, rnd: Rnd = Math.random, readingOnly = false): Mcq[] {
  return some(
    shuffle(words, rnd),
    n,
    ([w, r, m], i) => {
      const others = shuffle(words.filter((o) => o[0] !== w), rnd);
      const explanationVi = `${w === r ? w : `${w}（${r}）`}: ${m}`;
      // hỏi cách đọc: lấy từ cùng đuôi kana, dài gần bằng; câu dài nhiều kana thì nhìn là ra nên không hỏi
      const far = (o: Word3) => (o[1].at(-1) === r.at(-1) ? 0 : 3) + Math.abs(o[1].length - r.length);
      const near = others.filter((o) => o[1] !== r && HAS_KANJI.test(o[0])).sort((a, b) => far(a) - far(b));
      if (HAS_KANJI.test(w) && w.replace(/[^ぁ-ゖ]/g, '').length <= 2 && near.length >= 3 && (readingOnly || i % 3 === 2)) return ask({ format: 'kanji-reading', stem: w, prompt: 'Cách đọc đúng là?', explanationVi }, r, near.map((o) => o[1]), rnd);
      return ask({ format: 'meaning', stem: withRuby(w, r), prompt: 'Nghĩa của từ này là gì?', explanationVi }, m, apart(others, (o) => o[2], m).map((o) => o[2]), rnd);
    }
  );
}

export function lifeQuiz(s: LifeScene, rnd: Rnd = Math.random): Mcq[] {
  const lines = [...s.say, ...s.hear];
  const speak = some(
    shuffle(s.say, rnd),
    4,
    ([ja, vi]) =>
      ask({ format: 'say', stem: vi, prompt: 'Bạn muốn nói:', explanationVi: `${plain(ja)} ${vi}` }, ja, shuffle(lines.filter((l) => l[1] !== vi), rnd).map((l) => l[0]), rnd)
  );
  return [...wordsQuiz(s.words, 4, rnd), ...speak];
}

/** Chỗ của từ trong câu ví dụ, kể cả khi đã chia: 計る trong 時間を計った. */
export function locate(ja: string, w: string, r: string): { at: number; part: string } | null {
  for (const [a, b] of [[w, r], /[ぁ-ゖ]$/.test(w) && w.length > 1 ? [w.slice(0, -1), r.slice(0, -1)] : ['', '']]) {
    if (!a) continue;
    const part = withRuby(a, b);
    const at = ja.indexOf(part);
    if (at >= 0) return { at, part };
  }
  return null;
}
const kanaOf = (part: string) => part.replace(/[㐀-䶿一-鿿々〆ヶ]+\[([^\]]+)\]/g, '$1');
const mark = (ja: string, w: string, r: string, show = (p: string) => p) => {
  const hit = locate(ja, w, r);
  return hit && `${ja.slice(0, hit.at)}<u>${show(hit.part)}</u>${ja.slice(hit.at + hit.part.length)}`;
};

/** Từ gần nghĩa, mẫu gần nghĩa: xem câu, chọn đúng sắc thái của từ đang dùng. */
export function nuanceQuiz(g: AlikeGroup, rnd: Rnd = Math.random): Mcq[] {
  return some(
    shuffle(g.items, rnd),
    8,
    (it) => {
      const stem = it.r ? (mark(it.ja, it.w, it.r) ?? it.ja) : it.ja;
      return ask(
        { format: 'nuance', stem, prompt: `${it.w} trong câu này mang sắc thái nào?`, explanationVi: `${it.w}: ${it.note}. ${it.vi}` },
        it.note,
        shuffle(g.items.filter((o) => o !== it), rnd).map((o) => o.note),
        rnd
      );
    }
  );
}

/** Từ đồng âm: câu cho sẵn cách đọc, chọn chữ viết đúng. */
export function homophoneQuiz(g: AlikeGroup, rnd: Rnd = Math.random): Mcq[] {
  return some(
    shuffle(g.items, rnd),
    8,
    (it) => {
      const stem = mark(it.ja, it.w, it.r, kanaOf);
      return stem ? ask({ format: 'write', stem, prompt: 'Phần gạch chân viết bằng chữ nào?', explanationVi: `${it.w}: ${it.note}. ${it.vi}` }, it.w, shuffle(g.items.filter((o) => o.w !== it.w), rnd).map((o) => o.w), rnd) : null;
    }
  );
}

export function kanjiAlikeQuiz(g: KanjiAlike, rnd: Rnd = Math.random): Mcq[] {
  return some(
    shuffle(g.items, rnd),
    8,
    ([c, w, r, m]) =>
      ask({ format: 'kanji-pick', stem: `${w.replace(c, '□')}（${r}）`, prompt: `Điền chữ còn thiếu: ${m}`, explanationVi: `${w}（${r}）: ${m}` }, c, shuffle(g.items.filter((o) => o[0] !== c), rnd).map((o) => o[0]), rnd)
  );
}

/** Âm On chung của nhóm chữ. `onOf`: âm On đã biết của một chữ, để không đưa âm khác cũng đúng vào lựa chọn. */
export function kanjiSoundQuiz(g: KanjiSound, all: KanjiSound[], onOf: (c: string) => string[], rnd: Rnd = Math.random): Mcq[] {
  const right = new Set([g.on, ...g.chars.flatMap(onOf)]);
  const others = shuffle([...new Set(all.map((o) => o.on))].filter((on) => !right.has(on)), rnd);
  const q = ask({ format: 'kanji-sound', stem: g.chars.join('・'), prompt: 'Các chữ này cùng đọc âm On là gì?', explanationVi: `Có chung phần ${g.part}, đọc ${g.on}${g.other ? `. Ngoại lệ: ${plain(g.other)}` : ''}` }, g.on, others, rnd);
  return q ? [q] : [];
}

export function setQuiz(id: string, items: SetItem[], rnd: Rnd = Math.random): Mcq[] {
  return wordsQuiz(items.map(([w, r, m]) => [w, r || w, m]), 8, rnd, id === 'doc-dac-biet');
}

/** Tự động từ hay tha động từ: chỉ lấy câu có が hoặc を đứng ngay trước động từ, nên trợ từ quyết định đáp án. */
export function pairQuiz(pairs: VerbPair[], n = 8, rnd: Rnd = Math.random): Mcq[] {
  return some(
    shuffle(pairs.flatMap((p) => [{ p, me: p.self, ex: p.selfEx, by: 'が' }, { p, me: p.act, ex: p.actEx, by: 'を' }]), rnd),
    n,
    ({ p, me, ex: [ja, vi], by }) => {
      const hit = locate(ja, me[0], me[1]);
      if (!hit || ja[hit.at - 1] !== by) return null;
      const label = (w: Word3) => `${w[0]}（${w[1]}）`;
      return ask(
        { format: 'pair', stem: `${ja.slice(0, hit.at)}（　　）。`, prompt: `Chọn động từ hợp với trợ từ: ${vi}`, explanationVi: `${plain(ja)} ${by === 'が' ? 'Đi với が: tự động từ, việc tự xảy ra.' : 'Đi với を: tha động từ, có người làm.'}` },
        label(me),
        [label(me === p.self ? p.act : p.self)],
        rnd
      );
    }
  );
}

export function phraseQuiz(g: PhraseGroup, n = 8, rnd: Rnd = Math.random): Mcq[] {
  return some(
    shuffle(g.items, rnd),
    n,
    ([c, m, ja, vi]) =>
      ask({ format: 'phrase', stem: m, prompt: 'Cụm nào có nghĩa này?', explanationVi: `${plain(c)}: ${m}. ${plain(ja)} ${vi}` }, c, apart(shuffle(g.items.filter((o) => o[0] !== c), rnd), (o) => o[1], m).map((o) => o[0]), rnd)
  );
}

export function paraphraseQuiz(items: Paraphrase[], n = 8, rnd: Rnd = Math.random): Mcq[] {
  // ひとまず = とりあえず, mà とりあえず = まず、一応: cách nói bắc cầu cũng coi là cùng nghĩa
  const terms = (i: Paraphrase) => [i.w, ...plain(i.same).split('、')];
  const close = (a: Paraphrase, b: Paraphrase) => overlap(a.vi, b.vi) || terms(a).some((t) => terms(b).includes(t));
  return some(
    shuffle(items, rnd),
    n,
    (it) =>
      ask(
        { format: 'paraphrase', stem: mark(it.ex[0], it.w, it.r) ?? it.ex[0], prompt: 'Cách nói nào gần nghĩa nhất với phần gạch chân?', explanationVi: `${it.w} ≈ ${plain(it.same)}: ${it.vi}` },
        it.same,
        shuffle(items.filter((o) => o !== it && !close(o, it)), rnd).map((o) => o.same),
        rnd
      )
  );
}

export function multiQuiz(words: MultiSense[], n = 8, rnd: Rnd = Math.random): Mcq[] {
  return some(
    shuffle(words.flatMap((m) => m.uses.map((u) => ({ m, u }))), rnd),
    n,
    ({ m, u: [vi, ja, viLine] }) =>
      ask({ format: 'sense', stem: ja, prompt: `${m.w} ở đây nghĩa là gì?`, explanationVi: `${m.w}: ${vi}. ${viLine}` }, vi, shuffle(m.uses.filter((o) => !overlap(o[0], vi)), rnd).map((o) => o[0]), rnd)
  );
}

const NUM = ['いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう'];
const SHORT: Record<number, string> = { 1: 'いっ', 6: 'ろっ', 8: 'はっ', 10: 'じゅっ' };
const KNUM = '一二三四五六七八九十';
const VOICED: Record<string, string> = { か: 'が', き: 'ぎ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', そ: 'ぞ', た: 'だ', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
const HALF: Record<string, string> = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };
/** Cách đếm: chỉ hỏi 1, 3, 6, 10 vì số 8 có hai cách đọc đều đúng. Bỏ 三階, 三軒, 三足, 三羽 vì người Nhật cũng đọc cả hai kiểu. */
export function counterQuiz(cs: Counter[], n = 8, rnd: Rnd = Math.random): Mcq[] {
  const all = cs.flatMap((c) => {
    if (!c.reads[1][0].startsWith('に')) return [];
    const base = c.reads[1][0].slice(1);
    return [1, 3, 6, 10].filter((k) => c.reads[k - 1][1] === 1 && !(k === 3 && /^[階軒足羽]$/.test(c.unit))).map((k) => ({ c, k, base }));
  });
  return some(
    shuffle(all, rnd),
    n,
    ({ c, k, base }) => {
      const right = c.reads[k - 1][0];
      const tails = [base, VOICED[base[0]] && VOICED[base[0]] + base.slice(1), HALF[base[0]] && HALF[base[0]] + base.slice(1)].filter(Boolean) as string[];
      const wrong = shuffle([NUM[k - 1], SHORT[k]].filter(Boolean).flatMap((h) => tails.map((t) => h + t)).filter((x) => x !== right), rnd);
      return ask({ format: 'kanji-reading', stem: `${KNUM[k - 1]}${c.unit}`, prompt: `Đọc thế nào? Đếm ${c.use}`, explanationVi: `${KNUM[k - 1]}${c.unit} đọc là ${right}` }, right, wrong, rnd);
    }
  );
}
