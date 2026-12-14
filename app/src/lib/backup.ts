// F-80: xuất / nhập toàn bộ tiến độ ra file JSON.
import { db, PROGRESS_TABLES } from './db';
import { todayKey } from './dates';
import { updateSettings } from './settings';

export interface BackupFile {
  app: 'nihongo-n2';
  format: 1;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

export async function exportBackup(): Promise<BackupFile> {
  await updateSettings({ lastBackup: todayKey() });
  const tables: Record<string, unknown[]> = {};
  for (const t of PROGRESS_TABLES) tables[t] = await db.table(t).toArray();
  return { app: 'nihongo-n2', format: 1, exportedAt: new Date().toISOString(), tables };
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
  await db.transaction('rw', PROGRESS_TABLES.map((t) => db.table(t)), async () => {
    for (const t of PROGRESS_TABLES) {
      await db.table(t).clear();
      const rows = data.tables[t];
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows);
    }
  });
  return Object.fromEntries(PROGRESS_TABLES.map((t) => [t, data.tables[t]?.length ?? 0]));
}

export async function resetProgress() {
  await db.transaction('rw', PROGRESS_TABLES.filter((t) => t !== 'settings').map((t) => db.table(t)), async () => {
    for (const t of PROGRESS_TABLES) if (t !== 'settings') await db.table(t).clear();
  });
}
