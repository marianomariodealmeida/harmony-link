// Harmony Link · Stripe webhook
// Deploy with: supabase functions deploy stripe-webhook --no-verify-jwt
// Secrets: STRIPE_WEBHOOK_SECRET, STRIPE_SECRET_KEY, SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let index = 0; index < a.length; index += 1) {
    result |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return result === 0;
}

function unauthorized(message: string, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return unauthorized('method_not_allowed', 405);

  const stripeSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  if (!stripeSecret || !serviceKey || !url) return unauthorized('not_configured', 500);

  const signatureHeader = request.headers.get('stripe-signature') ?? '';
  const rawBody = await request.text();

  const parts = Object.fromEntries(
    signatureHeader.split(',').map((part) => {
      const [key, ...value] = part.split('=');
      return [key, value.join('=')];
    }),
  );
  const timestamp = Number(parts.t ?? 0);
  const expected = await hmacHex(stripeSecret, `${timestamp}.${rawBody}`);
  const valid = Boolean(parts.v1) && safeEqual(expected, parts.v1);
  const fresh = Math.abs(Date.now() / 1000 - timestamp) <= 300;

  if (!valid || !fresh) return unauthorized('invalid_signature');

  let event: {
    id: string;
    type: string;
    data: { object: Record<string, unknown> };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return unauthorized('invalid_json');
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const intent = event.data.object;
  const paymentIntentId =
    event.type === 'charge.refunded'
      ? String(intent.payment_intent ?? '')
      : String(intent.id ?? '');

  if (!paymentIntentId) return unauthorized('missing_payment_intent');

  const { data: payment } = await admin
    .from('payments')
    .select('id, booking_id, amount_cents, platform_fee_cents, musician_net_cents, status')
    .eq('gateway_payment_id', paymentIntentId)
    .maybeSingle();

  if (!payment) {
    // Ack unknown events to avoid infinite retries; alerting should monitor these.
    return new Response(JSON.stringify({ received: true, ignored: 'payment_not_found' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (event.type === 'payment_intent.succeeded') {
    if (Number(intent.amount) !== payment.amount_cents) {
      await admin.from('payments').update({
        metadata: { mismatch_reported_at: new Date().toISOString(), amount: intent.amount },
      }).eq('id', payment.id);
      return unauthorized('amount_mismatch');
    }

    await admin.from('payments').update({
      status: 'paid',
      paid_at: new Date().toISOString(),
      metadata: { payment_intent: paymentIntentId, event_id: event.id },
    }).eq('id', payment.id);

    await admin.from('booking_requests').update({
      payment_status: 'paid',
    }).eq('id', payment.booking_id);

    const { data: booking } = await admin
      .from('booking_requests')
      .select('musician_id, date')
      .eq('id', payment.booking_id)
      .maybeSingle();

    if (booking) {
      const { data: musician } = await admin
        .from('musicians')
        .select('user_id')
        .eq('id', booking.musician_id)
        .maybeSingle();
      if (musician) {
        await admin.from('notifications').insert({
          user_id: musician.user_id,
          type: 'payment',
          title: 'Cachê recebido com segurança',
          body: 'O valor fica protegido pelo Harmony Link e será liberado após a realização do evento.',
          href: '/app/musico/solicitacoes',
        });
      }
    }
  }

  if (event.type === 'payment_intent.payment_failed') {
    await admin.from('payments').update({
      metadata: {
        payment_intent: paymentIntentId,
        last_error: String((intent.last_payment_error as { message?: string } | null)?.message ?? ''),
      },
    }).eq('id', payment.id);
  }

  if (event.type === 'charge.refunded') {
    const fullyRefunded =
      intent.refunded === true ||
      (Number(intent.amount_refunded ?? 0) > 0 &&
        Number(intent.amount_refunded) >= Number(intent.amount ?? payment.amount_cents));

    if (fullyRefunded) {
      await admin.from('payments').update({
        status: 'refunded',
        refunded_at: new Date().toISOString(),
      }).eq('id', payment.id);
      await admin.from('booking_requests').update({ payment_status: 'refunded' })
        .eq('id', payment.booking_id);
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
