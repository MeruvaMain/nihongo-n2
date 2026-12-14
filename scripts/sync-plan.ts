// Điền danh sách id nội dung (và chỉ tiêu) từng tuần trong curriculum/plan.yaml từ trường `week` của dữ liệu curated.
// Chạy sau khi thêm dữ liệu mới: npm run sync-plan
import { writeFileSync } from 'node:fs';
import { dump } from 'js-yaml';
import type { Curriculum } from '../app/src/lib/types';
import { listFiles, p, readCsv, readText, readYaml } from './common';
import { removedVocabIds } from './vocab-fixes';

const planFile = p('curriculum/plan.yaml');
const header = readText(planFile).split('\n').filter((l) => l.startsWith('#')).join('\n');
const plan = readYaml<Curriculum>(planFile);

const byWeek = (rows: { id: string; week: number | string }[]) => {
  const m = new Map<number, string[]>();
  for (const r of rows) m.set(Number(r.week), [...(m.get(Number(r.week)) ?? []), r.id]);
  return m;
};
const removed = removedVocabIds();
const vocab = byWeek(listFiles(p('data/curated/vocab-vi'), '.csv').flatMap(readCsv).filter((r) => !removed.has(r.id)) as never);
const kanji = byWeek(listFiles(p('data/curated/kanji-vi'), '.csv').flatMap(readCsv) as never);
const grammar = byWeek(listFiles(p('data/curated/grammar'), '.yaml').map((f) => readYaml<{ id: string; week: number }>(f)));
const reading = byWeek(
  listFiles(p('data/curated/reading'), '.md').map(parseFront)
);
const questions = byWeek(listFiles(p('data/curated/questions'), '.yaml').flatMap((f) => readYaml<{ id: string; week: number }[]>(f)));

function parseFront(f: string) {
  const m = readText(f).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const id = m?.[1].match(/^id:\s*(\S+)/m)?.[1] ?? '';
  const week = Number(m?.[1].match(/^week:\s*(\d+)/m)?.[1] ?? 0);
  return { id, week };
}

for (const w of plan.weeks) {
  const sort = (a: string[] = []) => [...a].sort();
  w.content = {
    vocab: sort(vocab.get(w.week)),
    kanji: sort(kanji.get(w.week)),
    grammar: sort(grammar.get(w.week)),
    reading: sort(reading.get(w.week)),
    questions: sort(questions.get(w.week))
  };
  w.targets = {
    vocab: w.content.vocab.length,
    kanji: w.content.kanji.length,
    grammar: Math.max(w.targets?.grammar ?? 0, w.content.grammar.length),
    reading: Math.max(w.targets?.reading ?? 0, w.content.reading.length)
  };
}
writeFileSync(planFile, header + '\n' + dump(plan, { flowLevel: 4, lineWidth: 200 }));
const filled = plan.weeks.filter((w) => w.content.vocab.length || w.content.grammar.length).map((w) => w.week);
console.log(`sync-plan: ${filled.length} tuần có nội dung (${filled[0] ?? '-'}–${filled.at(-1) ?? '-'})`);
