import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type Express, type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  createInAppNotificationsForAdmins,
  dispatchSasuSyncSms,
  verifySasuSyncHmacSignature,
} from './smsService.js';
import {
  ComplianceServiceError,
  lookupHealthcareComplianceUpdates,
} from './complianceService.js';
import { generateReferenceCode } from '../utils/healthcare.js';
import {
  FINGER_OPTIONS,
  RECRUITMENT_DOC_SPECS,
  buildApprovalSmsMessage,
  getMissingRecruitmentDocs,
  isSafePngDataUrl,
  isSafeRecruitmentStoragePath,
  parseRecruitmentDocuments,
  serializeRecruitmentDocuments,
  type RecruitmentVerificationMeta,
} from '../utils/recruitmentDocs.js';
import {
  areAllNurseDocsAcknowledged,
  buildAdminNurseSubmittedSmsMessage,
  buildNurseApprovedNoPortalSmsMessage,
  formatProfessionLabel,
  isRegisteredNurseProfession,
  type NurseComplianceMeta,
} from '../utils/nurseOnboardingDocs.js';
import {
  COLLABORATING_MOU_HEADER,
  buildAdminCollaboratingMouSmsMessage,
  isCollaboratingProfessionalRole,
  validateCollaboratingMouFields,
  type CollaboratingMouRecord,
} from '../utils/collaboratingMou.js';
import {
  CANONICAL_SITE_URL,
  buildAiCatalogJson,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  resolveBaseUrl,
} from '../utils/seo.js';
import {
  buildFamilyPortalActivationSmsMessage,
  embedTermsInNotesFallback,
  extractServiceRequestTerms,
  formatTermsInlineSummary,
  serviceRequiresTermsAndConditions,
  validateServiceRequestTerms,
  type ServiceRequestTermsRecord,
} from '../utils/serviceRequestTerms.js';
import {
  buildAgreementWhatsAppMessage,
  buildInitialAgreementDataFromRequest,
  validateClientAgreementComplete,
  type ClientAgreementFormData,
} from '../utils/clientAgreement.js';
import {
  buildWhatsAppDeepLink,
  resolveCompanyWhatsAppNumber,
} from '../utils/complianceAndWhatsapp.js';
import type { CompanySettings, ServiceDefinition } from '../types/database.js';

dotenv.config();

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

export function resolveRequestBaseUrl(req: Request): string {
  const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim();
  const forwardedHost = req.header('x-forwarded-host')?.split(',')[0]?.trim();
  const rawAppUrl = process.env.APP_URL?.trim();
  const isVercel = Boolean(process.env.VERCEL);
  const effectiveAppUrl =
    isVercel && rawAppUrl && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawAppUrl)
      ? undefined
      : rawAppUrl;

  const vercelFallbackHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim();

  const host = forwardedHost || req.get('host') || vercelFallbackHost;
  const isLocalOrPreviewHost =
    !host ||
    /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ||
    /\.run\.app$/i.test(host);
  const isLocalOrPreviewAppUrl =
    !rawAppUrl ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawAppUrl) ||
    /^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(rawAppUrl);

  if (!isVercel && isLocalOrPreviewAppUrl && isLocalOrPreviewHost) {
    return CANONICAL_SITE_URL;
  }

  return resolveBaseUrl({
    appUrl: effectiveAppUrl,
    protocol: forwardedProto || req.protocol || (isVercel ? 'https' : 'http'),
    host,
  });
}

let cachedSeoContext: {
  expiresAt: number;
  companySettings: CompanySettings | null;
  services: ServiceDefinition[];
} = { expiresAt: 0, companySettings: null, services: [] };

