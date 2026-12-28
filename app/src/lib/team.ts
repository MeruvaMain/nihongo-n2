// Bảng 11 khung và việc lưu tiến độ của khung đang mở lên Supabase. Chưa nối Supabase thì mọi thứ nằm trên máy này.
import { useSyncExternalStore } from 'react';
import Dexie from 'dexie';
import { cloudReady } from './cloud-config';
import { todayKey } from './dates';
import { BASE_DB, currentDb, forgetMember, memberId, openMember } from './member';
import { db, PROGRESS_TABLES, zhDb, zhDbName, type AppDb, type SessionRow } from './db';
import { enterLang, hereLang, HOME, TEAM, teamHash } from './lang';
import { isStudied } from './stats';
import { mergeTables, pack, unpack, type Payload, type Tables } from './sync-merge';
import * as api from './team-api';
import { codeIn, freeSlot, mergeBoard, recentDays, type MemberRow } from './team-logic';

export interface Team {
  rows: MemberRow[];
  /** local: chưa nối Supabase · link: máy này chưa mở link nhóm · on: đang nối */
  status: 'local' | 'link' | 'on';
  syncing?: boolean;
  /** Lần cuối tiến độ trên máy khớp với Supabase. */
  syncedAt?: number;
  error?: string;
}

/** Tiến độ trên máy đã khớp với bản nào trên Supabase. */
interface Link { rev: number; digest: string; at: number }

const CODE = 'team-code';
const ROWS = 'team-rows';
const savedRows = (): MemberRow[] => {
  try {
    return JSON.parse(localStorage.getItem(ROWS) ?? '[]') as MemberRow[];
  } catch {
    return [];
  }
};
const code = () => localStorage.getItem(CODE);
let state: Team = { rows: savedRows(), status: !cloudReady ? 'local' : code() ? 'on' : 'link' };
const subs = new Set<() => void>();
const patch = (p: Partial<Team>) => {
  state = { ...state, ...p };
  if (p.rows) localStorage.setItem(ROWS, JSON.stringify(p.rows));
  subs.forEach((f) => f());
};
export const useTeam = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state);
export const myRow = (rows = state.rows) => rows.find((r) => r.id === memberId);
const setMine = (p: Partial<MemberRow>) => patch({ rows: state.rows.map((r) => (r.id === memberId ? { ...r, ...p } : r)) });

export function errorText(e: unknown): string {
  const m = `${(e as Error)?.name} ${(e as Error)?.message}`;
  if (m.includes('23502')) return 'Database của nhóm chưa cập nhật cho mục tiếng Trung. Người quản lý cần chạy lại file schema.sql trên Supabase.';
  if (m.includes('team-code')) return 'Link nhóm không đúng hoặc đã được đổi. Bạn xin link mới rồi dán lại nhé.';
  if (m.includes('team-full')) return 'Nhóm đã đủ 11 người. Cần để trống một khung trước.';
  if (m.includes('slot-taken')) return 'Khung này vừa có người nhận. Bạn chọn khung khác nhé.';
  if (m.includes('sync-too-big')) return 'Tiến độ lớn quá mức lưu được. Bạn xuất file sao lưu trong Cài đặt nhé.';
  if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed|TimeoutError|AbortError/.test(m)) return 'Chưa nối được mạng. Tiến độ trên máy vẫn còn nguyên và sẽ tự lưu khi có mạng.';
  return 'Chưa lưu được lên Supabase. Tiến độ trên máy vẫn còn nguyên, app sẽ tự thử lại.';
}

// ----- Khung -----
/** Ngày học và số mục đã học của người đang mở khung, mỗi tiếng tính riêng. */
export async function mySummary() {
  const [sessions, items, zhSessions, zhLearned, zhTracker] = await Promise.all([db.sessions.toArray(), db.cards.orderBy('itemId').uniqueKeys(), zhDb.sessions.toArray(), zhDb.cards.count(), zhDb.tracker.toArray()]);
  const days = (s: SessionRow[]) => recentDays(s.filter(isStudied).map((x) => x.date), todayKey());
  return { days: days(sessions), learned: items.length, zh: { days: days(zhSessions), learned: zhLearned, lessons: zhTracker.filter((t) => t.overrides.done).length } };
}
const enter = () => {
  const l = hereLang();
  enterLang(l); // vừa đổi khung nên phần nhớ của lần mở này đã bị dọn
  location.replace(HOME[l]);
  location.reload();
};
/** Trước khi rời khung đang mở: cố lưu nốt, tối đa vài giây. Không kịp thì lần mở sau lưu tiếp. */
const flush = async () => {
  if (!memberId || state.status !== 'on') return;
  await Promise.race([sync(), new Promise((r) => setTimeout(r, 4000))]);
};

