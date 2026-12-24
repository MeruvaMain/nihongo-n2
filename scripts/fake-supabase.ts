// Supabase thu nhỏ để thử ngay trên máy, không cần tài khoản hay mạng: Postgres thật (PGlite) chạy đúng supabase/schema.sql.
// Phần auth.* và quyền mặc định mô phỏng theo Supabase, kể cả việc bảng mới bị mở sẵn cho anon/authenticated.
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export async function database() {
  const pg = new PGlite();
  await pg.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on all functions in schema auth to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  const sql = fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  await pg.exec(sql);
  await pg.exec(sql); // chạy lại lần hai phải không lỗi
  return pg;
}

/** Chạy câu lệnh dưới vai người dùng từ ngoài vào, như PostgREST làm. claims = null: khách không đăng nhập. */
export function as(pg: PGlite, claims: object | null, sql: string, params: unknown[] = []) {
  return pg.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [claims ? JSON.stringify(claims) : '']);
    await tx.exec(`set local role ${claims ? 'authenticated' : 'anon'}`);
    return tx.query(sql, params);
  });
}
