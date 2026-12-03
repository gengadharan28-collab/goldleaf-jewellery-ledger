begin;
create schema if not exists goldleaf_customer_private;
revoke all on schema goldleaf_customer_private from public, anon, authenticated;

create table if not exists goldleaf_customer_private.sri_renuga_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null default '00fa7910-a1f9-4dbc-84a5-181e73d4a821',
  customer_id text not null,
  customer_name text not null default '',
  customer_email text not null default '',
  request_type text not null check (request_type in ('payment','join')),
  mapping_id text,
  chit_number text,
  scheme_type_id text,
  scheme_name text,
  metal text default 'Gold',
  amount numeric(14,2) not null default 0,
  estimated_weight numeric(12,4) not null default 0,
  board_rate numeric(12,2) not null default 0,
  payment_method text default 'UPI',
  utr_reference text,
  nominee_name text,
  notes text,
  status text not null default 'Pending' check (status in ('Pending','Approved','Rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table goldleaf_customer_private.sri_renuga_requests enable row level security;

create or replace function public.goldleaf_sri_renuga_customer_request(
  p_action text default 'list',
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  shop constant uuid := '00fa7910-a1f9-4dbc-84a5-181e73d4a821';
  caller uuid := auth.uid();
  verified_email text;
  allowed_customer text;
  customer_name text;
  ledger jsonb;
  docs jsonb;
  amt numeric(14,2);
  rate_val numeric(12,2);
  wt_val numeric(12,4);
  new_id uuid;
  reqs jsonb;
  schemes jsonb;
begin
  if caller is null then raise exception 'Sign in required' using errcode='42501'; end if;
  select lower(u.email) into verified_email from auth.users u where u.id=caller and u.email_confirmed_at is not null;
  if verified_email is null then raise exception 'Verify your email first' using errcode='42501'; end if;
  select l.customer_id into allowed_customer from goldleaf_customer_private.sri_renuga_links l where l.email=verified_email;
  if allowed_customer is null then raise exception 'Your email is not linked to a customer record yet.' using errcode='42501'; end if;

  select l.payload into ledger from public.goldleaf_shop_ledgers l where l.shop_id=shop;
  docs := coalesce(ledger->'retailDocuments','[]'::jsonb);
  select coalesce(c->>'name','') into customer_name
    from jsonb_array_elements(coalesce(ledger->'customers','[]'::jsonb)) c
    where c->>'id'=allowed_customer limit 1;

  if p_action = 'submit_payment' then
    amt := coalesce((p_payload->>'amount')::numeric, 0);
    if amt <= 0 then raise exception 'Enter a positive payment amount.'; end if;
    rate_val := coalesce((p_payload->>'boardRate')::numeric, 0);
    wt_val := case when rate_val > 0 then round(amt / rate_val, 4) else 0 end;
    insert into goldleaf_customer_private.sri_renuga_requests(
      shop_id, customer_id, customer_name, customer_email, request_type,
      mapping_id, chit_number, scheme_name, metal, amount, estimated_weight,
      board_rate, payment_method, utr_reference, notes
    ) values (
      shop, allowed_customer, customer_name, verified_email, 'payment',
      nullif(p_payload->>'mappingId',''), nullif(p_payload->>'chitNumber',''),
      nullif(p_payload->>'schemeName',''), coalesce(nullif(p_payload->>'metal',''),'Gold'),
      amt, wt_val, rate_val,
      coalesce(nullif(p_payload->>'paymentMethod',''),'UPI'),
      left(btrim(coalesce(p_payload->>'utrReference','')), 120),
      left(btrim(coalesce(p_payload->>'notes','')), 300)
    ) returning id into new_id;
  elsif p_action = 'submit_join' then
    amt := coalesce((p_payload->>'amount')::numeric, 0);
    insert into goldleaf_customer_private.sri_renuga_requests(
      shop_id, customer_id, customer_name, customer_email, request_type,
      scheme_type_id, scheme_name, metal, amount, nominee_name, notes
    ) values (
      shop, allowed_customer, customer_name, verified_email, 'join',
      nullif(p_payload->>'schemeTypeId',''),
      left(btrim(coalesce(p_payload->>'schemeName','')), 120),
      coalesce(nullif(p_payload->>'metal',''),'Gold'),
      greatest(amt, 0),
      left(btrim(coalesce(p_payload->>'nomineeName','')), 120),
      left(btrim(coalesce(p_payload->>'notes','')), 300)
    ) returning id into new_id;
  elsif p_action <> 'list' then
    raise exception 'Unknown customer request action';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'requestType', r.request_type, 'mappingId', r.mapping_id,
    'chitNumber', r.chit_number, 'schemeTypeId', r.scheme_type_id, 'schemeName', r.scheme_name,
    'metal', r.metal, 'amount', r.amount, 'estimatedWeight', r.estimated_weight,
    'boardRate', r.board_rate, 'paymentMethod', r.payment_method,
    'utrReference', r.utr_reference, 'nomineeName', r.nominee_name,
    'notes', r.notes, 'status', r.status, 'createdAt', r.created_at
  ) order by r.created_at desc), '[]'::jsonb)
  into reqs
  from goldleaf_customer_private.sri_renuga_requests r
  where r.shop_id=shop and r.customer_id=allowed_customer;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t->>'id', 'name', t->>'name', 'scheme', t->>'scheme', 'mode', t->>'mode',
    'metal', coalesce(t->>'ornamentType','Gold'), 'frequency', t->>'frequency',
    'installments', t->'installments', 'installmentAmount', t->'installmentAmount',
    'minAmount', t->'minAmount', 'maxAmount', t->'maxAmount'
  )), '[]'::jsonb)
  into schemes
  from jsonb_array_elements(docs) t
  where coalesce(t->>'kind',t->>'type')='retail-chit-type'
    and not coalesce(ledger->'deletedRetailDocumentIds','[]'::jsonb) ? (t->>'id');

  return jsonb_build_object('ok', true, 'createdId', new_id, 'requests', reqs, 'availableSchemes', schemes);
