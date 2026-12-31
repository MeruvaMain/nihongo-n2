// Câu hỏi trắc nghiệm: từ file câu hỏi hoặc sinh tự động từ dữ liệu học.
import { withRuby } from './ruby';
import type { Example, Grammar, Kanji, Question, Skill, Vocab } from './types';

export interface Mcq {
  id: string;
  skill: Skill;
  format: string;
  stem: string; // có thể chứa furigana
  prompt?: string; // dòng hướng dẫn tiếng Việt
  audio?: string; // đọc bằng TTS (phần nghe)
  transcript?: string; // lời thoại hiện sau khi trả lời (bài nghe soạn sẵn)
  passage?: { title: string; body: string }; // bài đọc kèm theo (đề thi thử)
  options: string[];
  answer: number;
  explanationVi: string;
  refId?: string;
  questionId?: string;
  /** Cấp JLPT của câu soạn sẵn. Câu sinh từ từ vựng không có, vì đã tính ở thẻ ôn. */
  level?: string;
  /** Luyện chơi trong kho mở rộng: không ghi vào thống kê hay sổ lỗi sai. */
  free?: boolean;
}

export function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Trộn lựa chọn, giữ đúng chỉ số đáp án. Câu sắp xếp ★ cũng trộn: file lưu các mảnh theo thứ tự đúng, nếu giữ nguyên thì lộ đáp án. */
export function shuffleOptions(q: Mcq, rnd = Math.random): Mcq {
  const idx = shuffle([0, 1, 2, 3].slice(0, q.options.length), rnd);
  return { ...q, options: idx.map((i) => q.options[i]), answer: idx.indexOf(q.answer) };
}

export const LISTEN_FORMATS: Record<string, string> = {
  'listen-task': 'Hiểu nhiệm vụ (課題理解): nghe rồi chọn việc người đó phải làm',
  'listen-point': 'Hiểu điểm chính (ポイント理解): đọc câu hỏi trước rồi nghe',
  'listen-gist': 'Hiểu khái quát (概要理解): nghe cả đoạn rồi chọn ý chính',
  'listen-say': 'Diễn đạt bằng lời (発話表現): chọn câu nên nói trong tình huống',
  'listen-reply': 'Phản hồi tức thì (即時応答): chọn câu đáp phù hợp',
  'listen-integrated': 'Hiểu tổng hợp (統合理解): nghe đoạn dài nhiều thông tin rồi so sánh, chọn'
};

/** Dòng hướng dẫn cho các dạng câu từ vựng / ngữ pháp theo đề JLPT. */
export const EXAM_FORMATS: Record<string, string> = {
  'kanji-reading': 'Đọc Kanji (漢字読み): chọn cách đọc của từ trong ｛ ｝',
  'kanji-write': 'Viết Kanji (表記): chọn chữ Hán đúng cho từ trong ｛ ｝',
  'word-formation': 'Cấu tạo từ (語形成): chọn tiền tố / hậu tố điền vào （　）',
  context: 'Điền từ theo ngữ cảnh (文脈規定): chọn từ hợp nhất cho （　）',
  paraphrase: 'Từ đồng nghĩa (言い換え類義): chọn câu có nghĩa gần nhất',
  usage: 'Cách dùng từ (用法): chọn câu dùng từ đúng nhất',
  'grammar-select': 'Chọn ngữ pháp đúng (文法形式の判断)',
  'grammar-order': 'Chọn từ đặt vào ô ★',
  'grammar-passage': 'Ngữ pháp đoạn văn (文章の文法): chọn từ điền vào ô trống của bài'
};

const READING_FORMATS: Record<string, string> = {
  'reading-short': 'Đoạn ngắn (短文)',
  'reading-medium': 'Đoạn trung bình (中文)',
  'reading-long': 'Đoạn dài (長文)',
  'reading-integrated': 'Đọc tổng hợp (統合理解)',
  'reading-thematic': 'Đọc chủ đề (主張理解)',
  'reading-info': 'Tìm thông tin (情報検索)'
};
export const formatLabel = (f: string) => (READING_FORMATS[f] ?? EXAM_FORMATS[f] ?? LISTEN_FORMATS[f] ?? f).split(':')[0];
/** Cấp của câu hỏi soạn sẵn: '1'…'4'. */
export const questionLevel = (q: Pick<Question, 'id' | 'set' | 'refId'>) =>
  q.id.match(/-n([1-5])-/)?.[1] ?? q.set?.match(/^mock-n(\d)/)?.[1] ?? q.id.match(/^q-m(\d)/)?.[1] ?? q.refId?.match(/-n(\d)-/)?.[1] ?? '3';

export const fromQuestion = (q: Question): Mcq => ({
  id: q.id,
  skill: q.skill,
  format: q.format,
  stem: q.stem,
  audio: q.script,
  transcript: q.script,
  prompt: LISTEN_FORMATS[q.format] ?? EXAM_FORMATS[q.format],
  options: q.options,
  answer: q.answer,
  explanationVi: q.explanationVi,
  refId: q.refId,
  questionId: q.id,
  level: questionLevel(q)
});

/** Các nghĩa rời của một mục, bỏ ghi chú trong ngoặc: "bố (mình)" và "bố" là một. */
const senses = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, '').split(/[;,/]/).map((x) => x.trim()).filter(Boolean);
/** Có nghĩa chung thì lựa chọn "sai" cũng đúng. */
export const sameSense = (a: string, b: string) => { const x = new Set(senses(a)); return senses(b).some((s) => x.has(s)); };

