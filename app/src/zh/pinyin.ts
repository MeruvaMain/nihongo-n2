// Tách phiên âm thành từng âm tiết để tô màu theo thanh, và bỏ dấu để tra cứu.
const TONES = ['āēīōūǖ', 'áéíóúǘ', 'ǎěǐǒǔǚ', 'àèìòùǜ'];
const V = 'aeiouüāēīōūǖáéíóúǘǎěǐǒǔǚàèìòùǜ';
// n, ng, r chỉ thuộc âm tiết trước khi sau nó không phải nguyên âm (phiên âm chuẩn dùng dấu ' cho trường hợp còn lại)
const SYL = new RegExp(`(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[${V}]+(?:ng(?![${V}])|n(?![${V}]))?(?:r(?![${V}]))?`, 'giy');
const FINALS = new Set('a ai ao an ang o ou ong e ei en eng er i ia ie iao iu ian in iang ing iong u ua uo uai ui uan un uang ue ü üe üan ün'.split(' '));

export interface Syllable { text: string; tone: 0 | 1 | 2 | 3 | 4 | 5 }
export const toneOf = (s: string): 1 | 2 | 3 | 4 | 5 => ((TONES.findIndex((t) => [...s.toLowerCase()].some((c) => t.includes(c))) + 1) || 5) as 1 | 2 | 3 | 4 | 5;
export const bare = (s: string) => s.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g, '').normalize('NFC').toLowerCase();

/** Mỗi phần tử là một âm tiết (tone 1–5, 5 là thanh nhẹ) hoặc phần chữ khác như dấu câu, khoảng trắng (tone 0). */
export function syllables(py: string): Syllable[] {
  const out: Syllable[] = [];
  const s = py.normalize('NFC');
  let i = 0;
  while (i < s.length) {
    SYL.lastIndex = i;
    const hit = SYL.exec(s)?.[0];
    if (!hit) {
      const last = out.at(-1);
      if (last?.tone === 0) last.text += s[i];
      else out.push({ text: s[i], tone: 0 });
      i++;
      continue;
    }
    // chuỗi nguyên âm dài quá một vần ("nǚér" viết thiếu dấu ') thì cắt bớt
    let take = hit;
    while (take.length > 1 && !FINALS.has(bare(take).replace(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/, '').replace(/(.)r$/, (m, v: string) => (v === 'e' ? m : v)))) take = take.slice(0, -1);
    out.push({ text: take, tone: toneOf(take) });
    i += take.length;
  }
  return out;
}

/** Để so khi tra: bỏ dấu thanh, dấu cách, dấu nháy. "nǚ'ér" → "nuer". */
export const plainPinyin = (s: string) => bare(s).replace(/ü/g, 'u').replace(/[^a-z]/g, '');
/** Bỏ dấu tiếng Việt để tra. */
export const plainVi = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
