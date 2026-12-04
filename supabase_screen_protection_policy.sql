begin;

create table if not exists public.goldleaf_screen_protection_policy (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.goldleaf_screen_protection_policy enable row level security;
revoke all on public.goldleaf_screen_protection_policy from public, anon, authenticated;
insert into public.goldleaf_screen_protection_policy (singleton) values (true)
on conflict (singleton) do nothing;

create or replace function public.goldleaf_get_screen_protection()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select enabled from public.goldleaf_screen_protection_policy where singleton), true);
$$;

create or replace function public.goldleaf_set_screen_protection(p_enabled boolean)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.goldleaf_is_super_admin(), false) then
    raise exception 'Super Admin access required' using errcode = '42501';
  end if;
  update public.goldleaf_screen_protection_policy
  set enabled = p_enabled, updated_at = now(), updated_by = auth.uid()
  where singleton;
  return p_enabled;
end;
$$;

revoke all on function public.goldleaf_get_screen_protection() from public, anon, authenticated;
revoke all on function public.goldleaf_set_screen_protection(boolean) from public, anon, authenticated;
grant execute on function public.goldleaf_get_screen_protection() to authenticated;
grant execute on function public.goldleaf_set_screen_protection(boolean) to authenticated;

commit;
