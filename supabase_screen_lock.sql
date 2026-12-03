-- Goldleaf ERP: Concurrent Active Screen / Device Limit Enforcement
-- Enforces Super Admin's user_seats as the strict maximum simultaneous open screens (Web + Android APK).
-- Any extra screen beyond the limit is blocked with "Subscription Needed for Extra Screens".

create table if not exists public.goldleaf_active_screens (
  screen_id text primary key,
  shop_id uuid not null references public.goldleaf_shops(id) on delete cascade,
  user_id uuid not null,
  user_email text,
  device_label text,
  app_type text not null default 'web',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_gl_active_screens_shop_seen
  on public.goldleaf_active_screens (shop_id, last_seen_at desc);

alter table public.goldleaf_active_screens enable row level security;

drop policy if exists "gl_screens_select_own" on public.goldleaf_active_screens;
create policy "gl_screens_select_own"
  on public.goldleaf_active_screens for select
  using (auth.uid() = user_id or public.goldleaf_is_super_admin());

drop policy if exists "gl_screens_delete_own" on public.goldleaf_active_screens;
create policy "gl_screens_delete_own"
  on public.goldleaf_active_screens for delete
  using (auth.uid() = user_id or public.goldleaf_is_super_admin());

-- Atomic claim / heartbeat RPC: returns { allowed, active_count, max_screens, screens }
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

-- Release screen slot immediately on Sign Out or tab close
create or replace function public.goldleaf_release_screen(p_screen_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.goldleaf_active_screens
  where screen_id = p_screen_id
    and (user_id = auth.uid() or public.goldleaf_is_super_admin());
end;
$$;

-- Super Admin: list all live active screens across shops
create or replace function public.goldleaf_admin_list_screens()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.goldleaf_is_super_admin() then
    raise exception 'Super Admin access required';
  end if;
  delete from public.goldleaf_active_screens where last_seen_at < now() - interval '75 seconds';
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'screen_id', s.screen_id,
      'shop_id', s.shop_id,
      'user_email', s.user_email,
      'device_label', s.device_label,
      'app_type', s.app_type,
      'last_seen_at', s.last_seen_at,
      'created_at', s.created_at
    ) order by s.created_at asc)
    from public.goldleaf_active_screens s
  ), '[]'::jsonb);
end;
$$;

-- Super Admin: force-disconnect a specific screen (or all screens for a shop)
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
    delete from public.goldleaf_active_screens where screen_id = p_screen_id;
  elsif p_shop_id is not null then
    delete from public.goldleaf_active_screens where shop_id = p_shop_id;
  end if;
end;
$$;

grant execute on function public.goldleaf_claim_screen(uuid, text, text, text) to authenticated;
grant execute on function public.goldleaf_release_screen(text) to authenticated;
grant execute on function public.goldleaf_admin_list_screens() to authenticated;
grant execute on function public.goldleaf_admin_kick_screen(text, uuid) to authenticated;
