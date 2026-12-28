// Đọc bài tiếng Trung tự soạn (data/curated/zh/*.txt) và các hàm kiểm tra phiên âm. Không cần dữ liệu tải về, nên chạy được cả trong bài thử.
import type { ZhLesson, ZhSentence } from '../app/src/zh/types';
import { listFiles, p, readText } from './common';

export const HAN = /\p{Script=Han}/u;
export const hanOf = (s: string) => [...s].filter((c) => HAN.test(c));

export function readHanViet(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const f of ['data/curated/hanviet.txt', 'data/curated/zh/hanviet-zh.txt'])
    for (const line of readText(p(f)).split('\n')) if (!line.startsWith('#')) for (const m of line.matchAll(/(\p{Script=Han})(\p{Lu}+)/gu)) map[m[1]] = m[2];
  return map;
}

export function readLessons(hv: Record<string, string> = readHanViet()): ZhLesson[] {
  const out: ZhLesson[] = [];
  const bad = (line: string): never => {
    throw new Error(`Dòng sai mẫu: ${line}`);
  };
  const sentence = (zh: string, py: string, vi: string): ZhSentence => ({ zh: zh.replace(/ /g, ''), py, vi });
  for (const f of listFiles(p('data/curated/zh'), '.txt').filter((x) => /lessons-/.test(x)))
    for (const raw of readText(f).split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const cut = (n: number) => line.slice(n).split('|').map((s) => s.trim());
      const now = out.at(-1);
      if (line.startsWith('=')) {
        const [no, zh, vi, icon] = cut(1);
        if (!icon || Number(no) !== out.length + 1) bad(line);
        out.push({ no: Number(no), zh, vi, icon, words: [], grammar: [], talk: [] });
      } else if (line.startsWith('@')) {
        const [title, note, z1, p1, v1, z2, p2, v2] = cut(1);
        if (!v2) bad(line);
        now!.grammar.push({ title, note, examples: [[z1, p1, v1], [z2, p2, v2]].map(([z, y, v]) => ({ ...sentence(z, y, v), parts: z.split(' ').filter((x) => HAN.test(x)) })) });
      } else if (line.startsWith('>')) {
        const [who, z, y, v] = cut(1);
        if (!v) bad(line);
        now!.talk.push({ who, ...sentence(z, y, v) });
      } else {
        const [w, py, vi, icon, z, y, v, own] = cut(0);
        if (!v) bad(line);
        now!.words.push({ id: `zh-${w}`, w, py, vi, icon, hv: own || hanOf(w).map((c) => hv[c] ?? '?').join(' '), ex: sentence(z, y, v), lesson: now!.no });
      }
    }
  return out;
}

const MARKS: Record<string, string> = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
/** "ni3" → "nǐ", "lu:4" → "lǜ", "r5" → "r". */
export function toMarks(syl: string): string {
  const m = syl.toLowerCase().replace(/u:|v/g, 'ü').match(/^([a-zü]+)([1-5])$/);
  if (!m) return syl;
  const [, s, tone] = m;
  if (tone === '5') return s;
  const at = /[ae]/.test(s) ? s.search(/[ae]/) : s.includes('ou') ? s.indexOf('o') : Math.max(...['i', 'o', 'u', 'ü'].map((v) => s.lastIndexOf(v)));
  if (at < 0) return s; // 'm', 'hm', 'ng'
  return s.slice(0, at) + MARKS[s[at]][Number(tone) - 1] + s.slice(at + 1);
}
const TONE_OF = new Map(Object.values(MARKS).flatMap((m) => [...m].map((c, i) => [c, i + 1] as const)));
export const toneOf = (syl: string) => [...syl].map((c) => TONE_OF.get(c)).find(Boolean) ?? 5;

const squash = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}]/gu, '');
/** Tách phiên âm cả câu theo từng chữ, dựa vào các âm có thể có của mỗi chữ. Không khớp thì trả về null. */
export function align(zh: string, py: string, readings: (c: string) => Iterable<string>): string[] | null {
  const chars = hanOf(zh);
  const text = squash(py);
  const go = (i: number, at: number): string[] | null => {
    if (i === chars.length) return at === text.length ? [] : null;
    for (const r of readings(chars[i])) {
      if (!r || !text.startsWith(r, at)) continue;
      const rest = go(i + 1, at + r.length);
      if (rest) return [r, ...rest];
    }
    return null;
  };
  return go(0, 0);
}

/** Biến thanh của 不 và 一: app ghi đúng thanh đọc thật, nên thanh phải hợp với chữ đứng sau. */
export function sandhiError(zh: string, syls: string[]): string | null {
  const chars = hanOf(zh);
  for (let i = 0; i < chars.length; i++) {
    const next = syls[i + 1] ? toneOf(syls[i + 1]) : 0;
    const t = toneOf(syls[i]);
    if (chars[i] === '不' && t !== 5 && t !== (next === 4 ? 2 : 4)) return `不 trước thanh ${next} phải là ${next === 4 ? 'bú' : 'bù'}`;
    if (chars[i] === '一' && next) {
      const number = (i > 0 && '第期十二三四五六七八九零'.includes(chars[i - 1])) || '月号二三四五六七八九十'.includes(chars[i + 1]);
      const want = number ? 1 : next === 4 || chars[i + 1] === '个' ? 2 : 4;
      if (t !== want) return `一 trước "${chars[i + 1]}" phải là thanh ${want}`;
    }
  }
  return null;
}
