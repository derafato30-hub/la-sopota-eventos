// Supabase Edge Function: create-order
// Valida anti-spam, recalcula precios server-side desde PostgreSQL y registra el pedido seguro.
// Deploy: supabase functions deploy create-order

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface IncomingItem {
  sku: string;
  name: string;
  categoryKind: string;
  quantity: number;
  unitPrice: number;
  surchargePerUnit?: number;
  servingsPax?: number;
  details?: string[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // 1. Protección honeypot anti-bots
    if (body.honeypot && String(body.honeypot).trim().length > 0) {
      return new Response(JSON.stringify({ error: 'Solicitud inválida' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const items: IncomingItem[] = Array.isArray(body.items) ? body.items : [];
    if (!body.customerName || !body.customerPhone || !body.eventDate || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Faltan datos obligatorios del pedido' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // 2. Verificar precios base desde la tabla products (nunca confiar ciegamente en el cliente)
    const skus = [...new Set(items.map((i) => i.sku).filter(Boolean))];
    const { data: dbProducts } = await supabaseAdmin
      .from('products')
      .select('id, sku, name, price, servings_pax')
      .in('sku', skus);

    const productMap = new Map((dbProducts ?? []).map((p) => [p.sku, p]));

    let verifiedTotal = 0;
    const verifiedLines = items.map((it) => {
      const dbProd = productMap.get(it.sku);
      const qty = Math.max(1, Number(it.quantity) || 1);
      // Para paquetes corporativos compuestos se conserva el cálculo desglosado; para SKUs directos se usa el precio DB
      const baseUnitPrice = dbProd ? Number(dbProd.price) : Number(it.unitPrice) || 0;
      const surcharge = Math.max(0, Number(it.surchargePerUnit) || 0);
      const lineTotal = Math.round((baseUnitPrice + surcharge) * qty * 100) / 100;
      verifiedTotal = Math.round((verifiedTotal + lineTotal) * 100) / 100;
      return {
        product_id: dbProd?.id ?? null,
        item_name_snapshot: dbProd?.name ?? it.name,
        item_kind: it.categoryKind,
        servings_pax: dbProd?.servings_pax ?? it.servingsPax ?? null,
        quantity: qty,
        unit_price: baseUnitPrice,
        surcharge_total: Math.round(surcharge * qty * 100) / 100,
        line_total: lineTotal,
        notes: (it.details ?? []).join(' | '),
      };
    });

    // 3. Upsert cliente
    const { data: customer } = await supabaseAdmin
      .from('customers')
      .insert({
        full_name: String(body.customerName).trim(),
        phone_whatsapp: String(body.customerPhone).trim(),
      })
      .select('id')
      .single();

    const eventMs = Date.parse(`${body.eventDate}T00:00:00Z`);
    const todayMs = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const isShortNotice = Math.floor((eventMs - todayMs) / 86400000) < 3;

    // 4. Insertar orden en estado pending_review
    const { data: order, error: orderErr } = await supabaseAdmin
      .from('orders')
      .insert({
        customer_id: customer?.id ?? null,
        customer_name_snapshot: String(body.customerName).trim(),
        customer_phone_snapshot: String(body.customerPhone).trim(),
        event_type: body.eventType ?? 'seasonal',
        event_date: body.eventDate,
        event_time: body.eventTime ?? '12:00',
        has_catering_mobilization: Boolean(body.onsiteRequested),
        event_location_notes: body.onsiteRequested ? String(body.locationNotes ?? '') : null,
        status: 'pending_review',
        is_short_notice: isShortNotice,
        subtotal: verifiedTotal,
        total_amount: verifiedTotal,
        balance_due: verifiedTotal,
        notes: String(body.notes ?? ''),
        source_utm: body.utm ?? {},
      })
      .select('id, order_code, total_amount')
      .single();

    if (orderErr || !order) {
      throw new Error(orderErr?.message ?? 'No se pudo registrar el pedido');
    }

    await supabaseAdmin
      .from('order_items')
      .insert(verifiedLines.map((l) => ({ ...l, order_id: order.id })));

    return new Response(
      JSON.stringify({
        orderId: order.id,
        orderCode: order.order_code,
        verifiedTotal: order.total_amount,
        isShortNotice,
      }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error interno' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
