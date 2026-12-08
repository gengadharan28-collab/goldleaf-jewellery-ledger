-- Run once in Supabase SQL Editor to allow Super Admin to create invited Shop Owners
-- with an immediate confirmed Email + Password (bypassing unconfirmed inbox delays).
begin;

create extension if not exists pgcrypto;

create or replace function public.goldleaf_peek_shop_invite(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  o public.goldleaf_shop_onboarding;
begin
  select * into o from public.goldleaf_shop_onboarding where token = trim(coalesce(p_token, ''));
  if not found then
    return jsonb_build_object('valid', false, 'reason', 'NOT_FOUND');
  end if;
  return jsonb_build_object(
    'valid', (o.accepted_at is null and o.expires_at > now()),
    'accepted', (o.accepted_at is not null),
    'expired', (o.expires_at <= now()),
    'email', o.email,
    'shop_name', o.shop_name,
    'plan', o.plan,
    'retail_enabled', o.retail_enabled,
    'wholesale_enabled', o.wholesale_enabled
  );
end $$;

create or replace function public.goldleaf_admin_create_shop_owner(p_details jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_email text := lower(trim(coalesce(p_details->>'email', '')));
  v_pass text := coalesce(p_details->>'password', '');
  v_shop_name text := trim(coalesce(p_details->>'shop_name', ''));
  v_gst text := upper(trim(coalesce(p_details->>'gst_number', '')));
  v_addr text := trim(coalesce(p_details->>'address', ''));
  v_phone text := trim(coalesce(p_details->>'phone', ''));
  v_plan text := coalesce(nullif(trim(p_details->>'plan'), ''), 'trial');
  v_retail boolean := coalesce((p_details->>'retail_enabled')::boolean, false);
  v_wholesale boolean := coalesce((p_details->>'wholesale_enabled')::boolean, false);
  v_uid uuid;
  v_tok text;
  v_shop_id uuid;
  v_enc text;
begin
  if not public.goldleaf_is_super_admin() then
    raise exception 'Super Admin access required.';
  end if;
  if v_shop_name = '' or v_email !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' or v_gst !~ '^[A-Za-z0-9]{15}$' or v_addr = '' or length(v_phone) < 10 then
    raise exception 'Shop name, valid owner email, 15-char GST, address and 10-digit phone are required.';
  end if;
  if length(v_pass) < 8 then
    raise exception 'Owner password must be at least 8 characters.';
  end if;
  if exists(select 1 from auth.users where lower(email) = v_email) then
    raise exception 'This email is already registered. Manage its shop from Shops & access.';
  end if;

  insert into public.goldleaf_shop_onboarding(
    email, shop_name, gst_number, address, phone, plan, retail_enabled, wholesale_enabled, created_by
  ) values (
    v_email, v_shop_name, v_gst, v_addr, v_phone, v_plan, v_retail, v_wholesale, auth.uid()
  ) returning token into v_tok;

  v_uid := gen_random_uuid();
  v_enc := crypt(v_pass, gen_salt('bf'));

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_uid, 'authenticated', 'authenticated', v_email, v_enc,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('shop_invite_token', v_tok, 'shop_name', v_shop_name),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_uid,
    jsonb_build_object('sub', v_uid::text, 'email', v_email),
    'email', v_uid::text, now(), now(), now()
  ) on conflict do nothing;

  select m.shop_id into v_shop_id
  from public.goldleaf_shop_members m
  where m.user_id = v_uid
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'confirmed', true,
    'invite_token', v_tok,
    'user_id', v_uid,
    'shop_id', v_shop_id,
    'email', v_email
  );
end $$;

revoke all on function public.goldleaf_peek_shop_invite(text) from public;
grant execute on function public.goldleaf_peek_shop_invite(text) to anon, authenticated;

revoke all on function public.goldleaf_admin_create_shop_owner(jsonb) from public, anon;
grant execute on function public.goldleaf_admin_create_shop_owner(jsonb) to authenticated;

