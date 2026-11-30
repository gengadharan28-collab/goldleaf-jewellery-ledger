do $$
declare definition text;
old_return constant text := 'return jsonb_build_object(''staff'',staff,''linked'',true,''customer'',customer_name,''schemes'',result);';
new_return constant text := $return$
  return jsonb_build_object('linked',true,'customer',customer_name,'schemes',result,
    'transactions',(
      select coalesce(jsonb_agg(tx.item order by tx.item->>'date' desc nulls last),'[]'::jsonb)
      from (
        select jsonb_build_object('type','Sale','date',coalesce(s->>'when',s->>'createdAt'),'reference',s->>'documentNo',
          'description',s->>'product','amount',coalesce(s->'saleAmount',s->'amount'),'collected',s->'collectedAmount') item
        from jsonb_array_elements(coalesce(ledger->'sales','[]'::jsonb)) s
        where s->>'accountType'='customer' and s->>'partyId'=allowed_customer and nullif(s->>'id','') is not null
          and not coalesce(ledger->'deletedSaleIds','[]'::jsonb) ? (s->>'id')
        union all
        select jsonb_build_object('type',case coalesce(nullif(p->>'retailKind',''),'receipt')
          when 'return' then 'Sales return' when 'advance' then 'Advance' when 'metal' then 'Metal advance' else 'Receipt' end,
          'date',coalesce(p->>'when',p->>'createdAt'),'reference',coalesce(p->>'documentNo',p->>'reference'),
          'amount',p->'amount','weight',coalesce(p->'pureGrams',p->'metalWeight'))
        from jsonb_array_elements(coalesce(ledger->'payments','[]'::jsonb)) p
        where p->>'accountType'='customer' and p->>'partyId'=allowed_customer and nullif(p->>'id','') is not null
          and coalesce(nullif(p->>'retailKind',''),'receipt') in ('receipt','return','advance','metal')
          and not coalesce(ledger->'deletedPaymentIds','[]'::jsonb) ? (p->>'id')
      ) tx
    ));
$return$;
begin
  definition:=pg_get_functiondef('public.goldleaf_sri_renuga_savings(text,text,text)'::regprocedure);
  if position('''transactions''' in definition)>0 then return; end if;
  if position(old_return in definition)=0 then raise exception 'Passbook return shape changed'; end if;
  execute replace(definition,old_return,new_return);
end $$;