-- Database của nhóm 11 người. Dán toàn bộ file này vào Supabase → SQL Editor → Run. Chạy lại nhiều lần được, không mất dữ liệu.
-- Không có đăng nhập. Web thì công khai, nên thứ giữ dữ liệu là MÃ NHÓM nằm trong link nhóm:
--   • Bảng nằm ở schema "private", không gọi được từ ngoài.
--   • Bên ngoài chỉ gọi được các hàm team_…, hàm nào cũng kiểm tra mã nhóm trước.
--   • Database chỉ giữ dấu vân tay (SHA-256) của mã, không giữ mã.
-- Sửa file này thì chạy `npm run test:db` trước khi dán lên.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ===== Bảng =====
create table if not exists private.team (
  one boolean primary key default true check (one), -- chỉ có một nhóm
  code_hash text not null,
  changed_at timestamptz not null default now()
);
create table if not exists private.members (
  id uuid primary key,
  slot smallint not null unique check (slot between 1 and 11),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  level text not null check (level in ('N5', 'N4', 'N3', 'N2', 'N1')),
  days date[] not null default '{}' check (cardinality(days) <= 28),
  learned integer not null default 0 check (learned between 0 and 100000),
  updated_at timestamptz not null default now()
);
-- Bảng tiếng Trung tính riêng. Người chỉ học tiếng Trung thì để trống trình độ N5–N1.
alter table private.members alter column level drop not null;
alter table private.members add column if not exists zh_days date[] not null default '{}' check (cardinality(zh_days) <= 28);
alter table private.members add column if not exists zh_learned integer not null default 0 check (zh_learned between 0 and 100000);
alter table private.members add column if not exists zh_lessons integer not null default 0 check (zh_lessons between 0 and 1000);
create table if not exists private.progress (
  member_id uuid primary key references private.members (id) on delete cascade,
  rev integer not null check (rev > 0),
  data text not null check (octet_length(data) <= 4000000), -- tiến độ đã nén gzip, dạng base64
  updated_at timestamptz not null default now()
);
alter table private.team enable row level security;
alter table private.members enable row level security;
alter table private.progress enable row level security;
revoke all on all tables in schema private from public, anon, authenticated;

-- ===== Mã nhóm =====
create or replace function private.check_code(code text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if code is null or not exists (select 1 from private.team t where t.code_hash = encode(sha256(convert_to(code, 'UTF8')), 'hex')) then
    raise exception 'team-code';
  end if;
end $$;

-- Tạo link nhóm mới. Link cũ hết dùng được ngay, dữ liệu giữ nguyên. Chỉ chạy được trong SQL Editor.
create or replace function private.new_link() returns text
language plpgsql set search_path = '' as $$
declare c text := replace(gen_random_uuid()::text, '-', '');
begin
  insert into private.team (code_hash) values (encode(sha256(convert_to(c, 'UTF8')), 'hex'))
  on conflict (one) do update set code_hash = excluded.code_hash, changed_at = now();
  return 'https://meruvamain.github.io/nihongo-n2/#/team/' || c;
end $$;

-- ===== Các lệnh app được gọi =====
create or replace function public.team_board(code text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  return (select coalesce(json_agg(json_build_object('id', m.id, 'slot', m.slot, 'name', m.name, 'level', m.level, 'days', m.days, 'learned', m.learned,
    'zh', json_build_object('days', m.zh_days, 'learned', m.zh_learned, 'lessons', m.zh_lessons)) order by m.slot), '[]'::json) from private.members m);
end $$;

-- Nhận khung trống. Khung đã có người thì báo 23505, app tự chọn khung khác.
create or replace function public.team_join(code text, member uuid, slot integer, name text, level text, days date[], learned integer) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  insert into private.members (id, slot, name, level, days, learned)
  values (team_join.member, team_join.slot, btrim(team_join.name), team_join.level, team_join.days, team_join.learned)
  on conflict (id) do nothing;
  return public.team_board(code);
end $$;

create or replace function public.team_save(code text, member uuid, name text, level text, days date[], learned integer) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  update private.members m
  set name = btrim(team_save.name), level = team_save.level, days = team_save.days, learned = team_save.learned, updated_at = now()
  where m.id = team_save.member;
  if not found then raise exception 'member-gone'; end if;
  return public.team_board(code);
end $$;

-- Số liệu tiếng Trung đi riêng, để bản app cũ vẫn gọi team_save như trước.
create or replace function public.team_save_zh(code text, member uuid, days date[], learned integer, lessons integer) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  update private.members m
  set zh_days = team_save_zh.days, zh_learned = team_save_zh.learned, zh_lessons = team_save_zh.lessons, updated_at = now()
  where m.id = team_save_zh.member;
  if not found then raise exception 'member-gone'; end if;
  return public.team_board(code);
end $$;

-- Để trống khung: xóa hẳn người và tiến độ trên database.
create or replace function public.team_leave(code text, member uuid) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  delete from private.members m where m.id = team_leave.member;
  return public.team_board(code);
end $$;

create or replace function public.team_rev(code text, member uuid) returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  if not exists (select 1 from private.members m where m.id = team_rev.member) then raise exception 'member-gone'; end if;
  return coalesce((select p.rev from private.progress p where p.member_id = team_rev.member), 0);
end $$;

create or replace function public.team_pull(code text, member uuid) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  if not exists (select 1 from private.members m where m.id = team_pull.member) then raise exception 'member-gone'; end if;
  return coalesce(
    (select json_build_object('rev', p.rev, 'data', p.data) from private.progress p where p.member_id = team_pull.member),
    json_build_object('rev', 0, 'data', null));
end $$;

-- Chỉ ghi khi database vẫn đang ở bản `base`: máy cầm bản cũ không ghi đè được bản mới.
create or replace function public.team_push(code text, member uuid, base integer, data text) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_code(code);
  if not exists (select 1 from private.members m where m.id = team_push.member) then raise exception 'member-gone'; end if;
  if base = 0 then
    insert into private.progress (member_id, rev, data) values (team_push.member, 1, team_push.data) on conflict (member_id) do nothing;
  else
    update private.progress p set rev = p.rev + 1, data = team_push.data, updated_at = now() where p.member_id = team_push.member and p.rev = team_push.base;
  end if;
  if not found then raise exception 'sync-conflict'; end if;
  return base + 1;
end $$;

-- ===== Ai được gọi gì =====
revoke all on function private.check_code(text), private.new_link() from public, anon, authenticated;
revoke all on function
  public.team_board(text),
  public.team_join(text, uuid, integer, text, text, date[], integer),
  public.team_save(text, uuid, text, text, date[], integer),
  public.team_save_zh(text, uuid, date[], integer, integer),
  public.team_leave(text, uuid),
  public.team_rev(text, uuid),
  public.team_pull(text, uuid),
  public.team_push(text, uuid, integer, text)
from public, authenticated;
grant execute on function
  public.team_board(text),
  public.team_join(text, uuid, integer, text, text, date[], integer),
  public.team_save(text, uuid, text, text, date[], integer),
  public.team_save_zh(text, uuid, date[], integer, integer),
  public.team_leave(text, uuid),
  public.team_rev(text, uuid),
  public.team_pull(text, uuid),
  public.team_push(text, uuid, integer, text)
to anon;

notify pgrst, 'reload schema';

-- Chạy xong file này thì chạy riêng dòng dưới (bỏ hai dấu gạch) để lấy link nhóm. Link chỉ hiện một lần.
-- Lỡ lộ link thì chạy lại dòng đó: link cũ hết hiệu lực, dữ liệu còn nguyên.
-- select private.new_link();
