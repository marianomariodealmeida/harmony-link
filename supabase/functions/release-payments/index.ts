// Harmony Link · releases held payments to musicians after the event.
// The platform fee remains on the platform account. Run on a cron schedule.
// Secrets: STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';

function encodeForm(data: Record<string, string>) {
  return Object.entries(data)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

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

  const { data: pendingPayments, error } = await admin
    .from('payments')
    .select('id, booking_id, amount_cents, musician_net_cents, platform_fee_cents, gateway_payment_id')
    .eq('status', 'paid')
    .is('released_at', null)
    .order('created_at', { ascending: true })
    .limit(20);

  if (error) return json({ error: error.message }, 500);

  let released = 0;
  let skipped = 0;

  for (const payment of pendingPayments ?? []) {
    const { data: booking } = await admin
      .from('booking_requests')
      .select('id, status, musician_id, event_starts_at')
      .eq('id', payment.booking_id)
      .maybeSingle();

    if (!booking || booking.status !== 'completed') {
      skipped += 1;
      continue;
    }

    // Small safety buffer for disputes / last-minute event corrections.
    if (new Date(booking.event_starts_at).getTime() + 24 * 60 * 60 * 1000 > Date.now()) {
      skipped += 1;
      continue;
    }

    const { data: musician } = await admin
      .from('musicians')
      .select('user_id, stripe_account_id')
      .eq('id', booking.musician_id)
      .maybeSingle();

    if (!musician?.stripe_account_id) {
      skipped += 1;
      continue;
    }

    const transferResponse = await fetch('https://api.stripe.com/v1/transfers', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `release-${payment.id}`,
      },
      body: encodeForm({
        amount: String(payment.musician_net_cents),
        currency: 'brl',
        destination: musician.stripe_account_id,
        transfer_group: `booking_${booking.id}`,
        'metadata[booking_id]': booking.id,
        'metadata[payment_id]': payment.id,
      }),
    });

    const transfer = await transferResponse.json();
    if (!transferResponse.ok) {
      await admin.from('payments').update({
        metadata: { last_transfer_error: transfer?.error?.message ?? 'unknown', attempted_at: new Date().toISOString() },
      }).eq('id', payment.id);
      skipped += 1;
      continue;
    }

    await admin.from('payments').update({
      transfer_id: transfer.id,
      released_at: new Date().toISOString(),
    }).eq('id', payment.id);

    await admin.from('notifications').insert({
      user_id: musician.user_id,
      type: 'payment',
      title: 'Seu cachê foi liberado',
      body: 'O repasse do evento foi enviado para a sua conta de recebimento.',
      href: '/app/musico/solicitacoes',
    });

    released += 1;
  }

  return json({ released, skipped, processed: pendingPayments?.length ?? 0 });
});
