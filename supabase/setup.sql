-- ============================================================================
-- SETUP LENGKAP SUPABASE — BERBAGI KEBIKEAN (AI Studio + Vercel Realtime Sync)
-- ============================================================================
-- Cara pakai:
--   1. Buka Supabase Dashboard -> SQL Editor -> New query
--   2. Tempel seluruh isi file ini -> klik Run (harus muncul "Success")
--   3. Atur PIN developer awal Anda (pilih salah satu cara):
--      a) Lewat SQL Editor (jalankan 1 baris di bawah ini setelah setup selesai,
--         ganti placeholder dengan PIN rahasia Anda, minimal 6 karakter):
--         select public.setup_dev_pin('GANTI_DENGAN_PIN_RAHASIA_ANDA');
--      b) ATAU buka website -> klik ikon kunci kecil di footer -> buat PIN awal
--         langsung dari form (otomatis terkunci setelah 1x dibuat).
--
-- Aman dijalankan ulang berkali-kali (idempoten, tidak menghapus data lama).
-- ============================================================================

-- 1. EKSTENSI PGCRYPTO (untuk hash PIN bcrypt & token sesi acak yang aman)
create extension if not exists pgcrypto with schema extensions;

-- ============================================================================
-- 2. TABEL UTAMA WEBSITE (seluruh teks, angka, gambar, link, tema & layout)
-- ============================================================================
create table if not exists public.site_content (
  id text primary key default 'main',
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.site_content enable row level security;
alter table public.site_content replica identity full;

-- Hanya SELECT untuk publik; INSERT/UPDATE/DELETE langsung DITOLAK (hanya via RPC save_content)
drop policy if exists "semua orang boleh membaca" on public.site_content;
drop policy if exists "hanya developer boleh menambah" on public.site_content;
drop policy if exists "hanya developer boleh mengubah" on public.site_content;
drop policy if exists "hanya developer boleh menghapus" on public.site_content;
create policy "semua orang boleh membaca" on public.site_content
  for select to anon, authenticated using (true);

revoke insert, update, delete on table public.site_content from anon, authenticated;
grant select on table public.site_content to anon, authenticated;

-- ============================================================================
-- 3. RIWAYAT PERUBAHAN (20 versi terakhir, hanya bisa dibaca via RPC developer)
-- ============================================================================
create table if not exists public.site_content_history (
  id bigint generated always as identity primary key,
  content_id text not null,
  data jsonb not null,
  version integer not null,
  saved_at timestamptz not null default now(),
  saved_by uuid
);
alter table public.site_content_history enable row level security;
drop policy if exists "riwayat developer" on public.site_content_history;
revoke all on table public.site_content_history from public, anon, authenticated;

-- ============================================================================
-- 4. DINDING PESAN LIVE / TITIP SALAM (realtime lintas perangkat)
-- ============================================================================
create table if not exists public.community_messages (
  id text primary key default ('msg_' || gen_random_uuid()::text),
  sender text not null,
  city text not null default '',
  category text not null default 'Titip Salam',
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.community_messages alter column id set default ('msg_' || gen_random_uuid()::text);
alter table public.community_messages add column if not exists city text not null default '';
alter table public.community_messages enable row level security;
alter table public.community_messages replica identity full;

-- Validasi panjang teks & kolom wajib pada level database
do $$
begin
  alter table public.community_messages
    add constraint community_messages_sender_len
    check (char_length(btrim(sender)) between 1 and 40);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.community_messages
    add constraint community_messages_city_len
    check (char_length(city) <= 40);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.community_messages
    add constraint community_messages_body_len
    check (char_length(btrim(body)) between 1 and 400);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.community_messages
    add constraint community_messages_category_allowed
    check (category in ('Titip Salam', 'Doa & Dukungan', 'Sapa Relawan', 'Tanya Donasi'));
exception when duplicate_object then null;
end $$;

-- Publik boleh SELECT & INSERT (tervalidasi); UPDATE/DELETE hanya via RPC developer
drop policy if exists "semua orang membaca pesan" on public.community_messages;
drop policy if exists "semua orang mengirim pesan" on public.community_messages;
drop policy if exists "hanya developer menghapus pesan" on public.community_messages;
drop policy if exists "hanya developer mengubah pesan" on public.community_messages;

create policy "semua orang membaca pesan" on public.community_messages
  for select to anon, authenticated using (true);

create policy "semua orang mengirim pesan" on public.community_messages
  for insert to anon, authenticated
  with check (
    char_length(btrim(sender)) between 1 and 40
    and char_length(city) <= 40
    and char_length(btrim(body)) between 1 and 400
    and category in ('Titip Salam', 'Doa & Dukungan', 'Sapa Relawan', 'Tanya Donasi')
  );

revoke update, delete on table public.community_messages from anon, authenticated;
grant select, insert on table public.community_messages to anon, authenticated;

-- ============================================================================
-- 5. TABEL PIN, SESI & ANTI BRUTE-FORCE (TERTUTUP TOTAL DARI PUBLIK)
-- ============================================================================
create table if not exists public.dev_pin_secrets (
  id text primary key default 'main',
  pin_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.dev_pin_secrets enable row level security;
revoke all on table public.dev_pin_secrets from public, anon, authenticated;

create table if not exists public.dev_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.dev_sessions enable row level security;
revoke all on table public.dev_sessions from public, anon, authenticated;

create table if not exists public.dev_pin_attempts (
  id text primary key default 'global',
  failed_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  locked_until timestamptz
);
alter table public.dev_pin_attempts enable row level security;
revoke all on table public.dev_pin_attempts from public, anon, authenticated;

-- Pertahankan kompatibilitas tabel server Express (tetap terkunci penuh dari publik)
create table if not exists public.dev_credentials (
  id text primary key default 'developer_pin',
  salt text not null,
  hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.dev_credentials enable row level security;
revoke all on table public.dev_credentials from public, anon, authenticated;

-- ============================================================================
-- 6. FUNGSI INTERNAL VERIFIKASI PIN & SESI (TIDAK BISA DIPANGGIL PUBLIK)
-- ============================================================================
create or replace function public._create_dev_session()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz := now() + interval '12 hours';
begin
  -- Bersihkan sesi kedaluwarsa
  delete from public.dev_sessions where expires_at <= now();

  v_raw_token := 'ses_' || encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(convert_to(v_raw_token, 'UTF8'), 'sha256'), 'hex');

  insert into public.dev_sessions (token_hash, expires_at)
  values (v_token_hash, v_expires_at);

  return jsonb_build_object(
    'token', v_raw_token,
    'expires_at', (extract(epoch from v_expires_at) * 1000)::bigint
  );
end;
$$;
revoke all on function public._create_dev_session() from public, anon, authenticated;

create or replace function public._verify_raw_pin(p_pin text)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text;
  v_attempt public.dev_pin_attempts%rowtype;
  v_clean text := btrim(coalesce(p_pin, ''));
begin
  select pin_hash into v_hash
  from public.dev_pin_secrets
  where id = 'main';

  if v_hash is null then
    return 'not_configured';
  end if;

  insert into public.dev_pin_attempts (id, failed_count, window_started_at, locked_until)
  values ('global', 0, now(), null)
  on conflict (id) do nothing;

  select * into v_attempt
  from public.dev_pin_attempts
  where id = 'global'
  for update;

  if v_attempt.locked_until is not null and v_attempt.locked_until > now() then
    return 'rate_limited';
  end if;

  -- Reset jendela hitung setiap 10 menit
  if v_attempt.window_started_at < now() - interval '10 minutes' then
    update public.dev_pin_attempts
    set failed_count = 0, window_started_at = now(), locked_until = null
    where id = 'global';
    v_attempt.failed_count := 0;
  end if;

  if char_length(v_clean) < 1 or extensions.crypt(v_clean, v_hash) <> v_hash then
    update public.dev_pin_attempts
    set
      failed_count = v_attempt.failed_count + 1,
      locked_until = case
        when v_attempt.failed_count + 1 >= 8 then now() + interval '10 minutes'
        else null
      end
    where id = 'global';
    return 'invalid_pin';
  end if;

  -- Berhasil: reset penghitung gagal
  update public.dev_pin_attempts
  set failed_count = 0, window_started_at = now(), locked_until = null
  where id = 'global';

  return 'ok';
end;
$$;
revoke all on function public._verify_raw_pin(text) from public, anon, authenticated;

create or replace function public._verify_dev_auth(p_auth text)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_clean text := btrim(coalesce(p_auth, ''));
  v_token_hash text;
begin
  if v_clean = '' then
    return 'invalid_pin';
  end if;

  -- 1. Cek apakah token sesi acak (ses_ + 64-hex) yang valid & belum kedaluwarsa
  if v_clean ~ '^ses_[0-9a-f]{64}$' then
    v_token_hash := encode(extensions.digest(convert_to(v_clean, 'UTF8'), 'sha256'), 'hex');
    if exists (
      select 1 from public.dev_sessions
      where token_hash = v_token_hash and expires_at > now()
    ) then
      return 'ok';
    end if;
    return 'session_expired';
  end if;

  -- 2. Jika bukan token sesi, verifikasi sebagai PIN mentah (bcrypt + rate limit)
  return public._verify_raw_pin(v_clean);
end;
$$;
revoke all on function public._verify_dev_auth(text) from public, anon, authenticated;

-- ============================================================================
-- 7. FUNGSI RPC PUBLIK (SECURITY DEFINER) — VERIFIKASI PIN DI DATABASE
-- ============================================================================

-- 7a. Cek apakah PIN awal sudah dibuat (tidak pernah membocorkan hash/PIN)
create or replace function public.dev_pin_status()
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object(
    'configured', exists (select 1 from public.dev_pin_secrets where id = 'main')
  );
$$;
revoke all on function public.dev_pin_status() from public;
grant execute on function public.dev_pin_status() to anon, authenticated;

-- 7b. Atur PIN awal (atomik satu kali; otomatis terkunci setelah PIN ada)
create or replace function public.setup_dev_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_clean text := btrim(coalesce(p_pin, ''));
  v_hash text;
  v_session jsonb;
begin
  if char_length(v_clean) < 6 or char_length(v_clean) > 64 then
    return jsonb_build_object('ok', false, 'error', 'PIN harus terdiri dari 6 hingga 64 karakter.');
  end if;

  v_hash := extensions.crypt(v_clean, extensions.gen_salt('bf', 10));

  insert into public.dev_pin_secrets (id, pin_hash)
  values ('main', v_hash)
  on conflict (id) do nothing;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already_configured', 'error', 'PIN sudah ditetapkan sebelumnya. Gunakan PIN Anda untuk masuk.');
  end if;

  v_session := public._create_dev_session();
  return jsonb_build_object(
    'ok', true,
    'token', v_session->>'token',
    'expires_at', (v_session->>'expires_at')::bigint
  );
end;
$$;
revoke all on function public.setup_dev_pin(text) from public;
grant execute on function public.setup_dev_pin(text) to anon, authenticated;

-- 7c. Reset PIN darurat (KHUSUS pemilik database via SQL Editor / service_role!)
create or replace function public.admin_reset_dev_pin(p_new_pin text)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_clean text := btrim(coalesce(p_new_pin, ''));
begin
  if char_length(v_clean) < 6 or char_length(v_clean) > 64 then
    raise exception 'PIN harus terdiri dari 6 hingga 64 karakter.';
  end if;

  insert into public.dev_pin_secrets (id, pin_hash, updated_at)
  values ('main', extensions.crypt(v_clean, extensions.gen_salt('bf', 10)), now())
  on conflict (id) do update
  set pin_hash = excluded.pin_hash, updated_at = now();

  delete from public.dev_sessions;
  delete from public.dev_pin_attempts;
  return 'PIN developer berhasil diperbarui dan semua sesi lama direset.';
end;
$$;
revoke all on function public.admin_reset_dev_pin(text) from public, anon, authenticated;

-- 7d. Login PIN -> kembalikan token sesi acak 12 jam (disimpan hanya di memori browser)
create or replace function public.verify_dev_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_check text;
  v_session jsonb;
begin
  v_check := public._verify_raw_pin(p_pin);
  if v_check = 'not_configured' then
    return jsonb_build_object('ok', false, 'reason', 'not_configured', 'error', 'PIN developer belum diatur.');
  elsif v_check = 'rate_limited' then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited', 'error', 'Terlalu banyak percobaan salah. Tunggu 10 menit lalu coba lagi.');
  elsif v_check <> 'ok' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_pin', 'error', 'PIN salah.');
  end if;

  v_session := public._create_dev_session();
  return jsonb_build_object(
    'ok', true,
    'token', v_session->>'token',
    'expires_at', (v_session->>'expires_at')::bigint
  );
end;
$$;
revoke all on function public.verify_dev_pin(text) from public;
grant execute on function public.verify_dev_pin(text) to anon, authenticated;

-- 7e. Logout -> cabut token sesi segera di database
create or replace function public.revoke_dev_session(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_clean text := btrim(coalesce(p_token, ''));
begin
  if v_clean ~ '^ses_[0-9a-f]{64}$' then
    delete from public.dev_sessions
    where token_hash = encode(extensions.digest(convert_to(v_clean, 'UTF8'), 'sha256'), 'hex');
  end if;
end;
$$;
revoke all on function public.revoke_dev_session(text) from public;
grant execute on function public.revoke_dev_session(text) to anon, authenticated;

-- 7f. Ganti PIN (wajib verifikasi PIN lama di database)
create or replace function public.change_dev_pin(p_current_pin text, p_new_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_check text;
  v_new text := btrim(coalesce(p_new_pin, ''));
  v_session jsonb;
begin
  v_check := public._verify_raw_pin(p_current_pin);
  if v_check = 'rate_limited' then
    return jsonb_build_object('ok', false, 'error', 'Terlalu banyak percobaan salah. Tunggu 10 menit.');
  elsif v_check <> 'ok' then
    return jsonb_build_object('ok', false, 'error', 'PIN saat ini salah.');
  end if;

  if char_length(v_new) < 6 or char_length(v_new) > 64 then
    return jsonb_build_object('ok', false, 'error', 'PIN baru harus 6 hingga 64 karakter.');
  end if;

  update public.dev_pin_secrets
  set pin_hash = extensions.crypt(v_new, extensions.gen_salt('bf', 10)), updated_at = now()
  where id = 'main';

  delete from public.dev_sessions;
  v_session := public._create_dev_session();
  return jsonb_build_object(
    'ok', true,
    'token', v_session->>'token',
    'expires_at', (v_session->>'expires_at')::bigint
  );
end;
$$;
revoke all on function public.change_dev_pin(text, text) from public;
grant execute on function public.change_dev_pin(text, text) to anon, authenticated;

-- 7g. Simpan konten & tampilan website (menerima token sesi ATAU PIN mentah)
--     Otomatis simpan riwayat (20 versi terakhir) & memicu Supabase Realtime.
create or replace function public.save_content(
  pin text,
  content jsonb,
  expected_version integer default null,
  force_overwrite boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_auth text;
  v_existing public.site_content%rowtype;
  v_new_version integer;
  v_updated_at timestamptz := now();
begin
  v_auth := public._verify_dev_auth(pin);
  if v_auth = 'rate_limited' then
    return jsonb_build_object('status', 'error', 'error', 'Terlalu banyak percobaan PIN salah. Tunggu 10 menit.');
  elsif v_auth = 'session_expired' then
    return jsonb_build_object('status', 'error', 'error', 'Sesi developer berakhir. Silakan masuk ulang dengan PIN.');
  elsif v_auth = 'not_configured' then
    return jsonb_build_object('status', 'error', 'error', 'PIN developer belum diatur di Supabase.');
  elsif v_auth <> 'ok' then
    return jsonb_build_object('status', 'error', 'error', 'PIN salah.');
  end if;

  if content is null or jsonb_typeof(content) <> 'object' then
    return jsonb_build_object('status', 'error', 'error', 'Format data konten tidak valid.');
  end if;

  if octet_length(content::text) > 600000 then
    return jsonb_build_object('status', 'error', 'error', 'Ukuran data konten melebihi batas (maks 600 KB).');
  end if;

  select * into v_existing
  from public.site_content
  where id = 'main'
  for update;

  if not found then
    insert into public.site_content (id, data, version, updated_at, updated_by)
    values ('main', content, 1, v_updated_at, null)
    returning version, updated_at into v_new_version, v_updated_at;

    return jsonb_build_object(
      'status', 'saved',
      'version', v_new_version,
      'updated_at', v_updated_at
    );
  end if;

  if not coalesce(force_overwrite, false)
     and expected_version is not null
     and v_existing.version <> expected_version then
    return jsonb_build_object(
      'status', 'conflict',
      'current_version', v_existing.version
    );
  end if;

  -- Arsipkan versi sebelumnya bila belum tersimpan di riwayat
  if not exists (
    select 1 from public.site_content_history
    where content_id = 'main' and version = v_existing.version
  ) then
    insert into public.site_content_history (content_id, data, version, saved_at, saved_by)
    values ('main', v_existing.data, v_existing.version, v_existing.updated_at, v_existing.updated_by);
  end if;

  update public.site_content
  set
    data = content,
    version = v_existing.version + 1,
    updated_at = v_updated_at,
    updated_by = null
  where id = 'main'
  returning version, updated_at into v_new_version, v_updated_at;

  -- Simpan maksimal 20 riwayat terbaru
  delete from public.site_content_history
  where content_id = 'main'
    and id not in (
      select id from public.site_content_history
      where content_id = 'main'
      order by saved_at desc, id desc
      limit 20
    );

  return jsonb_build_object(
    'status', 'saved',
    'version', v_new_version,
    'updated_at', v_updated_at
  );
end;
$$;
revoke all on function public.save_content(text, jsonb, integer, boolean) from public;
grant execute on function public.save_content(text, jsonb, integer, boolean) to anon, authenticated;

-- 7h. Ambil 20 riwayat perubahan terakhir (wajib sesi/PIN developer)
create or replace function public.get_content_history(p_auth text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_auth text;
  v_items jsonb;
begin
  v_auth := public._verify_dev_auth(p_auth);
  if v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Silakan masuk ulang dengan PIN.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', h.id,
        'content_id', h.content_id,
        'data', h.data,
        'version', h.version,
        'saved_at', h.saved_at,
        'saved_by', h.saved_by
      )
      order by h.saved_at desc, h.id desc
    ),
    '[]'::jsonb
  )
  into v_items
  from (
    select id, content_id, data, version, saved_at, saved_by
    from public.site_content_history
    where content_id = 'main'
    order by saved_at desc, id desc
    limit 20
  ) h;

  return jsonb_build_object('ok', true, 'items', v_items);
end;
$$;
revoke all on function public.get_content_history(text) from public;
grant execute on function public.get_content_history(text) to anon, authenticated;

-- 7i. Hapus pesan Dinding Pesan / moderasi (wajib sesi/PIN developer)
create or replace function public.delete_community_message(p_auth text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_auth text;
  v_clean_id text := btrim(coalesce(p_id, ''));
begin
  v_auth := public._verify_dev_auth(p_auth);
  if v_auth = 'rate_limited' then
    return jsonb_build_object('ok', false, 'error', 'Terlalu banyak percobaan PIN salah. Tunggu 10 menit.');
  elsif v_auth <> 'ok' then
    return jsonb_build_object('ok', false, 'error', 'Hanya developer resmi yang dapat menghapus pesan.');
  end if;

  if v_clean_id = '' or char_length(v_clean_id) > 64 then
    return jsonb_build_object('ok', false, 'error', 'ID pesan tidak valid.');
  end if;

  delete from public.community_messages where id = v_clean_id;
  return jsonb_build_object('ok', true, 'id', v_clean_id);
end;
$$;
revoke all on function public.delete_community_message(text, text) from public;
grant execute on function public.delete_community_message(text, text) to anon, authenticated;

-- ============================================================================
-- 8. BUCKET STORAGE PUBLIK 'media' (baca publik, tulis hanya server/admin)
-- ============================================================================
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

-- ============================================================================
-- 9. AKTIFKAN SUPABASE REALTIME (sinkron instan lintas perangkat & Vercel)
-- ============================================================================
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
exception when duplicate_object or insufficient_privilege or undefined_object then
  null;
end $$;

-- Segarkan schema cache PostgREST agar tabel & RPC langsung terbaca
notify pgrst, 'reload schema';

-- ============================================================================
-- ATUR PIN AWAL (OPSIONAL — hapus tanda "-- " lalu jalankan 1x saja):
--   select public.setup_dev_pin('GANTI_DENGAN_PIN_RAHASIA_ANDA');
--
-- JIKA LUPA PIN / INGIN RESET LEWAT SQL EDITOR:
--   select public.admin_reset_dev_pin('GANTI_DENGAN_PIN_BARU_ANDA');
-- ============================================================================