export async function getSeoContextFromSupabase(): Promise<{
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

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // SasuSync webhook MUST receive exact raw body BEFORE express.json() parses it
  app.post(
    '/api/webhooks/sasusync',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response) => {
      const secret = process.env.SASUSYNC_WEBHOOK_SECRET?.trim() || '';
      const rawReq = req as Request & { rawBody?: Buffer | string };
      let rawBody: Buffer;
      if (Buffer.isBuffer(req.body)) {
        rawBody = req.body;
      } else if (Buffer.isBuffer(rawReq.rawBody)) {
        rawBody = rawReq.rawBody;
      } else if (typeof rawReq.rawBody === 'string') {
        rawBody = Buffer.from(rawReq.rawBody, 'utf8');
      } else if (typeof req.body === 'string') {
        rawBody = Buffer.from(req.body, 'utf8');
      } else if (req.body && typeof req.body === 'object') {
        rawBody = Buffer.from(JSON.stringify(req.body), 'utf8');
      } else {
        rawBody = Buffer.from('');
      }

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

    try {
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
    } catch {
      // Keep safe defaults so the portal login form remains accessible during transient DB errors.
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
      terms_and_conditions?: unknown;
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

    const requiresTerms = serviceRequiresTermsAndConditions(body.general_service_required);
    let validatedTerms: ServiceRequestTermsRecord | null = null;
    if (requiresTerms) {
      const termsValidation = validateServiceRequestTerms(body.terms_and_conditions);
      if (!termsValidation.ok) {
        return res.status(400).json({
          error: termsValidation.error,
        });
      }
      validatedTerms = termsValidation.record;
    }
    const termsSummary = validatedTerms ? formatTermsInlineSummary(validatedTerms) : '';

    const requestReference = generateReferenceCode('EMC-REQ');
    const cleanUserNotes = body.additional_notes?.trim() || null;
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
      additional_notes: cleanUserNotes,
      terms_and_conditions: validatedTerms,
      privacy_consent_accepted: true,
      status: 'pending' as const,
    };

    const isMissingTermsColumnError = (err: { code?: string; message?: string } | null | undefined) => {
      if (!err) return false;
      return (
        err.code === '42703' ||
        err.code === 'PGRST204' ||
        (typeof err.message === 'string' && err.message.includes('terms_and_conditions'))
      );
    };

    const fallbackPayload = {
      request_reference: rowPayload.request_reference,
      requester_name: rowPayload.requester_name,
      requester_phone: rowPayload.requester_phone,
      requester_email: rowPayload.requester_email,
      patient_name: rowPayload.patient_name,
      general_service_required: rowPayload.general_service_required,
      patient_location: rowPayload.patient_location,
      preferred_date: rowPayload.preferred_date,
      preferred_time: rowPayload.preferred_time,
      general_care_requirements: rowPayload.general_care_requirements,
      additional_notes: validatedTerms
        ? embedTermsInNotesFallback(cleanUserNotes, validatedTerms)
        : cleanUserNotes,
      privacy_consent_accepted: true,
      status: 'pending' as const,
    };

    let insertedRecord: Record<string, unknown> | null = null;
    if (supabaseAdmin) {
      let { data, error } = await supabaseAdmin
        .from('service_requests')
        .insert(rowPayload)
        .select()
        .single();
      if (error && isMissingTermsColumnError(error)) {
        const retry = await supabaseAdmin
          .from('service_requests')
          .insert(fallbackPayload)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      insertedRecord = data as Record<string, unknown>;
    } else {
      let { error } = await supabase.from('service_requests').insert(rowPayload);
      if (error && isMissingTermsColumnError(error)) {
        const retry = await supabase.from('service_requests').insert(fallbackPayload);
        error = retry.error;
      }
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
        message: `${body.requester_name.trim()} requested ${body.general_service_required.trim()} in ${body.patient_location.trim()}.${termsSummary ? ` Terms: ${termsSummary}.` : ''}`,
        deep_link: '/admin/requests',
      });

      const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
      await dispatchSasuSyncSms(supabaseAdmin, {
        event_name: 'service_request_confirmation',
        recipient_type: 'requester',
        recipient_reference: recordId,
        phone_number: body.requester_phone.trim(),
        message_category: 'service_request',
        message_content: `ELIS-McCORNIEL CONSULT LTD: Your healthcare service request (${requestReference}) has been received. Our team will contact you shortly.\nView details: ${appUrl}/request-care`,
        idempotency_key: `req_confirm_${recordId}`,
      });
    }

    return res.status(201).json({
      request_reference: requestReference,
      terms_and_conditions: validatedTerms,
      record: insertedRecord,
    });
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
      supporting_document_path?: string | null;
      documents?: {
        cv?: string | null;
        licence?: string | null;
        passport?: string | null;
      };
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

    let cvVal: string | null = null;
    let licenceVal: string | null = null;
    let passportVal: string | null = null;

    if (body.documents && typeof body.documents === 'object') {
      const { cv, licence, passport } = body.documents;
      cvVal = typeof cv === 'string' && cv.trim() ? cv.trim() : null;
      licenceVal = typeof licence === 'string' && licence.trim() ? licence.trim() : null;
      passportVal = typeof passport === 'string' && passport.trim() ? passport.trim() : null;
    } else if (body.supporting_document_path) {
      const parsedDocs = parseRecruitmentDocuments(body.supporting_document_path);
      cvVal = parsedDocs.cv || null;
      licenceVal = parsedDocs.licence || null;
      passportVal = parsedDocs.passport || null;
    }

    if (
      (cvVal !== null && !isSafeRecruitmentStoragePath(cvVal)) ||
      (licenceVal !== null && !isSafeRecruitmentStoragePath(licenceVal)) ||
      (passportVal !== null && !isSafeRecruitmentStoragePath(passportVal))
    ) {
      return res.status(400).json({ error: 'Invalid supporting document path.' });
    }

    const missingSlots = getMissingRecruitmentDocs({
      cv: cvVal,
      licence: licenceVal,
      passport: passportVal,
    });
    if (missingSlots.length > 0) {
      const missingLabels = missingSlots.map((slot) => RECRUITMENT_DOC_SPECS[slot].shortTitle);
      return res.status(400).json({
        code: 'MISSING_REQUIRED_DOCUMENTS',
        missing_documents: missingSlots,
        error: `All 3 supporting documents are required. Missing: ${missingLabels.join(', ')}.`,
      });
    }

    const isNurse = isRegisteredNurseProfession(body.profession);
    const nursePacketToken = crypto.randomBytes(24).toString('hex');
    const initialNursePacket: NurseComplianceMeta = {
      status: 'awaiting_signoff',
      packet_type: isNurse ? 'nursing_packet' : 'collaborating_mou',
      token_hash: sha256Hex(nursePacketToken),
      token_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      acknowledged_docs: {
        code_of_conduct: false,
        mou_undertaking: false,
        individual_care_plan: false,
        collaborating_mou: false,
      },
    };

    const safeDocumentPath = serializeRecruitmentDocuments({
      cv: cvVal,
      licence: licenceVal,
      passport: passportVal,
      nurse_packet: initialNursePacket,
    });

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
      supporting_document_path: safeDocumentPath,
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
      const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
      const recId = String(insertedRecord?.id || appRef);
      try {
        await createInAppNotificationsForAdmins(supabaseAdmin, {
          event_name: 'new_recruitment_application',
          category: 'Recruitment',
          title: `New Recruitment Application (${appRef})`,
          message: isNurse
            ? `${body.applicant_name.trim()} applied as a Registered Nurse and is now reviewing/signing the Codes of Conduct, MOU & Registered Nurse Care Plan.`
            : `${body.applicant_name.trim()} applied as a ${formatProfessionLabel(body.profession)} and is now completing the Collaborating Healthcare Professionals MoU.`,
          deep_link: '/admin/recruitment',
        });
      } catch {
        // Application is already persisted; do not fail applicant submission if admin alert fails.
      }

      try {
        await dispatchSasuSyncSms(supabaseAdmin, {
          event_name: 'recruitment_application_received',
          recipient_type: 'applicant',
          recipient_reference: recId,
          phone_number: body.phone.trim(),
          message_category: 'recruitment',
          message_content: `ELIS-McCORNIEL CONSULT LTD: Your ${formatProfessionLabel(body.profession)} recruitment application (${appRef}) has been received. Complete your required onboarding documents and check updates here:\n${appUrl}/careers`,
          idempotency_key: `rec_confirm_${recId}`,
        });
      } catch {
        // Do not block application submission if SMS provider is temporarily unavailable.
      }
    }

    return res.status(201).json({
      application_reference: appRef,
      profession: body.profession,
      nurse_packet_token: nursePacketToken,
      record: insertedRecord,
    });
  });

  // Public Token-Gated Endpoint: Submit thumbprint-signed Nursing Department compliance packet
  app.post('/api/public/recruitment/nurse-packet', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error: 'Supabase service-role credentials are not configured.',
      });
    }

    const body = req.body as {
      application_reference?: string;
      nurse_packet_token?: string;
      acknowledged_docs?: {
        code_of_conduct?: boolean;
        mou_undertaking?: boolean;
        individual_care_plan?: boolean;
      };
      full_name_confirmed?: string;
      nmc_pin?: string | null;
      ghana_card_number?: string | null;
      finger_label?: string;
      fingerprint_data_url?: string;
      thumbprint_metrics?: NurseComplianceMeta['thumbprint_metrics'];
    };

    const appRef = typeof body.application_reference === 'string' ? body.application_reference.trim() : '';
    const rawToken = typeof body.nurse_packet_token === 'string' ? body.nurse_packet_token.trim() : '';
    if (!appRef || !rawToken || rawToken.length < 24) {
      return res.status(400).json({ error: 'Valid application reference and sign-off token are required.' });
    }

    const fullNameConfirmed =
      typeof body.full_name_confirmed === 'string' ? body.full_name_confirmed.trim() : '';
    if (fullNameConfirmed.length < 2) {
      return res.status(400).json({ error: 'Please confirm your full name before submitting.' });
    }

    const fingerLabel = typeof body.finger_label === 'string' ? body.finger_label.trim() : '';
    if (!(FINGER_OPTIONS as readonly string[]).includes(fingerLabel)) {
      return res.status(400).json({ error: 'Please select a valid finger or thumb for sign-off.' });
    }

    if (!isSafePngDataUrl(body.fingerprint_data_url)) {
      return res.status(400).json({ error: 'Please complete thumbprint capture before submitting.' });
    }

    const { data: appRow, error: fetchErr } = await supabaseAdmin
      .from('recruitment_applications')
      .select('*')
      .eq('application_reference', appRef)
      .maybeSingle();

    if (fetchErr || !appRow) {
      return res.status(404).json({ error: 'Recruitment application not found.' });
    }

    const isNurse = isRegisteredNurseProfession(String(appRow.profession || ''));
    if (!areAllNurseDocsAcknowledged(body.acknowledged_docs, isNurse)) {
      return res.status(400).json({
        error: isNurse
          ? 'You must read and accept the Staff Codes of Conduct, MOU & Professional Undertaking, and Registered Nurse Care Plan before signing.'
          : 'You must read and accept both the Staff Codes of Conduct and MOU & Professional Undertaking before signing.',
      });
    }

    const parsedDocs = parseRecruitmentDocuments(appRow.supporting_document_path as string | null);
    const existingPacket = parsedDocs.nurse_packet;
    if (!existingPacket?.token_hash) {
      return res.status(403).json({ error: 'Invalid or missing sign-off session token.' });
    }

    const candidateHash = sha256Hex(rawToken);
    if (!safeHexEqual(existingPacket.token_hash, candidateHash)) {
      return res.status(403).json({ error: 'Sign-off token does not match this application.' });
    }

    if (
      existingPacket.token_expires_at &&
      new Date(existingPacket.token_expires_at).getTime() < Date.now()
    ) {
      return res.status(410).json({ error: 'This sign-off session has expired. Please contact management.' });
    }

    const signedAt = new Date().toISOString();
    const packetRef = generateReferenceCode('EMC-NUR');
    const fingerprintDigest = sha256Hex(
      JSON.stringify({
        application_reference: appRef,
        packet_reference: packetRef,
        full_name_confirmed: fullNameConfirmed,
        acknowledged_docs: {
          code_of_conduct: true,
          mou_undertaking: true,
          individual_care_plan: isNurse,
        },
        nmc_pin: body.nmc_pin?.trim() || null,
        ghana_card_number: body.ghana_card_number?.trim() || null,
        finger_label: fingerLabel,
        signed_at: signedAt,
        fingerprint_data_url: body.fingerprint_data_url,
      })
    );

    const signedPacket: NurseComplianceMeta = {
      status: 'signed',
      packet_reference: packetRef,
      acknowledged_docs: {
        code_of_conduct: true,
        mou_undertaking: true,
        individual_care_plan: isNurse,
      },
      full_name_confirmed: fullNameConfirmed.slice(0, 160),
      nmc_pin: body.nmc_pin?.trim().slice(0, 80) || null,
      ghana_card_number: body.ghana_card_number?.trim().slice(0, 60) || null,
      finger_label: fingerLabel,
      fingerprint_digest: fingerprintDigest,
      fingerprint_data_url: body.fingerprint_data_url,
      thumbprint_metrics: body.thumbprint_metrics || null,
      signed_at: signedAt,
    };

    // Notify Admin / Owner via SMS so they can review and confirm the nurse
    const [{ data: settings }, { data: adminProfiles }] = await Promise.all([
      supabaseAdmin.from('company_settings').select('phone_primary, phone_secondary').limit(1).maybeSingle(),
      supabaseAdmin
        .from('profiles')
        .select('id, phone, role')
        .in('role', ['super_admin', 'admin'])
        .eq('account_status', 'active'),
    ]);

    const adminPhones = new Set<string>();
    if (settings?.phone_primary?.trim()) adminPhones.add(settings.phone_primary.trim());
    if (settings?.phone_secondary?.trim()) adminPhones.add(settings.phone_secondary.trim());
    for (const adm of adminProfiles || []) {
      if (adm.phone?.trim()) adminPhones.add(adm.phone.trim());
    }

    let adminSmsSent = false;
    const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
    const adminSmsMessage = buildAdminNurseSubmittedSmsMessage({
      applicantName: String(appRow.applicant_name || fullNameConfirmed),
      applicationReference: appRef,
      phone: String(appRow.phone),
      packetReference: packetRef,
      profession: String(appRow.profession || ''),
      adminLink: `${appUrl}/admin`,
    });

    for (const phone of adminPhones) {
      const smsRes = await dispatchSasuSyncSms(supabaseAdmin, {
        event_name: 'nurse_recruitment_packet_submitted',
        recipient_type: 'admin',
        recipient_reference: String(appRow.id),
        phone_number: phone,
        message_category: 'recruitment',
        message_content: adminSmsMessage,
        idempotency_key: `nurse_packet_admin_${appRow.id}_${phone.replace(/\D/g, '')}`,
      });
      if (smsRes.status === 'queued') {
        adminSmsSent = true;
      }
    }

    if (adminSmsSent) {
      signedPacket.admin_sms_sent_at = new Date().toISOString();
    }

    const updatedSupportingDoc = serializeRecruitmentDocuments({
      cv: parsedDocs.cv,
      licence: parsedDocs.licence,
      passport: parsedDocs.passport,
      legacy: parsedDocs.legacy,
      verification: parsedDocs.verification,
      nurse_packet: signedPacket,
    });

    const { error: updateErr } = await supabaseAdmin
      .from('recruitment_applications')
      .update({
        supporting_document_path: updatedSupportingDoc,
      })
      .eq('id', appRow.id);

    if (updateErr) {
      return res.status(500).json({ error: updateErr.message });
    }

    await createInAppNotificationsForAdmins(supabaseAdmin, {
      event_name: 'nurse_packet_signed',
      category: 'Recruitment',
      title: isNurse
        ? `Nurse Signed Compliance Packet (${appRef})`
        : `${formatProfessionLabel(String(appRow.profession || ''))} Signed Compliance Packet (${appRef})`,
      message: isNurse
        ? `${fullNameConfirmed} read and thumbprint-signed the Staff Codes of Conduct, MOU & Registered Nurse Care Plan (${packetRef}). Open Admin Recruitment to review and approve.`
        : `${fullNameConfirmed} read and thumbprint-signed the Staff Codes of Conduct & MOU (${packetRef}). Open Admin Recruitment to review and approve.`,
      deep_link: '/admin/recruitment',
    });

    return res.status(200).json({
      status: 'signed',
      packet_reference: packetRef,
      signed_at: signedAt,
      fingerprint_digest: fingerprintDigest,
      admin_sms_sent: adminSmsSent,
      packet: signedPacket,
    });
  });

  // Public Token-Gated Endpoint: Submit thumbprint-signed Collaborating Healthcare Professionals MoU
  app.post('/api/public/recruitment/collaborating-mou', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error: 'Supabase service-role credentials are not configured.',
      });
    }

    const body = req.body as {
      application_reference?: string;
      nurse_packet_token?: string;
      effective_date?: unknown;
      professional_full_name?: unknown;
      professional_category?: unknown;
      professional_registration_number?: unknown;
      professional_registration_body?: unknown;
      professional_signature_date?: unknown;
      witness_full_name?: unknown;
      witness_address_contact?: unknown;
      witness_signature_name?: unknown;
      witness_date?: unknown;
      declaration_accepted?: unknown;
      finger_label?: string;
      fingerprint_data_url?: string;
      thumbprint_metrics?: NurseComplianceMeta['thumbprint_metrics'];
    };

    const appRef = typeof body.application_reference === 'string' ? body.application_reference.trim() : '';
    const rawToken = typeof body.nurse_packet_token === 'string' ? body.nurse_packet_token.trim() : '';
    if (!appRef || !rawToken || rawToken.length < 24) {
      return res.status(400).json({ error: 'Valid application reference and sign-off token are required.' });
    }

    const fieldCheck = validateCollaboratingMouFields(body);
    if (!fieldCheck.ok) {
      return res.status(400).json({ error: fieldCheck.error });
    }

    const fingerLabel = typeof body.finger_label === 'string' ? body.finger_label.trim() : '';
    if (!(FINGER_OPTIONS as readonly string[]).includes(fingerLabel)) {
      return res.status(400).json({ error: 'Please select a valid finger or thumb for sign-off.' });
    }

    if (!isSafePngDataUrl(body.fingerprint_data_url)) {
      return res.status(400).json({ error: 'Please complete thumbprint capture before submitting.' });
    }

    const { data: appRow, error: fetchErr } = await supabaseAdmin
      .from('recruitment_applications')
      .select('*')
      .eq('application_reference', appRef)
      .maybeSingle();

    if (fetchErr || !appRow) {
      return res.status(404).json({ error: 'Recruitment application not found.' });
    }

    if (!isCollaboratingProfessionalRole(String(appRow.profession || ''))) {
      return res.status(400).json({
        error: 'The Collaborating Healthcare Professionals MoU applies only to Medical Doctors, Physiotherapists, Clinical Dieticians, and other non-nursing roles.',
      });
    }

    const parsedDocs = parseRecruitmentDocuments(appRow.supporting_document_path as string | null);
    const existingPacket = parsedDocs.nurse_packet;
    if (!existingPacket?.token_hash) {
      return res.status(403).json({ error: 'Invalid or missing sign-off session token.' });
    }

    const candidateHash = sha256Hex(rawToken);
    if (!safeHexEqual(existingPacket.token_hash, candidateHash)) {
      return res.status(403).json({ error: 'Sign-off token does not match this application.' });
    }

    if (
      existingPacket.token_expires_at &&
      new Date(existingPacket.token_expires_at).getTime() < Date.now()
    ) {
      return res.status(410).json({ error: 'This sign-off session has expired. Please contact management.' });
    }

    const { data: settings } = await supabaseAdmin
      .from('company_settings')
      .select('phone_primary, phone_secondary, manager_name')
      .limit(1)
      .maybeSingle();

    const signedAt = new Date().toISOString();
    const packetRef = generateReferenceCode('EMC-MOU');
    const managerName =
      (settings?.manager_name && String(settings.manager_name).trim()) ||
      COLLABORATING_MOU_HEADER.companySignatoryName;

    const fingerprintDigest = sha256Hex(
      JSON.stringify({
        application_reference: appRef,
        packet_reference: packetRef,
        ...fieldCheck.data,
        finger_label: fingerLabel,
        signed_at: signedAt,
        fingerprint_data_url: body.fingerprint_data_url,
      })
    );

    const mouRecord: CollaboratingMouRecord = {
      ...fieldCheck.data,
      company_signatory_name: managerName,
      company_signatory_position: COLLABORATING_MOU_HEADER.companySignatoryPosition,
      company_signature_date: fieldCheck.data.effective_date,
      finger_label: fingerLabel,
      fingerprint_digest: fingerprintDigest,
      fingerprint_data_url: body.fingerprint_data_url!,
      thumbprint_metrics: body.thumbprint_metrics || null,
      signed_at: signedAt,
    };

    const signedPacket: NurseComplianceMeta = {
      status: 'signed',
      packet_type: 'collaborating_mou',
      packet_reference: packetRef,
      acknowledged_docs: {
        collaborating_mou: true,
      },
      collaborating_mou: mouRecord,
      full_name_confirmed: fieldCheck.data.professional_full_name,
      nmc_pin: fieldCheck.data.professional_registration_number,
      finger_label: fingerLabel,
      fingerprint_digest: fingerprintDigest,
      fingerprint_data_url: body.fingerprint_data_url,
      thumbprint_metrics: body.thumbprint_metrics || null,
      signed_at: signedAt,
    };

    const { data: adminProfiles } = await supabaseAdmin
      .from('profiles')
      .select('id, phone, role')
      .in('role', ['super_admin', 'admin'])
      .eq('account_status', 'active');

    const adminPhones = new Set<string>();
    if (settings?.phone_primary?.trim()) adminPhones.add(settings.phone_primary.trim());
    if (settings?.phone_secondary?.trim()) adminPhones.add(settings.phone_secondary.trim());
    for (const adm of adminProfiles || []) {
      if (adm.phone?.trim()) adminPhones.add(adm.phone.trim());
    }

    let adminSmsSent = false;
    const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
    const adminSmsMessage = buildAdminCollaboratingMouSmsMessage({
      applicantName: String(appRow.applicant_name || fieldCheck.data.professional_full_name),
      applicationReference: appRef,
      phone: String(appRow.phone),
      packetReference: packetRef,
      professionalCategory: fieldCheck.data.professional_category,
      witnessName: fieldCheck.data.witness_full_name,
      adminLink: `${appUrl}/admin`,
    });

    for (const phone of adminPhones) {
      const smsRes = await dispatchSasuSyncSms(supabaseAdmin, {
        event_name: 'collaborating_mou_submitted',
        recipient_type: 'admin',
        recipient_reference: String(appRow.id),
        phone_number: phone,
        message_category: 'recruitment',
        message_content: adminSmsMessage,
        idempotency_key: `collab_mou_admin_${appRow.id}_${phone.replace(/\D/g, '')}`,
      });
      if (smsRes.status === 'queued') {
        adminSmsSent = true;
      }
    }

    if (adminSmsSent) {
      signedPacket.admin_sms_sent_at = new Date().toISOString();
    }

    const updatedSupportingDoc = serializeRecruitmentDocuments({
      cv: parsedDocs.cv,
      licence: parsedDocs.licence,
      passport: parsedDocs.passport,
      legacy: parsedDocs.legacy,
      verification: parsedDocs.verification,
      nurse_packet: signedPacket,
    });

    const { error: updateErr } = await supabaseAdmin
      .from('recruitment_applications')
      .update({
        supporting_document_path: updatedSupportingDoc,
      })
      .eq('id', appRow.id);

    if (updateErr) {
      return res.status(500).json({ error: updateErr.message });
    }

    await createInAppNotificationsForAdmins(supabaseAdmin, {
      event_name: 'collaborating_mou_signed',
      category: 'Recruitment',
      title: `${fieldCheck.data.professional_category} Signed MoU (${appRef})`,
      message: `${fieldCheck.data.professional_full_name} (${fieldCheck.data.professional_registration_number}) completed and thumbprint-signed the Collaborating Healthcare Professionals MoU (${packetRef})${fieldCheck.data.witness_full_name ? ` — Witness: ${fieldCheck.data.witness_full_name}` : ''}. Open Admin Recruitment to review.`,
      deep_link: '/admin/recruitment',
    });

    return res.status(200).json({
      status: 'signed',
      packet_reference: packetRef,
      signed_at: signedAt,
      fingerprint_digest: fingerprintDigest,
      admin_sms_sent: adminSmsSent,
      mou: mouRecord,
      packet: signedPacket,
    });
  });

  function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
    if (!err) return false;
    return (
      err.code === '42P01' ||
      err.code === 'PGRST205' ||
      (typeof err.message === 'string' && err.message.includes('recruitment_verifications'))
    );
  }

  function safeHexEqual(a: string, b: string): boolean {
    const ba = Buffer.from(a.toLowerCase(), 'utf8');
    const bb = Buffer.from(b.toLowerCase(), 'utf8');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  async function findVerificationByToken(supabaseAdmin: SupabaseClient, rawToken: string) {
    const tokenHash = sha256Hex(rawToken);

    // 1. Prefer normalized recruitment_verifications table when migration 004 is applied
    const { data: tableRow, error: tableErr } = await supabaseAdmin
      .from('recruitment_verifications')
      .select('*, recruitment_applications(*)')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!tableErr && tableRow) {
      return {
        source: 'table' as const,
        verification: tableRow as Record<string, unknown>,
        application: tableRow.recruitment_applications as Record<string, unknown>,
      };
    }

    if (tableErr && !isMissingTableError(tableErr)) {
      throw new Error(tableErr.message);
    }

    // 2. Fallback to metadata stored in recruitment_applications.supporting_document_path
    const { data: apps, error: appsErr } = await supabaseAdmin
      .from('recruitment_applications')
      .select('*')
      .like('supporting_document_path', `%${tokenHash}%`)
      .limit(5);

    if (appsErr) {
      throw new Error(appsErr.message);
    }

    for (const appRow of apps || []) {
      const parsed = parseRecruitmentDocuments(appRow.supporting_document_path as string | null);
      const storedHash = parsed.verification?.token_hash;
      if (storedHash && safeHexEqual(storedHash, tokenHash)) {
        return {
          source: 'embedded' as const,
          verification: parsed.verification as Record<string, unknown>,
          application: appRow as Record<string, unknown>,
        };
      }
    }

    return null;
  }

  // Protected Admin Endpoint: Approve recruitment applicant, attach verification form, and dispatch SMS link
  app.post('/api/admin/recruitment/approve', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error: 'Supabase service-role credentials are not configured.',
      });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const body = req.body as {
      application_id?: string;
      verification_form_path?: string | null;
      verification_form_name?: string | null;
      approval_note?: string | null;
      approval_mode?: 'nurse_approval_only' | 'verification_link';
    };

    const appId = typeof body.application_id === 'string' ? body.application_id.trim() : '';
    if (!appId) {
      return res.status(400).json({ error: 'application_id is required.' });
    }

    const formPath =
      typeof body.verification_form_path === 'string' && body.verification_form_path.trim()
        ? body.verification_form_path.trim()
        : null;
    if (formPath && !isSafeRecruitmentStoragePath(formPath)) {
      return res.status(400).json({ error: 'Invalid verification form storage path.' });
    }

    const formName =
      typeof body.verification_form_name === 'string' && body.verification_form_name.trim()
        ? body.verification_form_name.trim().slice(0, 180)
        : null;
    const approvalNote =
      typeof body.approval_note === 'string' && body.approval_note.trim()
        ? body.approval_note.trim().slice(0, 600)
        : 'Application approved. Our management team will contact you with next steps.';

    const { data: appRow, error: fetchErr } = await supabaseAdmin
      .from('recruitment_applications')
      .select('*')
      .eq('id', appId)
      .maybeSingle();

    if (fetchErr || !appRow) {
      return res.status(404).json({ error: 'Recruitment application not found.' });
    }

    const existingParsed = parseRecruitmentDocuments(appRow.supporting_document_path as string | null);

    // Nurse Department approval flow: sends approval SMS ONLY (no portal access link)
    const isNurseApprovalOnly =
      body.approval_mode === 'nurse_approval_only' ||
      (appRow.profession === 'nurse' && !formPath && body.approval_mode !== 'verification_link');

    if (isNurseApprovalOnly) {
      const nowIso = new Date().toISOString();
      const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
      const smsContent = buildNurseApprovedNoPortalSmsMessage({
        applicantName: String(appRow.applicant_name || 'Nurse'),
        applicationReference: String(appRow.application_reference),
        portalLink: `${appUrl}/careers`,
      });

      const smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
        event_name: 'nurse_recruitment_approved',
        recipient_type: 'applicant',
        recipient_reference: appId,
        phone_number: String(appRow.phone),
        message_category: 'recruitment',
        message_content: smsContent,
        idempotency_key: `nurse_approved_${appId}_${nowIso.slice(0, 10)}`,
      });

      const updatedNursePacket: NurseComplianceMeta = {
        ...(existingParsed.nurse_packet || {}),
        approval_sms_sent_at: smsResult?.status === 'queued' ? new Date().toISOString() : existingParsed.nurse_packet?.approval_sms_sent_at || null,
      };

      const updatedSupportingDoc = serializeRecruitmentDocuments({
        cv: existingParsed.cv,
        licence: existingParsed.licence,
        passport: existingParsed.passport,
        legacy: existingParsed.legacy,
        verification: existingParsed.verification,
        nurse_packet: updatedNursePacket,
      });

      const { error: updateNurseErr } = await supabaseAdmin
        .from('recruitment_applications')
        .update({
          status: 'accepted',
          decision_reason: approvalNote,
          supporting_document_path: updatedSupportingDoc,
          reviewed_by: caller.profile.id,
          reviewed_at: nowIso,
        })
        .eq('id', appId);

      if (updateNurseErr) {
        return res.status(500).json({ error: updateNurseErr.message });
      }

      await supabaseAdmin.from('audit_logs').insert({
        actor_profile_id: caller.profile.id,
        actor_role: caller.profile.role,
        action: 'nurse_recruitment_approved_no_portal_sms',
        entity_type: 'recruitment_applications',
        entity_id: appId,
        details: {
          sms_status: smsResult?.status || 'unknown',
          portal_access_sent: false,
        },
      });

      return res.json({
        status: 'approved',
        approval_mode: 'nurse_approval_only',
        sms: smsResult,
      });
    }

    const effectiveFormPath = formPath || existingParsed.verification?.verification_form_path || null;
    const effectiveFormName = formName || existingParsed.verification?.verification_form_name || null;

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const verificationRef = generateReferenceCode('EMC-VER');

    const embeddedVerification: RecruitmentVerificationMeta = {
      ...(existingParsed.verification || {}),
      verification_reference: verificationRef,
      token_hash: tokenHash,
      verification_form_path: effectiveFormPath,
      verification_form_name: effectiveFormName,
      approval_note: approvalNote,
      status: 'pending',
      expires_at: expiresAt,
      approved_at: existingParsed.verification?.approved_at || nowIso,
      finger_label: null,
      full_name_confirmed: null,
      declaration_accepted: false,
      fingerprint_digest: null,
      fingerprint_data_url: null,
      verified_at: null,
    };

    const updatedSupportingDoc = serializeRecruitmentDocuments({
      cv: existingParsed.cv,
      licence: existingParsed.licence,
      passport: existingParsed.passport,
      legacy: existingParsed.legacy,
      verification: embeddedVerification,
      nurse_packet: existingParsed.nurse_packet,
    });

    const { error: updateAppErr } = await supabaseAdmin
      .from('recruitment_applications')
      .update({
        status: 'accepted',
        decision_reason: approvalNote,
        supporting_document_path: updatedSupportingDoc,
        reviewed_by: caller.profile.id,
        reviewed_at: nowIso,
      })
      .eq('id', appId);

    if (updateAppErr) {
      return res.status(500).json({ error: updateAppErr.message });
    }

    // Also persist to normalized recruitment_verifications table if migration 004 is applied
    const { error: verUpsertErr } = await supabaseAdmin
      .from('recruitment_verifications')
      .insert({
        application_id: appId,
        verification_reference: verificationRef,
        token_hash: tokenHash,
        verification_form_path: effectiveFormPath,
        verification_form_name: effectiveFormName,
        approval_note: approvalNote,
        status: 'pending',
        expires_at: expiresAt,
        created_by: caller.profile.id,
      });

    if (verUpsertErr && !isMissingTableError(verUpsertErr)) {
      // Non-fatal if duplicate ref; log cleanly without failing approval
      console.warn('recruitment_verifications insert warning:', verUpsertErr.message);
    }

    const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
    const verificationLink = `${appUrl}/verify-documents?token=${rawToken}`;
    const smsContent = buildApprovalSmsMessage({
      applicantName: String(appRow.applicant_name || 'Applicant'),
      applicationReference: String(appRow.application_reference),
      verificationLink,
    });

    const smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
      event_name: 'recruitment_approved_verification',
      recipient_type: 'applicant',
      recipient_reference: appId,
      phone_number: String(appRow.phone),
      message_category: 'recruitment',
      message_content: smsContent,
      idempotency_key: `rec_verify_${appId}_${tokenHash.slice(0, 12)}`,
    });

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: caller.profile.id,
      actor_role: caller.profile.role,
      action: 'recruitment_approved_verification_sent',
      entity_type: 'recruitment_applications',
      entity_id: appId,
      details: {
        verification_reference: verificationRef,
        has_verification_form: Boolean(effectiveFormPath),
        sms_status: smsResult?.status || 'unknown',
      },
    });

    return res.json({
      status: 'approved',
      verification_reference: verificationRef,
      verification_link: verificationLink,
      expires_at: expiresAt,
      verification_form_path: effectiveFormPath,
      verification_form_name: effectiveFormName,
      sms: smsResult,
    });
  });

  // Public Token-Gated Endpoint: Fetch applicant verification packet & signed document URLs
  app.get('/api/recruitment/verification-info', async (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
      return res.status(400).json({ error: 'Invalid verification link token.' });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials are not configured.' });
    }

    try {
      const match = await findVerificationByToken(supabaseAdmin, token);
      if (!match || !match.application) {
        return res.status(404).json({ error: 'Verification link is invalid or no longer active.' });
      }

      const appRow = match.application;
      const ver = match.verification;
      const parsedDocs = parseRecruitmentDocuments(appRow.supporting_document_path as string | null);

      const isVerified = ver.status === 'verified';
      const expiresAt = typeof ver.expires_at === 'string' ? ver.expires_at : null;
      if (!isVerified && expiresAt && new Date(expiresAt) < new Date()) {
        return res.status(410).json({
          error: 'This verification link has expired. Please contact ELIS-McCORNIEL CONSULT LTD for a new link.',
        });
      }

      const signIfPresent = async (storagePath: string | null | undefined) => {
        if (!storagePath || !isSafeRecruitmentStoragePath(storagePath)) return null;
        const { data } = await supabaseAdmin.storage
          .from('recruitment-documents')
          .createSignedUrl(storagePath, 600);
        return data?.signedUrl || null;
      };

      const formPath =
        (typeof ver.verification_form_path === 'string' && ver.verification_form_path) ||
        parsedDocs.verification?.verification_form_path ||
        null;
      const formName =
        (typeof ver.verification_form_name === 'string' && ver.verification_form_name) ||
        parsedDocs.verification?.verification_form_name ||
        null;

      const [formUrl, cvUrl, licenceUrl, passportUrl, legacyUrl, settingsRes] = await Promise.all([
        signIfPresent(formPath),
        signIfPresent(parsedDocs.cv),
        signIfPresent(parsedDocs.licence),
        signIfPresent(parsedDocs.passport),
        signIfPresent(parsedDocs.legacy),
        supabaseAdmin.from('company_settings').select('company_name, manager_name').limit(1).maybeSingle(),
      ]);

      return res.json({
        application: {
          id: appRow.id,
          application_reference: appRow.application_reference,
          applicant_name: appRow.applicant_name,
          profession: appRow.profession,
          phone: appRow.phone,
          email: appRow.email || null,
          qualifications: appRow.qualifications,
          approved_at:
            (typeof ver.approved_at === 'string' && ver.approved_at) ||
            (typeof appRow.reviewed_at === 'string' && appRow.reviewed_at) ||
            null,
        },
        verification: {
          verification_reference: ver.verification_reference || '',
          status: ver.status || 'pending',
          expires_at: expiresAt,
          approval_note:
            (typeof ver.approval_note === 'string' && ver.approval_note) ||
            (typeof appRow.decision_reason === 'string' && appRow.decision_reason) ||
            null,
          verification_form_path: formPath,
          verification_form_name: formName,
          verification_form_url: formUrl,
          finger_label: isVerified ? ver.finger_label || null : null,
          full_name_confirmed: isVerified ? ver.full_name_confirmed || null : null,
          fingerprint_digest: isVerified ? ver.fingerprint_digest || null : null,
          fingerprint_data_url: isVerified ? ver.fingerprint_data_url || null : null,
          verified_at: isVerified ? ver.verified_at || null : null,
        },
        submitted_documents: {
          cv_path: parsedDocs.cv || null,
          cv_url: cvUrl,
          licence_path: parsedDocs.licence || null,
          licence_url: licenceUrl,
          passport_path: parsedDocs.passport || null,
          passport_url: passportUrl,
          legacy_path: parsedDocs.legacy || null,
          legacy_url: legacyUrl,
        },
        company: {
          company_name: settingsRes.data?.company_name || 'ELIS-McCORNIEL CONSULT LTD',
          manager_name: settingsRes.data?.manager_name || 'Francis Elikem Kosi Mawusi',
        },
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to retrieve verification details.',
      });
    }
  });

  // Public Token-Gated Endpoint: Complete on-screen fingerprint verification
  app.post('/api/recruitment/verify-fingerprint', async (req: Request, res: Response) => {
    const body = req.body as {
      token?: string;
      finger_label?: string;
      full_name_confirmed?: string;
      declaration_accepted?: boolean;
      fingerprint_data_url?: string;
    };

    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
      return res.status(400).json({ error: 'Invalid verification token.' });
    }

    const fingerLabel = typeof body.finger_label === 'string' ? body.finger_label.trim() : '';
    if (!(FINGER_OPTIONS as readonly string[]).includes(fingerLabel)) {
      return res.status(400).json({ error: 'Please select a valid finger for verification.' });
    }

    const fullNameConfirmed =
      typeof body.full_name_confirmed === 'string' ? body.full_name_confirmed.trim() : '';
    if (fullNameConfirmed.length < 2 || fullNameConfirmed.length > 160) {
      return res.status(400).json({ error: 'Please type your full name to confirm identity.' });
    }

    if (body.declaration_accepted !== true) {
      return res.status(400).json({
        error: 'Please accept the verification declaration before completing fingerprinting.',
      });
    }

    if (!body.fingerprint_data_url || !isSafePngDataUrl(body.fingerprint_data_url)) {
      return res.status(400).json({
        error: 'Valid on-screen fingerprint impression is required. Please scan your finger again.',
      });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials are not configured.' });
    }

    try {
      const match = await findVerificationByToken(supabaseAdmin, token);
      if (!match || !match.application) {
        return res.status(404).json({ error: 'Verification link is invalid or expired.' });
      }

      const appRow = match.application;
      const ver = match.verification;
      if (ver.status === 'verified') {
        return res.json({
          status: 'already_verified',
          verification: {
            verification_reference: ver.verification_reference,
            status: 'verified',
            finger_label: ver.finger_label,
            full_name_confirmed: ver.full_name_confirmed,
            fingerprint_digest: ver.fingerprint_digest,
            fingerprint_data_url: ver.fingerprint_data_url,
            verified_at: ver.verified_at,
          },
        });
      }

      const expiresAt = typeof ver.expires_at === 'string' ? ver.expires_at : null;
      if (expiresAt && new Date(expiresAt) < new Date()) {
        return res.status(410).json({ error: 'This verification link has expired.' });
      }

      const verifiedAt = new Date().toISOString();
      const verificationRef = String(ver.verification_reference || generateReferenceCode('EMC-VER'));
      const digestInput = [
        verificationRef,
        String(appRow.application_reference),
        fingerLabel,
        fullNameConfirmed,
        verifiedAt,
        sha256Hex(body.fingerprint_data_url),
      ].join('|');
      const authoritativeDigest = sha256Hex(digestInput);

      // Update normalized table when available
      if (match.source === 'table' && typeof ver.id === 'string') {
        await supabaseAdmin
          .from('recruitment_verifications')
          .update({
            status: 'verified',
            finger_label: fingerLabel,
            full_name_confirmed: fullNameConfirmed,
            declaration_accepted: true,
            fingerprint_digest: authoritativeDigest,
            fingerprint_data_url: body.fingerprint_data_url,
            verified_at: verifiedAt,
            updated_at: verifiedAt,
          })
          .eq('id', ver.id);
      }

      // Sync embedded metadata on recruitment_applications so Admin Dashboard updates via Realtime immediately
      const existingParsed = parseRecruitmentDocuments(appRow.supporting_document_path as string | null);
      const updatedSupportingDoc = serializeRecruitmentDocuments({
        cv: existingParsed.cv,
        licence: existingParsed.licence,
        passport: existingParsed.passport,
        legacy: existingParsed.legacy,
        verification: {
          ...(existingParsed.verification || {}),
          verification_reference: verificationRef,
          token_hash:
            existingParsed.verification?.token_hash ||
            (typeof ver.token_hash === 'string' ? ver.token_hash : sha256Hex(token)),
          verification_form_path:
            existingParsed.verification?.verification_form_path ||
            (typeof ver.verification_form_path === 'string' ? ver.verification_form_path : null),
          verification_form_name:
            existingParsed.verification?.verification_form_name ||
            (typeof ver.verification_form_name === 'string' ? ver.verification_form_name : null),
          approval_note:
            existingParsed.verification?.approval_note ||
            (typeof ver.approval_note === 'string' ? ver.approval_note : null),
          status: 'verified',
          expires_at: expiresAt,
          approved_at:
            existingParsed.verification?.approved_at ||
            (typeof appRow.reviewed_at === 'string' ? appRow.reviewed_at : null),
          finger_label: fingerLabel,
          full_name_confirmed: fullNameConfirmed,
          declaration_accepted: true,
          fingerprint_digest: authoritativeDigest,
          fingerprint_data_url: body.fingerprint_data_url,
          verified_at: verifiedAt,
        },
      });

      await supabaseAdmin
        .from('recruitment_applications')
        .update({
          status: 'verified',
          supporting_document_path: updatedSupportingDoc,
          updated_at: verifiedAt,
        })
        .eq('id', appRow.id);

      await createInAppNotificationsForAdmins(supabaseAdmin, {
        event_name: 'applicant_fingerprint_verified',
        category: 'Recruitment',
        title: `Documents Verified (${String(appRow.application_reference)})`,
        message: `${fullNameConfirmed} completed on-screen fingerprint verification (${fingerLabel}).`,
        deep_link: '/admin/recruitment',
      });

      await supabaseAdmin.from('audit_logs').insert({
        actor_profile_id: null,
        actor_role: 'applicant',
        action: 'recruitment_fingerprint_verified',
        entity_type: 'recruitment_applications',
        entity_id: String(appRow.id),
        details: {
          verification_reference: verificationRef,
          finger_label: fingerLabel,
          digest_prefix: authoritativeDigest.slice(0, 16),
        },
      });

      return res.json({
        status: 'verified',
        verification: {
          verification_reference: verificationRef,
          status: 'verified',
          finger_label: fingerLabel,
          full_name_confirmed: fullNameConfirmed,
          fingerprint_digest: authoritativeDigest,
          fingerprint_data_url: body.fingerprint_data_url,
          verified_at: verifiedAt,
        },
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to save fingerprint verification.',
      });
    }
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
      const hasUrl = /https?:\/\/\S+/i.test(String(message_content || ''));
      let finalSmsContent = String(message_content || '');
      if (!hasUrl) {
        const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
        const fallbackPath =
          recipient_type === 'family'
            ? '/family'
            : recipient_type === 'professional'
              ? '/professional'
              : recipient_type === 'admin'
                ? '/admin'
                : recipient_type === 'applicant'
                  ? '/careers'
                  : '/request-care';
        const targetPath =
          typeof in_app_deep_link === 'string' && in_app_deep_link.startsWith('/')
            ? in_app_deep_link
            : fallbackPath;
        finalSmsContent = `${finalSmsContent}\n${appUrl}${targetPath}`;
      }
      smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
        event_name,
        recipient_type,
        recipient_reference: recipient_reference ?? null,
        phone_number,
        message_category,
        message_content: finalSmsContent,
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

    const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
    const activationLink = `${appUrl}/activate?token=${rawToken}`;

    const smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
      event_name: 'staff_first_assignment_activation',
      recipient_type: 'professional',
      recipient_reference: staff.id,
      phone_number: staff.phone,
      message_category: 'staff_activation',
      message_content: `ELIS-McCORNIEL CONSULT LTD: You have been assigned a care service. Activate your professional portal account here (expires in 72h):\n${activationLink}`,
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

  // =========================================================================
  // FAMILY PORTAL ACTIVATION & CLIENT REGISTRATION / AGREEMENT (MOU)
  // =========================================================================

  // Admin: Issue single-use Family Portal password-creation link & initialize agreement
  app.post('/api/admin/service-requests/send-portal-invite', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const { service_request_id, patient_id } = req.body as {
      service_request_id?: string;
      patient_id?: string;
    };

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!service_request_id || !uuidRegex.test(service_request_id)) {
      return res.status(400).json({ error: 'A valid service_request_id UUID is required.' });
    }
    if (patient_id && !uuidRegex.test(patient_id)) {
      return res.status(400).json({ error: 'patient_id must be a valid UUID.' });
    }

    const { data: serviceReq } = await supabaseAdmin
      .from('service_requests')
      .select('*')
      .eq('id', service_request_id)
      .maybeSingle();

    if (!serviceReq) {
      return res.status(404).json({ error: 'Service request not found.' });
    }

    const resolvedPatientId = patient_id || serviceReq.converted_patient_id;
    if (!resolvedPatientId) {
      return res.status(400).json({ error: 'Confirm the request to create a patient record before sending portal invite.' });
    }

    const { data: settings } = await supabaseAdmin
      .from('company_settings')
      .select('company_name, manager_name')
      .limit(1)
      .maybeSingle();

    // Ensure a pending client_agreements record exists when migration 006 is applied (non-blocking so activation SMS always sends)
    let agreement: { id: string; agreement_reference: string } | null = null;
    let agreementWarning: string | null = null;
    try {
      const { data: existingAgreement, error: agrLookupErr } = await supabaseAdmin
        .from('client_agreements')
        .select('id, agreement_reference')
        .eq('service_request_id', serviceReq.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (agrLookupErr) {
        agreementWarning = `Client Agreement record could not be queried (${agrLookupErr.message}).`;
      } else if (existingAgreement) {
        agreement = existingAgreement;
      } else {
        const extractedTerms = extractServiceRequestTerms(serviceReq);
        const initialData = buildInitialAgreementDataFromRequest({
          requester_name: serviceReq.requester_name,
          requester_phone: serviceReq.requester_phone,
          requester_email: serviceReq.requester_email,
          patient_name: serviceReq.patient_name,
          patient_location: serviceReq.patient_location,
          general_care_requirements: serviceReq.general_care_requirements,
          terms: extractedTerms,
          manager_name: settings?.manager_name,
        });

        const agreementRef = generateReferenceCode('EMC-MOU');
        const { data: createdAgreement, error: agrErr } = await supabaseAdmin
          .from('client_agreements')
          .insert({
            agreement_reference: agreementRef,
            service_request_id: serviceReq.id,
            patient_id: resolvedPatientId,
            status: 'pending_signature',
            agreement_data: initialData,
          })
          .select('id, agreement_reference')
          .single();

        if (agrErr) {
          agreementWarning = `Client Agreement record could not be initialized (${agrErr.message}).`;
        } else {
          agreement = createdAgreement;
        }
      }
    } catch (err) {
      agreementWarning = `Client Agreement initialization skipped (${err instanceof Error ? err.message : 'unknown error'}).`;
    }

    const nowIso = new Date().toISOString();
    // Expire any previous unused activation links for this request so only the latest link works
    await supabaseAdmin
      .from('family_invitations')
      .update({ expires_at: nowIso })
      .eq('service_request_id', serviceReq.id)
      .is('used_at', null);

    const validDays = 7;
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000).toISOString();

    const { data: invite, error: invErr } = await supabaseAdmin
      .from('family_invitations')
      .insert({
        service_request_id: serviceReq.id,
        patient_id: resolvedPatientId,
        token_hash: tokenHash,
        requester_name: serviceReq.requester_name,
        requester_phone: serviceReq.requester_phone,
        requester_email: serviceReq.requester_email || null,
        expires_at: expiresAt,
        created_by: caller.profile.id,
      })
      .select()
      .single();

    if (invErr) {
      return res.status(500).json({
        error: `Unable to create Family Portal invitation. Ensure migration 006 is applied: ${invErr.message}`,
      });
    }

    const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
    const activationLink = `${appUrl}/family-activate?token=${encodeURIComponent(rawToken)}`;
    const smsMessage = buildFamilyPortalActivationSmsMessage({
      requesterName: serviceReq.requester_name,
      requestReference: serviceReq.request_reference,
      activationLink,
      validDays,
    });

    const smsResult = await dispatchSasuSyncSms(supabaseAdmin, {
      event_name: 'family_portal_activation_invite',
      recipient_type: 'requester',
      recipient_reference: serviceReq.id,
      phone_number: serviceReq.requester_phone,
      message_category: 'portal_activation',
      message_content: smsMessage,
      idempotency_key: `family_portal_invite_${invite.id}`,
    });

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: caller.profile.id,
      actor_role: caller.profile.role,
      action: 'family_portal_invite_sent',
      entity_type: 'service_requests',
      entity_id: serviceReq.id,
      details: {
        invitation_id: invite.id,
        agreement_id: agreement?.id || null,
        agreement_reference: agreement?.agreement_reference || null,
        sms_status: smsResult.status,
      },
    });

    return res.json({
      status: 'invited',
      invitation_id: invite.id,
      agreement_id: agreement?.id || null,
      agreement_reference: agreement?.agreement_reference || null,
      agreement_warning: agreementWarning,
      expires_at: expiresAt,
      activation_link: activationLink,
      sms_message: smsMessage,
      sms: smsResult,
    });
  });

  // Public: Validate family activation token and return non-sensitive booking summary
  app.get('/api/family/activation-info', async (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    if (!token || token.length < 16) {
      return res.status(400).json({ error: 'Activation token is required.' });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials are not configured.' });
    }

    const tokenHash = sha256Hex(token);
    const { data: invite } = await supabaseAdmin
      .from('family_invitations')
      .select('id, requester_name, requester_phone, requester_email, expires_at, used_at, service_requests(request_reference, patient_name, general_service_required)')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!invite || invite.used_at || new Date(invite.expires_at) < new Date()) {
      return res.status(404).json({
        error: 'This Family Portal activation link is invalid, already used, or has expired.',
      });
    }

    const reqInfo = invite.service_requests as unknown as {
      request_reference: string;
      patient_name: string;
      general_service_required: string;
    } | null;

    return res.json({
      valid: true,
      invitation: {
        requester_name: invite.requester_name,
        requester_email: invite.requester_email,
        request_reference: reqInfo?.request_reference || 'Confirmed Request',
        patient_name: reqInfo?.patient_name || 'Patient',
        service_required: reqInfo?.general_service_required || 'Home Healthcare',
        expires_at: invite.expires_at,
      },
    });
  });

  // Public: Redeem single-use family invitation token, create account & link patient + agreement
  app.post('/api/family/activate', async (req: Request, res: Response) => {
    const { token, email, password } = req.body as {
      token?: string;
      email?: string;
      password?: string;
    };

    if (!token || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({
        error: 'Valid invitation token, email address, and password of at least 8 characters are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials are not configured.' });
    }

    const tokenHash = sha256Hex(token.trim());
    const { data: invite } = await supabaseAdmin
      .from('family_invitations')
      .select('*')
      .eq('token_hash', tokenHash)
      .is('used_at', null)
      .maybeSingle();

    if (!invite || new Date(invite.expires_at) < new Date()) {
      return res.status(400).json({
        error: 'This activation link is invalid, already used, or has expired.',
      });
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: invite.requester_name,
        role: 'family_representative',
      },
    });

    if (authErr || !authData.user) {
      const msg = authErr?.message || 'Unable to create Family Portal account.';
      const isDuplicate = /already|exists|registered/i.test(msg);
      return res.status(isDuplicate ? 409 : 400).json({
        error: isDuplicate
          ? 'An account with this email already exists. Please sign in at the portal login page.'
          : msg,
      });
    }

    const userId = authData.user.id;

    // Atomically mark invitation redeemed before creating app records to prevent race conditions
    const { data: redeemed, error: redeemErr } = await supabaseAdmin
      .from('family_invitations')
      .update({ used_at: new Date().toISOString() })
      .eq('id', invite.id)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .select('id')
      .maybeSingle();

    if (redeemErr || !redeemed) {
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => undefined);
      return res.status(409).json({
        error: 'This activation link has already been used or has expired.',
      });
    }

    const { error: profileErr } = await supabaseAdmin.from('profiles').insert({
      id: userId,
      email: normalizedEmail,
      phone: invite.requester_phone,
      full_name: invite.requester_name,
      role: 'family_representative',
      account_status: 'active',
    });

    if (profileErr) {
      await supabaseAdmin
        .from('family_invitations')
        .update({ used_at: null })
        .eq('id', invite.id);
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => undefined);
      return res.status(500).json({ error: profileErr.message || 'Failed creating user profile.' });
    }

    const { data: familyAccount, error: famErr } = await supabaseAdmin
      .from('family_accounts')
      .insert({
        profile_id: userId,
        primary_contact_name: invite.requester_name,
        phone: invite.requester_phone,
        email: normalizedEmail,
        status: 'active',
      })
      .select()
      .single();

    if (famErr || !familyAccount) {
      await supabaseAdmin.from('profiles').delete().eq('id', userId);
      await supabaseAdmin
        .from('family_invitations')
        .update({ used_at: null })
        .eq('id', invite.id);
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => undefined);
      return res.status(500).json({ error: famErr?.message || 'Failed creating family account.' });
    }

    if (invite.patient_id) {
      await supabaseAdmin.from('family_patient_relationships').insert({
        family_account_id: familyAccount.id,
        patient_id: invite.patient_id,
        relationship_label: 'Primary Applicant',
        is_primary_representative: true,
      });
    }

    // Link existing agreement (if initialized on request confirmation) to this new family account
    await supabaseAdmin
      .from('client_agreements')
      .update({ family_account_id: familyAccount.id, updated_at: new Date().toISOString() })
      .eq('service_request_id', invite.service_request_id);

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: userId,
      actor_role: 'family_representative',
      action: 'family_portal_activated',
      entity_type: 'family_accounts',
      entity_id: familyAccount.id,
      details: {
        service_request_id: invite.service_request_id,
        patient_id: invite.patient_id,
      },
    });

    return res.status(201).json({
      status: 'activated',
      email: normalizedEmail,
      family_account_id: familyAccount.id,
    });
  });

  // Family: List agreements belonging to the signed-in family representative
  app.get('/api/family/agreements', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || caller.profile.role !== 'family_representative') {
      return res.status(403).json({ error: 'Authorised family portal access required.' });
    }

    const { data: fa } = await supabaseAdmin
      .from('family_accounts')
      .select('id')
      .eq('profile_id', caller.profile.id)
      .maybeSingle();

    if (!fa) {
      return res.json({ agreements: [], company_whatsapp: null, company_name: 'ELIS-McCORNIEL CONSULT LTD' });
    }

    const { data: rels } = await supabaseAdmin
      .from('family_patient_relationships')
      .select('patient_id')
      .eq('family_account_id', fa.id);

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const patientIds = (rels || [])
      .map((r) => String(r.patient_id || ''))
      .filter((id) => uuidRegex.test(id));

    let agreements: unknown[] = [];
    if (patientIds.length > 0 && uuidRegex.test(String(fa.id))) {
      const { data: rows } = await supabaseAdmin
        .from('client_agreements')
        .select('*, patients(full_name, patient_code), service_requests(request_reference, general_service_required, requester_phone)')
        .or(`family_account_id.eq.${fa.id},patient_id.in.(${patientIds.join(',')})`)
        .order('created_at', { ascending: false });
      agreements = rows || [];
    } else {
      const { data: rows } = await supabaseAdmin
        .from('client_agreements')
        .select('*, patients(full_name, patient_code), service_requests(request_reference, general_service_required, requester_phone)')
        .eq('family_account_id', fa.id)
        .order('created_at', { ascending: false });
      agreements = rows || [];
    }

    const { data: settings } = await supabaseAdmin
      .from('company_settings')
      .select('company_name, phone_primary, phone_secondary')
      .limit(1)
      .maybeSingle();

    return res.json({
      agreements,
      company_whatsapp: resolveCompanyWhatsAppNumber(settings),
      company_name: settings?.company_name || 'ELIS-McCORNIEL CONSULT LTD',
    });
  });

  // Family: Submit completed Client Registration & MOU with verified thumbprint
  app.post('/api/family/agreement/submit', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || caller.profile.role !== 'family_representative') {
      return res.status(403).json({ error: 'Authorised family portal access required.' });
    }

    const {
      agreement_id,
      agreement_data,
      finger_label,
      fingerprint_data_url,
      fingerprint_metrics,
    } = req.body as {
      agreement_id?: string;
      agreement_data?: ClientAgreementFormData;
      finger_label?: string;
      fingerprint_data_url?: string;
      fingerprint_metrics?: Record<string, unknown>;
    };

    if (!agreement_id || !agreement_data || typeof agreement_data !== 'object') {
      return res.status(400).json({ error: 'agreement_id and completed registration form data are required.' });
    }

    const validDataCheck = validateClientAgreementComplete(agreement_data);
    if (!validDataCheck.ok) {
      return res.status(400).json({ error: validDataCheck.error });
    }

    if (!finger_label || !FINGER_OPTIONS.includes(finger_label as (typeof FINGER_OPTIONS)[number])) {
      return res.status(400).json({ error: 'Please select a valid finger for thumbprint verification.' });
    }

    if (!fingerprint_data_url || !isSafePngDataUrl(fingerprint_data_url)) {
      return res.status(400).json({ error: 'Please capture your thumbprint verification before submitting.' });
    }

    // Verify caller owns this agreement via family_account_id or patient relationship
    const { data: fa } = await supabaseAdmin
      .from('family_accounts')
      .select('id')
      .eq('profile_id', caller.profile.id)
      .maybeSingle();

    if (!fa) {
      return res.status(403).json({ error: 'No family account is linked to this profile.' });
    }

    const { data: agreement } = await supabaseAdmin
      .from('client_agreements')
      .select('*')
      .eq('id', agreement_id)
      .maybeSingle();

    if (!agreement) {
      return res.status(404).json({ error: 'Agreement record not found.' });
    }

    let ownsAgreement = agreement.family_account_id === fa.id;
    if (!ownsAgreement) {
      const { data: rel } = await supabaseAdmin
        .from('family_patient_relationships')
        .select('id')
        .eq('family_account_id', fa.id)
        .eq('patient_id', agreement.patient_id)
        .maybeSingle();
      ownsAgreement = Boolean(rel);
    }

    if (!ownsAgreement) {
      return res.status(403).json({ error: 'You are not authorised to sign this agreement.' });
    }

    const signedAt = new Date().toISOString();
    const signedByName = agreement_data.signatories.applicant1.name.trim();
    const digestPayload = JSON.stringify({
      agreement_reference: agreement.agreement_reference,
      patient_id: agreement.patient_id,
      signed_by_name: signedByName,
      finger_label,
      signed_at: signedAt,
      agreement_data,
      print_hash: sha256Hex(fingerprint_data_url),
    });
    const fingerprintDigest = sha256Hex(digestPayload);

    const { data: updated, error: updErr } = await supabaseAdmin
      .from('client_agreements')
      .update({
        family_account_id: fa.id,
        status: 'verified_signed',
        agreement_data,
        finger_label,
        fingerprint_data_url,
        fingerprint_digest: fingerprintDigest,
        fingerprint_metrics: fingerprint_metrics || {
          verificationMethod: 'touch_pad',
          shapeVerified: true,
        },
        signed_by_name: signedByName,
        signed_at: signedAt,
        updated_at: signedAt,
      })
      .eq('id', agreement.id)
      .select('*, patients(full_name, patient_code)')
      .single();

    if (updErr || !updated) {
      return res.status(500).json({ error: updErr?.message || 'Unable to save signed agreement.' });
    }

    // Keep patient profile synced with confirmed Section B information
    await supabaseAdmin
      .from('patients')
      .update({
        date_of_birth: agreement_data.client.dateOfBirth || undefined,
        primary_care_needs: agreement_data.client.healthCondition.trim() || undefined,
        primary_language: agreement_data.client.languagesSpoken.trim() || undefined,
        phone: agreement_data.client.phone.trim() || undefined,
      })
      .eq('id', agreement.patient_id);

    // Fetch company contact settings for owner SMS + WhatsApp report link
    const { data: settings } = await supabaseAdmin
      .from('company_settings')
      .select('company_name, phone_primary, phone_secondary')
      .limit(1)
      .maybeSingle();

    const companyName = settings?.company_name || 'ELIS-McCORNIEL CONSULT LTD';
    const companyWhatsapp = resolveCompanyWhatsAppNumber(settings);
    const whatsappMessage = buildAgreementWhatsAppMessage({
      agreementReference: agreement.agreement_reference,
      data: agreement_data,
      fingerLabel: finger_label,
      fingerprintDigest,
      signedAtDisplay: new Date(signedAt).toLocaleString('en-GB', { timeZone: 'Africa/Accra' }),
      companyName,
    });
    const whatsappUrl = buildWhatsAppDeepLink(companyWhatsapp, whatsappMessage);

    // Notify company owner / admins via SMS (deduplicated)
    const { data: adminProfiles } = await supabaseAdmin
      .from('profiles')
      .select('id, phone, role')
      .in('role', ['super_admin', 'admin'])
      .eq('account_status', 'active');

    const ownerPhones = new Set<string>();
    if (settings?.phone_primary?.trim()) ownerPhones.add(settings.phone_primary.trim());
    if (settings?.phone_secondary?.trim()) ownerPhones.add(settings.phone_secondary.trim());
    for (const adm of adminProfiles || []) {
      if (adm.phone?.trim()) ownerPhones.add(adm.phone.trim());
    }

    const appUrl = resolveRequestBaseUrl(req).replace(/\/$/, '');
    let smsDispatched = false;
    const smsResults: unknown[] = [];
    for (const phone of ownerPhones) {
      const smsRes = await dispatchSasuSyncSms(supabaseAdmin, {
        event_name: 'client_agreement_signed',
        recipient_type: 'admin',
        recipient_reference: agreement.id,
        phone_number: phone,
        message_category: 'client_agreement',
        message_content: `${companyName}: Client ${signedByName} has completed Registration & MOU (${agreement.agreement_reference}) for patient ${agreement_data.client.name} with verified ${finger_label} thumbprint (Digest: ${fingerprintDigest.slice(0, 12).toUpperCase()}). Open Admin Portal to review.\nReview here: ${appUrl}/admin`,
        idempotency_key: `agreement_signed_${agreement.id}_${phone.replace(/\D/g, '')}`,
      });
      smsResults.push(smsRes);
      if (smsRes.status === 'queued' || smsRes.status === 'awaiting_credentials' || smsRes.status === 'already_recorded') {
        smsDispatched = true;
      }
    }

    if (smsDispatched) {
      await supabaseAdmin
        .from('client_agreements')
        .update({ owner_sms_dispatched_at: new Date().toISOString() })
        .eq('id', agreement.id);
    }

    await createInAppNotificationsForAdmins(supabaseAdmin, {
      event_name: 'client_agreement_signed',
      category: 'agreements',
      title: `Signed Client Agreement (${agreement.agreement_reference})`,
      message: `${signedByName} completed Registration & MOU for ${agreement_data.client.name} with verified ${finger_label} thumbprint.`,
      deep_link: '/admin',
    });

    await supabaseAdmin.from('audit_logs').insert({
      actor_profile_id: caller.profile.id,
      actor_role: 'family_representative',
      action: 'client_agreement_signed_thumbprint',
      entity_type: 'client_agreements',
      entity_id: agreement.id,
      details: {
        agreement_reference: agreement.agreement_reference,
        finger_label,
        fingerprint_digest: fingerprintDigest,
      },
    });

    return res.json({
      agreement: updated,
      whatsapp_url: whatsappUrl,
      owner_sms_dispatched: smsDispatched,
      sms_results: smsResults,
    });
  });

  // Family: Track when client opens WhatsApp report send link
  app.post('/api/family/agreement/mark-whatsapp-sent', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || caller.profile.role !== 'family_representative') {
      return res.status(403).json({ error: 'Authorised family portal access required.' });
    }

    const { agreement_id } = req.body as { agreement_id?: string };
    if (!agreement_id) return res.status(400).json({ error: 'agreement_id is required.' });

    const { data: fa } = await supabaseAdmin
      .from('family_accounts')
      .select('id')
      .eq('profile_id', caller.profile.id)
      .maybeSingle();

    if (!fa) return res.status(403).json({ error: 'Family account not found.' });

    await supabaseAdmin
      .from('client_agreements')
      .update({ whatsapp_report_sent_at: new Date().toISOString() })
      .eq('id', agreement_id)
      .eq('family_account_id', fa.id);

    return res.json({ status: 'recorded' });
  });

  // Admin: Permanent FK-safe record deletion across all Admin Dashboard modules
  app.delete('/api/admin/records/:entity/:id', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service-role credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const entity = String(req.params.entity || '').trim();
    const id = String(req.params.id || '').trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(id)) {
      return res.status(400).json({ error: 'A valid record UUID is required.' });
    }

    const safeDeleteEq = async (table: string, column: string, value: string) => {
      const { error } = await supabaseAdmin.from(table).delete().eq(column, value);
      if (error && !isMissingTableError(error)) {
        throw new Error(`Failed deleting from ${table}: ${error.message}`);
      }
    };

    const safeDeleteIn = async (table: string, column: string, values: string[]) => {
      if (values.length === 0) return;
      const { error } = await supabaseAdmin.from(table).delete().in(column, values);
      if (error && !isMissingTableError(error)) {
        throw new Error(`Failed deleting from ${table}: ${error.message}`);
      }
    };

    const safeUnlinkEq = async (table: string, matchCol: string, value: string, targetCol: string) => {
      const { error } = await supabaseAdmin
        .from(table)
        .update({ [targetCol]: null })
        .eq(matchCol, value);
      if (error && !isMissingTableError(error)) {
        throw new Error(`Failed updating ${table}: ${error.message}`);
      }
    };

    try {
      switch (entity) {
        case 'patients': {
          const [{ data: invRows }, { data: payRows }] = await Promise.all([
            supabaseAdmin.from('invoices').select('id').eq('patient_id', id),
            supabaseAdmin.from('payments').select('id').eq('patient_id', id),
          ]);
          const invIds = (invRows || []).map((r) => String(r.id));
          const payIds = (payRows || []).map((r) => String(r.id));
          await safeDeleteIn('receipts', 'payment_id', payIds);
          await safeDeleteIn('receipts', 'invoice_id', invIds);
          await safeDeleteEq('payments', 'patient_id', id);
          await safeDeleteEq('invoices', 'patient_id', id);
          await safeDeleteEq('service_completion_submissions', 'patient_id', id);
          await safeDeleteEq('clinical_reports', 'patient_id', id);
          await safeDeleteEq('handover_records', 'patient_id', id);
          await safeDeleteEq('shifts', 'patient_id', id);
          await safeDeleteEq('appointments', 'patient_id', id);
          await safeDeleteEq('professional_assignments', 'patient_id', id);
          await safeDeleteEq('care_arrangements', 'patient_id', id);
          await safeDeleteEq('care_plans', 'patient_id', id);
          await safeDeleteEq('patient_consents', 'patient_id', id);
          await safeDeleteEq('patient_procedures', 'patient_id', id);
          await safeDeleteEq('patient_medications', 'patient_id', id);
          await safeDeleteEq('patient_assessments', 'patient_id', id);
          await safeDeleteEq('patient_medical_history', 'patient_id', id);
          await safeDeleteEq('emergency_contacts', 'patient_id', id);
          await safeDeleteEq('client_agreements', 'patient_id', id);
          await safeDeleteEq('family_invitations', 'patient_id', id);
          await safeDeleteEq('document_records', 'patient_id', id);
          await safeUnlinkEq('service_requests', 'converted_patient_id', id, 'converted_patient_id');
          await safeDeleteEq('patients', 'id', id);
          break;
        }
        case 'service_requests': {
          await safeDeleteEq('family_invitations', 'service_request_id', id);
          await safeUnlinkEq('client_agreements', 'service_request_id', id, 'service_request_id');
          await safeUnlinkEq('care_arrangements', 'service_request_id', id, 'service_request_id');
          await safeDeleteEq('service_requests', 'id', id);
          break;
        }
        case 'care_arrangements': {
          const { data: shiftRows } = await supabaseAdmin
            .from('shifts')
            .select('id')
            .eq('care_arrangement_id', id);
          const shiftIds = (shiftRows || []).map((r) => String(r.id));
          await safeDeleteIn('service_completion_submissions', 'shift_id', shiftIds);
          await safeDeleteEq('service_completion_submissions', 'care_arrangement_id', id);
          await safeDeleteIn('handover_records', 'shift_id', shiftIds);
          await safeDeleteEq('shifts', 'care_arrangement_id', id);
          await safeDeleteEq('professional_assignments', 'care_arrangement_id', id);
          await safeUnlinkEq('clinical_reports', 'care_arrangement_id', id, 'care_arrangement_id');
          await safeUnlinkEq('appointments', 'care_arrangement_id', id, 'care_arrangement_id');
          await safeUnlinkEq('invoices', 'care_arrangement_id', id, 'care_arrangement_id');
          await safeUnlinkEq('document_records', 'care_arrangement_id', id, 'care_arrangement_id');
          await safeDeleteEq('care_arrangements', 'id', id);
          break;
        }
        case 'staff_profiles': {
          await safeDeleteEq('service_completion_submissions', 'staff_profile_id', id);
          await safeDeleteEq('clinical_reports', 'author_staff_id', id);
          await safeDeleteEq('handover_records', 'from_staff_id', id);
          await safeUnlinkEq('handover_records', 'to_staff_id', id, 'to_staff_id');
          await safeDeleteEq('professional_payments', 'staff_profile_id', id);
          await safeDeleteEq('professional_assignments', 'staff_profile_id', id);
          await safeUnlinkEq('shifts', 'staff_profile_id', id, 'staff_profile_id');
          await safeUnlinkEq('appointments', 'staff_profile_id', id, 'staff_profile_id');
          await safeUnlinkEq('media_assets', 'staff_profile_id', id, 'staff_profile_id');
          await safeUnlinkEq('document_records', 'staff_profile_id', id, 'staff_profile_id');
          await safeDeleteEq('staff_profiles', 'id', id);
          break;
        }
        case 'professional_assignments': {
          await safeUnlinkEq('shifts', 'assignment_id', id, 'assignment_id');
          await safeUnlinkEq(
            'professional_assignments',
            'replaced_by_assignment_id',
            id,
            'replaced_by_assignment_id'
          );
          await safeDeleteEq('professional_assignments', 'id', id);
          break;
        }
        case 'shifts': {
          await safeDeleteEq('service_completion_submissions', 'shift_id', id);
          await safeUnlinkEq('clinical_reports', 'shift_id', id, 'shift_id');
          await safeDeleteEq('shifts', 'id', id);
          break;
        }
        case 'invoices': {
          await safeDeleteEq('receipts', 'invoice_id', id);
          await safeDeleteEq('payments', 'invoice_id', id);
          await safeDeleteEq('invoices', 'id', id);
          break;
        }
        case 'payments': {
          await safeDeleteEq('receipts', 'payment_id', id);
          await safeDeleteEq('payments', 'id', id);
          break;
        }
        case 'recruitment_applications': {
          const { data: appRow } = await supabaseAdmin
            .from('recruitment_applications')
            .select('supporting_document_path')
            .eq('id', id)
            .maybeSingle();
          if (appRow?.supporting_document_path) {
            const parsed = parseRecruitmentDocuments(appRow.supporting_document_path as string);
            const pathsToRemove = [
              parsed.cv,
              parsed.licence,
              parsed.passport,
              parsed.verification?.verification_form_path,
            ].filter((p): p is string => Boolean(p && isSafeRecruitmentStoragePath(p)));
            if (pathsToRemove.length > 0) {
              await supabaseAdmin.storage
                .from('recruitment-documents')
                .remove(pathsToRemove)
                .catch(() => {});
            }
          }
          await safeDeleteEq('recruitment_applications', 'id', id);
          break;
        }
        case 'media_assets': {
          const { data: mediaRow } = await supabaseAdmin
            .from('media_assets')
            .select('storage_path')
            .eq('id', id)
            .maybeSingle();
          if (mediaRow?.storage_path) {
            await supabaseAdmin.storage
              .from('public-media')
              .remove([String(mediaRow.storage_path)])
              .catch(() => {});
          }
          await safeDeleteEq('media_assets', 'id', id);
          break;
        }
        case 'document_records': {
          const { data: docRow } = await supabaseAdmin
            .from('document_records')
            .select('storage_bucket, storage_path')
            .eq('id', id)
            .maybeSingle();
          if (docRow?.storage_path) {
            await supabaseAdmin.storage
              .from(String(docRow.storage_bucket || 'protected-documents'))
              .remove([String(docRow.storage_path)])
              .catch(() => {});
          }
          await safeDeleteEq('document_records', 'id', id);
          break;
        }
        case 'clinical_reports':
        case 'service_completion_submissions':
        case 'expenses':
        case 'professional_payments':
        case 'sms_outbox':
        case 'contact_enquiries': {
          await safeDeleteEq(entity, 'id', id);
          break;
        }
        default:
          return res.status(400).json({ error: `Unsupported delete target: ${entity}` });
      }

      try {
        await supabaseAdmin.from('audit_logs').insert({
          actor_profile_id: caller.profile.id,
          actor_role: caller.profile.role,
          action: 'record_permanently_deleted',
          entity_type: entity,
          entity_id: id,
          details: { deleted_by: caller.profile.email || caller.profile.id },
        });
      } catch {
        // Record is already deleted; do not fail if audit log write fails.
      }

      return res.json({ deleted: true, entity, id });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to permanently delete record.',
      });
    }
  });

  // Admin: List all client agreements
  app.get('/api/admin/agreements', async (req: Request, res: Response) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase server credentials not configured.' });
    }

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller || !['super_admin', 'admin'].includes(caller.profile.role)) {
      return res.status(403).json({ error: 'Authorised administrator access required.' });
    }

    const { data: agreements, error } = await supabaseAdmin
      .from('client_agreements')
      .select('*, patients(full_name, patient_code), service_requests(request_reference, general_service_required, requester_phone)')
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ agreements: agreements || [] });
  });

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

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res
      .status(200)
      .set({
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      })
      .send(buildSitemapXml(baseUrl));
  });

  app.get('/llms.txt', (req: Request, res: Response) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res
      .status(200)
      .set({
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      })
      .send(buildLlmsTxt(baseUrl));
  });

  app.get('/.well-known/ai-catalog.json', (req: Request, res: Response) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res
      .status(200)
      .set({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      })
      .json(buildAiCatalogJson(baseUrl));
  });

  return app;
}
