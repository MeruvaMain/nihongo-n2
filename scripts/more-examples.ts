// Ghép thêm câu ví dụ cho từng từ vựng từ những câu đã có trong app. Thà bỏ sót chứ không ghép nhầm:
// câu có furigana thì cách đọc phải khớp; câu không furigana chỉ nhận khi chữ viết đó có đúng một cách đọc trong từ điển;
// và không từ dài hơn nào trong từ điển được phủ lên chỗ đó (気の毒 không phải ví dụ của 毒, 漏れる không phải của 漏る).
import { withRuby } from '../app/src/lib/ruby';
import type { Vocab } from '../app/src/lib/types';
import { stripFurigana } from './common';

const K = '㐀-䶿一-鿿々〆〇ヶ';
const KRE = new RegExp(`[${K}]`);
const isK = (c: string | undefined) => !!c && KRE.test(c);
const hira = (s: string) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Phần ngay sau gốc từ phải là một đuôi chia thật của loại từ đó. Tự động từ thì bỏ thể khả năng, bị động, sai khiến
 *  (dễ lẫn với tha động từ cùng gốc); danh từ hóa (悲しみは) cũng không tính. */
const godan = (vi: boolean, a: string, i: string, u: string, e: string, o: string, te: string) =>
  new RegExp(`^(${u}(?!て)|${a}(な[いかくけ]|ず|ぬ${vi ? '' : '|せ|れ|さ'})|${i}(ま[すしせ]|た[いかくが]|な(が|さ)|や[すが]|に[くい]|そう|すぎ|つつ|、)|${e}ば${vi ? '' : `|${e}(る|た|て|な[いかく]|ま[すしせ])`}|${o}う|${te})`);
const ROW: Record<string, [string, string, string, string, string, string]> = {
  v5k: ['か', 'き', 'く', 'け', 'こ', 'い[たて]'], v5g: ['が', 'ぎ', 'ぐ', 'げ', 'ご', 'い[だで]'], v5s: ['さ', 'し', 'す', 'せ', 'そ', 'し[たて]'],
  v5t: ['た', 'ち', 'つ', 'て', 'と', 'っ[たて]'], v5b: ['ば', 'び', 'ぶ', 'べ', 'ぼ', 'ん[だで]'], v5m: ['ま', 'み', 'む', 'め', 'も', 'ん[だで]'],
  v5r: ['ら', 'り', 'る', 'れ', 'ろ', 'っ[たて]'], v5u: ['わ', 'い', 'う', 'え', 'お', 'っ[たて]']
};
const V1 = /^(る|た(?!め)|て|な[いかくけ]|なが|なさ|ま[すしせ]|られ|れば|よう|ろ|させ|ず|ちゃ|すぎ|やす|に[くい]|そう|とく|つつ|、)/;
const ADJ = /^(い|か(った|ろ)|く|けれ|さ|そう|すぎ)/;
/** Sau danh từ phải là trợ từ, trợ động từ hoặc dấu câu. */
const AFTER_NOUN = /^(は|が|を|も(?!の)|に(?!く|なり|なら|なっ)|の|で|と|へ|や(?!す)|だ|か[。、らを？ど]|より|よう[だなに]|ね|な[のどら]|まで|、|。|！|？|」|$)/;
/** Danh từ từ hai chữ Kanji trở lên được đi liền する, できる. */
const AFTER_SURU = /^(し|す[るれ]|さ[れせ]|でき|せ[ずよ]|中|的|ごと|など|だけ|ばかり|しか|らし|そう|っ)/;
/** Tính từ đuôi な: 静かな, 明らかになる. */
const AFTER_NA = /^(な(?!い)|に|だ|で|の|さ|、|。|！|？|」|$)/;
/** Dạng て, ず đã thành phó từ riêng: không tính là ví dụ của động từ gốc. */
const FIXED = ['改めて', '極めて', '努めて', '果たして', '強いて', '初めて', '決して', '至って', '概して', '総じて', '重ねて', '追って', '敢えて', '絶えず', '思わず', '残らず', '取りあえず', '相変わらず', '必ずしも'];
const AUX = /^(い[るたてな]|き[たまて]|く[るだ]|お[いくり]|み[たるよ]|しま|や[るっ]|あ[るげ]|もら|ほし|から|は[いな])/;

