// Supabase thu nhỏ để thử ngay trên máy, không cần mạng: Postgres thật (PGlite) chạy đúng supabase/schema.sql.
// Quyền mặc định mô phỏng theo Supabase, kể cả việc hàm và bảng mới bị mở sẵn cho anon/authenticated.
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export async function database() {
  const pg = new PGlite();
  await pg.exec(`
    create role anon nologin; create role authenticated nologin;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  const sql = fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  await pg.exec(sql);
  await pg.exec(sql); // chạy lại lần hai phải không lỗi
  return pg;
}
/** Tạo link nhóm như người quản lý làm trong SQL Editor, trả về riêng phần mã. */
export const newCode = async (pg: PGlite) => ((await pg.query('select private.new_link() l')).rows[0] as { l: string }).l.split('/').pop()!;

/** Chạy câu lệnh dưới vai người từ ngoài vào. */
export function as(pg: PGlite, role: 'anon' | 'authenticated', sql: string, params: unknown[] = []) {
  return pg.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    return tx.query(sql, params);
  });
}

const ARGS: Record<string, string> = { code: 'text', member: 'uuid', slot: 'integer', name: 'text', level: 'text', days: 'date[]', learned: 'integer', lessons: 'integer', base: 'integer', data: 'text' };
/** Gọi hàm bằng JSON, đọc tham số theo đúng cách PostgREST làm. */
export async function rpc(pg: PGlite, fn: string, args: Record<string, unknown>, role: 'anon' | 'authenticated' = 'anon'): Promise<any> {
  if (!/^\w+$/.test(fn)) throw new Error('tên hàm sai');
  const keys = Object.keys(args);
  const r = await as(pg, role, `with a as (select * from json_to_record($1::json) as _(${keys.map((k) => `"${k}" ${ARGS[k]}`).join(', ')})) select public.${fn}(${keys.map((k) => `"${k}" := (select "${k}" from a)`).join(', ')}) r`, [JSON.stringify(args)]);
  return (r.rows[0] as { r: unknown }).r;
}
