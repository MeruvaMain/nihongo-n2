import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';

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

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('settings');
  return resolveSettings(row?.value as Partial<Settings> | undefined);
}

export async function updateSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  await db.settings.put({ key: 'settings', value: { ...cur, ...patch } });
}

export const setPace = (pace: Pace) => updateSettings({ pace, ...PACES[pace].numbers });

export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings, []);
}
