-- Nutpam blog: database schema, row level security and helper functions.
-- Run this once in Supabase: SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{2,40}$'),
  name_ta text not null check (char_length(name_ta) between 1 and 60),
  color text not null default '#e4232b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort int not null default 0,
  show_in_menu boolean not null default true,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (char_length(title) between 3 and 200),
  summary text not null default '' check (char_length(summary) <= 400),
  body text not null default '',
  cover_url text,
  cover_alt text not null default '',
  category_id uuid not null references public.categories(id) on delete restrict,
  tags text[] not null default '{}',
  kind text not null default 'explain' check (kind in ('explain','guide','review')),
  status text not null default 'draft' check (status in ('draft','scheduled','published')),
  published_at timestamptz,
  author_id uuid references auth.users(id) on delete set null,
  views bigint not null default 0,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  read_minutes int not null default 3,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_pub_idx on public.posts (status, published_at desc);
create index if not exists posts_cat_idx on public.posts (category_id);
create index if not exists posts_views_idx on public.posts (views desc);

create table if not exists public.post_ratings (
  post_id uuid not null references public.posts(id) on delete cascade,
  voter_hash text not null,
  stars smallint not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (post_id, voter_hash)
);

-- who may use the admin area. Create rows by hand (see README), never from the website.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'writer' check (role in ('admin','editor','writer'))
);

-- last admin request time, used by the server to enforce the idle logout
create table if not exists public.admin_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen timestamptz not null default now()
);

create table if not exists public.ad_slots (
  key text primary key,
  label text not null,
  size text not null,
  page text not null,
  slot_id text not null default '' check (slot_id ~ '^[0-9]{0,20}$'),
  enabled boolean not null default true
);

create table if not exists public.site_settings (
  key text primary key,
  value text not null default ''
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null default '',
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

-- ---------- keep updated_at fresh ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

-- ---------- row level security ----------
-- Everything is locked. The public website only reads through the Node server
-- (service role). These two policies also let anonymous visitors read published
-- content directly, which is safe and handy for future static pages.
alter table public.categories       enable row level security;
alter table public.posts            enable row level security;
alter table public.post_ratings     enable row level security;
alter table public.profiles         enable row level security;
alter table public.admin_activity   enable row level security;
alter table public.ad_slots         enable row level security;
alter table public.site_settings    enable row level security;
alter table public.contact_messages enable row level security;
alter table public.subscribers      enable row level security;

drop policy if exists "read categories" on public.categories;
create policy "read categories" on public.categories for select to anon, authenticated using (true);

drop policy if exists "read published posts" on public.posts;
create policy "read published posts" on public.posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());
-- no insert/update/delete policies anywhere: only the server (service role) can write.

-- ---------- counters (callable only by the server) ----------
create or replace function public.increment_views(p_slug text) returns void
language sql security definer set search_path = public as $$
  update public.posts set views = views + 1
  where slug = p_slug and status = 'published' and published_at <= now();
$$;

create or replace function public.rate_post(p_slug text, p_hash text, p_stars int) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select id into pid from public.posts where slug = p_slug and status = 'published';
  if pid is null then return; end if;
  insert into public.post_ratings (post_id, voter_hash, stars) values (pid, p_hash, p_stars)
    on conflict (post_id, voter_hash) do update set stars = excluded.stars;
  update public.posts p set
    rating_avg = coalesce((select round(avg(stars)::numeric, 2) from public.post_ratings where post_id = pid), 0),
    rating_count = (select count(*) from public.post_ratings where post_id = pid)
  where p.id = pid;
end $$;

revoke all on function public.increment_views(text) from public, anon, authenticated;
revoke all on function public.rate_post(text, text, int) from public, anon, authenticated;
grant execute on function public.increment_views(text) to service_role;
grant execute on function public.rate_post(text, text, int) to service_role;

-- ---------- image storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];
-- Public can read images (bucket is public). Uploads happen only through the server.
