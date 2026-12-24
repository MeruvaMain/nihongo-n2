// Nơi DUY NHẤT nói chuyện với Firebase. Chỉ được tải khi có người dùng tài khoản (xem account.ts).
// Mật khẩu đi thẳng tới Firebase Authentication qua HTTPS; app không lưu và không ghi ra đâu.
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User
} from 'firebase/auth';
import { Bytes, connectFirestoreEmulator, doc, getDoc, getFirestore, runTransaction, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore/lite';
import { CLOUD } from './cloud-config';

const app = initializeApp({ apiKey: CLOUD.apiKey, projectId: CLOUD.projectId });
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
auth.languageCode = 'vi'; // mail xác nhận bằng tiếng Việt
const fs = getFirestore(app);
if (import.meta.env.VITE_FIREBASE_EMULATOR === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(fs, '127.0.0.1', 8085);
}
if (import.meta.hot) import.meta.hot.dispose(() => void deleteApp(app));

export interface Who { uid: string; email: string; name: string; verified: boolean }
const who = (u: User): Who => ({ uid: u.uid, email: u.email ?? '', name: u.displayName ?? '', verified: u.emailVerified });
const me = () => {
  if (!auth.currentUser) throw new Error('signed-out');
  return auth.currentUser;
};

export const watch = (cb: (w: Who | null) => void) => onAuthStateChanged(auth, (u) => cb(u && who(u)));
export const current = () => (auth.currentUser ? who(auth.currentUser) : null);

export async function register(name: string, email: string, password: string): Promise<Who> {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  // tài khoản đã có rồi: hai bước sau lỗi thì vẫn vào màn hình xác nhận, ở đó gửi lại được
  await updateProfile(user, { displayName: name }).catch(() => {});
  await sendEmailVerification(user).catch(() => {});
  return who(user);
}
export const login = async (email: string, password: string) => who((await signInWithEmailAndPassword(auth, email, password)).user);
export const logout = () => signOut(auth);
export const resend = () => sendEmailVerification(me());
export const forgot = (email: string) => sendPasswordResetEmail(auth, email);

/** Hỏi lại máy chủ xem mail đã được xác nhận chưa; rồi thì đổi thẻ vào cửa mới để database cho qua. */
export async function recheck(): Promise<Who> {
  await me().reload();
  if (me().emailVerified) await me().getIdToken(true);
  return who(me());
}

// ----- Tiến độ: users/{uid}/sync/head + p0…p9 -----
const PART = 900_000;
const MAX_PARTS = 10;
const profileRef = (uid: string) => doc(fs, 'users', uid);
const syncRef = (uid: string, id: string) => doc(fs, 'users', uid, 'sync', id);

/** Tạo hồ sơ khách hàng ở lần vào đầu tiên sau khi xác nhận mail. */
export async function ensureProfile(uid: string, policy: string) {
  if ((await getDoc(profileRef(uid))).exists()) return;
  await setDoc(profileRef(uid), { name: (me().displayName ?? '').slice(0, 60), policy, createdAt: serverTimestamp() });
}

export async function readRev(uid: string): Promise<number> {
  return ((await getDoc(syncRef(uid, 'head'))).data()?.rev as number | undefined) ?? 0;
}

async function pipe(data: Blob, through: GenericTransformStream) {
  return new Uint8Array(await new Response(data.stream().pipeThrough(through as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer());
}

export async function download(uid: string): Promise<{ rev: number; json: string }> {
  const head = (await getDoc(syncRef(uid, 'head'))).data();
  if (!head) return { rev: 0, json: '' };
  const rev = head.rev as number;
  const parts = await Promise.all(Array.from({ length: head.parts as number }, (_, i) => getDoc(syncRef(uid, `p${i}`))));
  const chunks = parts.map((p) => {
    // máy khác ghi chen vào giữa lúc đang đọc: không ghép nửa cũ với nửa mới, đọc lại
    if (p.data()?.rev !== rev) throw new Error('sync-conflict');
    return (p.data()!.data as Bytes).toUint8Array() as Uint8Array<ArrayBuffer>;
  });
  return { rev, json: new TextDecoder().decode(await pipe(new Blob(chunks), new DecompressionStream('gzip'))) };
}

/** Ghi bản mới, chỉ khi trong database vẫn là bản `base`; máy khác vừa ghi thì báo 'sync-conflict'. */
export async function upload(uid: string, base: number, json: string): Promise<number> {
  const zip = await pipe(new Blob([json]), new CompressionStream('gzip'));
  const parts = Math.max(1, Math.ceil(zip.length / PART));
  if (parts > MAX_PARTS) throw new Error('sync-too-big');
  const rev = base + 1;
  await runTransaction(fs, async (tx) => {
    const head = (await tx.get(syncRef(uid, 'head'))).data();
    if (((head?.rev as number | undefined) ?? 0) !== base) throw new Error('sync-conflict');
    for (let i = 0; i < parts; i++) tx.set(syncRef(uid, `p${i}`), { rev, data: Bytes.fromUint8Array(zip.slice(i * PART, (i + 1) * PART)) });
    for (let i = parts; i < ((head?.parts as number | undefined) ?? 0); i++) tx.delete(syncRef(uid, `p${i}`));
    tx.set(syncRef(uid, 'head'), { rev, parts, updatedAt: serverTimestamp() });
  });
  return rev;
}

/** Xóa hẳn: dữ liệu trước, tài khoản sau. Bắt nhập lại mật khẩu để người cầm nhờ máy không xóa được. */
export async function removeAccount(password: string) {
  const u = me();
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, password));
  if (u.emailVerified) {
    const batch = writeBatch(fs);
    for (let i = 0; i < MAX_PARTS; i++) batch.delete(syncRef(u.uid, `p${i}`));
    batch.delete(syncRef(u.uid, 'head'));
    batch.delete(profileRef(u.uid));
    await batch.commit();
  }
  await deleteUser(u);
}
