do $migration$
declare
  definition text;
  anchor constant text := '''entries'',(select coalesce(jsonb_agg';
begin
  definition:=pg_get_functiondef('public.goldleaf_sri_renuga_savings(text,text,text)'::regprocedure);
  if position('''customerTerms''' in definition)>0 then return; end if;
  if position(anchor in definition)=0 then raise exception 'Passbook projection changed'; end if;
  definition:=replace(definition,anchor,$projection$
    'customerTerms',jsonb_strip_nulls(jsonb_build_object(
      'frequency',t->>'frequency','durationDays',t->'durationDays','coolingDays',t->'coolingDays',
      'minAmount',t->'minAmount','maxAmount',t->'maxAmount','maxPerCustomer',t->'maxPerCustomer',
      'benefitPercent',t->'benefitPercent','bonusType',t->>'bonusType','bonusValue',t->'bonusValue',
      'wastageBenefitPercent',t->'wastageBenefitPercent','makingBenefitPercent',t->'mcBenefitRate',
      'noMakingCharge',t->'noMakingChargeOnChit','paymentsPerDay',t->'appPaymentsPerDay',
      'amountStep',t->'appAmountStep','weightStep',t->'appWeightStep',
      'amountChoices',t->>'appQuickAmounts','weightChoices',t->>'appQuickWeights',
      'allowAmountAdjustment',t->'appAllowAmountAdjustment','allowManualAmount',t->'appAllowManualAmount',
      'customerPaymentAllowed',coalesce(t->'allowCustomer','true'::jsonb)='true'::jsonb
        and coalesce(t->'disableCustomerPayment','false'::jsonb)='false'::jsonb
    )),
    'entries',(select coalesce(jsonb_agg$projection$);
  execute definition;
end $migration$;