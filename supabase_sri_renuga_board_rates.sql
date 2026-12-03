begin;
create or replace function public.goldleaf_sri_renuga_board_rates()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'gold22', coalesce(nullif(board.rates->'gold22','null'::jsonb),
      to_jsonb(case when board.rates->>'gold24' ~ '^[0-9]+(\.[0-9]+)?$' then round((board.rates->>'gold24')::numeric*22/24,2) end)),
    'silver', coalesce(nullif(board.rates->'silverBoard','null'::jsonb),board.rates->'silver'),
    'updatedAt', coalesce(board.rates->>'updatedAt',board.rates->>'entryDate'),
    'source', case
      when not s.shared_rates_enabled and coalesce((l.payload->'shopRates'->>'enabled')::boolean, false) then 'shop'
      when s.shared_rates_enabled and coalesce((l.payload->'shopRates'->>'enabled')::boolean, false) and coalesce(l.payload->'shopRates'->>'updatedAt','') > coalesce(shared.rates->>'updatedAt','') then 'shop-override'
      when s.shared_rates_enabled and shared.rates is not null then 'shared'
      else 'shop'
    end
  )
  from public.goldleaf_shops s
  join goldleaf_customer_private.sri_renuga_portal_settings portal on portal.singleton and portal.enabled
  left join public.goldleaf_shop_ledgers l on l.shop_id=s.id
  left join public.goldleaf_shared_rates shared on shared.id=1 and s.shared_rates_enabled
  cross join lateral (
    select case
      when not s.shared_rates_enabled and coalesce((l.payload->'shopRates'->>'enabled')::boolean, false) then l.payload->'shopRates'
      when s.shared_rates_enabled and coalesce((l.payload->'shopRates'->>'enabled')::boolean, false) and coalesce(l.payload->'shopRates'->>'updatedAt','') > coalesce(shared.rates->>'updatedAt','') then l.payload->'shopRates'
      else coalesce(shared.rates, l.payload->'shopRates', l.payload->'rates', '{}'::jsonb)
    end as rates
  ) board
  where s.id='00fa7910-a1f9-4dbc-84a5-181e73d4a821' and s.deleted_at is null and s.retail_enabled;
$$;
revoke all on function public.goldleaf_sri_renuga_board_rates() from public,anon,authenticated;
grant execute on function public.goldleaf_sri_renuga_board_rates() to anon,authenticated;
commit;