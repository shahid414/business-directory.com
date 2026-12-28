-- Business Directory — Schema v2 (USA + Pakistan)
-- Run once in Supabase Dashboard -> SQL Editor, on a FRESH project
-- (replaces supabase-schema.sql v1; do not run both).
-- Auth: Supabase Auth handles owner/admin accounts and passwords.

create extension if not exists pgcrypto;

-- ============ Countries ============
create table if not exists public.countries (
  id bigint generated always as identity primary key,
  code text not null unique check (code in ('us','pk')),
  name text not null,
  slug text not null unique,
  currency text not null,
  phone_code text not null,
  postal_label text not null,
  default_timezone text not null
);

insert into public.countries (code, name, slug, currency, phone_code, postal_label, default_timezone) values
  ('us','United States','usa','USD','+1','ZIP Code','America/New_York'),
  ('pk','Pakistan','pakistan','PKR','+92','Postal Code','Asia/Karachi')
on conflict (code) do nothing;

-- ============ Regions (flexible hierarchy) ============
-- USA: level state -> county. Pakistan: province -> division -> district.
create table if not exists public.regions (
  id bigint generated always as identity primary key,
  country_id bigint not null references public.countries(id),
  parent_id bigint references public.regions(id),
  level text not null check (level in ('state','county','province','division','district')),
  name text not null,
  slug text not null,
  unique (country_id, parent_id, slug)
);

-- ============ Cities / neighborhoods / postal codes ============
create table if not exists public.cities (
  id bigint generated always as identity primary key,
  country_id bigint not null references public.countries(id),
  region_id bigint references public.regions(id),
  name text not null,
  slug text not null,
  unique (country_id, region_id, slug)
);

create table if not exists public.neighborhoods (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.cities(id),
  name text not null,
  slug text not null,
  unique (city_id, slug)
);

create table if not exists public.postal_codes (
  id bigint generated always as identity primary key,
  country_id bigint not null references public.countries(id),
  city_id bigint references public.cities(id),
  code text not null,
  unique (country_id, code)
);

-- ============ Categories ============
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  country_id bigint references public.countries(id), -- null = both
  name text not null,
  slug text not null,
  unique (country_id, slug)
);

-- ============ Profiles / roles ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('admin','owner')),
  display_name text default '',
  country_id bigint references public.countries(id),
  created_at timestamptz default now()
);

-- ============ Businesses ============
create table if not exists public.businesses (
  id bigint generated always as identity primary key,
  owner_id uuid references auth.users(id),
  country_id bigint not null references public.countries(id),
  region_id bigint references public.regions(id),
  city_id bigint references public.cities(id),
  neighborhood_id bigint references public.neighborhoods(id),
  category_id bigint references public.categories(id),
  name text not null,
  slug text not null,
  category text not null default '',
  city text not null default '',
  address text default '',
  postal_code text default '',
  phone text default '',
  email text default '',
  website text default '',
  hours jsonb default '{}'::jsonb,
  timezone text default '',
  currency text default '',
  description text default '',
  services text default '',
  owner_name text default '',
  price_tier text default '$$',
  featured boolean default false,
  verified_owner boolean default false,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (country_id, city_id, slug)
);

create index if not exists businesses_country_status_idx
  on public.businesses (country_id, status);
create index if not exists businesses_phone_idx
  on public.businesses (country_id, phone);

-- ============ Ownership claims ============
create table if not exists public.ownership_claims (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses(id),
  owner_id uuid not null references auth.users(id),
  evidence text default '',
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id),
  created_at timestamptz default now()
);

-- ============ Audit log ============
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  business_id bigint references public.businesses(id),
  detail text default '',
  created_at timestamptz default now()
);

-- ============ Row Level Security ============
alter table public.countries enable row level security;
alter table public.regions enable row level security;
alter table public.cities enable row level security;
alter table public.neighborhoods enable row level security;
alter table public.postal_codes enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.ownership_claims enable row level security;
alter table public.audit_log enable row level security;

-- Public read: reference data + approved listings only.
create policy "public read countries" on public.countries
  for select using (true);
create policy "public read regions" on public.regions
  for select using (true);
create policy "public read cities" on public.cities
  for select using (true);
create policy "public read neighborhoods" on public.neighborhoods
  for select using (true);
create policy "public read postal codes" on public.postal_codes
  for select using (true);
create policy "public read categories" on public.categories
  for select using (true);
create policy "public read approved businesses" on public.businesses
  for select using (status = 'approved');

-- Helper: is the signed-in user an admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Owners: own profile, own listings (insert forced pending by API;
-- update own, but status/verified changes blocked by trigger below).
create policy "own profile" on public.profiles
  for all using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy "owner read own businesses" on public.businesses
  for select using (owner_id = auth.uid() or public.is_admin());
create policy "owner insert business" on public.businesses
  for insert with check (owner_id = auth.uid() or public.is_admin());
create policy "owner update own business" on public.businesses
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy "admin delete business" on public.businesses
  for delete using (public.is_admin());
create policy "owner claims" on public.ownership_claims
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy "admin locations" on public.regions
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admin cities" on public.cities
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admin neighborhoods" on public.neighborhoods
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admin audit read" on public.audit_log
  for select using (public.is_admin());

-- Owners can never self-approve or self-verify.
create or replace function public.guard_business_status()
returns trigger language plpgsql security definer as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.verified_owner := false;
      new.featured := false;
    else
      new.status := old.status;
      new.verified_owner := old.verified_owner;
      new.featured := old.featured;
      new.owner_id := old.owner_id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists businesses_guard on public.businesses;
create trigger businesses_guard
  before insert or update on public.businesses
  for each row execute function public.guard_business_status();

-- NOTE: serverless API uses the service_role key (bypasses RLS) and
-- must enforce the same rules in code. RLS protects direct access.
