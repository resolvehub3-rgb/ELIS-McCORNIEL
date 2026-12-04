import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

async function computeHmacSha256Hex(secret: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const webhookSecret = Deno.env.get('SASUSYNC_WEBHOOK_SECRET') ?? '';
  if (!webhookSecret) {
    return new Response(JSON.stringify({ error: 'Webhook secret not configured' }), { status: 500 });
  }

  const rawBody = await req.text();
  const receivedSig = (req.headers.get('X-Webhook-Signature') ?? '').replace(/^sha256=/i, '').trim();
  const expectedSig = await computeHmacSha256Hex(webhookSecret, rawBody);

  if (!receivedSig || !constantTimeEquals(receivedSig.toLowerCase(), expectedSig.toLowerCase())) {
    return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const eventId = payload.event_id || payload.id || `${payload.task_id || 'evt'}_${payload.status || payload.event}`;
  const eventType = String(payload.event || payload.status || 'unknown').toLowerCase();
  const taskId = payload.task_id || payload.taskId || null;

  const { error: insertErr } = await supabase.from('sms_webhook_events').insert({
    provider_event_id: eventId,
    provider_task_id: taskId,
    event_type: eventType,
    payload,
    signature_verified: true,
  });

  if (insertErr && insertErr.code === '23505') {
    return new Response(JSON.stringify({ status: 'duplicate_ignored' }), { status: 200 });
  }

  if (taskId && ['sent', 'delivered', 'failed', 'expired'].includes(eventType)) {
    await supabase
      .from('sms_outbox')
      .update({
        delivery_status: eventType,
        provider_response: payload,
      })
      .eq('provider_task_id', taskId);
  }

  if (eventType.includes('low_balance') || eventType.includes('balance')) {
    await supabase
      .from('company_settings')
      .update({
        sasusync_low_balance_alert: true,
        sasusync_last_balance_note: `Low balance alert received at ${new Date().toISOString()}`,
      })
      .neq('id', '00000000-0000-0000-0000-000000000000');
  }

  return new Response(JSON.stringify({ status: 'processed' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
