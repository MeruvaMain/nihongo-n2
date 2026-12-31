// Kho mở rộng (đời sống, nhóm dễ nhầm, bộ từ, mẫu ngữ pháp thêm) → data/build/extra.json.
// Soát với từ điển trước, có lỗi thì dừng. Ghép thêm câu ví dụ cho từ vựng và nối mẫu ngữ pháp trong giáo trình với nhóm so sánh.
import { writeFileSync } from 'node:fs';
import type { ExtraFile } from '../app/src/lib/extra-types';
import type { Grammar, Kanji, Vocab } from '../app/src/lib/types';
import { checkExtra, loadDict } from './check-extra';
import { listFiles, p, readJson, stripFurigana } from './common';
import { allLines, readExtra } from './extra-source';
import { matchExamples, type Line } from './more-examples';

/** Cặp "từ|đoạn trong câu" ghép đúng chữ nhưng khác nghĩa trong app, đã soát bằng mắt. */
const SKIP = ['別に|', 'レギュラー|', '添える|ご期待に添える'];

const x = readExtra();
const dict = loadDict();
const { errors } = checkExtra(x, dict);
if (errors.length) { console.error(`build-extra: ${errors.length} lỗi\n${errors.join('\n')}`); process.exit(1); }

const pack = <T,>(re: RegExp) => listFiles(p('data/build'), '.json').filter((f) => re.test(f)).flatMap((f) => readJson<T[]>(f));
// từ và mẫu của giáo trình N5–N4 (có unit) đã có ví dụ riêng, không ghép thêm
const vocab = pack<Vocab>(/vocab-n\d\.json$/).filter((v) => !v.unit);
const grammar = listFiles(p('data/build'), '.json').filter((f) => /grammar-n\d\.json$/.test(f)).flatMap((f) => readJson<Grammar[]>(f)).filter((g) => !g.unit);

// Nguồn câu: kho mở rộng, ví dụ ngữ pháp, ví dụ của từ khác. Hai loại sau đã có sẵn trong app nên chỉ ghi chỗ tìm.
const lines: (Line & { ref?: string })[] = [
  ...allLines(x).filter((l) => l.kind === 'câu').map((l) => ({ ja: l.ja, vi: l.vi })),
  ...grammar.flatMap((g) => g.examples.map((e, i) => ({ ja: e.ja, vi: e.vi, ref: `g:${g.id}:${i}` }))),
  ...vocab.flatMap((v) => v.examples.slice(0, 1).map((e) => ({ ja: e.ja, vi: e.vi, own: v.id, ref: `v:${v.id}` })))
];
const more: ExtraFile['more'] = {};
for (const [id, at] of matchExamples(vocab, lines, dict.words, SKIP)) more[id] = at.map((i) => lines[i].ref ?? [lines[i].ja, lines[i].vi]);

// Mẫu trong giáo trình ↔ nhóm so sánh: chỉ nối khi hai cách viết mẫu trùng nhau hoàn toàn sau khi bỏ dấu 〜 và khoảng trắng.
const forms = (s: string) => stripFurigana(s).replace(/[（(][^）)]*[）)]/g, '').split(/[／/・、]/).map((t) => t.replace(/[〜～~\s…]/g, '')).filter(Boolean);
/** Cùng chữ nhưng khác cách dùng với nhóm so sánh: mẫu → từ khóa trong tên nhóm được phép nối. */
const ONLY: Record<string, string> = { '〜まで／〜までに': '-', '〜も／〜しか〜ない（数量）': 'Chỉ:' };
const groupsOf = new Map<string, string[]>();
for (const g of x.patterns) for (const it of g.items) for (const f of forms(it.w)) groupsOf.set(f, [...(groupsOf.get(f) ?? []), g.id]);
const compare: ExtraFile['compare'] = {};
for (const g of [...grammar, ...x.grammar]) {
  const only = ONLY[g.pattern];
  const ids = only ? x.patterns.filter((q) => q.title.startsWith(only)).map((q) => q.id) : [...new Set(forms(g.pattern).flatMap((f) => groupsOf.get(f) ?? []))];
  if (ids.length) compare[g.id] = ids;
}

// Âm Hán Việt cho chữ trong hai loại nhóm Kanji (chữ dễ nằm ở kho chữ phụ của phần tra cứu)
const lite = readJson<Record<string, [string]>>(p('data/build/kanji-lite.json'));
const known = new Map(pack<Kanji>(/kanji-n\d\.json$/).map((k) => [k.char, k.hanViet]));
const hv: ExtraFile['hv'] = {};
for (const c of new Set([...x.kanjiAlike.flatMap((g) => g.items.map((i) => i[0])), ...x.kanjiSound.flatMap((g) => g.chars)])) {
  const v = known.get(c) || lite[c]?.[0];
  if (v) hv[c] = v;
  else console.log(`build-extra: thiếu âm Hán Việt của ${c}`);
}

const out: ExtraFile = { ...x, more, compare, hv };
writeFileSync(p('data/build/extra.json'), JSON.stringify(out), 'utf8');
if (process.argv.includes('--show')) {
  const byId = new Map(vocab.map((v) => [v.id, v]));
  const text = (r: string | [string, string]) => (typeof r === 'string' ? stripFurigana(lines.find((l) => l.ref === r)!.ja) : stripFurigana(r[0]));
  for (const [id, rs] of Object.entries(more)) { const v = byId.get(id)!; console.log(`${v.word}（${v.reading}）${v.meaningVi.join('; ')} ⇒ ${rs.map(text).join('／')}`); }
  for (const [id, gs] of Object.entries(compare)) console.log(`MẪU ${[...grammar, ...x.grammar].find((g) => g.id === id)!.pattern} ⇒ ${gs.map((i) => x.patterns.find((g) => g.id === i)!.title).join(' / ')}`);
}
const n = Object.values(more).reduce((a, b) => a + b.length, 0);
console.log(`build-extra: ${x.life.length} tình huống, ${x.words.length + x.patterns.length + x.homophones.length} nhóm so sánh, ${x.grammar.length} mẫu thêm, ${Object.keys(more).length} từ có thêm ${n} câu, ${Object.keys(compare).length} mẫu nối nhóm so sánh`);
