-- ============================================================================
-- Ruang Fisika — Skema Supabase (PostgreSQL)
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → New query.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: perbarui kolom updated_at otomatis
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Tabel lessons (materi)
-- ----------------------------------------------------------------------------
create table if not exists public.lessons (
  id          uuid primary key default gen_random_uuid(),
  title       text        not null,
  slug        text        not null unique,
  category    text        not null,
  summary     text        not null default '',
  content     text        not null default '',
  status      text        not null default 'draft'
              check (status in ('draft', 'published', 'scheduled')),
  simulation  boolean     not null default false,
  views       integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists lessons_status_idx  on public.lessons (status);
create index if not exists lessons_updated_idx on public.lessons (updated_at desc);

drop trigger if exists lessons_set_updated_at on public.lessons;
create trigger lessons_set_updated_at
  before update on public.lessons
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Tabel messages (pesan formulir kontak)
-- ----------------------------------------------------------------------------
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  name       text        not null,
  email      text        not null,
  subject    text        not null default '',
  message    text        not null,
  is_read    boolean     not null default false,
  created_at timestamptz not null default now()
);

create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists messages_unread_idx  on public.messages (is_read);

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.lessons  enable row level security;
alter table public.messages enable row level security;

-- lessons: pengunjung hanya boleh membaca yang sudah terbit
drop policy if exists "lessons_public_read_published" on public.lessons;
create policy "lessons_public_read_published"
  on public.lessons
  for select
  to anon
  using (status = 'published');

-- lessons: admin (user login) bebas membaca & mengelola
drop policy if exists "lessons_admin_all" on public.lessons;
create policy "lessons_admin_all"
  on public.lessons
  for all
  to authenticated
  using (true)
  with check (true);

-- messages: siapa pun boleh mengirim pesan dari formulir kontak
drop policy if exists "messages_public_insert" on public.messages;
create policy "messages_public_insert"
  on public.messages
  for insert
  to anon
  with check (
    length(trim(name))    between 1 and 120
    and length(trim(email)) between 3 and 200
    and length(trim(message)) between 1 and 5000
  );

-- messages: hanya admin yang boleh membaca, menandai, dan menghapus
drop policy if exists "messages_admin_read" on public.messages;
create policy "messages_admin_read"
  on public.messages
  for select
  to authenticated
  using (true);

drop policy if exists "messages_admin_update" on public.messages;
create policy "messages_admin_update"
  on public.messages
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "messages_admin_delete" on public.messages;
create policy "messages_admin_delete"
  on public.messages
  for delete
  to authenticated
  using (true);

-- ----------------------------------------------------------------------------
-- Hak akses tabel untuk role Supabase
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.lessons to anon, authenticated;
grant insert, update, delete on public.lessons to authenticated;
grant insert on public.messages to anon, authenticated;
grant select, update, delete on public.messages to authenticated;

-- ----------------------------------------------------------------------------
-- Data awal (contoh materi)
-- ----------------------------------------------------------------------------
insert into public.lessons (title, slug, category, summary, status, simulation, views)
values
  ('Gelombang: Konsep Dasar & Besaran Fisis', 'gelombang-konsep-dasar', 'Gelombang',
   'Definisi, klasifikasi, serta hubungan antara amplitudo, frekuensi, periode, panjang gelombang, dan cepat rambat.',
   'published', true, 1284),
  ('Bunyi: Sifat, Nada, dan Resonansi', 'bunyi-sifat-nada-resonansi', 'Bunyi',
   'Mengenal gelombang bunyi, rentang pendengaran manusia, tinggi nada, kuat bunyi, dan peristiwa resonansi.',
   'published', true, 986),
  ('Efek Doppler & Penerapannya', 'efek-doppler', 'Bunyi',
   'Menghitung pergeseran frekuensi bunyi akibat gerak sumber dan pengamat, lengkap dengan contoh sehari-hari.',
   'published', false, 412),
  ('Gelombang Berdiri pada Dawai', 'gelombang-berdiri-dawai', 'Gelombang',
   'Pola simpul dan perut pada dawai dengan dua ujung terikat, serta hubungan nada dasar dan nada atas.',
   'draft', false, 0),
  ('Pengantar Getaran Harmonis', 'pengantar-getaran-harmonis', 'Gelombang',
   'Simpangan, kecepatan, dan percepatan pada getaran harmonis sederhana sebagai fondasi materi gelombang.',
   'draft', true, 0)
on conflict (slug) do nothing;
