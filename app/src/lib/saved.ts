// Từ đã lưu (☆): từ gặp ở bất cứ đâu, kể cả ngoài gói học. Không vào lịch ôn, chỉ để xem lại và nghe.
// Nằm trong bảng settings nên đi cùng file sao lưu.
import { useLiveQuery } from 'dexie-react-hooks';
import { ownKey } from './member';
import { db } from './db';

export interface SavedWord {
  word: string;
  reading: string;
  meaning: string;
  /** id trong gói học, nếu có trang chi tiết. */
  id?: string;
  ts: number;
}
const KEY = 'saved-words';
export const savedKey = (w: { word: string; reading: string }) => `${w.word}|${w.reading}`;

export async function getSaved(): Promise<SavedWord[]> {
  const v = (await db.settings.get(KEY))?.value;
  return Array.isArray(v) ? (v as SavedWord[]) : [];
}
export const useSaved = () => useLiveQuery(getSaved, []);

/** Lưu nếu chưa có, bỏ lưu nếu đã có. */
export function toggleSaved(w: Omit<SavedWord, 'ts'>) {
  return db.transaction('rw', db.settings, async () => {
    const list = await getSaved();
    const rest = list.filter((x) => savedKey(x) !== savedKey(w));
    await db.settings.put({ key: KEY, value: rest.length < list.length ? rest : [{ ...w, ts: Date.now() }, ...list] });
  });
}

// ----- Từ khóa tra gần đây: chỉ nhớ trên máy này -----
const RECENT = ownKey('recent-search');
export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export function rememberSearch(q: string) {
  const s = q.trim();
  if (!s || s.length > 30) return;
  localStorage.setItem(RECENT, JSON.stringify([s, ...recentSearches().filter((x) => x !== s)].slice(0, 8)));
}
export const clearRecent = () => localStorage.removeItem(RECENT);
