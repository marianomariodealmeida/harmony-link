// Harmony Link · issues full refunds for paid bookings that were cancelled.
// Run on a short cron schedule (e.g. every 10 minutes) or after an explicit
// support action. Funds not yet transferred are returned to the church.
// Secrets: STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST' && request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  const stripeKey = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const authorization = request.headers.get('authorization') ?? '';
  const providedSecret = request.headers.get('x-cron-secret') ?? '';

  if (
    (!cronSecret || providedSecret !== cronSecret) &&
    (!serviceKey || authorization !== `Bearer ${serviceKey}`)
  ) {
    return json({ error: 'unauthorized' }, 401);
  }
  if (!stripeKey) return json({ error: 'payment_provider_not_configured' }, 503);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: payments, error } = await admin
    .from('payments')
    .select('id, booking_id, gateway_payment_id, status, released_at')
    .eq('status', 'paid')
    .is('released_at', null)
    .limit(25);

  if (error) return json({ error: error.message }, 500);

  let refunded = 0;
  let skipped = 0;

  for (const payment of payments ?? []) {
    const { data: booking } = await admin
      .from('booking_requests')
      .select('id, status, church_id, musician_id')
      .eq('id', payment.booking_id)
      .maybeSingle();

    if (!booking || booking.status !== 'cancelled') {
      skipped += 1;
      continue;
    }

    const refundResponse = await fetch('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `refund-${payment.id}`,
      },
      body: new URLSearchParams({
        payment_intent: payment.gateway_payment_id ?? '',
        reason: 'requested_by_customer',
        'metadata[booking_id]': booking.id,
        'metadata[payment_id]': payment.id,
      }).toString(),
    });

    const refund = await refundResponse.json();
    if (!refundResponse.ok) {
      await admin.from('payments').update({
        metadata: {
          last_refund_error: refund?.error?.message ?? 'unknown',
          refund_attempted_at: new Date().toISOString(),
        },
      }).eq('id', payment.id);
      skipped += 1;
      continue;
    }

    await admin.from('payments').update({
      status: 'refunded',
      refunded_at: new Date().toISOString(),
      metadata: { refund_id: refund.id, payment_intent: payment.gateway_payment_id },
    }).eq('id', payment.id);

    await admin.from('booking_requests').update({ payment_status: 'refunded' })
      .eq('id', booking.id);

    const [{ data: church }, { data: musician }] = await Promise.all([
      admin.from('churches').select('user_id').eq('id', booking.church_id).maybeSingle(),
      admin.from('musicians').select('user_id').eq('id', booking.musician_id).maybeSingle(),
    ]);

    if (church) {
      await admin.from('notifications').insert({
        user_id: church.user_id,
        type: 'payment',
        title: 'Pagamento devolvido',
        body: 'O valor protegido do evento cancelado foi devolvido ao seu meio de pagamento.',
        href: '/app/igreja/solicitacoes',
      });
    }
    if (musician) {
      await admin.from('notifications').insert({
        user_id: musician.user_id,
        type: 'payment',
        title: 'Pagamento do evento devolvido',
        body: 'Como o evento foi cancelado antes do repasse, o valor foi devolvido à igreja.',
        href: '/app/musico/solicitacoes',
      });
    }

    refunded += 1;
  }

  return json({ refunded, skipped, processed: payments?.length ?? 0 });
});