end;
$$;

create or replace function public.goldleaf_sri_renuga_staff_requests(
  p_action text default 'list',
  p_request_id uuid default null,
  p_status text default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  shop constant uuid := '00fa7910-a1f9-4dbc-84a5-181e73d4a821';
  caller uuid := auth.uid();
  is_staff boolean;
  reqs jsonb;
begin
  if caller is null then raise exception 'Sign in required' using errcode='42501'; end if;
  select exists(
    select 1 from public.goldleaf_shop_members m
    where m.shop_id=shop and m.user_id=caller and m.role in ('owner','admin')
  ) into is_staff;
  if not is_staff then raise exception 'Shop staff access required' using errcode='42501'; end if;

  if p_action = 'decide' and p_request_id is not null and p_status in ('Approved','Rejected') then
    update goldleaf_customer_private.sri_renuga_requests
      set status = p_status, reviewed_by = caller, reviewed_at = now()
      where id = p_request_id and shop_id = shop;
  elsif p_action <> 'list' then
    raise exception 'Unknown staff request action';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'customerId', r.customer_id, 'customerName', r.customer_name,
    'customerEmail', r.customer_email, 'requestType', r.request_type,
    'mappingId', r.mapping_id, 'chitNumber', r.chit_number,
    'schemeTypeId', r.scheme_type_id, 'schemeName', r.scheme_name,
    'metal', r.metal, 'amount', r.amount, 'estimatedWeight', r.estimated_weight,
    'boardRate', r.board_rate, 'paymentMethod', r.payment_method,
    'utrReference', r.utr_reference, 'nomineeName', r.nominee_name,
    'notes', r.notes, 'status', r.status, 'createdAt', r.created_at,
    'reviewedAt', r.reviewed_at
  ) order by case when r.status='Pending' then 0 else 1 end, r.created_at desc), '[]'::jsonb)
  into reqs
  from goldleaf_customer_private.sri_renuga_requests r
  where r.shop_id = shop;

  return jsonb_build_object('ok', true, 'requests', reqs);
end;
$$;

revoke all on function public.goldleaf_sri_renuga_customer_request(text,jsonb) from public, anon, authenticated;
grant execute on function public.goldleaf_sri_renuga_customer_request(text,jsonb) to authenticated;
revoke all on function public.goldleaf_sri_renuga_staff_requests(text,uuid,text) from public, anon, authenticated;
grant execute on function public.goldleaf_sri_renuga_staff_requests(text,uuid,text) to authenticated;
commit;
