// F-80: xuất / nhập toàn bộ tiến độ ra file JSON.
import { db, PROGRESS_TABLES, zhDb, type AppDb } from './db';
import { todayKey } from './dates';
import { updateSettings } from './settings';

export interface BackupFile {
  app: 'nihongo-n2';
  format: 1;
  exportedAt: string;
  tables: Record<string, unknown[]>;
  /** Tiến độ mục tiếng Trung. File cũ không có. */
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

export async function exportBackup(): Promise<BackupFile> {
  await updateSettings({ lastBackup: todayKey() });
  return { app: 'nihongo-n2', format: 1, exportedAt: new Date().toISOString(), tables: await dump(db), zh: await dump(zhDb) };
}

export async function downloadBackup() {
  const data = await exportBackup();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `nihongo-backup-${todayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importBackup(json: string) {
  const data = JSON.parse(json) as BackupFile;
  if (data.app !== 'nihongo-n2' || !data.tables) throw new Error('File không phải bản sao lưu của app này');
  await restore(db, data.tables);
  if (data.zh) await restore(zhDb, data.zh); // file cũ chưa có tiếng Trung: giữ nguyên phần đang học
  return Object.fromEntries(PROGRESS_TABLES.map((t) => [t, data.tables[t]?.length ?? 0]));
}

export async function resetProgress() {
  for (const d of [db, zhDb])
    await d.transaction('rw', PROGRESS_TABLES.filter((t) => t !== 'settings').map((t) => d.table(t)), async () => {
      for (const t of PROGRESS_TABLES) if (t !== 'settings') await d.table(t).clear();
    });
}
