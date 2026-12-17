create extension if not exists pgcrypto;

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  country text,
  created_at timestamptz not null default now()
);

create table if not exists public.phones (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references public.brands(id) on delete set null,
  provider_record_id text,
  slug text not null unique,
  name text not null,
  model_number text,
  launch_date date,
  status text,
  chipset text,
  display_size_inches numeric,
  battery_capacity_mah integer,
  starting_price numeric,
  price_currency char(3),
  operating_system text,
  specifications jsonb not null default '{}'::jsonb,
  source_payload jsonb not null default '{}'::jsonb,
  verification_status text not null default 'unverified'
    check (verification_status in ('verified','reported','unverified')),
  source_license text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists phones_brand_id_idx on public.phones(brand_id);
create index if not exists phones_name_search_idx on public.phones using gin (to_tsvector('simple', name));
create index if not exists phones_specs_gin_idx on public.phones using gin (specifications);

create table if not exists public.phone_variants (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  model_number text,
  region text,
  ram_gb integer,
  storage_gb integer,
  color text,
  provider_variant_id text,
  created_at timestamptz not null default now(),
  unique(phone_id, model_number, region, ram_gb, storage_gb, color)
);

create table if not exists public.phone_sources (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  provider text not null,
  source_url text,
  source_license text,
  verification_status text not null default 'unverified'
    check (verification_status in ('verified','reported','unverified')),
  last_checked_at timestamptz,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(phone_id, provider, source_url)
);

create table if not exists public.phone_images (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  image_url text not null,
  image_type text,
  attribution text,
  license text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.retailers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  country_code char(2),
  website_url text,
  provider text,
  created_at timestamptz not null default now()
);

create table if not exists public.prices (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid references public.phone_variants(id) on delete cascade,
  phone_id uuid not null references public.phones(id) on delete cascade,
  retailer_id uuid references public.retailers(id) on delete set null,
  product_url text,
  amount numeric not null check (amount >= 0),
  currency char(3) not null,
  availability text,
  checked_at timestamptz not null default now(),
  source_provider text,
  unique(variant_id, retailer_id, product_url, checked_at)
);

create index if not exists prices_phone_checked_idx on public.prices(phone_id, checked_at desc);

create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid references public.phone_variants(id) on delete cascade,
  phone_id uuid not null references public.phones(id) on delete cascade,
  retailer_id uuid references public.retailers(id) on delete set null,
  amount numeric not null,
  currency char(3) not null,
  recorded_at timestamptz not null default now(),
  source_provider text
);

create index if not exists price_history_phone_date_idx on public.price_history(phone_id, recorded_at desc);
create index if not exists phone_images_phone_id_idx on public.phone_images(phone_id);

create table if not exists public.benchmarks (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  benchmark_name text not null,
  benchmark_version text,
  score numeric not null,
  score_type text,
  source_provider text not null,
  measured_at timestamptz,
  source_url text,
  created_at timestamptz not null default now()
);

create index if not exists benchmarks_phone_id_idx on public.benchmarks(phone_id);

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

-- RLS: public can read published catalogue data. Only trusted server-side
-- service-role jobs should write imported records in this initial scaffold.
alter table public.brands enable row level security;
alter table public.phones enable row level security;
alter table public.phone_variants enable row level security;
alter table public.phone_sources enable row level security;
alter table public.phone_images enable row level security;
alter table public.retailers enable row level security;
alter table public.prices enable row level security;
alter table public.price_history enable row level security;
alter table public.benchmarks enable row level security;
alter table public.user_roles enable row level security;

drop policy if exists "Public read brands" on public.brands;
create policy "Public read brands" on public.brands for select using (true);
drop policy if exists "Public read phones" on public.phones;
create policy "Public read phones" on public.phones for select using (true);
drop policy if exists "Public read variants" on public.phone_variants;
create policy "Public read variants" on public.phone_variants for select using (true);
drop policy if exists "Public read sources" on public.phone_sources;
create policy "Public read sources" on public.phone_sources for select using (true);
drop policy if exists "Public read images" on public.phone_images;
create policy "Public read images" on public.phone_images for select using (true);
drop policy if exists "Public read retailers" on public.retailers;
create policy "Public read retailers" on public.retailers for select using (true);
drop policy if exists "Public read prices" on public.prices;
create policy "Public read prices" on public.prices for select using (true);
drop policy if exists "Public read price history" on public.price_history;
create policy "Public read price history" on public.price_history for select using (true);
drop policy if exists "Public read benchmarks" on public.benchmarks;
create policy "Public read benchmarks" on public.benchmarks for select using (true);

-- No client-side write policies are intentionally created.
