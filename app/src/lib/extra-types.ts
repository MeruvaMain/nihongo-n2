// Kho mở rộng: đời sống, nhóm dễ nhầm, bộ từ, mẫu ngữ pháp thêm. Nằm ngoài giáo trình nên không làm đổi số bài học hay tiến độ.
import type { Grammar, Level } from './types';

/** [câu tiếng Nhật có furigana, nghĩa] */
export type Line = [string, string];
/** [từ, cách đọc, nghĩa] */
export type Word3 = [string, string, string];

export interface LifeScene {
  id: string;
  icon: string;
  group: string;
  vi: string;
  ja: string;
  words: Word3[];
  hear: Line[];
  say: Line[];
  /** [người nói, câu, nghĩa] */
  talk: [string, string, string][];
  tips: string[];
}
export interface LifeMonth {
  month: number;
  vi: string;
  /** Tên cổ của tháng: 睦月[むつき] */
  old: string;
  /** Ngày nghỉ lễ: [ngày, tên, nghĩa] */
  days: [string, string, string][];
  /** Ngày đáng nhớ nhưng vẫn đi làm, đi học. */
  events: [string, string, string][];
  words: Word3[];
  say: Line[];
  tips: string[];
}
export interface AlikeItem {
  w: string;
  r: string;
  note: string;
  ja: string;
  vi: string;
}
export interface AlikeGroup {
  id: string;
  level: Level;
  title: string;
  items: AlikeItem[];
  tip?: string;
}
export interface KanjiAlike {
  /** [chữ, từ, cách đọc, nghĩa] */
  items: [string, string, string, string][];
  tip?: string;
}
export interface KanjiSound {
  part: string;
  on: string;
  chars: string[];
  other?: string;
}
/** [từ, cách đọc, nghĩa, câu ví dụ, nghĩa câu] */
export type SetItem = [string, string, string, string, string];
export interface WordSet {
  id: string;
  title: string;
  note: string;
  items: SetItem[];
}
export interface VerbPair {
  /** tự động từ (việc tự xảy ra) */
  self: Word3;
  selfEx: Line;
  /** tha động từ (ai đó làm) */
  act: Word3;
  actEx: Line;
}
export interface PhraseGroup {
  title: string;
  /** [cụm có furigana, nghĩa, câu, nghĩa câu] */
  items: [string, string, string, string][];
}
/** Cách nói tương đương (dạng 言い換え trong đề) */
export interface Paraphrase {
  w: string;
  r: string;
  same: string;
  vi: string;
  ex: Line;
}
/** Một từ nhiều nghĩa */
export interface MultiSense {
  w: string;
  r: string;
  vi: string;
  /** [nghĩa, câu, nghĩa câu] */
  uses: [string, string, string][];
}
export interface Affix {
  form: string;
  reading: string;
  vi: string;
  words: Word3[];
}
export interface Counter {
  unit: string;
  use: string;
  /** Cách đọc 1–10; [cách đọc, 1 nếu biến âm hoặc đọc riêng] */
  reads: [string, number][];
  ask: [string, number];
  ex: Line;
  note?: string;
}
export interface Keigo {
  word: Word3;
  /** Tôn kính: hành động của đối phương */
  up: string;
  /** Khiêm nhường: hành động của mình */
  down: string;
  upEx?: Line;
  downEx?: Line;
}
export interface Extra {
  life: LifeScene[];
  months: LifeMonth[];
  words: AlikeGroup[];
  patterns: AlikeGroup[];
  homophones: AlikeGroup[];
  kanjiAlike: KanjiAlike[];
  kanjiSound: KanjiSound[];
  kanjiWords: Record<string, Word3[]>;
  sets: WordSet[];
  verbPairs: VerbPair[];
  phrases: PhraseGroup[];
  paraphrase: { title: string; items: Paraphrase[] }[];
  multi: MultiSense[];
  affix: Affix[];
  counters: Counter[];
  keigo: Keigo[];
  grammar: Grammar[];
}
/** Nội dung file extra.json: kho mở rộng cùng các chỗ nối với giáo trình. */
export interface ExtraFile extends Extra {
  /** Âm Hán Việt của các chữ trong nhóm Kanji dễ nhầm và nhóm cùng âm. */
  hv: Record<string, string>;
  /** id từ vựng → câu ví dụ thêm: 'v:<id từ>' | 'g:<id mẫu>:<thứ tự>' (có sẵn trong app) hoặc [câu, nghĩa] */
  more: Record<string, (string | Line)[]>;
  /** id mẫu ngữ pháp → các nhóm so sánh (patterns) có mẫu đó */
  compare: Record<string, string[]>;
}
