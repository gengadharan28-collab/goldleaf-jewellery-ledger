begin;
create table if not exists goldleaf_customer_private.sri_renuga_portal_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table goldleaf_customer_private.sri_renuga_portal_settings enable row level security;
insert into goldleaf_customer_private.sri_renuga_portal_settings(singleton) values(true) on conflict do nothing;
create or replace function public.goldleaf_sri_renuga_portal_access(p_enabled boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  caller uuid := auth.uid();
  super_admin boolean;
  shop_staff boolean;
  enabled_now boolean;
begin
  if caller is null then raise exception 'Sign in required' using errcode='42501'; end if;
  super_admin:=coalesce(public.goldleaf_is_super_admin(),false);
  select exists(select 1 from public.goldleaf_shop_members m
    where m.shop_id='00fa7910-a1f9-4dbc-84a5-181e73d4a821' and m.user_id=caller and m.role in ('owner','admin')) into shop_staff;
  if p_enabled is not null then
    if not super_admin then raise exception 'Super Admin access required' using errcode='42501'; end if;
    update goldleaf_customer_private.sri_renuga_portal_settings set enabled=p_enabled,updated_at=now(),updated_by=caller where singleton;
  end if;
  select s.enabled into enabled_now from goldleaf_customer_private.sri_renuga_portal_settings s where s.singleton;
  return jsonb_build_object('enabled',coalesce(enabled_now,false),'superAdmin',super_admin,'staff',shop_staff);
end $$;
revoke all on function public.goldleaf_sri_renuga_portal_access(boolean) from public, anon, authenticated;
grant execute on function public.goldleaf_sri_renuga_portal_access(boolean) to authenticated;
do $$
declare definition text;
begin
  definition:=pg_get_functiondef('public.goldleaf_sri_renuga_savings(text,text,text)'::regprocedure);
  if position('sri_renuga_portal_settings' in definition)=0 then
    definition:=replace(definition,'  select l.payload into ledger from public.goldleaf_shop_ledgers l where l.shop_id=shop;',
    '  if not exists(select 1 from goldleaf_customer_private.sri_renuga_portal_settings p where p.singleton and p.enabled) then
        raise exception ''Customer app access is off. Ask Super Admin to enable it.'' using errcode=''42501'';
      end if;
      select l.payload into ledger from public.goldleaf_shop_ledgers l where l.shop_id=shop;');
    if position('sri_renuga_portal_settings' in definition)=0 then raise exception 'Savings access check could not be installed'; end if;
    execute definition;
  end if;
end $$;
commit;