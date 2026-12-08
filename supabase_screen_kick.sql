-- Goldleaf ERP: Kick = durable sign-out (v2.39.19)
-- Idempotent. Records kicked screens so the device signs out even if it was in the background / offline when kicked.

create table if not exists public.goldleaf_screen_kicks (
  screen_id text primary key,
  shop_id uuid,
  kicked_at timestamptz not null default now()
);
alter table public.goldleaf_screen_kicks enable row level security;

create or replace function public.goldleaf_claim_screen(
  p_shop_id uuid,
  p_screen_id text,
  p_device_label text default 'Browser',
  p_app_type text default 'web'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_limit integer := 1;
  v_exists boolean := false;
  v_rank integer := 0;
  v_active_count integer := 0;
  v_screens jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'reason', 'not_authenticated');
  end if;

  -- Super Admin is never restricted by shop screen limits
  if public.goldleaf_is_super_admin() then
    return jsonb_build_object('allowed', true, 'is_super_admin', true, 'active_count', 0, 'max_screens', 999);
  end if;

  -- Verify caller belongs to this shop
  if not exists (
    select 1 from public.goldleaf_shop_members
    where shop_id = p_shop_id and user_id = v_uid
  ) then
    return jsonb_build_object('allowed', false, 'reason', 'not_a_shop_member');
  end if;

  select email into v_email from auth.users where id = v_uid;

  -- Screen was force-disconnected (kicked) by Super Admin: tell the device to sign out (once)
  if exists (
    select 1 from public.goldleaf_screen_kicks
    where screen_id = p_screen_id and kicked_at > now() - interval '1 day'
  ) then
    delete from public.goldleaf_screen_kicks where screen_id = p_screen_id;
    delete from public.goldleaf_active_screens where screen_id = p_screen_id;
    return jsonb_build_object('allowed', false, 'kicked', true, 'active_count', 0, 'max_screens', 1, 'screens', '[]'::jsonb);
  end if;

  -- Serialize concurrent logins for the same shop so two screens can't race past the limit
  perform pg_advisory_xact_lock(hashtext('gl_screen_' || p_shop_id::text));

  -- Expire stale screens (no heartbeat in last 75 seconds)
  delete from public.goldleaf_active_screens
  where shop_id = p_shop_id
    and last_seen_at < now() - interval '75 seconds';

  -- Super Admin's User seats controls the max concurrent screens (min 1)
  select greatest(1, case when coalesce(user_seats, 0) > 0 then user_seats else coalesce(owner_seats, 1) end)
  into v_limit
  from public.goldleaf_shops
  where id = p_shop_id;

  select exists(
    select 1 from public.goldleaf_active_screens
    where shop_id = p_shop_id and screen_id = p_screen_id
  ) into v_exists;

  if v_exists then
    -- Check rank in case Super Admin lowered the limit while this screen was open
    select r into v_rank from (
      select screen_id, row_number() over (order by created_at asc, screen_id asc) as r
      from public.goldleaf_active_screens
      where shop_id = p_shop_id
    ) t where t.screen_id = p_screen_id;

    if v_rank <= v_limit then
      update public.goldleaf_active_screens
      set last_seen_at = now(),
          device_label = coalesce(nullif(p_device_label, ''), device_label),
          app_type = coalesce(nullif(p_app_type, ''), app_type)
      where shop_id = p_shop_id and screen_id = p_screen_id;
    else
      delete from public.goldleaf_active_screens
      where shop_id = p_shop_id and screen_id = p_screen_id;
      v_exists := false;
    end if;
  end if;

  select count(*) into v_active_count
  from public.goldleaf_active_screens
  where shop_id = p_shop_id;

  if not v_exists then
    if v_active_count < v_limit then
      insert into public.goldleaf_active_screens (screen_id, shop_id, user_id, user_email, device_label, app_type, last_seen_at, created_at)
      values (p_screen_id, p_shop_id, v_uid, v_email, coalesce(nullif(p_device_label, ''), 'Browser'), coalesce(nullif(p_app_type, ''), 'web'), now(), now())
      on conflict (screen_id) do update
        set shop_id = excluded.shop_id,
            user_id = excluded.user_id,
            user_email = excluded.user_email,
            device_label = excluded.device_label,
            app_type = excluded.app_type,
            last_seen_at = now();
      v_exists := true;
      v_active_count := v_active_count + 1;
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'screen_id', screen_id,
    'user_email', user_email,
    'device_label', device_label,
    'app_type', app_type,
    'last_seen_at', last_seen_at,
    'created_at', created_at
  ) order by created_at asc), '[]'::jsonb)
  into v_screens
  from public.goldleaf_active_screens
  where shop_id = p_shop_id;

  return jsonb_build_object(
    'allowed', v_exists,
    'active_count', v_active_count,
    'max_screens', v_limit,
    'screens', v_screens
  );
end;
$$;

create or replace function public.goldleaf_admin_kick_screen(p_screen_id text default null, p_shop_id uuid default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.goldleaf_is_super_admin() then
    raise exception 'Super Admin access required';
  end if;
  if p_screen_id is not null then
    insert into public.goldleaf_screen_kicks (screen_id, shop_id, kicked_at)
      select screen_id, shop_id, now() from public.goldleaf_active_screens where screen_id = p_screen_id
      on conflict (screen_id) do update set kicked_at = now();
    delete from public.goldleaf_active_screens where screen_id = p_screen_id;
  elsif p_shop_id is not null then
    insert into public.goldleaf_screen_kicks (screen_id, shop_id, kicked_at)
      select screen_id, shop_id, now() from public.goldleaf_active_screens where shop_id = p_shop_id
      on conflict (screen_id) do update set kicked_at = now();
    delete from public.goldleaf_active_screens where shop_id = p_shop_id;
  end if;
end;
$$;

grant execute on function public.goldleaf_claim_screen(uuid, text, text, text) to authenticated;
grant execute on function public.goldleaf_admin_kick_screen(text, uuid) to authenticated;