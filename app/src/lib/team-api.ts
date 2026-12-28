// Nơi DUY NHẤT nói chuyện với Supabase. Không có đăng nhập: mỗi lệnh kèm mã nhóm, database tự kiểm tra (supabase/schema.sql).
import { CLOUD } from './cloud-config';
import type { MemberRow, ZhStats } from './team-logic';

export class TeamError extends Error {}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${CLOUD.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: CLOUD.key, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000)
  });
  const body = (await res.json().catch(() => null)) as unknown;
  if (res.ok) return body as T;
  const { code = '', message = '' } = (body ?? {}) as { code?: string; message?: string };
  throw new TeamError(`${message || res.status} ${code}`.trim());
}

const info = (r: MemberRow) => ({ member: r.id, name: r.name, level: r.level, days: r.days, learned: r.learned });
export const board = (code: string) => call<MemberRow[]>('team_board', { code });
export const join = (code: string, r: MemberRow) => call<MemberRow[]>('team_join', { code, slot: r.slot, ...info(r) });
export const save = (code: string, r: MemberRow) => call<MemberRow[]>('team_save', { code, ...info(r) });
export const saveZh = (code: string, member: string, zh: ZhStats) => call<MemberRow[]>('team_save_zh', { code, member, ...zh });
export const leave = (code: string, member: string) => call<MemberRow[]>('team_leave', { code, member });
export const readRev = (code: string, member: string) => call<number>('team_rev', { code, member });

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

export async function pull(code: string, member: string): Promise<{ rev: number; json: string }> {
  const r = await call<{ rev: number; data: string | null }>('team_pull', { code, member });
  return { rev: r.rev, json: r.data ? await (await pipe(fromBase64(r.data), new DecompressionStream('gzip'))).text() : '' };
}

/** Ghi bản mới, chỉ khi trên Supabase vẫn là bản `base`; máy khác vừa ghi thì báo 'sync-conflict'. */
export async function push(code: string, member: string, base: number, json: string): Promise<number> {
  const data = await toBase64(await pipe(new Blob([json]), new CompressionStream('gzip')));
  if (data.length > 4_000_000) throw new TeamError('sync-too-big');
  return call<number>('team_push', { code, member, base, data });
}
