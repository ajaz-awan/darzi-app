-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.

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

alter table public.customers enable row level security;
alter table public.orders    enable row level security;

drop policy if exists "own customers" on public.customers;
create policy "own customers" on public.customers for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private bucket for photos and voice notes; each user only touches their own folder.
insert into storage.buckets (id, name, public) values ('media', 'media', false)
on conflict (id) do nothing;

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
