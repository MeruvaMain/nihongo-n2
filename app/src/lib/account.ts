// Trạng thái tài khoản và việc lưu tiến độ vào database. Không có tài khoản thì app vẫn học bình thường trên máy.
import { useSyncExternalStore } from 'react';
import { cloudReady, POLICY } from './cloud-config';
import { db, PROGRESS_TABLES } from './db';
import { mergeTables, normalize, type Tables } from './sync-merge';

type Cloud = typeof import('./cloud');

export interface Account {
  /**
   * off: app chưa nối database · out: chưa đăng nhập · unverified: chưa bấm link trong mail · in: đã vào
   * ask-merge: máy và tài khoản đều có tiến độ · ask-foreign: máy đang giữ tiến độ của tài khoản khác
   */
  status: 'off' | 'loading' | 'out' | 'unverified' | 'in' | 'ask-merge' | 'ask-foreign';
  uid?: string;
  email?: string;
  name?: string;
  syncing?: boolean;
  /** Lần cuối tiến độ trên máy khớp với tài khoản. */
  syncedAt?: number;
  error?: string;
}

/** Tiến độ đang nằm trên máy là của ai, đã khớp với bản nào trong database. */
interface Link { uid: string; rev: number; digest: string; at: number }

const FLAG = 'account-on'; // máy này có người đăng nhập → mở app thì nạp Supabase
const PENDING = 'account-pending'; // máy này vừa tạo tài khoản, đang chờ bấm link trong mail
let state: Account = { status: !cloudReady ? 'off' : localStorage.getItem(FLAG) ? 'loading' : 'out' };
const subs = new Set<() => void>();
const set = (s: Account) => {
  state = s;
  subs.forEach((f) => f());
};
const patch = (p: Partial<Account>) => set({ ...state, ...p });
export const getAccount = () => state;
export const useAccount = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), getAccount);

let cloud: Promise<Cloud> | undefined;
/** Đang đăng xuất / xóa tài khoản: tạm ngừng tự lưu. */
let leaving = false;
function load(): Promise<Cloud> {
  cloud ??= import('./cloud').then(
    async (c) => {
      await new Promise<void>((ready) =>
        c.watch((w) => {
          if (!leaving) void enter(w);
          ready();
        })
      );
      return c;
    },
    (e) => {
      cloud = undefined; // mất mạng lúc tải: lần sau thử lại
      throw e;
    }
  );
  return cloud;
}

type Who = NonNullable<ReturnType<Cloud['current']>>;
async function enter(w: Who | null) {
  if (!w) {
    localStorage.removeItem(FLAG);
    return set({ status: 'out' });
  }
  const base = { uid: w.uid, email: w.email, name: w.name };
  if (!w.verified) return set({ status: 'unverified', ...base });
  localStorage.setItem(FLAG, '1');
  localStorage.removeItem(PENDING);
  if (state.uid === w.uid && state.status !== 'unverified' && state.status !== 'loading') return; // tab báo lại cùng một người
  const link = await getLink();
  if (link && link.uid !== w.uid) return set({ status: 'ask-foreign', ...base });
  set({ status: 'in', ...base, syncedAt: link?.at });
  void sync();
}

// ----- Đăng nhập, tạo tài khoản -----
export async function signUp(name: string, email: string, password: string) {
  const w = await (await load()).register(name, email, password);
  localStorage.setItem(PENDING, '1');
  await enter(w);
}
export const signIn = async (email: string, password: string) => enter(await (await load()).login(email, password));
export const resendMail = async () => (await load()).resend();
export const sendReset = async (email: string) => (await load()).forgot(email);
/** true: mail đã xác nhận xong. */
export async function checkVerified(): Promise<boolean> {
  const w = await (await load()).recheck();
  if (w.verified) await enter(w);
  return w.verified;
}

/** Bấm link xác nhận trong mail. true: vào luôn. false: link mở ở máy khác với máy đăng ký, chỉ xác nhận chứ không đăng nhập ở đây. */
export async function confirmMail(token: string): Promise<boolean> {
  const c = await load();
  leaving = true;
  try {
    const w = await c.openMail('email', token);
    if (localStorage.getItem(PENDING)) {
      await enter(w);
      return true;
    }
    await c.logout();
    return false;
  } finally {
    leaving = false;
  }
}
let opened: Who | undefined;
/** Đặt mật khẩu mới từ link trong mail, xong thì vào luôn. Mã trong link chỉ đổi được một lần nên nhớ lại cho lần bấm sau. */
export async function resetPassword(token: string, password: string) {
  const c = await load();
  leaving = true;
  try {
    opened ??= await c.openMail('recovery', token);
    await c.newPassword(password);
    await enter(opened);
    opened = undefined;
  } finally {
    leaving = false;
  }
}

