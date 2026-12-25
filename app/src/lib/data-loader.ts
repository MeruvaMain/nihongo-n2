// Tải manifest + gói dữ liệu theo cấp vào IndexedDB (F-81). Tiến độ khớp theo id nên không bị mất khi cập nhật.
import { contentDb, db, type ContentRow } from './db';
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
/** Nạp sẵn cả N4 (kính ngữ nền) và N3–N1 để tra cứu/tự học trước; lộ trình vẫn chỉ đưa mục mới theo tuần. */
export function levelsNeeded(_week: number): string[] {
  return ['n4', 'n3', 'n2', 'n1'];
}

async function fetchPack(manifest: Manifest, lvl: string): Promise<ContentRow[] | null> {
  const pack = manifest.packs[lvl];
  if (!pack) return null;
  const files = await Promise.all(
    Object.entries(pack.files).map(async ([key, file]) =>
      (await getJson<{ id: string }[]>(file)).map((it) => ({ id: it.id, kind: FILE_KIND[key], level: lvl, data: it }) as ContentRow)
    )
  );
  return files.flat();
}

async function savePack(lvl: string, rows: ContentRow[]) {
  await contentDb.transaction('rw', contentDb.content, async () => {
    await contentDb.content.where('level').equals(lvl).delete();
    await contentDb.content.bulkPut(rows);
  });
}

export async function installData(manifest: Manifest, levels: string[]) {
  // Tải hết cùng lúc rồi mới ghi: nhanh hơn, và mất mạng giữa chừng thì dữ liệu cũ còn nguyên.
  const [curriculum, packs] = await Promise.all([getJson<Curriculum>(manifest.curriculum), Promise.all(levels.map((l) => fetchPack(manifest, l)))]);
  for (const [i, rows] of packs.entries()) if (rows) await savePack(levels[i], rows);
  await contentDb.meta.bulkPut([
    { key: 'manifest', value: manifest },
    { key: 'curriculum', value: curriculum },
    { key: 'levels', value: levels }
  ]);
}

/** Kiểm tra bản dữ liệu mới khi có mạng. Trả về phiên bản mới nếu đã cập nhật. */
export async function checkForUpdate(week: number): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const manifest = await getJson<Manifest>('manifest.json');
  const cur = (await contentDb.meta.get('manifest'))?.value as Manifest | undefined;
  const have = ((await contentDb.meta.get('levels'))?.value as string[] | undefined) ?? [];
  const need = [...new Set([...have, ...levelsNeeded(week)])].filter((l) => manifest.packs[l]);
  const missing = need.filter((l) => !have.includes(l));
  if (cur?.dataVersion === manifest.dataVersion && !missing.length) return null;
  await installData(manifest, need);
  return manifest.dataVersion;
}

export async function loadContent(week: number): Promise<ContentStore> {
  if (!(await contentDb.meta.get('manifest'))) {
    const manifest = await getJson<Manifest>('manifest.json');
    await installData(manifest, levelsNeeded(week).filter((l) => manifest.packs[l]));
  }
  const manifest = (await contentDb.meta.get('manifest'))!.value as Manifest;
  const curriculum = (await contentDb.meta.get('curriculum'))!.value as Curriculum;
  const levels = ((await contentDb.meta.get('levels'))?.value as string[]) ?? [];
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
  const all = await contentDb.content.toArray();
  for (const row of all) {
    const map = (row.kind === 'question' ? store.questions : store[row.kind]) as Map<string, unknown>;
    map.set(row.id, row.data);
  }
  await moveMergedVocab(store);
  return store;
}

/** Từ trùng đã gộp: chuyển thẻ ôn, lịch sử ôn và lỗi sai của id cũ sang id được giữ (không mất tiến độ). */
async function moveMergedVocab(store: ContentStore) {
  const to = new Map<string, string>();
  for (const v of store.vocab.values()) for (const old of v.formerIds ?? []) if (!store.vocab.has(old)) to.set(old, v.id);
  if (!to.size) return;
  const olds = [...to.keys()];
  const cards = await db.cards.where('itemId').anyOf(olds).toArray();
  const mistakes = (await db.mistakes.toArray()).filter((m) => m.skill === 'vocab' && to.has(m.refId));
  const reviews = await db.reviews.where('itemId').anyOf(olds).count();
  if (!cards.length && !mistakes.length && !reviews) return;
  await db.transaction('rw', db.cards, db.reviews, db.mistakes, async () => {
    for (const c of cards) {
      const itemId = to.get(c.itemId)!;
      const id = itemId + c.id.slice(c.itemId.length);
      await db.cards.delete(c.id);
      if (!(await db.cards.get(id))) await db.cards.put({ ...c, id, itemId });
    }
    await db.reviews
      .where('itemId')
      .anyOf(olds)
      .modify((r) => {
        const itemId = to.get(r.itemId)!;
        r.cardId = itemId + r.cardId.slice(r.itemId.length);
        r.itemId = itemId;
      });
    for (const m of mistakes) {
      const refId = to.get(m.refId)!;
      const id = 'vocab:' + refId;
      await db.mistakes.delete(m.id);
      if (!(await db.mistakes.get(id))) await db.mistakes.put({ ...m, id, refId });
    }
  });
}
