-- ============================================================================
-- SKEMA LENGKAP SUPABASE — BERBAGI KEBIKEAN
-- Jalankan di Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan ulang (idempoten, tidak menimpa tabel lain).
-- ============================================================================

-- 1. ISI & TAMPILAN WEBSITE (1 baris JSON 'main')
create table if not exists public.site_content (
  id text primary key default 'main',
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.site_content enable row level security;

drop policy if exists "semua orang boleh membaca" on public.site_content;
create policy "semua orang boleh membaca" on public.site_content
  for select to anon, authenticated using (true);

-- 2. RIWAYAT PERUBAHAN (20 versi terakhir)
create table if not exists public.site_content_history (
  id bigint generated always as identity primary key,
  content_id text not null,
  data jsonb not null,
  version integer not null,
  saved_at timestamptz not null default now(),
  saved_by uuid
);
alter table public.site_content_history enable row level security;

-- 3. DINDING PESAN / TITIP SALAM LIVE (dengan kolom opsional domisili/city)
create table if not exists public.community_messages (
  id text primary key default ('msg_' || gen_random_uuid()::text),
  sender text not null check (char_length(sender) between 1 and 40),
  city text not null default '' check (char_length(city) <= 40),
  category text not null default 'Titip Salam' check (char_length(category) <= 30),
  body text not null check (char_length(body) between 1 and 400),
  created_at timestamptz not null default now()
);
alter table public.community_messages alter column id set default ('msg_' || gen_random_uuid()::text);
alter table public.community_messages add column if not exists city text not null default '';
alter table public.community_messages enable row level security;

drop policy if exists "semua orang membaca pesan" on public.community_messages;
create policy "semua orang membaca pesan" on public.community_messages
  for select to anon, authenticated using (true);

drop policy if exists "semua orang mengirim pesan" on public.community_messages;
create policy "semua orang mengirim pesan" on public.community_messages
  for insert to anon, authenticated with check (true);

-- 4. HASH PIN DEVELOPER (TERKUNCI — HANYA BISA DIAKSES SERVER VIA SERVICE_ROLE)
create table if not exists public.dev_credentials (
  id text primary key default 'developer_pin',
  salt text not null,
  hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.dev_credentials enable row level security;
-- Sengaja TANPA policy anon/authenticated agar tidak pernah bisa dibaca dari browser.

-- 5. BUCKET STORAGE PUBLIK 'media' UNTUK GAMBAR (QRIS, Hero, Agenda, Galeri, Logo)
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

do $$
begin
  drop policy if exists "media publik boleh dibaca" on storage.objects;
  create policy "media publik boleh dibaca" on storage.objects
    for select to anon, authenticated using (bucket_id = 'media');
exception when insufficient_privilege then
  null;
end $$;

-- 6. AKTIFKAN SUPABASE REALTIME UNTUK SINKRONISASI LINTAS PERANGKAT
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_content'
  ) then
    alter publication supabase_realtime add table public.site_content;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_messages'
  ) then
    alter publication supabase_realtime add table public.community_messages;
  end if;
exception when insufficient_privilege or undefined_object then
  null;
end $$;

-- 7. SEGARKAN SCHEMA CACHE API SUPABASE
notify pgrst, 'reload schema';

