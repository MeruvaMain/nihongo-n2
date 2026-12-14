// Tải manifest + gói dữ liệu theo cấp vào IndexedDB (F-81). Tiến độ khớp theo id nên không bị mất khi cập nhật.
import { db, type ContentRow } from './db';
import type { ContentKind, Curriculum, Grammar, Kanji, Manifest, Question, Reading, Vocab } from './types';

export interface ContentStore {
  version: string;
  vocab: Map<string, Vocab>;
  kanji: Map<string, Kanji>;
  grammar: Map<string, Grammar>;
  reading: Map<string, Reading>;
  questions: Map<string, Question>;
  curriculum: Curriculum;
  levels: string[];
}

const BASE = './data/';
const FILE_KIND: Record<string, ContentKind> = { vocab: 'vocab', kanji: 'kanji', grammar: 'grammar', reading: 'reading', questions: 'question' };

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(BASE + file, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Không tải được ${file} (${res.status})`);
  return res.json() as Promise<T>;
}

/** Cấp cần có theo tuần hiện tại: N3 luôn có; N2 tải trước 1 tuần khi sắp vào giai đoạn 2 (tuần 5). */
/** Nạp sẵn cả N3–N1 để tra cứu/tự học trước; lộ trình vẫn chỉ đưa mục mới theo tuần. */
export function levelsNeeded(_week: number): string[] {
  return ['n3', 'n2', 'n1'];
}

async function installPack(manifest: Manifest, lvl: string) {
  const pack = manifest.packs[lvl];
  if (!pack) return;
  const rows: ContentRow[] = [];
  for (const [key, file] of Object.entries(pack.files)) {
    const items = await getJson<{ id: string }[]>(file);
    for (const it of items) rows.push({ id: it.id, kind: FILE_KIND[key], level: lvl, data: it });
  }
  await db.transaction('rw', db.content, async () => {
    await db.content.where('level').equals(lvl).delete();
    await db.content.bulkPut(rows);
  });
}

export async function installData(manifest: Manifest, levels: string[]) {
  const curriculum = await getJson<Curriculum>(manifest.curriculum);
  for (const lvl of levels) await installPack(manifest, lvl);
  await db.meta.bulkPut([
    { key: 'manifest', value: manifest },
    { key: 'curriculum', value: curriculum },
    { key: 'levels', value: levels }
  ]);
}

/** Kiểm tra bản dữ liệu mới khi có mạng. Trả về phiên bản mới nếu đã cập nhật. */
export async function checkForUpdate(week: number): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const manifest = await getJson<Manifest>('manifest.json');
  const cur = (await db.meta.get('manifest'))?.value as Manifest | undefined;
  const have = ((await db.meta.get('levels'))?.value as string[] | undefined) ?? [];
  const need = [...new Set([...have, ...levelsNeeded(week)])].filter((l) => manifest.packs[l]);
  const missing = need.filter((l) => !have.includes(l));
  if (cur?.dataVersion === manifest.dataVersion && !missing.length) return null;
  await installData(manifest, need);
  return manifest.dataVersion;
}

export async function loadContent(week: number): Promise<ContentStore> {
  if (!(await db.meta.get('manifest'))) {
    const manifest = await getJson<Manifest>('manifest.json');
    await installData(manifest, levelsNeeded(week).filter((l) => manifest.packs[l]));
  }
  const manifest = (await db.meta.get('manifest'))!.value as Manifest;
  const curriculum = (await db.meta.get('curriculum'))!.value as Curriculum;
  const levels = ((await db.meta.get('levels'))?.value as string[]) ?? [];
  const store: ContentStore = {
    version: manifest.dataVersion,
    vocab: new Map(),
    kanji: new Map(),
    grammar: new Map(),
    reading: new Map(),
    questions: new Map(),
    curriculum,
    levels
  };
  const all = await db.content.toArray();
  for (const row of all) {
    const map = (row.kind === 'question' ? store.questions : store[row.kind]) as Map<string, unknown>;
    map.set(row.id, row.data);
  }
  return store;
}
