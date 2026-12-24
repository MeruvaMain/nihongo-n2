-- Bảng và luật khóa dữ liệu khách hàng. Dán toàn bộ file này vào Supabase → SQL Editor → Run. Chạy lại nhiều lần được.
-- Nguyên tắc: cấm hết trước, rồi chỉ mở cho mỗi người đúng dòng của mình, và chỉ khi email đã xác nhận.
-- Sửa file này thì chạy `npm run test:db` trước khi dán lên.

-- ===== Bảng =====
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  policy text not null check (char_length(policy) <= 20), -- bản Quyền riêng tư đã đồng ý
  created_at timestamptz not null default now()
);

create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rev integer not null check (rev > 0),
  data text not null check (octet_length(data) <= 4000000), -- tiến độ đã nén gzip, dạng base64
  updated_at timestamptz not null default now()
);

-- ===== Email đã xác nhận chưa =====
-- Nằm ở schema riêng, không gọi được từ ngoài. Vẫn chặn kể cả khi lỡ tắt "Confirm email" trong cài đặt.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.email_confirmed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null);
$$;
revoke all on function private.email_confirmed() from public;
grant execute on function private.email_confirmed() to authenticated;

-- ===== Khóa =====
alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.profiles force row level security;
alter table public.progress force row level security;

revoke all on public.profiles, public.progress from public, anon, authenticated;
grant select, insert (id, name, policy), update (name, policy) on public.profiles to authenticated;
grant select, insert (user_id, rev, data), update (rev, data) on public.progress to authenticated;

drop policy if exists "chủ tài khoản" on public.profiles;
create policy "chủ tài khoản" on public.profiles for all to authenticated
  using (id = (select auth.uid()) and (select private.email_confirmed()))
  with check (id = (select auth.uid()) and (select private.email_confirmed()));

drop policy if exists "chủ tài khoản" on public.progress;
create policy "chủ tài khoản" on public.progress for all to authenticated
  using (user_id = (select auth.uid()) and (select private.email_confirmed()))
  with check (user_id = (select auth.uid()) and (select private.email_confirmed()));

-- ===== Máy cầm bản cũ không ghi đè được bản mới =====
create or replace function private.next_rev() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.rev <> 1 or tg_op = 'UPDATE' and new.rev <> old.rev + 1 then
    raise exception 'sync-conflict';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists next_rev on public.progress;
create trigger next_rev before insert or update on public.progress for each row execute function private.next_rev();

-- ===== Tự xóa tài khoản =====
-- Chỉ xóa được chính mình, và phải vừa nhập mật khẩu trong 5 phút qua. Dữ liệu ở hai bảng trên bị xóa theo.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) m
    where m ->> 'method' = 'password' and (m ->> 'timestamp')::bigint > extract(epoch from now()) - 300
  ) then
    raise exception 'reauth-needed';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
