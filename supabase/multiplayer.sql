-- ==========================================================================
-- Ruang Fisika — Physics Multiplayer Lab 2.0
-- Tabel penyimpanan ruangan kolaboratif + publikasi Realtime.
--
-- Cara pakai:
--   1. Buka Supabase Dashboard -> SQL Editor -> New query.
--   2. Salin seluruh isi file ini, tempel, lalu klik Run.
--   3. Pastikan tabel public.mp_rooms muncul di Table Editor.
-- ==========================================================================

create table if not exists public.mp_rooms (
  code       text        primary key,
  data       jsonb       not null,
  rev        bigint      not null default 0,
  updated_at timestamptz not null default now()
);

comment on table public.mp_rooms is
  'Ruangan Physics Multiplayer Lab 2.0 (satu baris = satu ruangan; data = JSON room lengkap).';

-- RLS aktif. Pengunjung anonim (anon key) hanya perlu SELECT/INSERT/UPDATE
-- untuk ruangan yang kode-nya mereka ketahui. Tidak ada operasi DELETE dari aplikasi.
-- Keamanan: siapa pun yang punya kode ruangan dapat membaca/menulis ruangan itu,
-- jadi jangan menyimpan data pribadi/sensitif di dalam ruangan.
alter table public.mp_rooms enable row level security;

drop policy if exists "mp_rooms_select_public" on public.mp_rooms;
create policy "mp_rooms_select_public"
  on public.mp_rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "mp_rooms_insert_public" on public.mp_rooms;
create policy "mp_rooms_insert_public"
  on public.mp_rooms
  for insert
  to anon, authenticated
  with check (
    char_length(code) between 4 and 12
    and jsonb_typeof(data) = 'object'
  );

drop policy if exists "mp_rooms_update_public" on public.mp_rooms;
create policy "mp_rooms_update_public"
  on public.mp_rooms
  for update
  to anon, authenticated
  using (true)
  with check (
    char_length(code) between 4 and 12
    and jsonb_typeof(data) = 'object'
  );

-- Publikasi Realtime: tambahkan public.mp_rooms ke supabase_realtime agar
-- perubahan dari perangkat lain langsung terkirim lewat postgres_changes.
do $$
begin
  alter publication supabase_realtime add table public.mp_rooms;
  raise notice 'public.mp_rooms ditambahkan ke publikasi supabase_realtime.';
exception
  when duplicate_object then
    raise notice 'public.mp_rooms sudah terdaftar di publikasi supabase_realtime.';
  when undefined_object then
    raise notice 'Publikasi supabase_realtime tidak ditemukan. Aktifkan Realtime lewat Dashboard -> Database -> Replication, atau abaikan bila project memakai publikasi lain.';
end $$;

-- Opsional — pembersihan ruangan lama secara berkala (buka komentar bila perlu):
-- delete from public.mp_rooms where updated_at < now() - interval '7 days';

-- Verifikasi cepat setelah dijalankan:
-- select code, rev, jsonb_array_length(coalesce(data->'members', '[]'::jsonb)) as members, updated_at
-- from public.mp_rooms order by updated_at desc limit 10;