-- 3. Include invitation token in Super Admin Pending Invitations list so links can always be copied/opened
create or replace function public.goldleaf_admin_list_onboarding()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.goldleaf_is_super_admin() then
    raise exception 'Super Admin access required.';
  end if;
  return coalesce(
    (select jsonb_agg(to_jsonb(i) order by created_at desc)
     from public.goldleaf_shop_onboarding i
     where accepted_at is null and expires_at > now()),
    '[]'::jsonb
  );
end $$;

-- 4. Edit an existing Pending Invitation row (Shop Name, Owner Email, GST, Address, Phone, Plan, Workspaces)
create or replace function public.goldleaf_admin_update_onboarding(p_details jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_old_token text := nullif(trim(coalesce(p_details->>'token', '')), '');
  v_old_email text := lower(trim(coalesce(p_details->>'old_email', p_details->>'email', '')));
  v_new_email text := lower(trim(coalesce(p_details->>'email', '')));
  v_shop_name text := trim(coalesce(p_details->>'shop_name', ''));
  v_gst text := upper(trim(coalesce(p_details->>'gst_number', '')));
  v_address text := trim(coalesce(p_details->>'address', ''));
  v_phone text := trim(coalesce(p_details->>'phone', ''));
  v_plan text := coalesce(nullif(trim(p_details->>'plan'), ''), 'trial');
  v_retail boolean := coalesce((p_details->>'retail_enabled')::boolean, false);
  v_wholesale boolean := coalesce((p_details->>'wholesale_enabled')::boolean, false);
  v_row public.goldleaf_shop_onboarding;
begin
  if not public.goldleaf_is_super_admin() then
    raise exception 'Super Admin access required.';
  end if;
  if v_shop_name = '' or v_new_email !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' or v_gst !~ '^[A-Za-z0-9]{15}$' or v_address = '' or length(v_phone) < 10 then
    raise exception 'Shop name, valid owner email, 15-char GST, address and 10-digit phone are required.';
  end if;
  if v_old_token is not null then
    select * into v_row from public.goldleaf_shop_onboarding where token = v_old_token and accepted_at is null for update;
  end if;
  if not found and v_old_email <> '' then
    select * into v_row from public.goldleaf_shop_onboarding where lower(email) = v_old_email and accepted_at is null order by created_at desc limit 1 for update;
  end if;
  if not found then
    raise exception 'Pending invitation not found or already accepted.';
  end if;
  update public.goldleaf_shop_onboarding
  set email = v_new_email,
      shop_name = v_shop_name,
      gst_number = v_gst,
      address = v_address,
      phone = v_phone,
      plan = v_plan,
      retail_enabled = v_retail,
      wholesale_enabled = v_wholesale,
      expires_at = greatest(expires_at, now() + interval '7 days')
  where token = v_row.token
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

-- 5. Delete / Revoke a Pending Invitation row
create or replace function public.goldleaf_admin_delete_onboarding(p_token text default null, p_email text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_deleted integer := 0;
begin
  if not public.goldleaf_is_super_admin() then
    raise exception 'Super Admin access required.';
  end if;
  if nullif(trim(coalesce(p_token, '')), '') is not null then
    delete from public.goldleaf_shop_onboarding
    where token = trim(p_token) and accepted_at is null;
    get diagnostics v_deleted = row_count;
  end if;
  if v_deleted = 0 and nullif(trim(coalesce(p_email, '')), '') is not null then
    delete from public.goldleaf_shop_onboarding
    where lower(email) = lower(trim(p_email)) and accepted_at is null;
    get diagnostics v_deleted = row_count;
  end if;
  return jsonb_build_object('ok', true, 'deleted', v_deleted);
end $$;

revoke all on function public.goldleaf_admin_list_onboarding() from public, anon;
grant execute on function public.goldleaf_admin_list_onboarding() to authenticated;

revoke all on function public.goldleaf_admin_update_onboarding(jsonb) from public, anon;
grant execute on function public.goldleaf_admin_update_onboarding(jsonb) to authenticated;

revoke all on function public.goldleaf_admin_delete_onboarding(text, text) from public, anon;
grant execute on function public.goldleaf_admin_delete_onboarding(text, text) to authenticated;

commit;
