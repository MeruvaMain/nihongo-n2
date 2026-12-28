// F-80: xuất / nhập toàn bộ tiến độ ra file JSON.
import { db, PROGRESS_TABLES, zhDb, type AppDb } from './db';
import { todayKey } from './dates';
import type { Lang } from './lang';
import { updateSettings } from './settings';

export interface BackupFile {
  app: 'nihongo-n2';
  format: 1;
  exportedAt: string;
  /** Tiến độ tiếng Nhật. File sao lưu riêng tiếng Trung thì không có. */
  tables?: Record<string, unknown[]>;
  /** Tiến độ tiếng Trung. */
  zh?: Record<string, unknown[]>;
}

async function dump(d: AppDb) {
  const out: Record<string, unknown[]> = {};
  for (const t of PROGRESS_TABLES) out[t] = await d.table(t).toArray();
  return out;
}
const restore = (d: AppDb, tables: Record<string, unknown[]>) =>
  d.transaction('rw', PROGRESS_TABLES.map((t) => d.table(t)), async () => {
    for (const t of PROGRESS_TABLES) {
      await d.table(t).clear();
      const rows = tables[t];
      if (Array.isArray(rows) && rows.length) await d.table(t).bulkPut(rows);
    }
  });

/** Sao lưu một tiếng; bỏ trống `lang` thì lấy cả hai (dùng trước khi để trống khung). */
export async function exportBackup(lang?: Lang): Promise<BackupFile> {
  if (lang !== 'zh') await updateSettings({ lastBackup: todayKey() });
  if (lang === 'zh') await updateSettings({ lastBackup: todayKey() }, zhDb);
  return { app: 'nihongo-n2', format: 1, exportedAt: new Date().toISOString(), ...(lang !== 'zh' && { tables: await dump(db) }), ...(lang !== 'ja' && { zh: await dump(zhDb) }) };
}

export async function downloadBackup(lang?: Lang) {
  const data = await exportBackup(lang);
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${lang === 'zh' ? 'tieng-trung' : 'nihongo'}-backup-${todayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Chỉ thay phần có trong file: file tiếng nào thì thay tiếng đó. Trả về số dòng đã nhập. */
export async function importBackup(json: string) {
  const data = JSON.parse(json) as BackupFile;
  if (data.app !== 'nihongo-n2' || !(data.tables || data.zh)) throw new Error('File không phải bản sao lưu của app này');
  if (data.tables) await restore(db, data.tables);
  if (data.zh) await restore(zhDb, data.zh);
  const count = (t: string) => (data.tables?.[t]?.length ?? 0) + (data.zh?.[t]?.length ?? 0);
  return { cards: count('cards'), reviews: count('reviews'), sessions: count('sessions'), langs: [data.tables && 'tiếng Nhật', data.zh && 'tiếng Trung'].filter(Boolean).join(' và ') };
}

export async function resetProgress(lang: Lang) {
  const d = lang === 'zh' ? zhDb : db;
  await d.transaction('rw', PROGRESS_TABLES.filter((t) => t !== 'settings').map((t) => d.table(t)), async () => {
    for (const t of PROGRESS_TABLES) if (t !== 'settings') await d.table(t).clear();
  });
}
