// Kiểu dữ liệu dùng chung cho app và script dữ liệu.

export type Level = 'N4' | 'N3' | 'N2' | 'N1';

export interface Example {
  ja: string; // có thể chứa furigana dạng 漢字[かんじ]
  vi: string;
  source: string;
}

export interface Vocab {
  id: string;
  jmdictId?: string;
  word: string;
  reading: string;
  jlpt: Level;
  pos: string[];
  meaningVi: string[];
  meaningEn: string[];
  hanViet?: string;
  /** Cách viết khác của cùng từ (đã gộp). */
  variants?: string[];
  /** Id cũ đã gộp vào từ này: thẻ ôn của id cũ được chuyển sang id này. */
  formerIds?: string[];
  kanji: string[];
  examples: Example[];
  topics: string[];
  week: number;
  source: string;
  license?: string;
  reviewed: boolean;
}

export interface Kanji {
  id: string;
  char: string;
  on: string[];
  kun: string[];
  hanViet: string;
  strokes: number;
  meaningVi: string;
  jlpt: Level;
  strokeSvg: string;
  words: string[];
  /** Từ cơ bản N5–N4 chứa chữ này (không thuộc kho từ vựng đang học) */
  basicWords?: { word: string; reading: string; meaningVi: string }[];
  week: number;
  source: string;
  license?: string;
  reviewed: boolean;
}

export interface Grammar {
  id: string;
  pattern: string;
  level: Level;
  connection: string[];
  meaningVi: string;
  nuance: string;
  confusedWith: string[];
  examples: Example[];
  week: number;
  source: string;
  reviewed: boolean;
}

export type ReadingType = 'short' | 'medium' | 'long' | 'integrated' | 'thematic' | 'info';

export interface GlossaryEntry {
  word: string;
  reading: string;
  meaningVi: string;
  vocabId?: string;
}

export interface Reading {
  id: string;
  title: string;
  type: ReadingType;
  level: Level;
  charCount: number;
  targetMinutes: number;
  vocabIds: string[];
  glossary: GlossaryEntry[];
  week: number;
  body: string;
  source: string;
  reviewed: boolean;
}

export type Skill = 'vocab' | 'kanji' | 'grammar' | 'reading' | 'listening';

export interface Question {
  id: string;
  skill: Skill;
  format: string; // kanji-reading | context | grammar-select | grammar-order | grammar-passage | reading-*
  refId?: string;
  set?: string; // vd: test-w01
  stem: string;
  /** Bài nghe: lời thoại đọc bằng TTS, mỗi lượt một dòng, có thể mở đầu bằng "男：" / "女：". */
  script?: string;
  options: string[];
  answer: number;
  explanationVi: string;
  week: number;
  source: string;
  reviewed: boolean;
}

export interface CurriculumWeek {
  week: number;
  start: string; // YYYY-MM-DD (thứ 2)
  phase: number;
  focus: string;
  targets: { vocab: number; kanji: number; grammar: number; reading: number };
  content: { vocab: string[]; kanji: string[]; grammar: string[]; reading: string[]; questions: string[] };
  mistakesReview?: boolean;
}

export interface Curriculum {
  start: string;
  exam: string;
  phases: { phase: number; name: string; weeks: [number, number]; level: Level }[];
  weeks: CurriculumWeek[];
}

export interface Manifest {
  dataVersion: string;
  builtAt: string;
  curriculum: string;
  packs: Record<string, { level: Level; files: Record<'vocab' | 'kanji' | 'grammar' | 'reading' | 'questions', string>; counts: Record<string, number> }>;
}

export type ContentKind = 'vocab' | 'kanji' | 'grammar' | 'reading' | 'question';