export interface Line { ja: string; vi: string; /** id từ vựng mà câu này là ví dụ chính */ own?: string }
interface Form { word: string; reading: string; tail?: RegExp }

/** Gốc từ (bỏ kana cuối nếu là từ có chia đuôi) và đuôi cho phép. */
function formOf(v: Vocab): Form | null {
  const cls = v.pos.find((p) => p in ROW || p === 'v1' || p === 'adj-i');
  const conj = cls && /[うくぐすつぬぶむるい]$/.test(v.word) ? cls : undefined;
  if (!conj && v.pos.some((p) => /^(vz|vs-s|vs-i|v5aru|v5u-s|v5r-i|suf|pref|n-suf|n-pref|ctr|prt|int)$/.test(p))) return null;
  if (!conj) return { word: v.word, reading: v.reading };
  const vi = v.pos.includes('vi') && !v.pos.includes('vt');
  return { word: v.word.slice(0, -1), reading: v.reading.slice(0, -1), tail: conj === 'v1' ? V1 : conj === 'adj-i' ? ADJ : godan(vi, ...ROW[conj]) };
}

interface Index { whole: Map<string, Set<string>>; stem: Map<string, Set<string>> }

/** Có từ nào trong từ điển phủ lên đoạn [i, i+len) mà dài hơn không? お/ご đứng trước thì vẫn là từ đó. */
function covered(plain: string, i: number, f: Form, idx: Index): boolean {
  const end = i + f.word.length;
  for (let s = Math.max(0, i - 4); s <= i; s++) {
    if (s < i && !/[ぁ-ゖァ-ヺー㐀-䶿一-鿿々]/.test(plain.slice(s, i))) continue;
    // 持ち主に không phải 主に: từ khác bắt đầu từ trước đã ăn mất chữ đầu
    if (s < i && KRE.test(plain.slice(s, i))) for (let e = i + 1; e < end; e++) if (idx.whole.has(plain.slice(s, e))) return true;
    for (let e = end; e <= Math.min(plain.length, end + 4); e++) {
      if (s === i && e === end) continue;
      const w = plain.slice(s, e);
      if (/[、。！？「」\s]/.test(w)) break;
      if (s === i - 1 && e === end && /^[おご]/.test(w)) continue;
      // với động từ, tính từ: chỉ so với gốc của động từ khác, và từ ghép bắt đầu từ phía trước
      if (f.tail ? idx.stem.has(w) || (s < i && KRE.test(plain.slice(s, i)) && idx.whole.has(w)) : KRE.test(w) && (idx.whole.has(w) || idx.stem.has(w))) return true;
    }
  }
  return false;
}

/** `text` là câu có furigana hoặc câu trơn; trả về true khi có một chỗ chắc chắn là từ này. */
function has(text: string, needle: string, f: Form, v: Vocab, idx: Index): boolean {
  const adverb = v.pos.some((p) => /^(adv|adv-to|conj|exp)$/.test(p)) && !v.pos.includes('n');
  const kn = [...f.word].filter(isK).length;
  const kata = /^[ァ-ヺー・]+$/.test(needle);
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    const head = text.slice(0, i);
    const before = head.at(-1);
    const rest = text.slice(i + needle.length);
    if (isK(before) || before === ']') continue;
    if (kata) { if (/[ァ-ヺー]/.test(before ?? '') || /^[ァ-ヺー・]/.test(rest)) continue; return true; }
    // từ thuần hiragana: phải đứng đầu câu, sau dấu câu hoặc sau trợ từ
    if (!kn && before !== undefined && !/[はがをもにでと、。「]/.test(before)) continue;
    if (kn && covered(stripFurigana(text), stripFurigana(head).length, f, idx)) continue;
    const plainRest = stripFurigana(f.word + rest);
    if (f.tail) {
      const fixed = FIXED.find((w) => plainRest.startsWith(w));
      if (fixed && !AUX.test(plainRest.slice(fixed.length))) continue;
      if (!f.tail.test(rest)) continue;
      return true;
    }
    if (isK(rest[0])) { if (adverb && /[ぁ-ゖ]$/.test(needle)) return true; continue; }
    // お読みになる, お待ちください: động từ trong kính ngữ, không phải danh từ
    if (kn && /[いきぎしちじにびみりえけげせてねべめれ]$/.test(needle) && /[おご]$/.test(head) && /^(に|くだ|いた|し|です)/.test(rest)) continue;
    // 高齢化が進み、…: động từ nối câu, không phải danh từ
    if (kn && /[ぁ-ゖ]$/.test(needle) && /^、/.test(rest) && /[がをにもは]$/.test(head)) continue;
    if (adverb) {
      if (/て$/.test(needle) && (/[をにが]$/.test(head) || AUX.test(rest))) continue;
      if (/で$/.test(needle) && /^[すしはもきあ]/.test(rest)) continue;
      if (/び$/.test(needle) && /^ま/.test(rest)) continue;
      if (/か$/.test(needle) && /^[めま]/.test(rest)) continue;
      return true;
    }
    if (AFTER_NOUN.test(rest) || (v.pos.includes('adj-na') && AFTER_NA.test(rest)) || (kn > 1 && !/[ぁ-ゖ]$/.test(needle) && AFTER_SURU.test(rest))) return true;
  }
  return false;
}