/** Lỗi của Supabase → câu dễ hiểu, không để lộ email nào đã có tài khoản. */
export function errorText(e: unknown): string {
  const { code: c = '', message = '', status = '' } = e as { code?: string; message?: string; status?: number };
  const code = `${c} ${message} ${status}`;
  const has = (...k: string[]) => k.some((x) => code.includes(x));
  if (has('invalid_credentials', 'user_not_found', 'user_banned')) return 'Email hoặc mật khẩu không đúng.';
  if (has('user_already_exists', 'email_exists')) return 'Không tạo được tài khoản với email này. Nếu bạn từng đăng ký, hãy đăng nhập hoặc lấy lại mật khẩu.';
  if (has('email_address_not_authorized')) return 'Chưa gửi được mail tới địa chỉ này. Bạn báo người quản lý app giúp nhé.';
  if (has('otp_expired', 'otp_disabled', 'flow_state')) return 'Link này đã hết hạn hoặc đã dùng rồi. Bạn xin mail mới nhé.';
  if (has('same_password')) return 'Mật khẩu mới phải khác mật khẩu cũ.';
  if (has('email_address_invalid', 'validation_failed')) return 'Email chưa đúng, bạn xem lại giúp nhé.';
  if (has('weak_password')) return 'Mật khẩu yếu quá. Bạn đặt ít nhất 8 ký tự nhé.';
  if (has('rate_limit', '429')) return 'Thử nhiều lần quá. Bạn chờ vài phút rồi thử lại nhé.';
  if (!navigator.onLine || has('Failed to fetch', 'NetworkError', 'Load failed', 'dynamically imported')) return 'Không kết nối được mạng. Tiến độ trên máy vẫn còn nguyên, bạn thử lại khi có mạng nhé.';
  if (has('signed-out', 'session_not_found', 'session_expired', 'refresh_token', 'reauth', 'PGRST301', 'PGRST303')) return 'Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.';
  if (has('sync-too-big')) return 'Tiến độ lớn quá mức lưu được. Bạn xuất file sao lưu trong Cài đặt nhé.';
  if (has('42501')) return 'Database từ chối lưu. Bạn đăng xuất rồi đăng nhập lại nhé.';
  return 'Có lỗi, chưa xong. Bạn thử lại sau ít phút nhé.';
}

// ----- Lưu tiến độ -----
const getLink = async () => (await db.meta.get('account'))?.value as Link | undefined;
const tables = () => PROGRESS_TABLES.map((t) => db.table(t));

