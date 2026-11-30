begin;
create schema if not exists goldleaf_customer_private;
revoke all on schema goldleaf_customer_private from public, anon, authenticated;
create table if not exists goldleaf_customer_private.sri_renuga_links (
  customer_id text primary key,
  email text not null unique,
  linked_at timestamptz not null default now(),
  linked_by uuid not null
);
alter table goldleaf_customer_private.sri_renuga_links enable row level security;
create or replace function public.goldleaf_sri_renuga_savings(action text default 'passbook', customer_key text default null, login_email text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  shop constant uuid := '00fa7910-a1f9-4dbc-84a5-181e73d4a821';
  caller uuid := auth.uid();
  verified_email text;
  allowed_customer text;
  staff boolean;
  ledger jsonb;
  docs jsonb;
  customers jsonb;
  customer_name text;
  result jsonb;
begin
  if caller is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if not exists(select 1 from public.goldleaf_shops s where s.id=shop and s.deleted_at is null and s.retail_enabled) then
    raise exception 'Savings portal unavailable' using errcode='42501';
  end if;
  select lower(u.email) into verified_email from auth.users u where u.id=caller and u.email_confirmed_at is not null;
  if verified_email is null then raise exception 'Verify your email first' using errcode='42501'; end if;
  select exists(select 1 from public.goldleaf_shop_members m where m.shop_id=shop and m.user_id=caller and m.role in ('owner','admin')) into staff;
  select l.payload into ledger from public.goldleaf_shop_ledgers l where l.shop_id=shop;
  docs := coalesce(ledger->'retailDocuments','[]'::jsonb);
  customers := coalesce(ledger->'customers','[]'::jsonb);
  if action in ('staff','link','unlink') then
    if not staff then raise exception 'Shop staff access required' using errcode='42501'; end if;
    if action='link' then
      login_email := lower(btrim(login_email));
      if login_email is null or length(login_email)>254 or login_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid customer email'; end if;
      if not exists(select 1 from jsonb_array_elements(customers) c where c->>'id'=customer_key) then raise exception 'Customer record unavailable'; end if;
      insert into goldleaf_customer_private.sri_renuga_links(customer_id,email,linked_by)
      values(customer_key,login_email,caller)
      on conflict(customer_id) do update set email=excluded.email,linked_by=caller,linked_at=now();
    elsif action='unlink' then
      delete from goldleaf_customer_private.sri_renuga_links where customer_id=customer_key;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id',c->>'id','name',c->>'name','email',l.email) order by c->>'name'),'[]'::jsonb)
      into result from jsonb_array_elements(customers) c
      left join goldleaf_customer_private.sri_renuga_links l on l.customer_id=c->>'id'
      where nullif(c->>'id','') is not null;
    return jsonb_build_object('staff',true,'customers',result);
  end if;
  if action<>'passbook' or action is null then raise exception 'Unknown action'; end if;
  select l.customer_id into allowed_customer from goldleaf_customer_private.sri_renuga_links l where l.email=verified_email;
  select c->>'name' into customer_name from jsonb_array_elements(customers) c where c->>'id'=allowed_customer;
  if customer_name is null then return jsonb_build_object('staff',staff,'linked',false); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'number',m->>'chitNumber','status',m->>'status','start',m->>'startDate','maturity',m->>'maturityDate',
    'name',t->>'name','scheme',t->>'scheme','mode',t->>'mode','metal',t->>'ornamentType',
    'dues',coalesce(m->'totalDues',t->'installments'),'instalment',coalesce(m->'installmentAmount',t->'installmentAmount'),
    'entries',(select coalesce(jsonb_agg(jsonb_build_object('type',e->>'entryType','date',coalesce(e->>'date',e->>'when',e->>'createdAt'),
      'amount',e->'amount','weight',e->'metalWeight','rate',coalesce(e->'goldRate',e->'rate')) order by coalesce(e->>'date',e->>'when',e->>'createdAt')),'[]'::jsonb)
      from jsonb_array_elements(docs) e where coalesce(e->>'kind',e->>'type')='retail-chit-entry' and e->>'mappingId'=m->>'id'
      and not coalesce(ledger->'deletedRetailDocumentIds','[]'::jsonb) ? (e->>'id'))
    ) order by m->>'startDate'),'[]'::jsonb) into result
  from jsonb_array_elements(docs) m
  left join lateral (select d from jsonb_array_elements(docs) d where coalesce(d->>'kind',d->>'type')='retail-chit-type'
    and d->>'id'=m->>'typeId' and not coalesce(ledger->'deletedRetailDocumentIds','[]'::jsonb) ? (d->>'id') limit 1) types(t) on true
  where coalesce(m->>'kind',m->>'type')='retail-chit-mapping' and m->>'customerId'=allowed_customer
    and not coalesce(ledger->'deletedRetailDocumentIds','[]'::jsonb) ? (m->>'id');
  return jsonb_build_object('staff',staff,'linked',true,'customer',customer_name,'schemes',result);
end;
$$;
revoke all on function public.goldleaf_sri_renuga_savings(text,text,text) from public, anon, authenticated;
grant execute on function public.goldleaf_sri_renuga_savings(text,text,text) to authenticated;
commit;