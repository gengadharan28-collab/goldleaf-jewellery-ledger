-- Validate the retained inventory on partial supplier tag returns.
begin;
CREATE OR REPLACE FUNCTION public.goldleaf_validate_retail_payload(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare s jsonb; a jsonb; pay jsonb; doc jsonb; source jsonb; item jsonb; rowdata record;
 tag_line jsonb; line_tag_ids jsonb; collected_tag_ids jsonb; selected_tag_id text; tagged_weight numeric; return_row record;
 available numeric; used numeric; quantity numeric; credit numeric; source_id text; supplier_id text; base_balance numeric;
begin
 if jsonb_typeof(coalesce(p->'retailSuppliers','[]'))<>'array' or jsonb_typeof(coalesce(p->'retailDocuments','[]'))<>'array' then raise exception 'Invalid Retail purchase records.'; end if;
 if exists(select 1 from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x group by x->>'id' having count(*)>1) or exists(select 1 from jsonb_array_elements(coalesce(p->'retailSuppliers','[]')) x group by x->>'id' having count(*)>1) then raise exception 'Duplicate Retail document identifiers.'; end if;
 for s in select x from jsonb_array_elements(coalesce(p->'sales','[]')) x where x->>'accountType'='customer' loop
  for a in select x from jsonb_array_elements(coalesce(s->'advanceAllocations','[]')) x loop
   select x into pay from jsonb_array_elements(coalesce(p->'payments','[]')) x where x->>'id'=a->>'paymentId' and x->>'accountType'='customer' and x->>'retailKind'='advance' and x->>'partyId'=s->>'partyId' limit 1;
   if pay is null or coalesce((a->>'amount')::numeric,0)<0 then raise exception 'Invalid customer amount advance allocation.'; end if;
   select coalesce(sum((v->>'amount')::numeric),0) into used from jsonb_array_elements(coalesce(p->'sales','[]')) b cross join lateral jsonb_array_elements(coalesce(b->'advanceAllocations','[]')) v where v->>'paymentId'=a->>'paymentId';
   if used>coalesce((pay->>'amount')::numeric,0)+0.005 then raise exception 'Amount advance already used on another bill. Review Apply advances.'; end if;
  end loop;
  for a in select x from jsonb_array_elements(coalesce(s->'metalAllocations','[]')) x loop
   select x into pay from jsonb_array_elements(coalesce(p->'payments','[]')) x where x->>'id'=a->>'paymentId' and x->>'accountType'='customer' and x->>'retailKind'='metal' and x->>'partyId'=s->>'partyId' limit 1;
   if pay is null or coalesce((a->>'pureGrams')::numeric,0)<0 or coalesce((a->>'rate')::numeric,0)<=0 then raise exception 'Invalid customer metal advance allocation.'; end if;
   select coalesce(sum((v->>'pureGrams')::numeric),0) into used from jsonb_array_elements(coalesce(p->'sales','[]')) b cross join lateral jsonb_array_elements(coalesce(b->'metalAllocations','[]')) v where v->>'paymentId'=a->>'paymentId';
   if used>coalesce((pay->>'pureGrams')::numeric,0)+0.0005 then raise exception 'Metal advance already used on another bill. Review Apply advances.'; end if;
  end loop;
 end loop;
 -- Sales returns must retain the original customer, item, quantity and value caps.
 for pay in select x from jsonb_array_elements(coalesce(p->'payments','[]')) x where x->>'accountType'='customer' and x->>'retailKind'='return' loop
  select x into s from jsonb_array_elements(coalesce(p->'sales','[]')) x where x->>'id'=pay->>'invoiceId' and x->>'accountType'='customer' and x->>'partyId'=pay->>'partyId' limit 1;
  if s is null then raise exception 'Original customer bill is missing for sales return.'; end if;
  if jsonb_array_length(coalesce(s->'invoiceItems','[]'))>0 then
   select x into item from jsonb_array_elements(s->'invoiceItems') x where x->>'id'=pay->>'sourceItemId' limit 1;
   available:=coalesce((s->>'saleBeforeRound')::numeric,(s->>'saleAmount')::numeric,0)*coalesce((item->>'subtotal')::numeric,0)/greatest(coalesce((s->>'subtotal')::numeric,0),0.0001);
  else
   if pay->>'sourceItemId'<>'legacy-0' then raise exception 'Invalid legacy return item.'; end if;
   item:=jsonb_build_object('netWeight',s->'weight','pieces',s->'pieces');
   available:=coalesce((s->>'saleAmount')::numeric,0)-coalesce((s->>'roundOff')::numeric,0);
  end if;
  if item is null or coalesce((pay->>'returnWeight')::numeric,0)<=0 or coalesce((pay->>'amount')::numeric,0)<=0 then raise exception 'Invalid sales return item or value.'; end if;
  select coalesce(sum((x->>'returnWeight')::numeric),0),coalesce(sum((x->>'returnPieces')::numeric),0),coalesce(sum((x->>'amount')::numeric),0) into used,quantity,credit from jsonb_array_elements(coalesce(p->'payments','[]')) x where x->>'retailKind'='return' and x->>'invoiceId'=pay->>'invoiceId' and x->>'sourceItemId'=pay->>'sourceItemId';
  if used>coalesce((item->>'netWeight')::numeric,0)+0.0005 or quantity>coalesce((item->>'pieces')::numeric,0) or quantity<0 or credit>available+0.01 or (pay->>'amount')::numeric>round(available*(pay->>'returnWeight')::numeric/greatest((item->>'netWeight')::numeric,0.0001),2)+0.01 then raise exception 'Sales return exceeds original remaining weight, pieces or value.'; end if;
 end loop;
 for s in select x from jsonb_array_elements(coalesce(p->'sales','[]')) x loop
  for a in select x from jsonb_array_elements(coalesce(s->'oldGoldItems','[]')) x where coalesce(x->>'purchaseDocId','')<>'' loop
   select x into source from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'id'=a->>'purchaseDocId' and x->>'kind'='old-purchase' limit 1;
   if s->>'accountType'<>'customer' or source is null or not exists(select 1 from jsonb_array_elements(coalesce(p->'retailSuppliers','[]')) x where x->>'id'=source->>'supplierId' and x->>'customerId'=s->>'partyId') then raise exception 'Existing old purchase belongs to another customer.'; end if;
  end loop;
 end loop;
 for doc in select x from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x loop
  if doc->>'kind' not in ('conversion','retail-estimate','retail-product-group','retail-product','retail-model','retail-tagging','retail-chit-group','retail-chit-type','retail-chit-mapping','retail-chit-entry','wholesale-lot','wholesale-packet-sale','wholesale-packet-return') and not exists(select 1 from jsonb_array_elements(coalesce(p->'retailSuppliers','[]')) v where v->>'id'=doc->>'supplierId') then raise exception 'Retail supplier is missing.'; end if;
  if doc->>'kind'='retail-tagging' and (coalesce(doc->>'supplierReturnId','')<>'' or doc->>'status'='Returned to supplier') then
   if doc->>'status' is distinct from 'Returned to supplier' or coalesce(doc->>'soldBySaleId','')<>'' or not exists(
    select 1 from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) r
    where r->>'id'=doc->>'supplierReturnId' and r->>'kind'='purchase-return'
      and r->'returnTagIds' ? (doc->>'id')
   ) then raise exception 'Returned tag is missing its linked supplier return.' using errcode='22023'; end if;
  end if;
  if doc->>'kind'='purchase-return' and doc ? 'returnTagIds' then
   if jsonb_typeof(doc->'returnTagIds') is distinct from 'array' then
    raise exception 'Invalid supplier return tag list.' using errcode='22023';
   end if;
   if jsonb_array_length(doc->'returnTagIds')>0 then
    if doc->>'returnMode'='direct' then
     raise exception 'Supplier return tags require an original purchase.' using errcode='22023';
    end if;
    collected_tag_ids:='[]'::jsonb;
    for return_row in
     select line,position from jsonb_array_elements(
      case when jsonb_typeof(doc->'returnLines')='array' and jsonb_array_length(doc->'returnLines')>0
       then doc->'returnLines' else jsonb_build_array(doc) end
     ) with ordinality as lines(line,position)
    loop
     tag_line:=return_row.line;
     line_tag_ids:=coalesce(tag_line->'returnTagIds',case when return_row.position=1 and not (tag_line ? 'returnTagCodes') then doc->'returnTagIds' else '[]'::jsonb end);
     if jsonb_typeof(line_tag_ids) is distinct from 'array' then
      raise exception 'Invalid supplier return tags on an item.' using errcode='22023';
     end if;
     if jsonb_array_length(line_tag_ids)=0 then continue; end if;
     tagged_weight:=0;
     for selected_tag_id in select value from jsonb_array_elements_text(line_tag_ids) loop
      if collected_tag_ids ? selected_tag_id then
       raise exception 'A tag appears on more than one return line.' using errcode='22023';
      end if;
      collected_tag_ids:=collected_tag_ids||jsonb_build_array(selected_tag_id);
     select t into a from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) t
     join lateral (select l from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) l
      where l->>'kind'='retail-lot' and l->>'purchaseId'=doc->>'sourceId' and lower(btrim(l->>'entryNo'))=lower(btrim(t->>'lotEntry')) limit 1) lot on true
     join lateral (select i from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) b
      cross join lateral jsonb_array_elements(coalesce(b->'items','[]')) i
      where b->>'id'=doc->>'sourceId' and b->>'kind'='purchase' and i->>'id'=tag_line->>'sourceItemId'
       and lower(btrim(i->>'product'))=lower(btrim(t->>'product'))
       and lower(coalesce(i->>'metal','Gold'))=lower(coalesce(t->>'metalType',t->>'metal','Gold')) limit 1) original on true
     where t->>'id'=selected_tag_id and t->>'kind'='retail-tagging' and t->>'status'='Returned to supplier'
      and t->>'supplierReturnId'=doc->>'id' and coalesce(t->>'soldBySaleId','')='' limit 1;
     if a is null then raise exception 'A tag is unavailable or belongs to a different purchase item.' using errcode='22023'; end if;
     tagged_weight:=tagged_weight+coalesce((a->>'netWeight')::numeric,coalesce((a->>'grossWeight')::numeric,0)-coalesce((a->>'lessWeight')::numeric,0));
     end loop;
     if abs(round(tagged_weight,3)-coalesce((tag_line->>'returnWeight')::numeric,0))>0.0005 then
      raise exception 'Return weight must match the selected whole tags on each line.' using errcode='22023';
     end if;
    end loop;
    if not (collected_tag_ids @> (doc->'returnTagIds') and (doc->'returnTagIds') @> collected_tag_ids)
       or jsonb_array_length(collected_tag_ids)<>jsonb_array_length(doc->'returnTagIds') then
     raise exception 'Return voucher tag list does not match its item lines.' using errcode='22023';
    end if;
   end if;
  end if;
  if doc->>'kind'='retail-tagging' and coalesce(doc->>'supplierPartialReturnId','')<>'' then
   if coalesce(doc->>'supplierReturnId','')<>'' or not exists(
    select 1 from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) r
    cross join lateral jsonb_array_elements(coalesce(r->'partialTagReturns','[]')) part
    where r->>'kind'='purchase-return' and r->>'id'=doc->>'supplierPartialReturnId' and part->>'id'=doc->>'id'
   ) then raise exception 'Missing voucher for partially returned tag.' using errcode='22023'; end if;
  end if;
  if doc->>'kind'='purchase-return' and doc ? 'partialTagReturns' then
   if jsonb_typeof(doc->'partialTagReturns') is distinct from 'array'
      or doc->>'returnMode'='direct' then
    raise exception 'A partial tag return requires an original purchase.' using errcode='22023';
   end if;
   if exists(select 1 from jsonb_array_elements(doc->'partialTagReturns') part group by part->>'id' having count(*)>1)
      or exists(select 1 from jsonb_array_elements(doc->'partialTagReturns') part group by part->>'sourceItemId' having count(*)>1) then
    raise exception 'Each partial tag and its item can appear only once.' using errcode='22023';
   end if;
   for a in select part from jsonb_array_elements(doc->'partialTagReturns') part loop
    select t into item from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) t
    where t->>'id'=a->>'id' and t->>'kind'='retail-tagging'
      and t->>'supplierPartialReturnId'=doc->>'id'
      and lower(btrim(t->>'tagCode'))=a->>'code'
      and exists(select 1 from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) l
       where l->>'kind'='retail-lot' and l->>'purchaseId'=doc->>'sourceId'
         and lower(btrim(l->>'entryNo'))=lower(btrim(t->>'lotEntry')))
      and exists(select 1 from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) b
       cross join lateral jsonb_array_elements(coalesce(b->'items','[]')) original
       where b->>'kind'='purchase' and b->>'id'=doc->>'sourceId' and original->>'id'=a->>'sourceItemId'
         and lower(btrim(original->>'product'))=lower(btrim(t->>'product'))
         and lower(coalesce(original->>'metal','Gold'))=lower(coalesce(t->>'metalType',t->>'metal','Gold')))
    limit 1;
    if item is null or coalesce(doc->'returnTagIds','[]') ? (a->>'id') then
     raise exception 'Partial tag does not match the original purchase lot.' using errcode='22023';
    end if;
    select line into tag_line from jsonb_array_elements(
     case when jsonb_typeof(doc->'returnLines')='array' and jsonb_array_length(doc->'returnLines')>0
      then doc->'returnLines' else jsonb_build_array(doc) end) line
    where line->>'sourceItemId'=a->>'sourceItemId' and line->'partialTagReturn'=a limit 1;
    quantity:=coalesce((a->>'pieces')::numeric,0);
    used:=coalesce((a->>'gross')::numeric,0);
    available:=coalesce((a->>'less')::numeric,0);
    if tag_line is null or coalesce(jsonb_array_length(tag_line->'returnTagIds'),0)>0
       or quantity<=0 or quantity<>trunc(quantity) or used<=available or available<0
       or coalesce((item->>'pieces')::numeric,0)<=0 or coalesce((item->>'netWeight')::numeric,0)<=0
       or coalesce((item->>'lessWeight')::numeric,-1)<0 or coalesce(btrim(item->>'huid'),'')<>''
       or lower(coalesce(item->>'stoneType','none')) not in ('','none')
       or coalesce((item->>'stonePieces')::numeric,0)<>0 or coalesce((item->>'stoneCarat')::numeric,0)<>0
       or coalesce((item->>'stoneCharge')::numeric,0)<>0
       or (item->>'wastageMode'='grams' and coalesce((item->>'wastage')::numeric,0)<>0)
       or (item->>'makingMode'='fixed' and coalesce((item->>'makingRate')::numeric,0)<>0)
       or round(used-available,3) is distinct from (tag_line->>'returnWeight')::numeric
       or (a#>>'{before,pieces}')::numeric is distinct from (item->>'pieces')::numeric+quantity
       or (a#>>'{before,grossWeight}')::numeric is distinct from round((item->>'grossWeight')::numeric+used,3)
       or (a#>>'{before,lessWeight}')::numeric is distinct from round((item->>'lessWeight')::numeric+available,3)
       or (a#>>'{before,netWeight}')::numeric is distinct from round((item->>'netWeight')::numeric+used-available,3)
       or (a#>>'{after,pieces}')::numeric is distinct from (item->>'pieces')::numeric
       or (a#>>'{after,grossWeight}')::numeric is distinct from (item->>'grossWeight')::numeric
       or (a#>>'{after,lessWeight}')::numeric is distinct from (item->>'lessWeight')::numeric
       or (a#>>'{after,netWeight}')::numeric is distinct from (item->>'netWeight')::numeric
       or (a#>>'{after,totalAmount}')::numeric is distinct from (item->>'totalAmount')::numeric
       or (a#>>'{after,purchaseAmount}')::numeric is distinct from (item->>'purchaseAmount')::numeric
       or round((item->>'grossWeight')::numeric-(item->>'lessWeight')::numeric,3) is distinct from (item->>'netWeight')::numeric then
     raise exception 'Partial return pieces, weight or retained tag do not match.' using errcode='22023';
    end if;
   end loop;
  end if;
  if doc->>'kind'='purchase-return' and doc->>'returnMode'='direct' then
   if coalesce(doc->>'sourceId','')<>'' or coalesce(doc->>'sourceItemId','')<>''
      or coalesce((doc->>'goldCredit')::numeric,0)<>0 or coalesce((doc->>'silverCredit')::numeric,0)<>0
      or jsonb_typeof(doc->'directReturnItems') is distinct from 'array' then
    raise exception 'Invalid direct purchase return.' using errcode='22023';
   end if;
   if jsonb_array_length(doc->'directReturnItems')=0 then
    raise exception 'Add at least one direct return item.' using errcode='22023';
   end if;
   credit:=0;
   for a in select v from jsonb_array_elements(doc->'directReturnItems') v loop
    if coalesce(btrim(a->>'product'),'')='' or coalesce(a->>'metal','') not in ('Gold','Silver','Other')
       or coalesce((a->>'quantity')::numeric,0)<=0 or coalesce((a->>'gross')::numeric,-1)<0
       or coalesce((a->>'less')::numeric,-1)<0 or ((a->>'less')::numeric>0 and (a->>'less')::numeric>=(a->>'gross')::numeric)
       or coalesce((a->>'rate')::numeric,-1)<0 or coalesce((a->>'making')::numeric,-1)<0
       or coalesce((a->>'net')::numeric,-1)<>round((a->>'gross')::numeric-(a->>'less')::numeric,3) then
     raise exception 'Invalid direct return item weight or rate.' using errcode='22023';
    end if;
    quantity:=case when (a->>'gross')::numeric>0 then (a->>'net')::numeric else (a->>'quantity')::numeric end;
    available:=round(quantity*(a->>'rate')::numeric+(a->>'making')::numeric,2);
    if available<=0 or coalesce((a->>'amount')::numeric,-1)<>available then
     raise exception 'Invalid direct return item amount.' using errcode='22023';
    end if;
    credit:=credit+available;
   end loop;
   if coalesce((doc#>>'{returnTax,cgst}')::numeric,-1)<0 or coalesce((doc#>>'{returnTax,sgst}')::numeric,-1)<0
      or coalesce((doc#>>'{returnTax,igst}')::numeric,-1)<0 then
    raise exception 'Invalid direct return GST.' using errcode='22023';
   end if;
   available:=round((doc#>>'{returnTax,cgst}')::numeric+(doc#>>'{returnTax,sgst}')::numeric+(doc#>>'{returnTax,igst}')::numeric,2);
   if (doc#>>'{returnTax,igst}')::numeric>0 and ((doc#>>'{returnTax,cgst}')::numeric>0 or (doc#>>'{returnTax,sgst}')::numeric>0) then
    raise exception 'Choose either interstate or intrastate return GST.' using errcode='22023';
   end if;
   quantity:=coalesce((doc->>'returnRoundOff')::numeric,0);
   if coalesce((doc->>'subtotal')::numeric,-1)<>credit or coalesce((doc->>'gstAmount')::numeric,-1)<>available
      or abs(quantity)>0.99 or coalesce((doc->>'creditAmount')::numeric,-1)<>round(credit+available+quantity,2)
      or (doc->>'creditAmount')::numeric<=0 or coalesce((doc->>'refundReceived')::numeric,-1)<0
      or (doc->>'refundReceived')::numeric>(doc->>'creditAmount')::numeric then
    raise exception 'Direct return totals or refund do not match.' using errcode='22023';
   end if;
  elsif doc->>'kind' in ('purchase-return','old-return') then
   select x into source from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'id'=doc->>'sourceId' and x->>'supplierId'=doc->>'supplierId' limit 1;
   if source is null or source->>'kind' not in ('purchase','old-purchase','bill-entry') or doc->>'kind'='old-return' and source->>'kind'<>'old-purchase' then raise exception 'Invalid original purchase for return.'; end if;
   -- Validate every item, not the header aggregate against the first item.
   if doc ? 'returnLines' and jsonb_typeof(doc->'returnLines') <> 'array' then raise exception 'Invalid purchase return lines.'; end if;
   if jsonb_array_length(coalesce(doc->'returnLines','[]')) > 0 then
    if exists(select 1 from jsonb_array_elements(doc->'returnLines') v group by v->>'sourceItemId' having count(*)>1) then raise exception 'Duplicate purchase return item.'; end if;
    select coalesce(sum((v->>'creditAmount')::numeric),0) into credit from jsonb_array_elements(doc->'returnLines') v;
    if abs(credit-coalesce((doc->>'creditAmount')::numeric,0))>0.01 then raise exception 'Purchase return header does not match item credits.'; end if;
   end if;
   for a in select v from jsonb_array_elements(case when jsonb_array_length(coalesce(doc->'returnLines','[]'))>0 then doc->'returnLines' else jsonb_build_array(doc) end) v loop
    select x into item from jsonb_array_elements(coalesce(source->'items','[]')) x where x->>'id'=a->>'sourceItemId' limit 1;
    if item is null then raise exception 'Original return item is missing.'; end if;
    available:=case when source->>'kind'='bill-entry' then coalesce((item->>'quantity')::numeric,0) else coalesce((item->>'netWeight')::numeric,0) end;
    quantity:=case when source->>'kind'='bill-entry' then coalesce((a->>'returnQuantity')::numeric,0) else coalesce((a->>'returnWeight')::numeric,0) end;
    if quantity<=0 or available<=0 or coalesce((a->>'creditAmount')::numeric,0)<0 then raise exception 'Invalid purchase return quantity or value.'; end if;
    select coalesce(sum(case when source->>'kind'='bill-entry' then (v->>'returnQuantity')::numeric else (v->>'returnWeight')::numeric end),0),coalesce(sum((v->>'creditAmount')::numeric),0)
      into used,credit
      from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) r
      cross join lateral jsonb_array_elements(case when jsonb_typeof(r->'returnLines')='array' and jsonb_array_length(r->'returnLines')>0 then r->'returnLines' else jsonb_build_array(r) end) v
      where r->>'kind' in ('purchase-return','old-return') and r->>'sourceId'=doc->>'sourceId' and v->>'sourceItemId'=a->>'sourceItemId';
    if used>available+0.0005 or used<0 then raise exception 'Purchase return exceeds the original item quantity.'; end if;
    base_balance:=case when source->>'basis'='metal' then coalesce((source->>'amountDebit')::numeric,0) else coalesce((source->>'totalAmount')::numeric,0) end*coalesce((item->>'subtotal')::numeric,0)/greatest(coalesce((source->>'subtotal')::numeric,0),0.0001);
    if credit>base_balance+0.01 or credit<0 or coalesce((a->>'creditAmount')::numeric,0)>round(base_balance*quantity/available,2)+0.01 then raise exception 'Purchase return exceeds original cash value.'; end if;
   end loop;
   if coalesce((doc->>'refundReceived')::numeric,0)<0 or coalesce((doc->>'refundReceived')::numeric,0)>coalesce((doc->>'creditAmount')::numeric,0)+0.01 then raise exception 'Refund exceeds purchase return credit.'; end if;
  end if;
 end loop;
 -- All conversions and old purchase returns draw from the same physical weight.
 for rowdata in select v->>'sourceId' as id,sum((v->>'weight')::numeric) as weight from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) d cross join lateral jsonb_array_elements(coalesce(d->'sources','[]')) v where d->>'kind'='conversion' group by v->>'sourceId' loop
  source_id:=rowdata.id; available:=0;
  if source_id like 'sale:%' then
   select x into s from jsonb_array_elements(coalesce(p->'sales','[]')) x where 'sale:'||(x->>'id')=source_id and x->>'accountType'='customer' limit 1;
   if s is null then raise exception 'Conversion sales-exchange source is missing.'; end if;
   select coalesce(sum((x->>'weight')::numeric),0) into available from jsonb_array_elements(coalesce(s->'oldGoldItems','[]')) x where coalesce(x->>'purchaseDocId','')='';
  else
   select x into source from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'id'=source_id and x->>'kind'='old-purchase' limit 1;
   if source is null then raise exception 'Conversion old-purchase source is missing.'; end if;
   select coalesce(sum((x->>'returnWeight')::numeric),0) into used from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'kind'='old-return' and x->>'sourceId'=source_id;
   available:=coalesce((source->>'netWeight')::numeric,0)-used;
  end if;
  if rowdata.weight>available+0.0005 or rowdata.weight<0 then raise exception 'Old metal source is already converted or returned.'; end if;
 end loop;
 -- Existing old purchases may settle customer invoices only while unpaid.
 for rowdata in select v->>'purchaseDocId' as id,sum((v->>'amount')::numeric) as amount from jsonb_array_elements(coalesce(p->'sales','[]')) bill cross join lateral jsonb_array_elements(coalesce(bill->'oldGoldItems','[]')) v where coalesce(v->>'purchaseDocId','')<>'' group by v->>'purchaseDocId' loop
  select x into source from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'id'=rowdata.id and x->>'kind'='old-purchase' and coalesce(x->>'basis','amount')='amount' limit 1;
  if source is null then raise exception 'Existing old-purchase exchange source is missing.'; end if;
  select coalesce(sum((x->>'creditAmount')::numeric),0) into used from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'kind'='old-return' and x->>'sourceId'=rowdata.id;
  available:=coalesce((source->>'amountDebit')::numeric,0)-coalesce((source->>'paidAmount')::numeric,0)-used;
  if rowdata.amount>available+0.01 then raise exception 'Old purchase is paid, returned, or already applied to another sales bill.'; end if;
 end loop;
 -- General supplier settlements also reduce old-purchase credit available to bills.
 for source in select x from jsonb_array_elements(coalesce(p->'retailSuppliers','[]')) x loop
  supplier_id:=source->>'id'; base_balance:=coalesce((source->>'openingAmount')::numeric,0); credit:=0;
  for doc in select x from jsonb_array_elements(coalesce(p->'retailDocuments','[]')) x where x->>'supplierId'=supplier_id loop
   if doc->>'kind' in ('purchase','old-purchase','bill-entry') then base_balance:=base_balance+coalesce((doc->>'amountDebit')::numeric,0)-coalesce((doc->>'paidAmount')::numeric,0);
   elsif doc->>'kind' in ('purchase-return','old-return') then base_balance:=base_balance-coalesce((doc->>'creditAmount')::numeric,0)+coalesce((doc->>'refundReceived')::numeric,0);
   elsif doc->>'kind'='payment' then base_balance:=base_balance+case when doc->>'direction'='refund' then 1 else -1 end*coalesce((doc->>'amountCredit')::numeric,0);
   elsif doc->>'kind'='conversion' then base_balance:=base_balance+coalesce((doc->>'labourCharge')::numeric,0)-coalesce((doc->>'paidAmount')::numeric,0); end if;
   if doc->>'kind'='old-purchase' then
    select coalesce(sum((v->>'amount')::numeric),0) into used from jsonb_array_elements(coalesce(p->'sales','[]')) b cross join lateral jsonb_array_elements(coalesce(b->'oldGoldItems','[]')) v where v->>'purchaseDocId'=doc->>'id'; credit:=credit+used;
   end if;
  end loop;
  if credit>greatest(0,base_balance)+0.01 then raise exception 'Existing old purchase exchange exceeds the unpaid supplier account balance.'; end if;
 end loop;
end $function$;
do $check$
begin
 perform public.goldleaf_validate_retail_payload('{"retailSuppliers":[{"id":"s","name":"Demo"}],"retailDocuments":[{"id":"p","kind":"purchase","supplierId":"s","basis":"amount","subtotal":600,"totalAmount":600,"amountDebit":600,"items":[{"id":"i","product":"Ring","metal":"Gold","netWeight":6,"subtotal":600}]},{"id":"l","kind":"retail-lot","supplierId":"s","entryNo":"LOT","purchaseId":"p"},{"id":"t","kind":"retail-tagging","tagCode":"T","product":"Ring","metalType":"Gold","lotEntry":"LOT","pieces":3,"grossWeight":6,"lessWeight":1.5,"netWeight":4.5,"totalAmount":450,"purchaseAmount":450,"status":"In stock","supplierPartialReturnId":"r"},{"id":"r","kind":"purchase-return","supplierId":"s","sourceId":"p","sourceItemId":"i","returnWeight":1.5,"creditAmount":150,"refundReceived":0,"partialTagReturn":{"id":"t","code":"t","sourceItemId":"i","pieces":1,"gross":2,"less":0.5,"before":{"pieces":4,"grossWeight":8,"lessWeight":2,"netWeight":6,"totalAmount":600,"purchaseAmount":600},"after":{"pieces":3,"grossWeight":6,"lessWeight":1.5,"netWeight":4.5,"totalAmount":450,"purchaseAmount":450}},"partialTagReturns":[{"id":"t","code":"t","sourceItemId":"i","pieces":1,"gross":2,"less":0.5,"before":{"pieces":4,"grossWeight":8,"lessWeight":2,"netWeight":6,"totalAmount":600,"purchaseAmount":600},"after":{"pieces":3,"grossWeight":6,"lessWeight":1.5,"netWeight":4.5,"totalAmount":450,"purchaseAmount":450}}]}]}'::jsonb);
 begin
  perform public.goldleaf_validate_retail_payload('{"retailSuppliers":[{"id":"s","name":"Demo"}],"retailDocuments":[{"id":"p","kind":"purchase","supplierId":"s","basis":"amount","subtotal":600,"totalAmount":600,"amountDebit":600,"items":[{"id":"i","product":"Ring","metal":"Gold","netWeight":6,"subtotal":600}]},{"id":"l","kind":"retail-lot","supplierId":"s","entryNo":"LOT","purchaseId":"p"},{"id":"t","kind":"retail-tagging","tagCode":"T","product":"Ring","metalType":"Gold","lotEntry":"LOT","pieces":4,"grossWeight":6,"lessWeight":1.5,"netWeight":4.5,"totalAmount":450,"purchaseAmount":450,"status":"In stock","supplierPartialReturnId":"r"},{"id":"r","kind":"purchase-return","supplierId":"s","sourceId":"p","sourceItemId":"i","returnWeight":1.5,"creditAmount":150,"refundReceived":0,"partialTagReturn":{"id":"t","code":"t","sourceItemId":"i","pieces":1,"gross":2,"less":0.5,"before":{"pieces":4,"grossWeight":8,"lessWeight":2,"netWeight":6,"totalAmount":600,"purchaseAmount":600},"after":{"pieces":3,"grossWeight":6,"lessWeight":1.5,"netWeight":4.5,"totalAmount":450,"purchaseAmount":450}},"partialTagReturns":[{"id":"t","code":"t","sourceItemId":"i","pieces":1,"gross":2,"less":0.5,"before":{"pieces":4,"grossWeight":8,"lessWeight":2,"netWeight":6,"totalAmount":600,"purchaseAmount":600},"after":{"pieces":3,"grossWeight":6,"lessWeight":1.5,"netWeight":4.5,"totalAmount":450,"purchaseAmount":450}}]}]}'::jsonb);
  raise exception 'Invalid retained tag quantity was accepted';
 exception when sqlstate '22023' then null;
 end;
end;
$check$;
commit;
