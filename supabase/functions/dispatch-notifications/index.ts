// Harmony Link · transactional e-mail + Web Push dispatcher
// Deploy with: supabase functions deploy dispatch-notifications --no-verify-jwt
// Required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY,
// RESEND_FROM, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  const authorization = request.headers.get('authorization') ?? '';
  const providedSecret = request.headers.get('x-cron-secret') ?? '';

  if (
    (!cronSecret || providedSecret !== cronSecret) &&
    (!serviceKey || authorization !== `Bearer ${serviceKey}`)
  ) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    serviceKey,
    { auth: { persistSession: false } },
  );

  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:privacidade@harmonylink.app';
  const pushConfigured = Boolean(vapidPublic && vapidPrivate);
  if (pushConfigured) {
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  }

  const resendKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const from = Deno.env.get('RESEND_FROM') ?? 'Harmony Link <oi@harmonylink.app>';
  const appUrl = Deno.env.get('APP_PUBLIC_URL') ?? 'https://harmonylink.app';

  const { data: pending, error } = await supabase
    .from('notifications')
    .select('id, user_id, title, body, href, email_sent_at, push_sent_at, delivery_attempts')
    .or('email_sent_at.is.null,push_sent_at.is.null')
    .lt('delivery_attempts', 6)
    .order('created_at', { ascending: true })
    .limit(40);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  let emails = 0;
  let pushes = 0;

  for (const notification of pending ?? []) {
    const attempts = (notification.delivery_attempts ?? 0) + 1;
    let emailSent = Boolean(notification.email_sent_at);
    let pushSent = Boolean(notification.push_sent_at);
    let deliveryError: string | null = null;

    if (!emailSent && resendKey) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('email, full_name')
        .eq('id', notification.user_id)
        .maybeSingle();

      if (profile?.email) {
        const html = `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172433">
            <div style="background:#1e3a5f;color:#f7f3ea;padding:26px 28px;border-radius:12px 12px 0 0">
              <div style="font-size:12px;letter-spacing:2px;color:#d4a574;text-transform:uppercase">Harmony Link</div>
              <h1 style="font-family:Georgia,serif;font-weight:400;font-size:26px;margin:8px 0 0">${escapeHtml(notification.title)}</h1>
            </div>
            <div style="border:1px solid #e7e2d8;border-top:0;padding:24px 28px;border-radius:0 0 12px 12px">
              <p style="line-height:1.7;font-size:14px;color:#3f4e5e">${escapeHtml(notification.body)}</p>
              ${notification.href ? `<p style="margin-top:22px"><a href="${escapeHtml(appUrl)}/#${escapeHtml(notification.href)}" style="background:#1e3a5f;color:#fff;text-decoration:none;padding:12px 18px;border-radius:999px;font-size:13px">Abrir no Harmony Link</a></p>` : ''}
              <p style="margin-top:26px;font-size:11px;color:#98a2ad;line-height:1.6">Você recebeu este e-mail porque ele faz parte das comunicações essenciais da sua conta. Gerencie preferências em Privacidade e dados.</p>
            </div>
          </div>`;
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [profile.email],
            subject: notification.title,
            html,
          }),
        });
        if (response.ok) {
          emailSent = true;
          emails += 1;
        } else {
          deliveryError = `email:${response.status}`;
        }
      } else {
        emailSent = true;
      }
    }

    if (!pushSent) {
      if (!pushConfigured) {
        pushSent = true;
      } else {
        const { data: subscriptions } = await supabase
          .from('push_subscriptions')
          .select('id, endpoint, p256dh, auth')
          .eq('user_id', notification.user_id);

        if (!subscriptions || subscriptions.length === 0) {
          pushSent = true;
        } else {
          let anySuccess = false;
          for (const subscription of subscriptions) {
            try {
              await webpush.sendNotification(
                {
                  endpoint: subscription.endpoint,
                  keys: { p256dh: subscription.p256dh, auth: subscription.auth },
                },
                JSON.stringify({
                  title: notification.title,
                  body: notification.body,
                  url: notification.href ? `/#${notification.href}` : '/',
                }),
              );
              anySuccess = true;
            } catch (pushError) {
              const status = (pushError as { statusCode?: number }).statusCode;
              if (status === 404 || status === 410) {
                await supabase.from('push_subscriptions').delete().eq('id', subscription.id);
              } else {
                deliveryError = `push:${status ?? 'unknown'}`;
              }
            }
          }
          if (anySuccess) {
            pushSent = true;
            pushes += 1;
          }
        }
      }
    }

    await supabase
      .from('notifications')
      .update({
        email_sent_at: emailSent ? new Date().toISOString() : null,
        push_sent_at: pushSent ? new Date().toISOString() : null,
        delivery_attempts: attempts,
        delivery_error: deliveryError,
      })
      .eq('id', notification.id);
  }

  return new Response(JSON.stringify({ processed: pending?.length ?? 0, emails, pushes }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
