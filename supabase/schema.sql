-- ===========================================================================
--  Bibek Kumar Singh — personal site schema
--  Run this once in Supabase → SQL Editor.
--  Safe to run again: it will not duplicate or overwrite your data.
-- ===========================================================================

-- ---------------------------------------------------------------------------
--  Tables
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  tags        text[] not null default '{}',
  url         text,
  repo_url    text,
  image_url   text,
  published   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.site_settings (
  key        text primary key,
  value      text,
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  message    text not null,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists projects_published_order_idx
  on public.projects (published, sort_order);

create index if not exists messages_created_at_idx
  on public.messages (created_at desc);

-- ---------------------------------------------------------------------------
--  updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.site_settings;
create trigger settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
--  Row Level Security
--  • Anyone can read published projects and page text.
--  • Anyone can send a message.
--  • Only signed-in (you) can create, edit or delete anything.
-- ---------------------------------------------------------------------------

alter table public.projects      enable row level security;
alter table public.site_settings enable row level security;
alter table public.messages      enable row level security;

-- Table privileges (RLS above decides which rows each role can touch).
grant usage on schema public to anon, authenticated;
grant select on public.projects to anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert on public.messages to anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.site_settings to authenticated;
grant select, update, delete on public.messages to authenticated;

-- Projects
drop policy if exists "Public can read published projects" on public.projects;
create policy "Public can read published projects"
  on public.projects for select
  to anon, authenticated
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Admins can insert projects" on public.projects;
create policy "Admins can insert projects"
  on public.projects for insert to authenticated
  with check (true);

drop policy if exists "Admins can update projects" on public.projects;
create policy "Admins can update projects"
  on public.projects for update to authenticated
  using (true) with check (true);

drop policy if exists "Admins can delete projects" on public.projects;
create policy "Admins can delete projects"
  on public.projects for delete to authenticated
  using (true);

-- Page text
drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert site settings" on public.site_settings;
create policy "Admins can insert site settings"
  on public.site_settings for insert to authenticated
  with check (true);

drop policy if exists "Admins can update site settings" on public.site_settings;
create policy "Admins can update site settings"
  on public.site_settings for update to authenticated
  using (true) with check (true);

drop policy if exists "Admins can delete site settings" on public.site_settings;
create policy "Admins can delete site settings"
  on public.site_settings for delete to authenticated
  using (true);

-- Messages
drop policy if exists "Anyone can send a message" on public.messages;
create policy "Anyone can send a message"
  on public.messages for insert
  to anon, authenticated
  with check (
    char_length(name) between 2 and 100
    and char_length(email) between 3 and 200
    and char_length(message) between 10 and 4000
  );

drop policy if exists "Admins can read messages" on public.messages;
create policy "Admins can read messages"
  on public.messages for select to authenticated
  using (true);

drop policy if exists "Admins can update messages" on public.messages;
create policy "Admins can update messages"
  on public.messages for update to authenticated
  using (true) with check (true);

drop policy if exists "Admins can delete messages" on public.messages;
create policy "Admins can delete messages"
  on public.messages for delete to authenticated
  using (true);

-- ---------------------------------------------------------------------------
--  Seed the editable page text (only fills empty/missing rows)
-- ---------------------------------------------------------------------------

insert into public.site_settings (key, value) values
  ('name', 'Bibek Kumar Singh'),
  ('role', 'Builder & Problem Solver'),
  ('tagline', 'I build useful things for the web — and I''m always learning something new.'),
  ('location', 'India'),
  ('availability', 'Open to opportunities'),
  ('email', 'singhkumarbibek@gmail.com'),
  ('github', ''),
  ('linkedin', ''),
  ('twitter', ''),
  ('about', 'I''m Bibek, a curious builder who enjoys turning ideas into things people can actually use. My work sits somewhere between design and engineering — I care about clean interfaces, clear writing, and software that feels effortless.

When I''m not building, you''ll usually find me reading, exploring new tools, or helping friends with their projects. I''m currently open to freelance work and full-time opportunities.')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
--  Optional: a public storage bucket for project screenshots.
--  Upload an image in Supabase → Storage → site-images, copy its public URL,
--  and paste it into a project's "Image URL" field.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can view site images" on storage.objects;
create policy "Public can view site images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'site-images');

drop policy if exists "Admins can upload site images" on storage.objects;
create policy "Admins can upload site images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'site-images');

drop policy if exists "Admins can update site images" on storage.objects;
create policy "Admins can update site images"
  on storage.objects for update to authenticated
  using (bucket_id = 'site-images') with check (bucket_id = 'site-images');

drop policy if exists "Admins can delete site images" on storage.objects;
create policy "Admins can delete site images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'site-images');
