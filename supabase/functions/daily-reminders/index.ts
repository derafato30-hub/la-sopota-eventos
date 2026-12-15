// Supabase Edge Function: daily-reminders
// Ejecutada diariamente por pg_cron (7:00 AM HND / 13:00 UTC)
// Emite recordatorios de eventos de hoy, eventos a 24h (con aviso de saldo pendiente) y eventos a 72h.
// Deploy: supabase functions deploy daily-reminders

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

function addDaysIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const supabaseAdmin = createClient(supabaseUrl, serviceKey);

  const today = addDaysIso(0);
  const tomorrow = addDaysIso(1);
  const in3Days = addDaysIso(3);

  const { data: orders } = await supabaseAdmin
    .from('orders')
    .select('order_code, customer_name_snapshot, event_date, event_time, balance_due, status')
    .in('event_date', [today, tomorrow, in3Days])
    .in('status', ['approved', 'confirmed', 'in_preparation'])
    .eq('is_test_order', false);

  const list = orders ?? [];
  const todayList = list.filter((o) => o.event_date === today);
  const tomorrowList = list.filter((o) => o.event_date === tomorrow);
  const in3List = list.filter((o) => o.event_date === in3Days);

  const notifications: Array<{ title: string; body: string; tag: string }> = [];

  if (todayList.length > 0) {
    notifications.push({
      title: `📅 Hoy tienes ${todayList.length} evento(s) — La Sopota`,
      body: todayList.map((o) => `${o.event_time.slice(0, 5)} ${o.customer_name_snapshot}`).join(' · '),
      tag: `daily-today-${today}`,
    });
  }

  if (tomorrowList.length > 0) {
    const withBalance = tomorrowList.filter((o) => Number(o.balance_due) > 0).length;
    notifications.push({
      title: `⏰ Mañana: ${tomorrowList.length} evento(s) confirmado(s)`,
      body:
        withBalance > 0
          ? `${withBalance} evento(s) aún tienen saldo pendiente por cobrar. Revisa tu Agenda.`
          : 'Todos los eventos de mañana están listos en Cocina KDS.',
      tag: `daily-24h-${tomorrow}`,
    });
  }

  if (in3List.length > 0) {
    notifications.push({
      title: `🛒 En 3 días (${in3Days}): ${in3List.length} evento(s)`,
      body: 'Momento ideal para verificar compras, marinado y preparación previa.',
      tag: `daily-72h-${in3Days}`,
    });
  }

  for (const n of notifications) {
    await fetch(`${supabaseUrl}/functions/v1/send-push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(n),
    });
  }

  return new Response(JSON.stringify({ ok: true, notificationsSent: notifications.length }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