/** Nhận khung trống. Đang giữ khung bị để trống ở máy khác thì nhận lại bằng chính tiến độ đó. */
export async function claim(slot: number, name: string, level: MemberRow['level'], adopt: boolean) {
  const back = myRow()?.gone ? myRow()! : null;
  // máy còn nhớ người nhưng mất bảng: dùng lại đúng người đó, không tạo người mới bỏ rơi tiến độ
  const id = back || (memberId && !myRow()) ? memberId! : crypto.randomUUID();
  const row: MemberRow = { id, slot, name: name.trim(), level, days: back?.days ?? [], learned: back?.learned ?? 0, local: true };
  if (!back) await flush();
  let rows = state.rows;
  if (state.status === 'on') {
    try {
      rows = await api.join(code()!, row);
    } catch (e) {
      if (!/23505/.test((e as Error).message)) throw e;
      patch({ rows: mergeBoard(await api.board(code()!), state.rows, memberId) });
      throw new Error('slot-taken');
    }
  }
  const others = state.rows.filter((r) => r.id !== row.id);
  patch({ rows: state.status === 'on' ? mergeBoard(rows, others, memberId) : [...others, row].sort((a, b) => a.slot - b.slot) });
  openMember(row.id, adopt);
  enter();
}

/** Mở khung của một người đã có. */
export async function openSlot(id: string, adopt: boolean) {
  await flush();
  openMember(id, adopt);
  enter();
}

export async function editMine(p: Pick<MemberRow, 'name' | 'level'>) {
  setMine({ ...p, dirty: true });
  await running; // lượt đang chạy có thể đã gửi bản cũ đi rồi
  await sync();
}

/** Để trống khung đang mở: xóa người này và toàn bộ tiến độ, trên máy lẫn trên Supabase. */
export async function leaveMine() {
  const me = myRow();
  if (!me) return;
  leaving = true;
  try {
    await running;
    if (state.status === 'on' && !me.local && !me.gone) await api.leave(code()!, me.id);
    patch({ rows: state.rows.filter((r) => r.id !== me.id) });
    const name = forgetMember(me.id);
    if (name === BASE_DB) await clearLocal(); // database gốc còn giữ bài học, chỉ xóa phần tiến độ
    else await Dexie.delete(name);
    zhDb.close();
    await Dexie.delete(zhDbName(name));
    location.replace(TEAM[hereLang()]);
    location.reload();
  } catch (e) {
    leaving = false;
    throw e;
  }
}

/** Dán link nhóm. Trả về false nếu không phải link nhóm. */
export async function useLink(text: string): Promise<boolean> {
  const c = codeIn(text);
  if (!c || !cloudReady) return false;
  const rows = await api.board(c); // sai mã thì lỗi ở đây, chưa lưu gì
  localStorage.setItem(CODE, c);
  patch({ status: 'on', error: undefined, rows: mergeBoard(rows, state.rows, memberId) });
  void sync();
  return true;
}
/** Mở từ link nhóm: nhận mã rồi dọn khỏi thanh địa chỉ. */
export function takeLink() {
  const c = location.hash.startsWith('#/team/') && codeIn(location.hash);
  if (!c) return;
  history.replaceState(null, '', location.pathname + teamHash());
  useLink(c).catch((e) => patch({ error: errorText(e) }));
}

// ----- Lưu tiến độ -----
const tables = (d: AppDb = db) => PROGRESS_TABLES.map((t) => d.table(t));
async function readRows(d: AppDb): Promise<Tables> {
  const out: Record<string, unknown[]> = {};
  for (const t of PROGRESS_TABLES) out[t] = await d.table(t).toArray();
  return out as unknown as Tables;
}
const readAll = async () => JSON.stringify(pack(await readRows(db), await readRows(zhDb)));
/** Gộp bản trên Supabase vào một database. Đọc lại trong transaction: thẻ vừa chấm lúc đang tải vẫn được gộp. */
const mergeInto = (d: AppDb, theirs: Tables, preferTheirs: boolean, after?: () => Promise<unknown>) =>
  d.transaction('rw', [...tables(d), d.meta], async () => {
    const merged = mergeTables(await readRows(d), theirs, preferTheirs);
    for (const name of PROGRESS_TABLES) {
      await d.table(name).clear();
      if (merged[name].length) await d.table(name).bulkAdd(merged[name] as object[]);
    }
    await after?.();
  });
