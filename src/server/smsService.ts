import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sanitizeSmsPrivacyMessage } from '../utils/healthcare.js';

export interface SmsDispatchInput {
  event_name: string;
  recipient_type: 'admin' | 'family' | 'professional' | 'applicant' | 'requester';
  recipient_reference?: string | null;
  phone_number: string;
  message_category: string;
  message_content: string;
  idempotency_key: string;
}

export function verifySasuSyncHmacSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  webhookSecret: string
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  const cleanedSig = signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();
  const expectedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex')
    .toLowerCase();

  const a = Buffer.from(cleanedSig, 'utf8');
  const b = Buffer.from(expectedHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function dispatchSasuSyncSms(
  supabaseAdmin: SupabaseClient | null,
  input: SmsDispatchInput
) {
  const safeMessage = sanitizeSmsPrivacyMessage(input.message_content);
  const apiKey = process.env.SASUSYNC_API_KEY?.trim() || '';
  const baseUrl = (process.env.SASUSYNC_BASE_URL?.trim() || 'https://sms.sasusync.com').replace(/\/$/, '');
  const envMode = process.env.SASUSYNC_MODE === 'production' ? 'production' : 'sandbox';
  const envSenderId = process.env.SASUSYNC_SENDER_ID?.trim() || '';

  if (!supabaseAdmin) {
    return {
      status: 'supabase_not_configured' as const,
      message: 'Supabase admin client is not configured yet.',
    };
  }

  // Idempotency guard against duplicate SMS dispatch
  const { data: existing } = await supabaseAdmin
    .from('sms_outbox')
    .select('*')
    .eq('idempotency_key', input.idempotency_key)
    .maybeSingle();

  if (existing) {
    return { status: 'already_recorded' as const, record: existing };
  }

  const { data: settings } = await supabaseAdmin
    .from('company_settings')
    .select('sasusync_sender_id, sasusync_mode')
    .limit(1)
    .maybeSingle();

  const senderId = settings?.sasusync_sender_id || envSenderId;
  const mode = settings?.sasusync_mode === 'production' ? 'production' : envMode;

  if (!apiKey || !senderId) {
    const { data: pendingRecord } = await supabaseAdmin
      .from('sms_outbox')
      .insert({
        event_name: input.event_name,
        recipient_type: input.recipient_type,
        recipient_reference: input.recipient_reference ?? null,
        phone_number: input.phone_number,
        message_category: input.message_category,
        message_content: safeMessage,
        idempotency_key: input.idempotency_key,
        provider_mode: mode,
        delivery_status: 'pending',
        error_details: 'Awaiting SASUSYNC_API_KEY or approved Sender ID configuration.',
      })
      .select()
      .single();

    return {
      status: 'awaiting_credentials' as const,
      record: pendingRecord,
      message: 'SMS logged as pending; configure SASUSYNC_API_KEY and approved Sender ID to send.',
    };
  }

  const endpoint =
    mode === 'production'
      ? `${baseUrl}/api/v1/send`
      : `${baseUrl}/smssandbox/v1/send`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
        'Idempotency-Key': input.idempotency_key,
      },
      body: JSON.stringify({
        sender: senderId,
        recipients: [input.phone_number],
        message: safeMessage,
      }),
    });

    const providerJson = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const taskId =
      (providerJson.task_id as string) ||
      (providerJson.taskId as string) ||
      (providerJson.id as string) ||
      null;

    const { data: savedRecord } = await supabaseAdmin
      .from('sms_outbox')
      .insert({
        event_name: input.event_name,
        recipient_type: input.recipient_type,
        recipient_reference: input.recipient_reference ?? null,
        phone_number: input.phone_number,
        message_category: input.message_category,
        message_content: safeMessage,
        provider_task_id: taskId,
        idempotency_key: input.idempotency_key,
        provider_mode: mode,
        delivery_status: response.ok ? 'queued' : 'failed',
        provider_response: providerJson,
        error_details: response.ok ? null : String(providerJson.message || `HTTP ${response.status}`),
      })
      .select()
      .single();

    return {
      status: response.ok ? ('queued' as const) : ('failed' as const),
      record: savedRecord,
    };
  } catch (err) {
    const { data: failedRecord } = await supabaseAdmin
      .from('sms_outbox')
      .insert({
        event_name: input.event_name,
        recipient_type: input.recipient_type,
        recipient_reference: input.recipient_reference ?? null,
        phone_number: input.phone_number,
        message_category: input.message_category,
        message_content: safeMessage,
        idempotency_key: input.idempotency_key,
        provider_mode: mode,
        delivery_status: 'failed',
        error_details: err instanceof Error ? err.message : 'Network error dispatching SMS',
      })
      .select()
      .single();

    return {
      status: 'failed' as const,
      record: failedRecord,
    };
  }
}

export async function createInAppNotificationsForAdmins(
  supabaseAdmin: SupabaseClient | null,
  params: { event_name: string; category: string; title: string; message: string; deep_link?: string }
) {
  if (!supabaseAdmin) return;
  const { data: admins } = await supabaseAdmin
    .from('profiles')
    .select('id, phone')
    .in('role', ['super_admin', 'admin'])
    .eq('account_status', 'active');

  if (!admins || admins.length === 0) return;

  await supabaseAdmin.from('notifications').insert(
    admins.map((a) => ({
      recipient_profile_id: a.id,
      event_name: params.event_name,
      category: params.category,
      title: params.title,
      message: params.message,
      deep_link: params.deep_link ?? '/admin',
    }))
  );
}
