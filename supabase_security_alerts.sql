-- Goldleaf ERP Real-Time Security Breach & Intrusion Alerting
begin;

create table if not exists public.goldleaf_security_alerts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  severity text not null default 'HIGH',
  event_type text not null,
  detail text not null default '',
  shop_id uuid,
  shop_name text not null default 'Unknown',
  user_email text not null default 'Guest',
  page_name text not null default '',
  host text not null default '',
  user_agent text not null default '',
  acknowledged boolean not null default false,
  acknowledged_at timestamptz
);

alter table public.goldleaf_security_alerts enable row level security;

-- Lock table directly; all access goes through vetted SECURITY DEFINER RPCs
revoke all on table public.goldleaf_security_alerts from public, anon, authenticated;

-- 1. Log a security breach (callable by authenticated shops or blocked mirrors)
create or replace function public.goldleaf_log_security_breach(
  p_event_type text,
  p_detail text default '',
  p_severity text default 'HIGH',
  p_shop_name text default '',
  p_user_email text default '',
  p_page text default '',
  p_host text default '',
  p_ua text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_id uuid;
  v_shop_id uuid;
  v_shop_name text;
  v_email text;
begin
  select sh.id, sh.name into v_shop_id, v_shop_name
  from public.goldleaf_shops sh
  join public.goldleaf_shop_members m on m.shop_id = sh.id
  where m.user_id = auth.uid()
  order by m.created_at
  limit 1;

  select u.email into v_email from auth.users u where u.id = auth.uid();

  insert into public.goldleaf_security_alerts (
    severity, event_type, detail, shop_id, shop_name, user_email, page_name, host, user_agent
  ) values (
    left(coalesce(nullif(trim(p_severity), ''), 'HIGH'), 24),
    left(coalesce(nullif(trim(p_event_type), ''), 'Security Event'), 120),
    left(coalesce(p_detail, ''), 400),
    v_shop_id,
    left(coalesce(v_shop_name, nullif(trim(p_shop_name), ''), 'Unknown Shop'), 160),
    left(coalesce(v_email, nullif(trim(p_user_email), ''), 'Guest'), 160),
    left(coalesce(p_page, ''), 120),
    left(coalesce(p_host, ''), 160),
    left(coalesce(p_ua, ''), 240)
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.goldleaf_log_security_breach(text,text,text,text,text,text,text,text) from public;
grant execute on function public.goldleaf_log_security_breach(text,text,text,text,text,text,text,text) to anon, authenticated;

-- 2. Super Admin read security breach log
create or replace function public.goldleaf_admin_list_security_alerts(p_limit integer default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_is_admin boolean := false;
begin
  select exists(
    select 1 from public.goldleaf_super_admins where user_id = auth.uid()
  ) into v_is_admin;
  if not v_is_admin then
    raise exception 'Super Admin access required.';
  end if;

  return coalesce((
    select jsonb_agg(row_to_json(q))
    from (
      select id, created_at, severity, event_type, detail, shop_id, shop_name, user_email, page_name, host, user_agent, acknowledged, acknowledged_at
      from public.goldleaf_security_alerts
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 100), 300))
    ) q
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.goldleaf_admin_list_security_alerts(integer) from public, anon;
grant execute on function public.goldleaf_admin_list_security_alerts(integer) to authenticated;

-- 3. Super Admin acknowledge/resolve alert
create or replace function public.goldleaf_admin_ack_security_alert(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_is_admin boolean := false;
begin
  select exists(
    select 1 from public.goldleaf_super_admins where user_id = auth.uid()
  ) into v_is_admin;
  if not v_is_admin then
    raise exception 'Super Admin access required.';
  end if;

  update public.goldleaf_security_alerts
  set acknowledged = true, acknowledged_at = now()
  where id = p_id;
  return true;
end;
$$;

revoke all on function public.goldleaf_admin_ack_security_alert(uuid) from public, anon;
grant execute on function public.goldleaf_admin_ack_security_alert(uuid) to authenticated;

-- Enable Realtime push for Super Admin live breach monitor
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'goldleaf_security_alerts'
  ) then
    alter publication supabase_realtime add table public.goldleaf_security_alerts;
  end if;
exception when others then
  null;
end $$;

commit;