async function digestOf(json: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const getLink = async () => (await db.meta.get('team'))?.value as Link | undefined;
const setLink = (l: Link) => db.meta.put({ key: 'team', value: l });
async function clearLocal() {
  await db.transaction('rw', [...tables(), db.meta], async () => {
    for (const t of tables()) await t.clear();
    await db.meta.delete('team');
  });
}

/** Báo cho App nạp lại sau khi tiến độ trên máy được gộp với bản trên Supabase. */
export const REPLACED = 'progress-replaced';

async function syncProgress(c: string, id: string) {
  const link = await getLink();
  const remote = await api.readRev(c, id);
  let base = remote;
  let json = await readAll();
  let digest = await digestOf(json);
  if (remote !== (link?.rev ?? 0) && remote) {
    // Supabase có bản mà máy này chưa thấy
    const got = await api.pull(c, id);
    base = got.rev;
    const theirs = unpack(JSON.parse(got.json || '{}') as Partial<Payload>);
    const clean = link?.digest === digest; // máy không có gì mới
    // tiếng Trung trước: chỉ ghi "đã thấy bản này" khi cả hai phần đều vào máy, tắt giữa chừng thì lần sau gộp lại
    await mergeInto(zhDb, theirs.zh, !link || clean);
    await mergeInto(db, theirs.ja, !link || clean, () => setLink({ rev: got.rev, digest: '', at: Date.now() }));
    dispatchEvent(new Event(REPLACED));
    json = await readAll();
    digest = await digestOf(json);
    if (digest !== (await digestOf(JSON.stringify(pack(theirs.ja, theirs.zh))))) base = await api.push(c, id, base, json);
  } else if (!link || link.digest !== digest || link.rev !== remote) base = await api.push(c, id, base, json);
  await setLink({ rev: base, digest, at: Date.now() });
}

async function syncOnce(c: string) {
  // lấy bảng mới trước: tên và trình độ có thể đã đổi ở máy khác
  const board = await api.board(c);
  patch({ rows: mergeBoard(board, state.rows, memberId) });
  const me = myRow();
  if (!memberId || !me) return;
  if (me.gone) return void (await db.meta.delete('team'));
  if (me.local) {
    // nhận khung lúc chưa nối Supabase: đưa lên, khung bị người khác nhận trước thì dời sang khung trống
    const slot = freeSlot(board, me.slot);
    if (!slot) throw new Error('team-full');
    await api.join(c, { ...me, ...(await mySummary()), slot });
    setMine({ slot, local: undefined });
  }
  await syncProgress(c, memberId);
  const mine = myRow()!;
  const sum = await mySummary();
  let rows = await api.save(c, { ...mine, ...sum });
  const there = rows.find((r) => r.id === memberId)?.zh; // không có: database chưa cập nhật, bỏ qua phần tiếng Trung
  if (there && JSON.stringify([there.days, there.learned, there.lessons]) !== JSON.stringify([sum.zh.days, sum.zh.learned, sum.zh.lessons])) rows = await api.saveZh(c, mine.id, sum.zh);
  const late = myRow()!;
  if (late.name === mine.name && late.level === mine.level) setMine({ dirty: undefined });
  patch({ rows: mergeBoard(rows, state.rows, memberId), syncedAt: Date.now(), error: undefined });
}

let leaving = false;
let running: Promise<boolean> | undefined;
/** Đưa máy này và Supabase về cùng một bản. true: đã khớp. Gọi chồng nhau thì dùng chung một lượt. */
export function sync(): Promise<boolean> {
  running ??= navigator.locks
    .request(`team-sync-${currentDb}`, async () => {
      const c = code();
      if (state.status !== 'on' || !c || leaving) return false;
      patch({ syncing: true });
      try {
        for (let i = 0; ; i++) {
          try {
            await syncOnce(c);
            return true;
          } catch (e) {
            // máy khác vừa ghi trước một nhịp: đọc lại rồi gộp
            if (i >= 3 || !/sync-conflict|23505/.test((e as Error).message)) throw e;
          }
        }
      } catch (e) {
        const m = (e as Error).message ?? '';
        // vừa bị để trống ngay giữa lượt này: lượt sau đọc bảng sẽ thấy
        if (m.includes('member-gone')) setMine({ gone: true });
        else {
          if (m.includes('team-code')) {
            localStorage.removeItem(CODE);
            patch({ status: 'link' });
          }
          patch({ error: errorText(e) });
        }
        return false;
      } finally {
        patch({ syncing: false });
      }
    })
    .finally(() => (running = undefined));
  return running;
}

/** Chạy một lần khi mở app: tự lưu ở các lúc nghỉ tự nhiên, không chen vào lúc đang làm bài. */
export function startTeam() {
  if (!cloudReady) return;
  takeLink();
  addEventListener('hashchange', takeLink);
  const doing = (url: string) => /#\/(block|mock|review|drill|verbs|weak|write|zh\/(learn|practice|tones|write))/.test(url);
  const busy = () => doing(location.hash);
  const auto = () => void (state.status === 'on' && navigator.onLine && sync());
  auto();
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' || !busy()) && auto());
  addEventListener('online', auto);
  addEventListener('hashchange', (e) => (doing(e.oldURL) || /^#\/(zh\/)?team$/.test(location.hash)) && !busy() && auto());
  setInterval(() => document.visibilityState === 'visible' && !busy() && auto(), 5 * 60_000);
}
