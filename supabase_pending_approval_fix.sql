-- Ensure self-registered shops ALWAYS start with retail_enabled=false & wholesale_enabled=false until Super Admin approves
begin;
alter table public.goldleaf_shops alter column retail_enabled set default false;
alter table public.goldleaf_shops alter column wholesale_enabled set default false;

create or replace function public.goldleaf_handle_new_user() returns trigger language plpgsql security definer set search_path=public,auth as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  s uuid;
  i public.goldleaf_shop_invites;
  o public.goldleaf_shop_onboarding;
  tok text := nullif(trim(coalesce(m->>'invite_token', '')), '');
  shop_tok text := nullif(trim(coalesce(m->>'shop_invite_token', '')), '');
begin
  if tok is not null then
    select * into i from public.goldleaf_shop_invites where token = tok and accepted_at is null and expires_at > now() and lower(email) = lower(new.email) for update;
    if not found then raise exception 'Invalid or expired invitation.'; end if;
    perform 1 from public.goldleaf_shops where id = i.shop_id for update;
    if not exists(select 1 from public.goldleaf_shops where id = i.shop_id and subscription_status in ('active','trial') and expires_at > now()) then
      raise exception 'Shop subscription is inactive.';
    end if;
    if (select count(*) from public.goldleaf_shop_members where shop_id = i.shop_id and role = i.role) >= (select case when i.role = 'owner' then owner_seats else user_seats end from public.goldleaf_shops where id = i.shop_id) then
      raise exception 'No available seats.';
    end if;
    insert into public.goldleaf_shop_members(shop_id, user_id, role) values(i.shop_id, new.id, i.role);
    update public.goldleaf_shop_invites set accepted_at = now(), accepted_by = new.id where token = tok;
    return new;
  end if;

  if shop_tok is not null then
    select * into o from public.goldleaf_shop_onboarding where token = shop_tok and accepted_at is null and expires_at > now() and lower(email) = lower(new.email) for update;
    if not found then raise exception 'Invalid or expired shop invitation.'; end if;
    insert into public.goldleaf_shops(shop_name, gst_number, address, phone, created_by, plan, retail_enabled, wholesale_enabled, subscription_status, expires_at)
    values(o.shop_name, o.gst_number, o.address, o.phone, new.id, o.plan, o.retail_enabled, o.wholesale_enabled,
      case when o.plan in ('monthly','yearly') then 'active' else 'trial' end,
      case when o.plan = 'monthly' then now() + interval '1 month' when o.plan = 'yearly' then now() + interval '1 year' else now() + interval '7 days' end)
    returning id into s;
    insert into public.goldleaf_shop_members(shop_id, user_id, role) values(s, new.id, 'owner');
    update public.goldleaf_shop_onboarding set accepted_at = now(), accepted_by = new.id where token = shop_tok;
    return new;
  end if;

  -- Self-registration from public signup: ALWAYS lock workspaces (false/false) until Super Admin approves
  insert into public.goldleaf_shops(shop_name, gst_number, address, phone, created_by, retail_enabled, wholesale_enabled, subscription_status)
  values(trim(coalesce(m->>'shop_name', 'New Showroom')), upper(trim(coalesce(m->>'gst_number', ''))), trim(coalesce(m->>'address', '')), trim(coalesce(m->>'phone', '')), new.id, false, false, 'trial')
  returning id into s;
  insert into public.goldleaf_shop_members(shop_id, user_id, role) values(s, new.id, 'owner');
  return new;
end $$;
commit;
