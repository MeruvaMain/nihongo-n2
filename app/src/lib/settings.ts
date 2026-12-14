import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';

export interface Settings {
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
  ttsRate: number;
  tiktokStart: string | null;
  lastBackup: string | null;
  draftPromptDismissed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  newVocabPerDay: 10,
  newKanjiPerDay: 5,
  newGrammarPerDay: 2,
  maxReviewsPerDay: 150, // ~25 phút với ~10 giây/thẻ
  cardRecall: true,
  cardListen: false,
  cardCompound: true,
  furigana: true,
  includeDraft: false,
  theme: 'auto',
  ttsRate: 1,
  tiktokStart: null,
  lastBackup: null,
  draftPromptDismissed: false
};

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('settings');
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}

export async function updateSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  await db.settings.put({ key: 'settings', value: { ...cur, ...patch } });
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings, []);
}