/** Với mỗi từ: chỉ số các câu có chứa từ đó, câu tốt đứng trước. `skip` là các cặp "từ|đoạn trong câu" đã soát thấy sai nghĩa. */
export function matchExamples(vocab: Vocab[], lines: Line[], words: Map<string, Set<string>>, skip: string[] = [], max = 3): Map<string, number[]> {
  const stem = new Map<string, Set<string>>();
  for (const [w, rs] of words)
    if (/[うくぐすつぬぶむる]$/.test(w) && KRE.test(w))
      for (const r of rs) { const k = w.slice(0, -1); (stem.get(k) ?? stem.set(k, new Set()).get(k)!).add(r.slice(0, -1)); }
  const idx: Index = { whole: words, stem };
  const stemAny = new Map(stem);
  for (const [w, rs] of words) if (/い$/.test(w)) for (const r of rs) { const k = w.slice(0, -1); (stemAny.get(k) ?? stemAny.set(k, new Set()).get(k)!).add(r.slice(0, -1)); }

  const rows = lines.map((l) => ({ ...l, ruby: l.ja.includes('['), plain: stripFurigana(l.ja) }));
  // chữ → các câu có chữ đó, khỏi phải dò cả kho cho từng từ
  const byChar = new Map<string, number[]>();
  rows.forEach((r, i) => { for (const c of new Set(r.plain)) (byChar.get(c) ?? byChar.set(c, []).get(c)!).push(i); });
  const rarest = (w: string) => [...w].map((c) => byChar.get(c) ?? []).reduce((a, b) => (b.length < a.length ? b : a));

  const out = new Map<string, number[]>();
  for (const v of vocab) {
    const f = formOf(v);
    if (!f || !f.word || v.meaningVi.some((m) => m.includes('~'))) continue; // ~ là tiền tố, hậu tố
    const kanji = KRE.test(f.word);
    if (!kanji && /^[ぁ-ゖー]+$/.test(f.word) && (f.word.length < (f.tail ? 3 : 4) || !v.pos.some((p) => /^(adv|adv-to|conj|adj-i|v1|v5.|adj-na)$/.test(p)))) continue;
    const known = f.tail ? stemAny.get(f.word) : words.get(f.word);
    const single = !kanji || (!!known && known.size === 1 && known.has(hira(f.reading)));
    const needle = withRuby(f.word, f.reading);
    const own = stripFurigana(v.examples[0]?.ja ?? '');
    const no = skip.filter((s) => s.startsWith(`${v.word}|`)).map((s) => s.slice(v.word.length + 1));
    const got: number[] = [];
    for (const i of rarest(f.word)) {
      const r = rows[i];
      if (r.own === v.id || !r.plain.includes(f.word) || r.plain === own || no.some((s) => r.plain.includes(s))) continue;
      if (r.ruby ? has(r.ja, needle, f, v, idx) : single && has(r.plain, f.word, f, v, idx)) got.push(i);
    }
    // câu soạn riêng có furigana trước, rồi tới câu dài vừa phải
    const score = (i: number) => (rows[i].ruby ? 0 : 100) + Math.abs(rows[i].plain.length - 18);
    const seen = new Set<string>();
    const pick = got.sort((a, b) => score(a) - score(b)).filter((i) => !seen.has(rows[i].plain) && seen.add(rows[i].plain)).slice(0, max);
    if (pick.length) out.set(v.id, pick);
  }
  return out;
}
