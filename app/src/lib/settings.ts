import { useLiveQuery } from 'dexie-react-hooks';
import { COURSE_LEVELS, type CourseLevel } from './course';
import { db, zhDb, type AppDb } from './db';

/** Nhịp học: quyết định độ dài phiên và số mục mới mỗi ngày. */
export type Pace = 'light' | 'normal' | 'full';
type PaceNumbers = Pick<Settings, 'newVocabPerDay' | 'newKanjiPerDay' | 'newGrammarPerDay' | 'maxReviewsPerDay' | 'cardRecall' | 'cardCompound'>;

export const PACES: Record<Pace, { label: string; minutes: number; hint: string; numbers: PaceNumbers }> = {
  light: {
    label: 'Nhẹ',
    minutes: 15,
    hint: 'để giữ thói quen mỗi ngày',
    numbers: { newVocabPerDay: 5, newKanjiPerDay: 2, newGrammarPerDay: 2, maxReviewsPerDay: 50, cardRecall: false, cardCompound: false }
  },
  normal: {
    label: 'Vừa',
    minutes: 30,
    hint: 'khi đã học đều 1–2 tuần',
    numbers: { newVocabPerDay: 10, newKanjiPerDay: 3, newGrammarPerDay: 2, maxReviewsPerDay: 100, cardRecall: false, cardCompound: false }
  },
  full: {
    label: 'Đủ',
    minutes: 60,
    hint: 'giai đoạn luyện thi',
    numbers: { newVocabPerDay: 10, newKanjiPerDay: 5, newGrammarPerDay: 2, maxReviewsPerDay: 150, cardRecall: true, cardCompound: true }
  }
};

export interface Settings {
  /** Cấp đang học: giáo trình, bài mới và câu hỏi đều theo cấp này. */
  level: CourseLevel;
  pace: Pace;
  newVocabPerDay: number;
  newKanjiPerDay: number;
  newGrammarPerDay: number;
  maxReviewsPerDay: number;
  cardRecall: boolean;
  cardListen: boolean;
  cardCompound: boolean;
  furigana: boolean;
  includeDraft: boolean;
  theme: 'auto' | 'light' | 'dark';
  /** Khung cảnh Nhật làm chủ đề: 'daily' (mỗi ngày một nơi) hoặc id trong landmarks.ts. */
  landmark: string;
  ttsRate: number;
  tiktokStart: string | null;
  lastBackup: string | null;
  draftPromptDismissed: boolean;
  /** Chấm thẻ bằng 2 nút Chưa nhớ / Nhớ rồi thay vì 4 nút. */
  simpleGrades: boolean;
  /** Hình minh họa cho từ, chữ, ngữ pháp, bài nghe. */
  pictures: boolean;
  /** Hoạt ảnh; tắt thì hình đứng yên. */
  motion: boolean;
  /** Tiếng mở cảnh trước bài nghe (chuông điện thoại, chuông trường…). */
  sounds: boolean;
  /** Giờ điền sẵn khi tạo lời nhắc trong lịch, dạng HH:MM. */
  reminderTime: string;
  /** Đã từ chối gợi ý tăng nhịp học. */
  rampDismissed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  level: 'N3',
  pace: 'light',
  ...PACES.light.numbers,
  cardListen: false,
  furigana: true,
  includeDraft: false,
  theme: 'auto',
  landmark: 'daily',
  ttsRate: 1,
  tiktokStart: null,
  lastBackup: null,
  draftPromptDismissed: false,
  simpleGrades: true,
  pictures: true,
  motion: true,
  sounds: true,
  reminderTime: '20:30',
  rampDismissed: false
};

/**
 * Cài đặt lưu trước khi có "nhịp học" (kể cả file sao lưu cũ): số nào còn đúng mặc định cũ (= nhịp Đủ) thì chuyển
 * sang nhịp Nhẹ, số nào người học đã tự chỉnh thì giữ nguyên.
 */
export function resolveSettings(stored: Partial<Settings> | undefined): Settings {
  const s = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  if (stored && !stored.pace) {
    const old: Record<string, unknown> = PACES.full.numbers;
    const light: Record<string, unknown> = PACES.light.numbers;
    for (const k of Object.keys(old)) if ((stored as Record<string, unknown>)[k] === old[k]) (s as unknown as Record<string, unknown>)[k] = light[k];
  }
  return s;
}

/** Mỗi tiếng giữ cài đặt riêng. Tiếng Trung chưa chỉnh gì thì theo cài đặt đang có của tiếng Nhật. */
export async function getSettings(d: AppDb = db): Promise<Settings> {
  const row = (await d.settings.get('settings')) ?? (d === zhDb ? await db.settings.get('settings') : undefined);
  return resolveSettings(row?.value as Partial<Settings> | undefined);
}

export async function updateSettings(patch: Partial<Settings>, d: AppDb = db) {
  const cur = await getSettings(d);
  await d.settings.put({ key: 'settings', value: { ...cur, ...patch } });
}

/** Người mới nhận khung: lần mở đầu tiên vào thẳng giáo trình của cấp đã chọn. */
const START_LEVEL = 'start-level';
export const setStartLevel = (level: CourseLevel | null) => (level ? localStorage.setItem(START_LEVEL, level) : localStorage.removeItem(START_LEVEL));
export async function applyStartLevel() {
  const level = COURSE_LEVELS.find((l) => l === localStorage.getItem(START_LEVEL));
  if (level) await updateSettings({ level });
  setStartLevel(null);
}

export const setPace = (pace: Pace) => updateSettings({ pace, ...PACES[pace].numbers });

export function useSettings(d: AppDb = db): Settings | undefined {
  return useLiveQuery(() => getSettings(d), [d]);
}
