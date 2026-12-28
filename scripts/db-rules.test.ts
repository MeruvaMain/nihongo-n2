// Đóng vai người lạ gọi thẳng vào database để thử luật trong supabase/schema.sql. Chạy riêng: npm run test:db
import { beforeAll, describe, expect, it } from 'vitest';
import { as, database, newCode, rpc } from './fake-supabase';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const who = (member: string, slot: number, name: string) => ({ member, slot, name, level: 'N3', days: ['2026-12-24', '2026-12-25'], learned: 12 });
const card = (member: string, name: string) => ({ member, name, level: 'N2', days: [], learned: 13 });
const noZh = { days: [], learned: 0, lessons: 0 };
let pg: Awaited<ReturnType<typeof database>>;
let code: string;

beforeAll(async () => {
  pg = await database();
  code = await newCode(pg);
  await rpc(pg, 'team_join', { code, ...who(A, 1, ' An ') });
  await rpc(pg, 'team_join', { code, ...who(B, 2, 'Bình') });
  await rpc(pg, 'team_push', { code, member: A, base: 0, data: 'bai-cua-an' });
  await rpc(pg, 'team_push', { code, member: B, base: 0, data: 'bai-cua-binh' });
}, 60000);

describe('người trong nhóm', () => {
  it('thấy bảng, không kèm tiến độ chi tiết', async () => {
    expect(await rpc(pg, 'team_board', { code })).toEqual([
      { id: A, slot: 1, name: 'An', level: 'N3', days: ['2026-12-24', '2026-12-25'], learned: 12, zh: noZh },
      { id: B, slot: 2, name: 'Bình', level: 'N3', days: ['2026-12-24', '2026-12-25'], learned: 12, zh: noZh }
    ]);
  });
  it('mỗi khung một ngăn dữ liệu, ghi ngăn này không đụng ngăn kia', async () => {
    expect(await rpc(pg, 'team_push', { code, member: A, base: 1, data: 'an-2' })).toBe(2);
    expect(await rpc(pg, 'team_pull', { code, member: A })).toEqual({ rev: 2, data: 'an-2' });
    expect(await rpc(pg, 'team_pull', { code, member: B })).toEqual({ rev: 1, data: 'bai-cua-binh' });
  });
  it('máy cầm bản cũ không ghi đè được', async () => {
    await expect(rpc(pg, 'team_push', { code, member: A, base: 1, data: 'cu' })).rejects.toThrow('sync-conflict');
    await expect(rpc(pg, 'team_push', { code, member: A, base: 0, data: 'cu' })).rejects.toThrow('sync-conflict');
    await expect(rpc(pg, 'team_push', { code, member: A, base: 9, data: 'nhay' })).rejects.toThrow('sync-conflict');
    expect(await rpc(pg, 'team_rev', { code, member: A })).toBe(2);
  });
  it('tiếng Trung lưu riêng, không đụng số liệu tiếng Nhật và ngược lại', async () => {
    const zh = { days: ['2026-12-25'], learned: 30, lessons: 2 };
    const of = (rows: { id: string }[]) => rows.find((r) => r.id === A);
    expect(of(await rpc(pg, 'team_save_zh', { code, member: A, ...zh }))).toMatchObject({ level: 'N3', learned: 12, zh });
    expect(of(await rpc(pg, 'team_save', { code, ...card(A, 'An'), level: 'N3', days: ['2026-12-24', '2026-12-25'], learned: 12 }))).toMatchObject({ learned: 12, zh });
    await expect(rpc(pg, 'team_save_zh', { code, member: A, ...zh, lessons: -1 })).rejects.toThrow(/violates check/);
    await expect(rpc(pg, 'team_save_zh', { code, member: A, ...zh, days: Array.from({ length: 29 }, () => '2026-12-01') })).rejects.toThrow(/violates check/);
    await expect(rpc(pg, 'team_save_zh', { code, member: C, ...zh })).rejects.toThrow('member-gone');
  });
  it('chỉ học tiếng Trung thì không cần trình độ N5–N1', async () => {
    expect((await rpc(pg, 'team_join', { code, ...who(C, 9, 'Chi'), level: null })).at(-1)).toMatchObject({ slot: 9, level: null });
    await rpc(pg, 'team_leave', { code, member: C });
  });
  it('không chiếm được khung đã có người; gửi trùng lệnh thì không sao', async () => {
    await expect(rpc(pg, 'team_join', { code, ...who(C, 1, 'Chi') })).rejects.toThrow(/duplicate key/);
    expect(await rpc(pg, 'team_join', { code, ...who(A, 7, 'An') })).toHaveLength(2);
  });
  it.each([
    ['khung thứ 12', { ...who(C, 12, 'Chi') }],
    ['khung 0', { ...who(C, 0, 'Chi') }],
    ['tên trống', { ...who(C, 3, '   ') }],
    ['tên quá dài', { ...who(C, 3, 'x'.repeat(41)) }],
    ['trình độ lạ', { ...who(C, 3, 'Chi'), level: 'N6' }],
    ['quá nhiều ngày', { ...who(C, 3, 'Chi'), days: Array.from({ length: 29 }, () => '2026-12-01') }]
  ])('chặn dữ liệu sai: %s', async (_, x) => {
    await expect(rpc(pg, 'team_join', { code, ...x })).rejects.toThrow(/violates check/);
  });
  it('chặn tiến độ quá lớn', async () => {
    await expect(rpc(pg, 'team_push', { code, member: A, base: 2, data: 'x'.repeat(4000001) })).rejects.toThrow(/violates check/);
  });
});

