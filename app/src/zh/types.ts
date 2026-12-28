export interface ZhSentence { zh: string; py: string; vi: string }
export interface ZhWord { id: string; w: string; py: string; vi: string; icon: string; hv: string; ex: ZhSentence; lesson: number }
export interface ZhGrammar { title: string; note: string; examples: (ZhSentence & { parts: string[] })[] }
export interface ZhLesson { no: number; zh: string; vi: string; icon: string; words: ZhWord[]; grammar: ZhGrammar[]; talk: (ZhSentence & { who: string })[] }
/** Đường giữa của từng nét, theo khung 109×109 như ô viết Kanji. */
export type ZhStrokes = Record<string, string[]>;
