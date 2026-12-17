import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import {
  createInAppNotificationsForAdmins,
  dispatchSasuSyncSms,
  verifySasuSyncHmacSignature,
} from './src/server/smsService.js';
import {
  ComplianceServiceError,
  lookupHealthcareComplianceUpdates,
} from './src/server/complianceService.js';
import { generateReferenceCode } from './src/utils/healthcare.js';
import {
  buildRobotsTxt,
  buildSeoMetadata,
  buildSitemapXml,
  injectSeoIntoHtml,
  resolveBaseUrl,
} from './src/utils/seo.js';
import type { CompanySettings, ServiceDefinition } from './src/types/database.js';

dotenv.config();

const PORT = 3000;

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  if (!url || !serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function getSupabasePublic(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || '';
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
  if (!url || !anonKey) return null;
  return createClient(url, anonKey);
}

async function authenticateCaller(req: Request, supabaseAdmin: SupabaseClient) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const { data: userRes, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !userRes.user) return null;

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userRes.user.id)
    .maybeSingle();

  if (!profile || profile.account_status !== 'active') return null;
  return { user: userRes.user, profile };
}

async function authenticateCallerFlexible(req: Request) {
  const supabaseAdmin = getSupabaseAdmin();
  if (supabaseAdmin) {
    const caller = await authenticateCaller(req, supabaseAdmin);
    return { caller, supabaseAdmin };
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { caller: null, supabaseAdmin: null };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || '';
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
  if (!url || !anonKey) {
    return { caller: null, supabaseAdmin: null };
  }

  const scopedClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: userRes, error } = await scopedClient.auth.getUser(token);
  if (error || !userRes.user) {
    return { caller: null, supabaseAdmin: null };
  }

  const { data: profile } = await scopedClient
    .from('profiles')
    .select('*')
    .eq('id', userRes.user.id)
    .maybeSingle();

  if (!profile || profile.account_status !== 'active') {
    return { caller: null, supabaseAdmin: null };
  }

  return { caller: { user: userRes.user, profile }, supabaseAdmin: null };
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

async function startServer() {
  const app = express();

  // SasuSync webhook MUST receive exact raw body BEFORE express.json() parses it
  app.post(
    '/api/webhooks/sasusync',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response) => {
      const secret = process.env.SASUSYNC_WEBHOOK_SECRET?.trim() || '';
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ''));
      const sig = req.header('X-Webhook-Signature');

      if (!secret) {
        return res.status(500).json({ error: 'SASUSYNC_WEBHOOK_SECRET is not configured.' });
      }

      if (!verifySasuSyncHmacSignature(rawBody, sig, secret)) {
        return res.status(401).json({ error: 'Invalid webhook signature.' });
      }

      const supabaseAdmin = getSupabaseAdmin();
      if (!supabaseAdmin) {
        return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
      }

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      } catch {
        return res.status(400).json({ error: 'Invalid JSON payload.' });
      }

      const eventType = String(payload.event || payload.status || 'unknown').toLowerCase();
      const taskId = (payload.task_id || payload.taskId || null) as string | null;
      const eventId = String(payload.event_id || payload.id || `${taskId || 'evt'}_${eventType}`);

      const { error: insertErr } = await supabaseAdmin.from('sms_webhook_events').insert({
        provider_event_id: eventId,
        provider_task_id: taskId,
        event_type: eventType,
        payload,
        signature_verified: true,
      });

      if (insertErr && insertErr.code === '23505') {
        return res.status(200).json({ status: 'duplicate_ignored' });
      }

      if (taskId && ['sent', 'delivered', 'failed', 'expired'].includes(eventType)) {
        await supabaseAdmin
          .from('sms_outbox')
          .update({
            delivery_status: eventType,
            provider_response: payload,
          })
          .eq('provider_task_id', taskId);
      }

      if (eventType.includes('low_balance') || eventType.includes('balance')) {
        await supabaseAdmin
          .from('company_settings')
          .update({
            sasusync_low_balance_alert: true,
            sasusync_last_balance_note: `Low balance webhook received at ${new Date().toISOString()}`,
          })
          .neq('id', '00000000-0000-0000-0000-000000000000');
      }

      return res.status(200).json({ status: 'processed' });
    }
  );

  app.use(express.json({ limit: '2mb' }));

  // System integration readiness check (never reveals secret values)
  app.get('/api/system/status', async (_req: Request, res: Response) => {
    const supabasePublicConfigured = Boolean(
      (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL) && process.env.VITE_SUPABASE_ANON_KEY
    );
    const supabaseAdmin = getSupabaseAdmin();
    const sasusyncConfigured = Boolean(
      process.env.SASUSYNC_API_KEY && process.env.SASUSYNC_SENDER_ID
    );
    const sasusyncWebhookConfigured = Boolean(process.env.SASUSYNC_WEBHOOK_SECRET);

    let hasInitialAdmin = false;
    let dbSchemaReady = false;

    if (supabaseAdmin) {
      const { count, error } = await supabaseAdmin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', ['super_admin', 'admin']);

      if (!error) {
        dbSchemaReady = true;
        hasInitialAdmin = (count ?? 0) > 0;
      }
    } else {
      const supabasePublic = getSupabasePublic();
      if (supabasePublic) {
        const { data: rpcStatus, error: rpcErr } = await supabasePublic.rpc(
          'get_initial_setup_status'
        );
        if (!rpcErr && rpcStatus && typeof rpcStatus === 'object') {
          const parsed = rpcStatus as { db_schema_ready?: boolean; has_initial_admin?: boolean };
          dbSchemaReady = Boolean(parsed.db_schema_ready);
          hasInitialAdmin = Boolean(parsed.has_initial_admin);
        }
      }
    }

    res.json({
      supabasePublicConfigured,
      supabaseAdminConfigured: Boolean(supabaseAdmin),
      dbSchemaReady,
      hasInitialAdmin,
      sasusyncConfigured,
      sasusyncWebhookConfigured,
      sasusyncMode: process.env.SASUSYNC_MODE === 'production' ? 'production' : 'sandbox',
      timezone: process.env.APP_TIMEZONE || 'Africa/Accra',
    });
  });

  // One-time Initial Super Administrator Provisioning (locks permanently once any admin exists)
  app.post('/api/admin/bootstrap', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error: 'Supabase server credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured.',
      });
    }

    const { fullName, email, phone, password } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
    };

    if (!fullName?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({
        error: 'Full name, valid email, and password (minimum 8 characters) are required.',
      });
    }

    const { count, error: countErr } = await supabaseAdmin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .in('role', ['super_admin', 'admin']);

    if (countErr) {
      return res.status(500).json({
        error: 'Database schema check failed. Please apply supabase/migrations/*.sql first.',
      });
    }

    if ((count ?? 0) > 0) {
      return res.status(403).json({
        error: 'An administrator account already exists. Initial setup is locked.',
      });
    }

    const { data: userRes, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName.trim(), role: 'super_admin' },
    });

    if (createErr || !userRes.user) {
      return res.status(400).json({ error: createErr?.message || 'Unable to create administrator user.' });
    }

    const { error: profileErr } = await supabaseAdmin.from('profiles').insert({
      id: userRes.user.id,
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || null,
      full_name: fullName.trim(),
      role: 'super_admin',
      account_status: 'active',
    });

    if (profileErr) {
      await supabaseAdmin.auth.admin.deleteUser(userRes.user.id);
      return res.status(500).json({ error: profileErr.message });
    }

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: userRes.user.id,
      actor_role: 'super_admin',
      action: 'initial_super_admin_provisioned',
      entity_type: 'profiles',
      entity_id: userRes.user.id,
      details: { email: email.trim().toLowerCase() },
    });

    return res.status(201).json({ status: 'created', email: email.trim().toLowerCase() });
  });

  // Public Service Request submission with DB persistence + admin notifications + SasuSync SMS
  app.post('/api/public/service-request', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    const supabase = supabaseAdmin || getSupabasePublic();
    if (!supabase) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase database credentials are not yet configured. Please configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      });
    }

    const body = req.body as {
      requester_name?: string;
      requester_phone?: string;
      requester_email?: string;
      patient_name?: string;
      general_service_required?: string;
      patient_location?: string;
      preferred_date?: string;
      preferred_time?: string;
      general_care_requirements?: string;
      additional_notes?: string;
      privacy_consent_accepted?: boolean;
    };

    if (
      !body.requester_name?.trim() ||
      !body.requester_phone?.trim() ||
      !body.patient_name?.trim() ||
      !body.general_service_required?.trim() ||
      !body.patient_location?.trim() ||
      !body.privacy_consent_accepted
    ) {
      return res.status(400).json({
        error: 'Please complete all required fields and accept the privacy notice.',
      });
    }

    const requestReference = generateReferenceCode('EMC-REQ');
    const rowPayload = {
      request_reference: requestReference,
      requester_name: body.requester_name.trim(),
      requester_phone: body.requester_phone.trim(),
      requester_email: body.requester_email?.trim() || null,
      patient_name: body.patient_name.trim(),
      general_service_required: body.general_service_required.trim(),
      patient_location: body.patient_location.trim(),
      preferred_date: body.preferred_date || null,
      preferred_time: body.preferred_time?.trim() || null,
      general_care_requirements: body.general_care_requirements?.trim() || null,
      additional_notes: body.additional_notes?.trim() || null,
      privacy_consent_accepted: true,
      status: 'pending' as const,
    };

    let insertedRecord: Record<string, unknown> | null = null;
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('service_requests')
        .insert(rowPayload)
        .select()
        .single();
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      insertedRecord = data as Record<string, unknown>;
    } else {
      const { error } = await supabase.from('service_requests').insert(rowPayload);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
    }

    if (supabaseAdmin && insertedRecord) {
      const recordId = String(insertedRecord.id || requestReference);
      await createInAppNotificationsForAdmins(supabaseAdmin, {
        event_name: 'new_service_request',
        category: 'Service Requests',
        title: `New Service Request (${requestReference})`,
        message: `${body.requester_name.trim()} requested ${body.general_service_required.trim()} in ${body.patient_location.trim()}.`,
        deep_link: '/admin/requests',
      });

      await dispatchSasuSyncSms(supabaseAdmin, {
        event_name: 'service_request_confirmation',
        recipient_type: 'requester',
        recipient_reference: recordId,
        phone_number: body.requester_phone.trim(),
        message_category: 'service_request',
        message_content: `ELIS-McCORNIEL CONSULT LTD: Your healthcare service request (${requestReference}) has been received. Our team will contact you shortly.`,
        idempotency_key: `req_confirm_${recordId}`,
      });
    }

    return res.status(201).json({ request_reference: requestReference, record: insertedRecord });
  });

  // Public Contact Enquiry submission
  app.post('/api/public/contact', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    const supabase = supabaseAdmin || getSupabasePublic();
    if (!supabase) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase database credentials are not yet configured.',
      });
    }

    const { name, phone, email, subject, message } = req.body as {
      name?: string;
      phone?: string;
      email?: string;
      subject?: string;
      message?: string;
    };

    if (!name?.trim() || !phone?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Name, phone, subject, and message are required.' });
    }

    const rowPayload = {
      name: name.trim(),
      phone: phone.trim(),
      email: email?.trim() || null,
      subject: subject.trim(),
      message: message.trim(),
      status: 'new' as const,
    };

    let insertedRecord: Record<string, unknown> | null = null;
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('contact_enquiries')
        .insert(rowPayload)
        .select()
        .single();
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      insertedRecord = data as Record<string, unknown>;
    } else {
      const { error } = await supabase.from('contact_enquiries').insert(rowPayload);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
    }

    if (supabaseAdmin) {
      await createInAppNotificationsForAdmins(supabaseAdmin, {
        event_name: 'new_contact_enquiry',
        category: 'Enquiries',
        title: `New Contact Enquiry: ${subject.trim()}`,
        message: `${name.trim()} (${phone.trim()}) submitted an enquiry.`,
        deep_link: '/admin/communication',
      });
    }

    return res.status(201).json({ status: 'submitted', record: insertedRecord });
  });

  // Public Recruitment Application submission
  app.post('/api/public/recruitment', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    const supabase = supabaseAdmin || getSupabasePublic();
    if (!supabase) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase database credentials are not yet configured.',
      });
    }

    const body = req.body as {
      applicant_name?: string;
      phone?: string;
      email?: string;
      profession?: string;
      qualifications?: string;
      years_experience?: number | null;
      experience_summary?: string;
      supporting_document_path?: string;
      additional_info?: string;
    };

    if (
      !body.applicant_name?.trim() ||
      !body.phone?.trim() ||
      !body.profession?.trim() ||
      !body.qualifications?.trim() ||
      !body.experience_summary?.trim()
    ) {
      return res.status(400).json({ error: 'All required application fields must be completed.' });
    }

    const appRef = generateReferenceCode('EMC-REC');
    const rowPayload = {
      application_reference: appRef,
      applicant_name: body.applicant_name.trim(),
      phone: body.phone.trim(),
      email: body.email?.trim() || null,
      profession: body.profession,
      qualifications: body.qualifications.trim(),
      years_experience: body.years_experience ?? null,
      experience_summary: body.experience_summary.trim(),
      supporting_document_path: body.supporting_document_path || null,
      additional_info: body.additional_info?.trim() || null,
      status: 'submitted' as const,
    };

    let insertedRecord: Record<string, unknown> | null = null;
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('recruitment_applications')
        .insert(rowPayload)
        .select()
        .single();
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      insertedRecord = data as Record<string, unknown>;
    } else {
      const { error } = await supabase.from('recruitment_applications').insert(rowPayload);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
    }

    if (supabaseAdmin) {
      await createInAppNotificationsForAdmins(supabaseAdmin, {
        event_name: 'new_recruitment_application',
        category: 'Recruitment',
        title: `New Recruitment Application (${appRef})`,
        message: `${body.applicant_name.trim()} applied for ${body.profession}.`,
        deep_link: '/admin/recruitment',
      });
    }

    return res.status(201).json({ application_reference: appRef, record: insertedRecord });
  });

  // Verify Staff Activation Token (GET) and Complete Activation (POST)
  app.get('/api/staff/activation-info', async (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Activation token is required.' });

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials are not configured.' });
    }

    const tokenHash = sha256Hex(token);
    const { data: invite } = await supabaseAdmin
      .from('staff_invitations')
      .select('id, expires_at, used_at, staff_profiles(id, full_name, profession, email, staff_code, activation_status)')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!invite || invite.used_at || new Date(invite.expires_at) < new Date()) {
      return res.status(404).json({ error: 'Activation link is invalid or has expired.' });
    }

    return res.json({ valid: true, staff: invite.staff_profiles, expires_at: invite.expires_at });
  });

  app.post('/api/staff/activate', async (req: Request, res: Response) => {
    const { token, password, email } = req.body as {
      token?: string;
      password?: string;
      email?: string;
    };

    if (!token || !password || password.length < 8) {
      return res.status(400).json({
        error: 'Valid token and password of at least 8 characters are required.',
      });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials are not configured.' });
    }

    const tokenHash = sha256Hex(token);
    const { data: invite } = await supabaseAdmin
      .from('staff_invitations')
      .select('*, staff_profiles(*)')
      .eq('token_hash', tokenHash)
      .is('used_at', null)
      .maybeSingle();

    if (!invite || new Date(invite.expires_at) < new Date()) {
      return res.status(400).json({ error: 'Activation link is invalid or has expired.' });
    }

    const staff = invite.staff_profiles as {
      id: string;
      staff_code: string;
      full_name: string;
      phone: string;
      email: string | null;
      activation_status: string;
    };

    if (!staff || staff.activation_status === 'activated') {
      return res.status(409).json({ error: 'Account is already activated.' });
    }

    const accountEmail =
      email?.trim().toLowerCase() ||
      staff.email ||
      `${staff.staff_code.toLowerCase()}@staff.elismccorniel.local`;

    const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.createUser({
      email: accountEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: staff.full_name, role: 'healthcare_professional' },
    });

    if (authErr || !authData.user) {
      return res.status(400).json({ error: authErr?.message || 'Unable to activate auth account.' });
    }

    await supabaseAdmin.from('profiles').insert({
      id: authData.user.id,
      email: accountEmail,
      phone: staff.phone,
      full_name: staff.full_name,
      role: 'healthcare_professional',
      account_status: 'active',
    });

    await supabaseAdmin
      .from('staff_profiles')
      .update({
        profile_id: authData.user.id,
        email: accountEmail,
        activation_status: 'activated',
        activated_at: new Date().toISOString(),
      })
      .eq('id', staff.id);

    await supabaseAdmin
      .from('staff_invitations')
      .update({ used_at: new Date().toISOString() })
      .eq('id', invite.id);

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: authData.user.id,
      actor_role: 'healthcare_professional',
      action: 'staff_account_activated',
      entity_type: 'staff_profiles',
      entity_id: staff.id,
      details: { staff_code: staff.staff_code },
    });

    return res.json({ status: 'activated', email: accountEmail });
  });

  // Protected Admin Endpoint: Dispatch central SMS notification & staff activation invite on assignment
  app.post('/api/admin/notifications/dispatch', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const {
      event_name,
      recipient_type,
      recipient_reference,
      phone_number,
      message_category,
      message_content,
      idempotency_key,
      in_app_profile_id,
      in_app_title,
      in_app_deep_link,
    } = req.body as {
      event_name: string;
      recipient_type: 'admin' | 'family' | 'professional' | 'applicant' | 'requester';
      recipient_reference?: string;
      phone_number?: string;
      message_category: string;
      message_content: string;
      idempotency_key: string;
      in_app_profile_id?: string;
      in_app_title?: string;
      in_app_deep_link?: string;
    };

    if (in_app_profile_id && in_app_title) {
      await supabaseAdmin.from('notifications').insert({
        recipient_profile_id: in_app_profile_id,
        event_name,
        category: message_category,
        title: in_app_title,
        message: message_content,
        deep_link: in_app_deep_link || null,
      });
    }

    let smsResult = null;
    if (phone_number) {
      smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
        event_name,
        recipient_type,
        recipient_reference: recipient_reference ?? null,
        phone_number,
        message_category,
        message_content,
        idempotency_key,
      });
    }

    return res.json({ status: 'dispatched', sms: smsResult });
  });

  // Protected Admin Endpoint: Issue single-use staff activation token (only when not yet activated)
  app.post('/api/admin/staff/send-activation', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const { staff_profile_id } = req.body as { staff_profile_id?: string };
    if (!staff_profile_id) {
      return res.status(400).json({ error: 'staff_profile_id is required.' });
    }

    const { data: staff } = await supabaseAdmin
      .from('staff_profiles')
      .select('*')
      .eq('id', staff_profile_id)
      .maybeSingle();

    if (!staff) {
      return res.status(404).json({ error: 'Staff profile not found.' });
    }

    if (staff.activation_status === 'activated') {
      return res.status(409).json({
        error: 'Staff account is already activated; no new activation link generated.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const { data: invite, error: invErr } = await supabaseAdmin
      .from('staff_invitations')
      .insert({
        staff_profile_id: staff.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        created_by: caller.profile.id,
      })
      .select()
      .single();

    if (invErr) {
      return res.status(500).json({ error: invErr.message });
    }

    const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const activationLink = `${appUrl}/activate?token=${rawToken}`;

    const smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
      event_name: 'staff_first_assignment_activation',
      recipient_type: 'professional',
      recipient_reference: staff.id,
      phone_number: staff.phone,
      message_category: 'staff_activation',
      message_content: `ELIS-McCORNIEL CONSULT LTD: You have been assigned a care service. Activate your professional portal account here (expires in 72h): ${activationLink}`,
      idempotency_key: `staff_activate_${invite.id}`,
    });

    await supabaseAdmin
      .from('staff_profiles')
      .update({ activation_status: 'invited' })
      .eq('id', staff.id);

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: caller.profile.id,
      actor_role: caller.profile.role,
      action: 'staff_activation_link_issued',
      entity_type: 'staff_profiles',
      entity_id: staff.id,
      details: { invitation_id: invite.id },
    });

    return res.json({
      status: 'invited',
      invitation_id: invite.id,
      expires_at: expiresAt,
      activation_link: activationLink,
      sms: smsResult,
    });
  });

  // Protected Admin Endpoint: Create Family Portal account and link to patient(s)
  app.post('/api/admin/family/provision', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const { fullName, email, phone, password, patientId, relationshipLabel } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      patientId?: string;
      relationshipLabel?: string;
    };

    if (!fullName?.trim() || !email?.trim() || !phone?.trim() || !password || password.length < 8) {
      return res.status(400).json({ error: 'Valid name, email, phone, and 8+ character password are required.' });
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName.trim(), role: 'family_representative' },
    });

    if (authErr || !authData.user) {
      return res.status(400).json({ error: authErr?.message || 'Unable to provision family auth user.' });
    }

    await supabaseAdmin.from('profiles').insert({
      id: authData.user.id,
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      full_name: fullName.trim(),
      role: 'family_representative',
      account_status: 'active',
    });

    const { data: familyAccount, error: famErr } = await supabaseAdmin
      .from('family_accounts')
      .insert({
        profile_id: authData.user.id,
        primary_contact_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        status: 'active',
        created_by: caller.profile.id,
      })
      .select()
      .single();

    if (famErr || !familyAccount) {
      return res.status(500).json({ error: famErr?.message || 'Failed creating family account.' });
    }

    if (patientId) {
      await supabaseAdmin.from('family_patient_relationships').insert({
        family_account_id: familyAccount.id,
        patient_id: patientId,
        relationship_label: relationshipLabel?.trim() || 'Family Representative',
        is_primary_representative: true,
      });
    }

    return res.status(201).json({ family_account: familyAccount });
  });

  // Protected Admin Endpoint: Create additional Admin account (Super Admin only)
  app.post('/api/admin/users/create-admin', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || caller.profile.role !== 'super_admin') {
      return res.status(403).json({ error: 'Super Administrator authorisation required.' });
    }

    const { fullName, email, phone, password, role } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      role?: 'admin' | 'super_admin';
    };

    if (!fullName?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({ error: 'Name, email, and 8+ character password are required.' });
    }

    const targetRole = role === 'super_admin' ? 'super_admin' : 'admin';
    const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName.trim(), role: targetRole },
    });

    if (authErr || !authData.user) {
      return res.status(400).json({ error: authErr?.message || 'Failed creating admin user.' });
    }

    await supabaseAdmin.from('profiles').insert({
      id: authData.user.id,
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || null,
      full_name: fullName.trim(),
      role: targetRole,
      account_status: 'active',
    });

    return res.status(201).json({ status: 'created', id: authData.user.id });
  });

  // Protected Admin Endpoint: Live Healthcare Industry Compliance Lookup via Gemini + Google Search Grounding
  app.post('/api/admin/compliance-lookup', async (req: Request, res: Response) => {
    const { caller, supabaseAdmin } = await authenticateCallerFlexible(req);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const { query, focusArea } = req.body as {
      query?: string;
      focusArea?: string;
    };

    if (typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Please provide a healthcare compliance search query.' });
    }

    try {
      const result = await lookupHealthcareComplianceUpdates({
        query,
        focusArea,
      });

      if (supabaseAdmin) {
        await supabaseAdmin.from('audit_logs').insert({
          actor_profile_id: caller.profile.id,
          actor_role: caller.profile.role,
          action: 'compliance_grounding_lookup',
          entity_type: 'compliance_research',
          details: {
            query: result.query,
            focusArea: result.focusArea,
            sourceCount: result.sources.length,
          },
        });
      }

      return res.json(result);
    } catch (err) {
      if (err instanceof ComplianceServiceError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to retrieve compliance updates.',
      });
    }
  });

  let cachedSeoContext: {
    expiresAt: number;
    companySettings: CompanySettings | null;
    services: ServiceDefinition[];
  } = { expiresAt: 0, companySettings: null, services: [] };

  async function getSeoContextFromSupabase(): Promise<{
    companySettings: CompanySettings | null;
    services: ServiceDefinition[];
  }> {
    const now = Date.now();
    if (now < cachedSeoContext.expiresAt) {
      return {
        companySettings: cachedSeoContext.companySettings,
        services: cachedSeoContext.services,
      };
    }

    const client = getSupabaseAdmin() || getSupabasePublic();
    if (!client) {
      return { companySettings: null, services: [] };
    }

    try {
      const [settingsRes, servicesRes] = await Promise.all([
        client.from('company_settings').select('*').limit(1).maybeSingle(),
        client
          .from('services')
          .select('*')
          .eq('is_published', true)
          .order('display_order', { ascending: true }),
      ]);

      const companySettings = (settingsRes.data as CompanySettings | null) ?? null;
      const services = (servicesRes.data as ServiceDefinition[] | null) ?? [];
      cachedSeoContext = {
        expiresAt: now + 30_000,
        companySettings,
        services,
      };
      return { companySettings, services };
    } catch {
      return { companySettings: null, services: [] };
    }
  }

  function resolveRequestBaseUrl(req: Request): string {
    const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim();
    const forwardedHost = req.header('x-forwarded-host')?.split(',')[0]?.trim();
    return resolveBaseUrl({
      appUrl: process.env.APP_URL,
      protocol: forwardedProto || req.protocol,
      host: forwardedHost || req.get('host'),
    });
  }

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res
      .status(200)
      .set({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      })
      .send(buildRobotsTxt(baseUrl));
  });

  app.get('/sitemap.xml', (_req: Request, res: Response) => {
    const baseUrl = resolveRequestBaseUrl(_req);
    res
      .status(200)
      .set({
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      })
      .send(buildSitemapXml(baseUrl));
  });

  const httpServer = http.createServer(app);

  // Mount Vite middleware in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const seoRoutePatterns = [
    '/',
    '/request-care',
    '/careers',
    '/portal',
    '/portal/login',
    '/activate',
    '/admin',
    '/admin/*',
    '/family',
    '/family/*',
    '/professional',
    '/professional/*',
  ];

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : true,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        let code = result.code.replace(
          'ws.send(JSON.stringify(data));',
          'if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));'
        );
        if (disableHmr) {
          code = code.replace(
            'let wsTransport = createWebSocketModuleRunnerTransport(',
            'let wsTransport = ((_opts) => ({ async connect() {}, async disconnect() {}, send() {} }))('
          );
        }
        res
          .status(200)
          .set({
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .send(code);
      } catch (err) {
        next(err);
      }
    });

    app.get(seoRoutePatterns, async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const { companySettings, services } = await getSeoContextFromSupabase();
        const seoMeta = buildSeoMetadata({
          pathname: req.path,
          baseUrl: resolveRequestBaseUrl(req),
          companySettings,
          services,
        });
        const html = injectSeoIntoHtml(transformed, seoMeta);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { index: false }));
      app.get('*', async (req: Request, res: Response) => {
        const indexPath = path.join(distPath, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        const { companySettings, services } = await getSeoContextFromSupabase();
        const seoMeta = buildSeoMetadata({
          pathname: req.path,
          baseUrl: resolveRequestBaseUrl(req),
          companySettings,
          services,
        });
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(injectSeoIntoHtml(rawHtml, seoMeta));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ELIS-McCORNIEL CONSULT LTD platform listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
