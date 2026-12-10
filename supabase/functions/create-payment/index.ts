// Harmony Link · creates a Stripe PaymentIntent for a confirmed booking.
// Funds remain on the platform account until the event happens; the separated
// charges & transfers model allows the Harmony Link to hold and later release
// the musician's net amount. The 8% fee never leaves the platform account.
//
// Required secrets: STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_ANON_KEY,
// SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function encodeForm(data: Record<string, string>) {
  return Object.entries(data)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authorization = request.headers.get('authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const stripeKey = Deno.env.get('STRIPE_SECRET_KEY') ?? '';

  if (!url || !anonKey || !serviceKey) return json({ error: 'supabase_not_configured' }, 500);
  if (!stripeKey) return json({ error: 'payment_provider_not_configured' }, 503);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: 'unauthorized' }, 401);

  let payload: { bookingId?: string };
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!payload.bookingId) return json({ error: 'booking_required' }, 400);

  // RLS guarantees the caller can only read bookings they participate in.
  const { data: booking, error: bookingError } = await userClient
    .from('booking_requests')
    .select('id, church_id, musician_id, status, fee_cents, platform_fee_cents, payment_status')
    .eq('id', payload.bookingId)
    .maybeSingle();

  if (bookingError || !booking) return json({ error: 'booking_not_found' }, 404);
  if (booking.status !== 'approved') return json({ error: 'booking_not_approved' }, 409);
  if (booking.payment_status === 'paid') return json({ error: 'already_paid' }, 409);
  if (!booking.fee_cents) return json({ error: 'no_payment_required' }, 409);

  const { data: church } = await userClient
    .from('churches')
    .select('id, user_id, name')
    .eq('id', booking.church_id)
    .maybeSingle();
  if (!church || church.user_id !== authData.user.id) {
    return json({ error: 'only_the_church_can_pay' }, 403);
  }

  const { data: musician } = await admin
    .from('musicians')
    .select('id, user_id, display_name, stripe_account_id')
    .eq('id', booking.musician_id)
    .maybeSingle();

  if (!musician) return json({ error: 'musician_not_found' }, 404);
  if (!musician.stripe_account_id) {
    return json({
      error: 'musician_payout_not_configured',
      message: 'O músico ainda precisa concluir o cadastro de recebimento.',
    }, 409);
  }

  const { data: existingPayment } = await admin
    .from('payments')
    .select('id, gateway_payment_id, status')
    .eq('booking_id', booking.id)
    .maybeSingle();

  if (existingPayment?.status === 'paid') return json({ error: 'already_paid' }, 409);
  if (existingPayment?.status === 'refunded') return json({ error: 'already_refunded' }, 409);

  const amount = booking.fee_cents + booking.platform_fee_cents;
  const body = encodeForm({
    amount: String(amount),
    currency: 'brl',
    'payment_method_types[0]': 'card',
    'payment_method_types[1]': 'pix',
    description: `Harmony Link · ${musician.display_name} · ${church.name}`,
    transfer_group: `booking_${booking.id}`,
    'metadata[booking_id]': booking.id,
    'metadata[church_id]': church.id,
    'metadata[musician_id]': musician.id,
    'metadata[platform_fee_cents]': String(booking.platform_fee_cents),
  });

  const stripeResponse = await fetch('https://api.stripe.com/v1/payment_intents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // Safe retries if the browser taps "pay" twice.
      'Idempotency-Key': `booking-${booking.id}`,
    },
    body,
  });

  const intent = await stripeResponse.json();
  if (!stripeResponse.ok) {
    return json({ error: 'gateway_error', detail: intent?.error?.message ?? 'unknown' }, 502);
  }

  await admin.from('payments').upsert({
    booking_id: booking.id,
    amount_cents: amount,
    platform_fee_cents: booking.platform_fee_cents,
    musician_net_cents: booking.fee_cents,
    gateway: 'stripe',
    gateway_payment_id: intent.id,
    status: 'pending',
    metadata: { payment_intent: intent.id, transfer_group: `booking_${booking.id}` },
  }, { onConflict: 'booking_id' });

  return json({
    clientSecret: intent.client_secret,
    amountCents: amount,
    platformFeeCents: booking.platform_fee_cents,
  });
});