describe('không có mã nhóm', () => {
  const calls: [string, Record<string, unknown>][] = [
    ['team_board', {}],
    ['team_join', who(C, 5, 'Lạ')],
    ['team_save', card(A, 'Bị sửa')],
    ['team_save_zh', { member: A, days: [], learned: 0, lessons: 0 }],
    ['team_leave', { member: A }],
    ['team_rev', { member: A }],
    ['team_pull', { member: A }],
    ['team_push', { member: A, base: 2, data: 'hack' }]
  ];
  it.each(calls)('%s', async (fn, args) => {
    for (const bad of ['', null, '0'.repeat(32), code.toUpperCase(), code.slice(0, 31), "' or true --"]) await expect(rpc(pg, fn, { code: bad, ...args })).rejects.toThrow('team-code');
    await expect(rpc(pg, fn, { code, ...args }, 'authenticated')).rejects.toThrow('permission denied');
  });
  it.each([
    'select * from private.members',
    'select * from private.progress',
    'select code_hash from private.team',
    'select private.new_link()',
    "select private.check_code('x')",
    "update private.members set name = 'hack'",
    'delete from private.progress',
    'truncate private.members cascade',
    'create table public.bay (x int)',
    'create or replace function public.team_board(code text) returns json language sql as $$ select null::json $$',
    'alter table private.members disable row level security'
  ])('đi thẳng vào bảng: %s', async (sql) => {
    for (const role of ['anon', 'authenticated'] as const) await expect(as(pg, role, sql)).rejects.toThrow(/permission denied|must be owner/);
  });
  it('dữ liệu còn nguyên', async () => {
    expect((await rpc(pg, 'team_board', { code })).map((m: { name: string }) => m.name)).toEqual(['An', 'Bình']);
    expect((await rpc(pg, 'team_pull', { code, member: A })).data).toBe('an-2');
  });
  it('database không giữ mã, chỉ giữ dấu vân tay', async () => {
    const t = JSON.stringify((await pg.query('select * from private.team')).rows);
    expect(t).not.toContain(code);
  });
});

it('để trống khung: xóa sạch người đó, người khác còn nguyên, máy cũ không ghi trở lại được', async () => {
  expect(await rpc(pg, 'team_leave', { code, member: A })).toHaveLength(1);
  expect((await pg.query('select member_id from private.progress')).rows).toEqual([{ member_id: B }]);
  for (const [fn, args] of [['team_push', { member: A, base: 0, data: 'x' }], ['team_save', card(A, 'An')], ['team_pull', { member: A }], ['team_rev', { member: A }]] as const)
    await expect(rpc(pg, fn, { code, ...args })).rejects.toThrow('member-gone');
  expect(await rpc(pg, 'team_join', { code, ...who(C, 1, 'Chi') })).toHaveLength(2);
});

it('đổi link nhóm: link cũ hết dùng, dữ liệu còn', async () => {
  const next = await newCode(pg);
  await expect(rpc(pg, 'team_board', { code })).rejects.toThrow('team-code');
  expect(await rpc(pg, 'team_board', { code: next })).toHaveLength(2);
});