function distractors<T>(pool: T[], self: T, key: (t: T) => string, n = 3, rnd = Math.random, clash: (a: string, b: string) => boolean = () => false): string[] {
  const own = key(self);
  const seen = new Set([own]);
  const out: string[] = [];
  for (const t of shuffle(pool, rnd)) {
    const k = key(t);
    if (!seen.has(k) && !clash(own, k)) {
      seen.add(k);
      out.push(k);
      if (out.length === n) break;
    }
  }
  return out;
}

function build(base: Omit<Mcq, 'options' | 'answer'>, correct: string, wrong: string[], rnd = Math.random): Mcq | null {
  if (wrong.length < 3) return null;
  return shuffleOptions({ ...base, options: [correct, ...wrong], answer: 0 }, rnd);
}

const firstMeaning = (v: Vocab) => v.meaningVi.join('; ');
/** Mục kho bulk chưa dịch (nghĩa tiếng Anh) chỉ trộn lựa chọn với mục cùng loại, tránh lộ đáp án. */
const untranslated = (x: { source: string }) => x.source === 'tanos' || x.source === 'kanjidic-en';
const sameLang = <T extends { source: string }>(pool: T[], self: T) => pool.filter((p) => untranslated(p) === untranslated(self));

/** Mục của giáo trình N5–N4 chỉ trộn với nhau, không lấy lựa chọn từ N3–N1. */
const sameTrack = <T extends { unit?: number }>(pool: T[], self: T) => (self.unit ? pool.filter((p) => p.unit) : pool);
/** Lựa chọn cho câu hỏi cách đọc: không lấy cách đọc khác của chính từ đó, cùng đuôi kana, dài gần bằng nhau để không đoán được nhờ hình dạng. */
function readingPool(pool: Vocab[], v: Vocab) {
  const all = pool.filter((p) => p.kanji.length && p.word !== v.word);
  const tail = v.word.match(/[ぁ-ゖ]$/)?.[0];
  const enough = (list: Vocab[]) => new Set(list.map((p) => p.reading)).size > 3;
  const same = tail ? all.filter((p) => p.reading.endsWith(tail)) : [];
  const base = enough(same) ? same : all;
  const near = base.filter((p) => Math.abs(p.reading.length - v.reading.length) < 2 && p.reading !== v.reading);
  return enough(near) ? near : base;
}

export function vocabMeaningQ(v: Vocab, pool: Vocab[]): Mcq | null {
  return build(
    { id: `gen-vm-${v.id}`, skill: 'vocab', format: 'meaning', stem: withRuby(v.word, v.reading), prompt: 'Nghĩa của từ này là gì?', explanationVi: `${v.word}（${v.reading}）: ${firstMeaning(v)}${v.hanViet ? ` – ${v.hanViet}` : ''}`, refId: v.id },
    firstMeaning(v),
    distractors(sameTrack(sameLang(pool, v), v), v, firstMeaning, 3, Math.random, sameSense)
  );
}

export function vocabReadingQ(v: Vocab, pool: Vocab[]): Mcq | null {
  if (!v.kanji.length) return null;
  return build(
    { id: `gen-vr-${v.id}`, skill: 'vocab', format: 'kanji-reading', stem: v.word, prompt: 'Cách đọc đúng là?', explanationVi: `${v.word} đọc là ${v.reading} (${firstMeaning(v)}).`, refId: v.id },
    v.reading,
    distractors(readingPool(sameTrack(pool, v), v), v, (x) => x.reading)
  );
}

export function kanjiQ(k: Kanji, pool: Kanji[]): Mcq | null {
  const label = (x: Kanji) => `${x.hanViet} – ${x.meaningVi}`;
  return build(
    { id: `gen-k-${k.id}`, skill: 'kanji', format: 'kanji-meaning', stem: k.char, prompt: 'Âm Hán Việt và nghĩa của chữ này?', explanationVi: `${k.char}: ${label(k)}. On: ${k.on.join('、') || '—'} / Kun: ${k.kun.join('、') || '—'}`, refId: k.id },
    label(k),
    distractors(sameTrack(sameLang(pool, k), k), k, label)
  );
}

export function grammarMeaningQ(g: Grammar, pool: Grammar[]): Mcq | null {
  return build(
    { id: `gen-g-${g.id}`, skill: 'grammar', format: 'grammar-meaning', stem: g.pattern, prompt: 'Mẫu ngữ pháp này nghĩa là gì?', explanationVi: `${g.pattern}: ${g.meaningVi}. ${g.nuance}`, refId: g.id },
    g.meaningVi,
    distractors(sameTrack(pool, g), g, (x) => x.meaningVi, 3, Math.random, sameSense)
  );
}

/** Nghe câu → chọn bản dịch đúng. Script (câu tiếng Nhật) ẩn tới khi trả lời. */
export function listeningQ(ex: Example & { refId: string; skill: Skill }, pool: Example[], idx: number): Mcq | null {
  return build(
    { id: `gen-l-${ex.refId}-${idx}`, skill: 'listening', format: 'listen-sentence', stem: ex.ja, audio: ex.ja, prompt: 'Nghe và chọn nghĩa đúng', explanationVi: ex.vi, refId: ex.refId },
    ex.vi,
    distractors(pool, ex, (x) => x.vi)
  );
}
