// Đóng vai kẻ xấu gọi thẳng vào database để thử luật trong supabase/schema.sql. Chạy riêng: npm run test:db
import { beforeAll, describe, expect, it } from 'vitest';
import { as, database } from './fake-supabase';

const now = () => Math.floor(Date.now() / 1000);
type Claims = { sub: string; amr?: { method: string; timestamp: number }[] } | null;
let pg: Awaited<ReturnType<typeof database>>;
let an: Claims, binh: Claims, chua: Claims;
const run = (who: Claims, sql: string, params: unknown[] = []) => as(pg, who, sql, params);
/** Bị chặn: báo lỗi, hoặc không đụng được dòng nào. */
const blocked = async (who: Claims, sql: string, params: unknown[] = []) => {
  const r = await run(who, sql, params).catch((e: Error) => e);
  if (r instanceof Error) return expect(r.message).toMatch(/permission denied|row-level security|sync-conflict|reauth-needed|violates check|foreign key/);
  expect([r.rows.length, r.affectedRows ?? 0]).toEqual([0, 0]);
};

beforeAll(async () => {
  pg = await database();
  const add = async (email: string, ok: boolean) => ({ sub: ((await pg.query('insert into auth.users (email, email_confirmed_at) values ($1, $2) returning id', [email, ok ? new Date() : null])).rows[0] as { id: string }).id });
  [an, binh, chua] = [await add('an@x.vn', true), await add('binh@x.vn', true), await add('chua@x.vn', false)];
  await run(an, "insert into profiles (id, name, policy) values ($1, 'An', '1')", [an!.sub]);
  await run(an, "insert into progress (user_id, rev, data) values ($1, 1, 'bi-mat')", [an!.sub]);
}, 60000);

describe('chủ tài khoản', () => {
  it('đọc và lưu tiếp được của mình', async () => {
    expect((await run(an, 'select name from profiles')).rows).toEqual([{ name: 'An' }]);
    expect((await run(an, "update progress set rev = 2, data = 'moi' where user_id = $1", [an!.sub])).affectedRows).toBe(1);
    expect((await run(an, 'select rev, data from progress')).rows).toEqual([{ rev: 2, data: 'moi' }]);
  });
  it('không gửi được dữ liệu sai', async () => {
    await blocked(an, "update progress set rev = 2, data = 'cu'");
    await blocked(an, "update progress set rev = 9, data = 'nhay'");
    await blocked(an, "update progress set rev = 3, data = repeat('x', 4000001)");
    await blocked(an, "update profiles set name = repeat('x', 61)");
    await blocked(an, 'update profiles set created_at = now()');
    await blocked(an, 'update progress set user_id = $1', [binh!.sub]);
    await blocked(an, 'update profiles set id = $1', [binh!.sub]);
  });
});

const outsiders: [string, () => Claims][] = [
  ['khách không đăng nhập', () => null],
  ['người khác đã xác nhận mail', () => binh],
  ['tài khoản chưa xác nhận mail', () => chua]
];
describe.each(outsiders)('%s không đụng được dữ liệu của An', (_, who) => {
  it.each([
    'select * from profiles',
    'select * from progress',
    'select count(*) from profiles having count(*) > 0',
    "update profiles set name = 'hack'",
    "update progress set rev = rev + 1, data = 'hack'",
    'delete from profiles',
    'delete from progress',
    'truncate progress',
    'select * from auth.users',
    'select private.next_rev()',
    'create table public.bay (x int)',
    'drop policy "chủ tài khoản" on progress',
    'alter table progress disable row level security'
  ])('%s', async (sql) => {
    const r = await run(who(), sql).catch((e: Error) => e);
    if (r instanceof Error) expect(r.message).toMatch(/permission denied|must be owner|can only be called as/);
    else expect([r.rows.length, r.affectedRows ?? 0]).toEqual([0, 0]);
  });
  it('ghi dưới tên An', async () => {
    await blocked(who(), "insert into progress (user_id, rev, data) values ($1, 1, 'x')", [an!.sub]);
    await blocked(who(), "insert into profiles (id, name, policy) values ($1, 'x', '1') on conflict (id) do update set name = 'hack'", [an!.sub]);
  });
  it('dữ liệu của An còn nguyên', async () => {
    expect((await pg.query('select p.name, g.rev from profiles p join progress g on g.user_id = p.id')).rows).toEqual([{ name: 'An', rev: 2 }]);
  });
});

it('chưa xác nhận mail thì chưa có ngăn của mình', async () => {
  await blocked(chua, "insert into profiles (id, name, policy) values ($1, 'C', '1')", [chua!.sub]);
  await blocked(chua, "insert into progress (user_id, rev, data) values ($1, 1, 'x')", [chua!.sub]);
});

describe('xóa tài khoản', () => {
  const fresh = (c: Claims, ago = 0) => ({ ...c!, amr: [{ method: 'password', timestamp: now() - ago }] });
  it('khách lạ hoặc phiên cũ thì không xóa được', async () => {
    await blocked(null, 'select delete_my_account()');
    await blocked(an, 'select delete_my_account()');
    await blocked(fresh(an, 600), 'select delete_my_account()');
  });
  it('vừa nhập mật khẩu thì xóa đúng mình, sạch dữ liệu, và không ghi lại được', async () => {
    await run(fresh(an), 'select delete_my_account()');
    expect((await pg.query('select (select count(*) from profiles)::int p, (select count(*) from progress)::int g, (select count(*) from auth.users)::int u')).rows).toEqual([{ p: 0, g: 0, u: 2 }]);
    await blocked(an, "insert into progress (user_id, rev, data) values ($1, 1, 'x')", [an!.sub]);
  });
});
