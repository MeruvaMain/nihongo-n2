// Tách một câu tiếng Nhật thành các từ có trong từ điển: 昨日友達と映画を見に行きました → 昨日 · 友達 · 映画 · 見る · 行く.
import type { ContentStore } from './data-loader';
import { deinflect } from './deinflect';
import type { Lite } from './lite';
import { wordIndex, type Hit } from './search';

export interface Token {
  /** Chữ đúng như trong câu. */
  surface: string;
  hit: Omit<Hit, 'score'>;
}

const KANJI = /[㐀-䶿一-鿿々〆ヶ]/;
const JA = /[ぁ-ゟァ-ヿ㐀-䶿一-鿿々〆ヶー]/;
/** Từ hay viết bằng hiragana dù có chữ Kanji và ngắn tới mức dễ nhầm. */
const SHORT = new Set(['なに', 'とき', 'ひと', 'いま']);
const HIRA_ONLY = /^[ぁ-ゟー]+$/;
/** Sau て/で: いる, おく, しまう, くれる… chỉ là phần đuôi của động từ đứng trước. */
const AUX = /^(い(る|た|て|ない|ます|まし|ませ)|お(い|く|き)|しま|くだ|くれ|もら|いただ|あげ|や(っ|る)|み(る|た|て|ない|ます|まし|よう)|き(た|て|ます|まし)|く(る|れ))/;
const MAX = 12;
const I = 'いきぎしちにびみり';
const U = 'うくぐすつぬぶむる';
/** Trợ từ, trợ động từ: biết rồi, liệt kê chỉ làm rối. */
const SKIP = new Set('は が を に へ と で も の や か ね よ な わ ぞ さ し て た だ から まで より ので のに けど ても でも とは には では です ます でした ました ません ましょう ない という って ながら たり たら なら ば お ご ん ですか ますか でしょう だろう だった でした ください かい なり しか だけ など にも だと なんて しよう にとって さん たち しょう しそう いない かない'.split(' '));

/** Gốc của động từ đứng ở dạng ます-stem: 見(に) → 見る, 行き(たい) → 行く. */
function stemBases(s: string): string[] {
  const i = I.indexOf(s[s.length - 1]);
  return i >= 0 && s.length > 1 ? [s + 'る', s.slice(0, -1) + U[i]] : [s + 'る'];
}

function boundaries(text: string): Set<number> | null {
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (!Seg) return null;
  const out = new Set<number>([text.length]);
  for (const s of new Seg('ja', { granularity: 'word' }).segment(text)) out.add(s.index);
  return out;
}

export function segment(store: ContentStore, raw: string, lite: Lite | null): Token[] {
  const text = raw.normalize('NFKC').replace(/\[[^\]]*\]/g, '');
  const { byWord, byKana } = wordIndex(store, lite);
  const cut = boundaries(text);
  /** Hiragana trỏ tới từ viết bằng Kanji (になった → 担う?) rất dễ nhầm: chỉ nhận từ thông dụng, đủ dài, khớp nguyên văn. */
  const viaKana = (sub: string) => {
    const h = byKana.get(sub);
    return h && (SHORT.has(sub) || (sub.length >= 3 && !/[がはをにもっ]$/.test(sub) && ['N5', 'N4', 'N3'].includes(h.level ?? ''))) ? h : undefined;
  };
  const lookup = (sub: string, next: string) => {
    const exact = byWord.get(sub) ?? (HIRA_ONLY.test(sub) ? viaKana(sub) : undefined);
    if (exact) return exact;
    if (sub.length > 1) for (const b of deinflect(sub)) if (KANJI.test(b) || b.length > 2) { const h = byWord.get(b); if (h) return h; }
    // chỉ thử dạng ます-stem khi ngay sau là hiragana (見に, 行きたい), tránh biến danh từ thành động từ
    if (KANJI.test(sub) && (/[ぁ-ゟ]$/.test(sub) || /[ぁ-ゟ、]/.test(next))) for (const b of stemBases(sub)) { const h = byWord.get(b); if (h) return h; }
    return undefined;
  };
  const out: Token[] = [];
  let i = 0;
  let after = false; // vừa qua một từ: は・が・を ngay sau đó là trợ từ
  let forced = false;
  while (i < text.length) {
    if (!JA.test(text[i])) {
      i++;
      after = false;
      continue;
    }
    if (after && /[はがを]/.test(text[i])) {
      i++;
      after = false;
      forced = true;
      continue;
    }
    let end = 0;
    let hit: Token['hit'] | undefined;
    // Từ bắt đầu bằng hiragana dễ khớp nhầm giữa hai từ (これ|はな|に): chỉ nhận khi trùng ranh giới từ.
    const free = !HIRA_ONLY.test(text[i]) || !cut || after || forced || cut.has(i);
    forced = false;
    if (free)
      for (let e = Math.min(text.length, i + MAX); e > i; e--) {
        const sub = text.slice(i, e);
        if (/[^ぁ-ゟァ-ヿ㐀-䶿一-鿿々〆ヶー]/.test(sub)) continue;
        if (HIRA_ONLY.test(sub) && (SKIP.has(sub) || sub.length < 2 || sub.endsWith('っ') || (cut && !cut.has(e)))) continue;
        hit = lookup(sub, text[e] ?? '');
        if (hit) {
          end = e;
          break;
        }
      }
    after = !!hit;
    if (hit && !(HIRA_ONLY.test(text.slice(i, end)) && /[てで]/.test(text[i - 1] ?? '') && AUX.test(text.slice(i, end)))) out.push({ surface: text.slice(i, end), hit });
    i = hit ? end : i + 1;
  }
  const seen = new Set<string>();
  return out.filter((t) => !seen.has(t.hit.id) && seen.add(t.hit.id));
}

/** Có phải một câu/đoạn (chứ không phải một từ hay một dạng chia) không. */
export const looksLikeSentence = (q: string) => q.trim().length >= 5 && [...q].filter((c) => JA.test(c)).length >= 4;
