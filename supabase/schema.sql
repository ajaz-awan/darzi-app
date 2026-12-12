-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again later (it only adds or updates).

create table if not exists public.customers (
  user_id    uuid   not null default auth.uid() references auth.users on delete cascade,
  id         text   not null,
  name       text   not null,
  phone      text   not null default '',
  photo_path text,
  created_at bigint not null,
  updated_at bigint not null,
  primary key (user_id, id)
);

create table if not exists public.orders (
  user_id     uuid    not null default auth.uid() references auth.users on delete cascade,
  id          text    not null,
  customer_id text    not null,
  count       int     not null default 1,
  measures    jsonb   not null,
  voice_path  text,
  due         text    not null,
  total       numeric not null default 0,
  paid        numeric not null default 0,
  status      text    not null,
  deleted     boolean not null default false,
  created_at  bigint  not null,
  updated_at  bigint  not null,
  primary key (user_id, id)
);

create index if not exists customers_updated on public.customers (user_id, updated_at);
create index if not exists orders_updated    on public.orders    (user_id, updated_at);

-- Newer Supabase projects do not expose new tables to the API automatically.
-- RLS below still limits every user to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.customers, public.orders to authenticated;

-- ---------- abuse limits (someone with a login must not be able to flood the free database) ----------
alter table public.customers drop constraint if exists customers_limits;
alter table public.customers add constraint customers_limits check (
  char_length(id) <= 64 and char_length(name) between 1 and 100 and char_length(phone) <= 30
  and (photo_path is null or char_length(photo_path) <= 200)
);
-- when each part of the money came in (used for the monthly "earned" figure)
alter table public.orders add column if not exists payments jsonb not null default '[]'::jsonb;

alter table public.orders drop constraint if exists orders_limits;
alter table public.orders add constraint orders_limits check (
  char_length(id) <= 64 and char_length(customer_id) <= 64
  and count between 1 and 100
  and total between 0 and 100000000 and paid between 0 and 100000000
  and status in ('sewing', 'ready', 'delivered')
  and due ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  and pg_column_size(measures) <= 2000
  and jsonb_typeof(payments) = 'array' and pg_column_size(payments) <= 30000
  and (voice_path is null or char_length(voice_path) <= 200)
);

-- at most this many rows per person
create or replace function public.cap_rows() returns trigger language plpgsql as $$
declare n bigint; lim bigint := case tg_table_name when 'customers' then 5000 else 20000 end;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= lim then raise exception 'row limit reached'; end if;
  return new;
end $$;
drop trigger if exists customers_cap on public.customers;
create trigger customers_cap before insert on public.customers for each row execute function public.cap_rows();
drop trigger if exists orders_cap on public.orders;
create trigger orders_cap before insert on public.orders for each row execute function public.cap_rows();

-- nobody without a login gets any access
revoke all on public.customers, public.orders from anon;

alter table public.customers enable row level security;
alter table public.orders    enable row level security;

drop policy if exists "own customers" on public.customers;
create policy "own customers" on public.customers for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private bucket for photos and voice notes; each user only touches their own folder.
-- Only small pictures and voice notes are accepted (5 MB each).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 5242880,
  array['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/x-m4a'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types, public = false;

drop policy if exists "own media select" on storage.objects;
create policy "own media select" on storage.objects for select
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own media insert" on storage.objects;
create policy "own media insert" on storage.objects for insert
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own media update" on storage.objects;
create policy "own media update" on storage.objects for update
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own media delete" on storage.objects;
create policy "own media delete" on storage.objects for delete
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