async function readLocal(): Promise<Tables> {
  const rows = await Promise.all(tables().map((t) => t.toArray()));
  return normalize(Object.fromEntries(PROGRESS_TABLES.map((t, i) => [t, rows[i]])) as unknown as Tables);
}
const EMPTY = Object.fromEntries(PROGRESS_TABLES.map((t) => [t, []])) as unknown as Tables;
async function writeLocal(t: Tables) {
  for (const name of PROGRESS_TABLES) {
    await db.table(name).clear();
    if (t[name].length) await db.table(name).bulkAdd(t[name] as object[]);
  }
}
async function digestOf(json: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const hasProgress = async () => (await db.cards.count()) + (await db.sessions.count()) + (await db.mistakes.count()) > 0;

/** Báo cho App nạp lại sau khi tiến độ trên máy được thay bằng bản trong tài khoản. */
export const REPLACED = 'progress-replaced';

async function syncOnce(c: Cloud, uid: string, first?: 'merge' | 'theirs') {
  const link = await getLink();
  if (link && link.uid !== uid && first !== 'theirs') return patch({ status: 'ask-foreign' });
  const mineLink = link?.uid === uid ? link : undefined;
  const remoteRev = await c.readRev(uid);
  let json = JSON.stringify(await readLocal());
  let digest = await digestOf(json);
  let base = remoteRev;

  // database trống mà máy từng lưu: tài khoản có thể đã bị xóa ở máy khác. Hỏi lại, đã xóa thì lỗi ở đây chứ không ghi dữ liệu trở lại
  if (!remoteRev && mineLink?.rev) await c.stillThere();
  if (remoteRev !== (mineLink?.rev ?? 0)) {
    // tài khoản có bản mà máy này chưa thấy
    if (!mineLink && !first && (await hasProgress())) return patch({ status: 'ask-merge' });
    const got = await c.download(uid);
    base = got.rev;
    if (got.rev) {
      const theirs = normalize({ ...EMPTY, ...(JSON.parse(got.json) as Partial<Tables>) });
      if (first === 'theirs') clearTraces();
      const clean = mineLink?.digest === digest; // máy không có gì mới
      await db.transaction('rw', [...tables(), db.meta], async () => {
        if (c.current()?.uid !== uid) throw new Error('signed-out');
        // đọc lại trong transaction: thẻ vừa chấm lúc đang tải vẫn được gộp
        await writeLocal(first === 'theirs' ? theirs : mergeTables(normalize(await localInTx()), theirs, !mineLink || clean));
        await db.meta.put({ key: 'account', value: { uid, rev: got.rev, digest: '', at: Date.now() } satisfies Link });
      });
      dispatchEvent(new Event(REPLACED));
      json = JSON.stringify(await readLocal());
      digest = await digestOf(json);
      if (digest === (await digestOf(JSON.stringify(theirs)))) return done(uid, base, digest);
    }
  } else if (first === 'theirs') {
    // tài khoản mới tinh trên máy đang giữ tiến độ người khác: bắt đầu từ trống
    await wipeLocal();
    json = JSON.stringify(await readLocal());
    digest = await digestOf(json);
  } else if (mineLink?.digest === digest) return done(uid, base, digest);

  await c.ensureProfile(uid, POLICY);
  return done(uid, await c.upload(uid, base, json), digest);
}
const localInTx = async () => {
  const out: Record<string, unknown[]> = {};
  for (const t of PROGRESS_TABLES) out[t] = await db.table(t).toArray();
  return out as unknown as Tables;
};
async function done(uid: string, rev: number, digest: string) {
  const at = Date.now();
  await db.meta.put({ key: 'account', value: { uid, rev, digest, at } satisfies Link });
  patch({ status: 'in', syncedAt: at, error: undefined });
}

let running: Promise<boolean> | undefined;
/** Đưa máy này và tài khoản về cùng một bản. true: đã khớp. Gọi chồng nhau thì dùng chung một lượt. */
export function sync(first?: 'merge' | 'theirs'): Promise<boolean> {
  running ??= navigator.locks
    .request('nihongo-sync', async () => {
      const uid = state.uid;
      if (!uid || (state.status !== 'in' && !first)) return false;
      patch({ syncing: true });
      try {
        const c = await load();
        for (let i = 0; ; i++) {
          try {
            await syncOnce(c, uid, first);
            break;
          } catch (e) {
            // máy khác vừa ghi trước một nhịp: đọc lại rồi gộp
            if (i >= 3 || (e as { code?: string }).code !== 'sync-conflict') throw e;
          }
        }
        return (state.status as string) === 'in' && !state.error;
      } catch (e) {
        patch({ error: errorText(e) });
        return false;
      } finally {
        patch({ syncing: false });
      }
    })
    .finally(() => (running = undefined));
  return running;
}

/** Xóa tiến độ cá nhân khỏi máy (bài học tải sẵn thì giữ). */
async function wipeLocal() {
  await db.transaction('rw', [...tables(), db.meta], async () => {
    for (const t of tables()) await t.clear();
    await db.meta.delete('account');
  });
  clearTraces();
}
/** Dấu vết ngoài database của trình duyệt: bài thi đang dở, từ vừa tra. */
function clearTraces() {
  for (const k of Object.keys(localStorage)) if (k.startsWith('mock-progress:') || k === 'recent-search') localStorage.removeItem(k);
  sessionStorage.clear();
}

/**
 * Đăng xuất: lưu nốt rồi xóa tiến độ khỏi máy, để người dùng máy sau không xem được.
 * false: chưa lưu được nên chưa đăng xuất; gọi lại với `force` để bỏ phần chưa lưu.
 */
export async function signOutHere(force = false): Promise<boolean> {
  if (state.status === 'in' && !force && !(await sync())) return false;
  leaving = true;
  try {
    await running;
    // chỉ xóa phần đã thuộc về tài khoản này; tiến độ chưa từng gắn với tài khoản nào thì để yên
    const mine = (await getLink())?.uid === state.uid;
    await (await load()).logout();
    if (mine) await wipeLocal();
    await enter(null);
  } finally {
    leaving = false;
  }
  return true;
}

/** Xóa tài khoản và mọi dữ liệu trong database. Tiến độ trên máy này giữ lại như người chưa đăng nhập. */
export async function deleteAccount(password: string) {
  leaving = true;
  try {
    await running;
    await (await load()).removeAccount(password);
    await db.meta.delete('account');
    await enter(null);
  } finally {
    leaving = false;
  }
}

/** Chạy một lần khi mở app: nối lại phiên cũ và tự lưu ở các lúc nghỉ tự nhiên. */
export function startAccount() {
  if (!cloudReady) return;
  if (localStorage.getItem(FLAG)) load().catch(() => set({ status: 'out' }));
  const busy = () => /^#\/(block|mock|review|drill)/.test(location.hash);
  const auto = () => void (!leaving && state.status === 'in' && navigator.onLine && sync());
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' || !busy()) && auto());
  addEventListener('online', auto);
  addEventListener('hashchange', (e) => /#\/(block|mock|review|drill)/.test(e.oldURL) && !busy() && auto());
  setInterval(() => document.visibilityState === 'visible' && !busy() && auto(), 5 * 60_000);
}
