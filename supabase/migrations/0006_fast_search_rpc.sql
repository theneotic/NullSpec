-- 0006_fast_search_rpc.sql (additive & idempotent)
-- Adds a generated search_text column with pg_trgm GIN index and a fast CTE-based
-- search_phones_fast RPC that ranks prefix matches first and only joins images/brands
-- for the final paginated rows.

alter table public.phones
  add column if not exists search_text text generated always as (
    coalesce(name, '') || ' ' || coalesce(chipset, '') || ' ' || coalesce(model_number, '')
  ) stored;

create index if not exists phones_search_text_trgm_idx
  on public.phones using gin (search_text gin_trgm_ops);

create or replace function public.search_phones_fast(
  p_query text default null,
  p_brand_id uuid default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_ram_gte integer default null,
  p_battery_gte integer default null,
  p_refresh_rate_gte integer default null,
  p_verification text default null,
  p_sort text default 'newest',
  p_limit integer default 24,
  p_offset integer default 0,
  p_exclude_slugs text[] default null
)
returns table (
  id uuid,
  slug text,
  name text,
  brand_name text,
  brand_slug text,
  chipset text,
  display_size_inches numeric,
  battery_capacity_mah integer,
  ram_gb integer,
  refresh_rate integer,
  starting_price numeric,
  price_currency char(3),
  verification_status text,
  is_published boolean,
  image_url text
)
language sql
stable
set search_path = public
as $$
  with matched as (
    select
      p.id,
      p.slug,
      p.name,
      p.brand_id,
      p.chipset,
      p.display_size_inches,
      p.battery_capacity_mah,
      p.ram_gb,
      p.refresh_rate,
      p.starting_price,
      p.price_currency,
      p.verification_status,
      p.is_published,
      p.created_at,
      case
        when p_query is not null and p.name ilike p_query || '%' then 0
        else 1
      end as prefix_rank
    from public.phones p
    where (p_query is null or p.search_text ilike '%' || p_query || '%')
      and (p_brand_id is null or p.brand_id = p_brand_id)
      and (p_min_price is null or p.starting_price >= p_min_price)
      and (p_max_price is null or p.starting_price <= p_max_price)
      and (p_ram_gte is null or p.ram_gb >= p_ram_gte)
      and (p_battery_gte is null or p.battery_capacity_mah >= p_battery_gte)
      and (p_refresh_rate_gte is null or p.refresh_rate >= p_refresh_rate_gte)
      and (p_verification is null or p.verification_status = p_verification)
      and (p_exclude_slugs is null or not (p.slug = any(p_exclude_slugs)))
    order by
      prefix_rank asc,
      case when p_sort = 'price_asc' then p.starting_price end asc nulls last,
      case when p_sort = 'price_desc' then p.starting_price end desc nulls last,
      case when p_sort = 'battery_desc' then p.battery_capacity_mah end desc nulls last,
      p.created_at desc
    limit greatest(1, least(100, coalesce(p_limit, 24)))
    offset greatest(0, coalesce(p_offset, 0))
  )
  select
    m.id,
    m.slug,
    m.name,
    coalesce(b.name, 'Unknown') as brand_name,
    b.slug as brand_slug,
    m.chipset,
    m.display_size_inches,
    m.battery_capacity_mah,
    m.ram_gb,
    m.refresh_rate,
    m.starting_price,
    m.price_currency,
    m.verification_status,
    m.is_published,
    img.image_url
  from matched m
  left join public.brands b on b.id = m.brand_id
  left join lateral (
    select pi.image_url
    from public.phone_images pi
    where pi.phone_id = m.id
    order by pi.sort_order asc
    limit 1
  ) img on true;
$$;

grant execute on function public.search_phones_fast(
  text, uuid, numeric, numeric, integer, integer, integer, text, text, integer, integer, text[]
) to anon, authenticated;

analyze public.phones;
