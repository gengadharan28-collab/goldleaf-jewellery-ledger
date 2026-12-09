import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function pickNum(text: string, patterns: RegExp[], min: number, max: number): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = Number(m[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val >= min && val <= max) return val;
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const caller = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: ctx, error: ctxErr } = await caller.rpc('goldleaf_my_context');
    if (ctxErr || !ctx?.is_super_admin) {
      return new Response(JSON.stringify({ ok: false, error: 'Super Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { url } = await req.json();
    if (!url || !/^https?:\/\//i.test(String(url))) {
      return new Response(JSON.stringify({ ok: false, error: 'Valid http/https URL required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const resp = await fetch(String(url), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
      },
    });
    if (!resp.ok) {
      return new Response(JSON.stringify({ ok: false, error: `Website returned HTTP ${resp.status}` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const raw = await resp.text();
    const clean = raw
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;|&#160;/gi, ' ')
      .replace(/\s+/g, ' ');

    const gold24 = pickNum(clean, [
      /24\s*(?:K|KT|Carat)[^0-9]{0,40}?(?:₹|Rs\.?|INR)?\s*([\d,]{4,6}(?:\.\d{1,2})?)/i,
      /999[^0-9]{0,30}?(?:₹|Rs\.?|INR)\s*([\d,]{4,6}(?:\.\d{1,2})?)/i,
    ], 3000, 25000);

    const gold22 = pickNum(clean, [
      /22\s*(?:K|KT|Carat)[^0-9]{0,40}?(?:₹|Rs\.?|INR)?\s*([\d,]{4,6}(?:\.\d{1,2})?)/i,
      /916[^0-9]{0,30}?(?:₹|Rs\.?|INR)\s*([\d,]{4,6}(?:\.\d{1,2})?)/i,
    ], 3000, 25000);

    const gold18 = pickNum(clean, [
      /18\s*(?:K|KT|Carat)[^0-9]{0,40}?(?:₹|Rs\.?|INR)?\s*([\d,]{4,6}(?:\.\d{1,2})?)/i,
    ], 2000, 20000);

    const silver = pickNum(clean, [
      /Silver[^0-9]{0,40}?(?:₹|Rs\.?|INR)?\s*([\d,]{2,5}(?:\.\d{1,2})?)/i,
    ], 30, 500);

    if (!gold24 && !gold22 && !silver) {
      return new Response(JSON.stringify({ ok: false, error: 'Could not detect 24K/22K/Silver rates on that page' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, gold24, gold22, gold18, silver, url }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err?.message || err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
