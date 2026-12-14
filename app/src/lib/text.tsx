// Hiển thị tiếng Nhật với furigana dạng 漢字[かんじ] → <ruby>.
import { Fragment } from 'react';

export interface Seg { t: string; rt?: string }
const FURI_RE = /([\u3400-\u4dbf\u4e00-\u9fff々〆ヶ]+)\[([^\]]+)\]/g;

export function parseFurigana(s: string): Seg[] {
  const out: Seg[] = [];
  let last = 0;
  for (const m of s.matchAll(FURI_RE)) {
    if (m.index! > last) out.push({ t: s.slice(last, m.index) });
    out.push({ t: m[1], rt: m[2] });
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push({ t: s.slice(last) });
  return out;
}

export const plain = (s: string) => s.replace(/\[[^\]]*\]/g, '');

export function Ja({ text, furigana = true, className = '' }: { text: string; furigana?: boolean; className?: string }) {
  return (
    <span className={`ja ${className}`} lang="ja">
      {parseFurigana(text).map((s, i) =>
        s.rt && furigana ? (
          <ruby key={i}>
            {s.t}
            <rt>{s.rt}</rt>
          </ruby>
        ) : (
          <Fragment key={i}>{s.t}</Fragment>
        )
      )}
    </span>
  );
}
