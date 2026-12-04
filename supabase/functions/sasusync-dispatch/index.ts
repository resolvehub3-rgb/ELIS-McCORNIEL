import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DispatchRequest {
  event_name: string;
  recipient_type: 'admin' | 'family' | 'professional' | 'applicant' | 'requester';
  recipient_reference?: string | null;
  phone_number: string;
  message_category: string;
  message_content: string;
  idempotency_key: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const sasusyncApiKey = Deno.env.get('SASUSYNC_API_KEY') ?? '';
    const sasusyncBaseUrl = (Deno.env.get('SASUSYNC_BASE_URL') ?? 'https://sms.sasusync.com').replace(/\/$/, '');
    const sasusyncMode = Deno.env.get('SASUSYNC_MODE') === 'production' ? 'production' : 'sandbox';
    const configuredSenderId = Deno.env.get('SASUSYNC_SENDER_ID') ?? '';

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const body = (await req.json()) as DispatchRequest;

    if (!body.phone_number || !body.message_content || !body.idempotency_key) {
      return new Response(
        JSON.stringify({ error: 'phone_number, message_content, and idempotency_key are required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check idempotency in sms_outbox first
    const { data: existing } = await supabase
      .from('sms_outbox')
      .select('*')
      .eq('idempotency_key', body.idempotency_key)
      .maybeSingle();

    if (existing) {
      return new Response(JSON.stringify({ status: 'already_recorded', record: existing }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: settings } = await supabase
      .from('company_settings')
      .select('sasusync_sender_id, sasusync_mode')
      .limit(1)
      .maybeSingle();

    const senderId = settings?.sasusync_sender_id || configuredSenderId;
    const mode = settings?.sasusync_mode || sasusyncMode;

    if (!sasusyncApiKey || !senderId) {
      const { data: pendingRecord } = await supabase
        .from('sms_outbox')
        .insert({
          event_name: body.event_name,
          recipient_type: body.recipient_type,
          recipient_reference: body.recipient_reference ?? null,
          phone_number: body.phone_number,
          message_category: body.message_category,
          message_content: body.message_content,
          idempotency_key: body.idempotency_key,
          provider_mode: mode,
          delivery_status: 'pending',
          error_details: 'Awaiting SASUSYNC_API_KEY or approved Sender ID configuration.',
        })
        .select()
        .single();

      return new Response(
        JSON.stringify({ status: 'awaiting_credentials', record: pendingRecord }),
        { status: 202, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const endpoint =
      mode === 'production'
        ? `${sasusyncBaseUrl}/api/v1/send`
        : `${sasusyncBaseUrl}/smssandbox/v1/send`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': sasusyncApiKey,
        'Idempotency-Key': body.idempotency_key,
      },
      body: JSON.stringify({
        sender: senderId,
        recipients: [body.phone_number],
        message: body.message_content,
      }),
    });

    const providerJson = await response.json().catch(() => ({}));
    const taskId = providerJson?.task_id || providerJson?.taskId || providerJson?.id || null;

    const { data: savedRecord } = await supabase
      .from('sms_outbox')
      .insert({
        event_name: body.event_name,
        recipient_type: body.recipient_type,
        recipient_reference: body.recipient_reference ?? null,
        phone_number: body.phone_number,
        message_category: body.message_category,
        message_content: body.message_content,
        provider_task_id: taskId,
        idempotency_key: body.idempotency_key,
        provider_mode: mode,
        delivery_status: response.ok ? 'queued' : 'failed',
        provider_response: providerJson,
        error_details: response.ok ? null : providerJson?.message || `HTTP ${response.status}`,
      })
      .select()
      .single();

    return new Response(JSON.stringify({ status: response.ok ? 'queued' : 'failed', record: savedRecord }), {
      status: response.ok ? 200 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
