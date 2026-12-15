// Supabase Edge Function: track-interaction
// Registra interacciones relevantes (interés en fechas, clics WhatsApp, visitas a landings)
// Deploy: supabase functions deploy track-interaction

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    await supabaseAdmin.from('interaction_events').insert({
      event_type: String(body.eventType ?? 'whatsapp_click'),
      menu_slug: body.menuSlug ? String(body.menuSlug) : null,
      landing_slug: body.landingSlug ? String(body.landingSlug) : null,
      target_date: body.targetDate ? String(body.targetDate) : null,
      source_utm: body.utm ?? {},
      metadata: body.metadata ?? {},
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error interno' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
