// Nơi DUY NHẤT nói chuyện với Supabase. Chỉ được tải khi có người dùng tài khoản (xem account.ts).
// Mật khẩu đi thẳng tới Supabase Auth qua HTTPS; app không lưu và không ghi ra đâu.
import { createClient, type AuthError, type PostgrestError, type User } from '@supabase/supabase-js';
import { CLOUD } from './cloud-config';

const SESSION = 'nihongo-auth';
const sb = createClient(CLOUD.url, CLOUD.key, {
  auth: { storageKey: SESSION, flowType: 'pkce', detectSessionInUrl: false } // link trong mail do mail-link.ts nhận
});

export interface Who { uid: string; email: string; name: string; verified: boolean }
const who = (u: User): Who => ({ uid: u.id, email: u.email ?? '', name: String(u.user_metadata?.name ?? ''), verified: !!u.email_confirmed_at });
const fail = (code: string): never => {
  throw Object.assign(new Error(code), { code });
};
function check(error: AuthError | PostgrestError | null) {
  if (!error) return;
  // 'sync-conflict' do trigger trong database báo; 23505: máy khác vừa tạo dòng này trước
  if (error.message.includes('sync-conflict') || error.code === '23505') fail('sync-conflict');
  throw error;
}

let user: User | null = null;
export const current = () => (user ? who(user) : null);
export function watch(cb: (w: Who | null) => void) {
  sb.auth.onAuthStateChange((_, s) => {
    user = s?.user ?? null;
    const w = current();
    setTimeout(() => cb(w)); // không gọi lại Supabase ngay trong hàm này, thư viện sẽ tự khóa
  });
}

/** Đang chờ bấm link trong mail. Mật khẩu chỉ giữ trong bộ nhớ của trang, để xác nhận xong là vào luôn. */
let pending: { email: string; password: string } | null = null;
const waiting = (email: string): Who => ({ uid: '', email, name: '', verified: false });

export async function register(name: string, email: string, password: string): Promise<Who> {
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
  check(error);
  if (data.session) return who(data.user!);
  pending = { email, password };
  return waiting(email);
}
export async function login(email: string, password: string): Promise<Who> {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error?.code === 'email_not_confirmed') {
    pending = { email, password };
    return waiting(email);
  }
  check(error);
  pending = null;
  user = data.user;
  return who(data.user!);
}
/** Hỏi lại xem mail đã được xác nhận chưa; rồi thì vào luôn. */
export const recheck = async (): Promise<Who> => (pending ? login(pending.email, pending.password) : (current() ?? fail('signed-out')));
export const resend = async () => check((await sb.auth.resend({ type: 'signup', email: pending?.email ?? fail('signed-out') })).error);
export const forgot = async (email: string) => check((await sb.auth.resetPasswordForEmail(email)).error);

/** Đăng xuất riêng máy này. Mất mạng vẫn xóa được phiên khỏi máy. */
export async function logout() {
  pending = null;
  const { error } = await sb.auth.signOut({ scope: 'local' });
  if (error) localStorage.removeItem(SESSION);
  user = null;
}

/** Đổi mã trong link mail lấy phiên đăng nhập. Mã dùng được một lần. */
export async function openMail(kind: 'email' | 'recovery', tokenHash: string): Promise<Who> {
  const { data, error } = await sb.auth.verifyOtp({ type: kind, token_hash: tokenHash });
  check(error);
  user = data.user;
  return who(data.user!);
}
export async function newPassword(password: string) {
  check((await sb.auth.updateUser({ password })).error);
  // ai đó đang giữ phiên cũ thì bị đẩy ra
  await sb.auth.signOut({ scope: 'others' }).catch(() => {});
}

/** Tài khoản còn tồn tại không (có thể đã bị xóa ở máy khác). Không còn thì đăng xuất máy này. */
export async function stillThere() {
  const { error } = await sb.auth.getUser();
  if (!error) return;
  if (error.status && error.status < 500) {
    await logout();
    fail('signed-out');
  }
  throw error;
}

// ----- Database: bảng profiles và progress -----
/** Tạo hồ sơ khách hàng ở lần vào đầu tiên sau khi xác nhận mail. */
export async function ensureProfile(uid: string, policy: string) {
  const { data, error } = await sb.from('profiles').select('id').eq('id', uid).maybeSingle();
  check(error);
  if (data) return;
  const made = await sb.from('profiles').insert({ id: uid, name: (current()?.name ?? '').slice(0, 60), policy });
  if (made.error?.code !== '23505') check(made.error);
}

export async function readRev(uid: string): Promise<number> {
  const { data, error } = await sb.from('progress').select('rev').eq('user_id', uid).maybeSingle();
  check(error);
  return (data?.rev as number | undefined) ?? 0;
}

async function pipe(data: Blob, through: GenericTransformStream) {
  return new Response(data.stream().pipeThrough(through as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).blob();
}
const toBase64 = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok((r.result as string).split(',')[1] ?? '');
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });
const fromBase64 = (s: string) => new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]);

export async function download(uid: string): Promise<{ rev: number; json: string }> {
  const { data, error } = await sb.from('progress').select('rev, data').eq('user_id', uid).maybeSingle();
  check(error);
  if (!data) return { rev: 0, json: '' };
  return { rev: data.rev as number, json: await (await pipe(fromBase64(data.data as string), new DecompressionStream('gzip'))).text() };
}

/** Ghi bản mới, chỉ khi trong database vẫn là bản `base`; máy khác vừa ghi thì báo 'sync-conflict'. */
export async function upload(uid: string, base: number, json: string): Promise<number> {
  const data = await toBase64(await pipe(new Blob([json]), new CompressionStream('gzip')));
  if (data.length > 4_000_000) fail('sync-too-big');
  const rev = base + 1;
  const table = sb.from('progress');
  const r = await (base ? table.update({ rev, data }).eq('user_id', uid).eq('rev', base) : table.insert({ user_id: uid, rev, data })).select('rev');
  check(r.error);
  if (!r.data?.length) fail('sync-conflict');
  return rev;
}

/** Xóa hẳn tài khoản, dữ liệu trong database bị xóa theo. Bắt nhập lại mật khẩu để người cầm nhờ máy không xóa được. */
export async function removeAccount(password: string) {
  const w = current() ?? fail('signed-out');
  check((await sb.auth.signInWithPassword({ email: w.email, password })).error);
  check((await sb.rpc('delete_my_account')).error);
  await logout();
}
