import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function normPerGram(val: number, ctx: string, isSilver = false): number {
  if (isSilver) {
    if (val > 5000 || /\b1\s*kg\b|per\s*kg/i.test(ctx)) return Math.round((val / 1000) * 100) / 100;
    if (val > 600 && /\b10\s*g/i.test(ctx)) return Math.round((val / 10) * 100) / 100;
    return val;
  }
  if (val > 40000 && /10\s*(?:g|gm|gram)/i.test(ctx)) return Math.round(val / 10);
  if (val > 30000 && /(?:8\s*(?:g|gm|gram)|sovereign|pavan)/i.test(ctx)) return Math.round(val / 8);
  if (val > 45000 && val < 150000) return Math.round(val / 10);
  return val;
}

function pickRate(text: string, patterns: RegExp[], min: number, max: number, isSilver = false): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const raw = Number(m[1].replace(/,/g, ''));
      if (!Number.isFinite(raw) || raw <= 0) continue;
      const val = normPerGram(raw, m[0], isSilver);
      if (val >= min && val <= max) return val;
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
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
    });
    if (!resp.ok) {
      return new Response(JSON.stringify({ ok: false, error: `Website returned HTTP ${resp.status} (site may block automated requests)` }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const raw = await resp.text();
    const visibleText = raw
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;|&#160;|&#8377;/gi, ' ')
      .replace(/\s+/g, ' ');
    const combined = visibleText + ' ' + raw.replace(/\s+/g, ' ');

    const gold24 = pickRate(combined, [
      /(?:24\s*(?:K|KT|Carat)|999\s*(?:Pure|Gold)?|gold[_-]?24k?)[^0-9]{0,60}?(?:₹|Rs\.?|INR|:)?\s*([\d,]{4,7}(?:\.\d{1,2})?)/i,
      /"(?:gold24|rate24|g24|price_24k)"\s*:\s*"?([\d,.]{4,8})"?/i,
    ], 3000, 25000);

    const gold22 = pickRate(combined, [
      /(?:22\s*(?:K|KT|Carat)|916\s*(?:BIS|Hallmark|Gold)?|gold[_-]?22k?)[^0-9]{0,60}?(?:₹|Rs\.?|INR|:)?\s*([\d,]{4,7}(?:\.\d{1,2})?)/i,
      /"(?:gold22|rate22|g22|price_22k)"\s*:\s*"?([\d,.]{4,8})"?/i,
    ], 3000, 25000);

    const gold18 = pickRate(combined, [
      /(?:18\s*(?:K|KT|Carat)|750\s*Gold|gold[_-]?18k?)[^0-9]{0,60}?(?:₹|Rs\.?|INR|:)?\s*([\d,]{4,7}(?:\.\d{1,2})?)/i,
      /"(?:gold18|rate18|g18|price_18k)"\s*:\s*"?([\d,.]{4,8})"?/i,
    ], 2000, 20000);

    const silver = pickRate(combined, [
      /(?:Silver(?:\s*\(?(?:1\s*g|1\s*gm|1\s*kg|999)\)?)?|pure\s*silver)[^0-9]{0,60}?(?:₹|Rs\.?|INR|:)?\s*([\d,]{2,7}(?:\.\d{1,2})?)/i,
      /"(?:silver|silverRate|silver_rate)"\s*:\s*"?([\d,.]{2,7})"?/i,
    ], 30, 500, true);

    if (!gold24 && !gold22 && !silver) {
      return new Response(JSON.stringify({
        ok: false,
        error: 'Could not detect 24K/22K/Silver rates (website may load prices dynamically via JS or block bots)',
      }), {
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
