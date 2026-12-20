import type { ServiceRequestTermsRecord } from '../utils/serviceRequestTerms';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'healthcare_professional'
  | 'family_representative';

export type ProfessionType = 'nurse' | 'doctor' | 'physiotherapist' | 'dietician';

export type AccountStatus = 'active' | 'pending_activation' | 'suspended' | 'archived';

export interface Profile {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  role: UserRole;
  account_status: AccountStatus;
  avatar_url: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface CompanySettings {
  id: string;
  company_name: string;
  manager_name: string;
  tagline: string | null;
  about_overview: string | null;
  vision: string | null;
  mission: string | null;
  core_values: string | null;
  healthcare_approach: string | null;
  professional_standards: string | null;
  phone_primary: string | null;
  phone_secondary: string | null;
  email_public: string | null;
  physical_address: string | null;
  registration_number: string | null;
  license_number: string | null;
  logo_url: string | null;
  operational_timezone: string;
  sasusync_sender_id: string | null;
  sasusync_mode: 'sandbox' | 'production';
  sasusync_low_balance_alert: boolean;
  sasusync_last_balance_note: string | null;
  configuration_status: 'not_configured' | 'awaiting_verification' | 'active' | 'inactive' | 'requires_attention';
}

export interface ServiceDefinition {
  id: string;
  slug: string;
  title: string;
  short_description: string | null;
  full_description: string | null;
  care_delivery_modes: string[] | null;
  is_published: boolean;
  display_order: number;
}

export interface ServicePriceRule {
  id: string;
  service_id: string | null;
  rule_name: string;
  billing_unit: string;
  currency: string;
  amount: number | null;
  is_approved: boolean;
  show_publicly: boolean;
}

export interface Patient {
  id: string;
  patient_code: string;
  full_name: string;
  date_of_birth: string | null;
  gender: string | null;
  phone: string | null;
  residential_address: string;
  city_area: string | null;
  primary_language: string | null;
  primary_care_needs: string | null;
  mobility_status: string | null;
  status: 'active' | 'inactive' | 'discharged' | 'archived';
  created_at: string;
}

export interface StaffProfile {
  id: string;
  profile_id: string | null;
  staff_code: string;
  full_name: string;
  profession: ProfessionType;
  phone: string;
  email: string | null;
  photo_url: string | null;
  qualifications: string;
  registration_body: string | null;
  registration_number: string | null;
  license_number: string | null;
  license_expiry: string | null;
  verification_status: 'pending' | 'verified' | 'requires_renewal' | 'rejected';
  availability_status: 'available' | 'assigned' | 'on_leave' | 'unavailable';
  bio_public: string | null;
  is_public: boolean;
  activation_status: 'pending_activation' | 'invited' | 'activated' | 'suspended';
  created_at: string;
}

export interface ServiceRequest {
  id: string;
  request_reference: string;
  requester_name: string;
  requester_phone: string;
  requester_email: string | null;
  patient_name: string;
  general_service_required: string;
  patient_location: string;
  preferred_date: string | null;
  preferred_time: string | null;
  general_care_requirements: string | null;
  additional_notes: string | null;
  terms_and_conditions?: ServiceRequestTermsRecord | null;
  privacy_consent_accepted: boolean;
  status: 'pending' | 'info_requested' | 'accepted' | 'confirmed' | 'rejected' | 'converted';
  rejection_reason: string | null;
  admin_notes: string | null;
  converted_patient_id: string | null;
  created_at: string;
}

export interface CareArrangement {
  id: string;
  arrangement_code: string;
  patient_id: string;
  arrangement_type: string;
  title: string;
  care_location: string;
  start_date: string;
  end_date: string | null;
  is_ongoing: boolean;
  status: 'pending_confirmation' | 'active' | 'paused' | 'completed' | 'cancelled';
  notes: string | null;
  patients?: { full_name: string; patient_code: string };
}

export interface ProfessionalAssignment {
  id: string;
  care_arrangement_id: string;
  patient_id: string;
  staff_profile_id: string;
  responsibilities: string;
  shift_pattern: string | null;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'completed' | 'replaced' | 'cancelled';
  patients?: { full_name: string; patient_code: string; residential_address: string };
  staff_profiles?: StaffProfile;
  care_arrangements?: CareArrangement;
}

export interface ShiftRecord {
  id: string;
  care_arrangement_id: string;
  patient_id: string;
  assignment_id: string | null;
  staff_profile_id: string | null;
  shift_label: string;
  shift_start: string;
  shift_end: string;
  is_recurring: boolean;
  recurrence_rule: string | null;
  status: 'unfilled' | 'scheduled' | 'in_progress' | 'pending_approval' | 'completed' | 'returned' | 'cancelled';
  attendance_confirmed_at: string | null;
  completion_notes: string | null;
  return_reason: string | null;
  patients?: { full_name: string; patient_code: string; residential_address: string };
  staff_profiles?: { full_name: string; profession: ProfessionType; staff_code: string };
}

export interface ClinicalReport {
  id: string;
  report_reference: string;
  report_scope: 'daily' | 'visit' | 'shift';
  profession: ProfessionType;
  patient_id: string;
  shift_id: string | null;
  author_staff_id: string;
  report_date: string;
  structured_content: Record<string, string>;
  summary_for_family: string | null;
  family_visible: boolean;
  status: 'draft' | 'submitted' | 'under_review' | 'reviewed' | 'requires_followup';
  review_notes: string | null;
  created_at: string;
  patients?: { full_name: string; patient_code: string };
  staff_profiles?: { full_name: string; profession: ProfessionType };
}

export interface CompletionSubmission {
  id: string;
  shift_id: string | null;
  patient_id: string;
  care_arrangement_id: string | null;
  staff_profile_id: string;
  completion_notes: string;
  status: 'pending_review' | 'approved' | 'returned';
  decision_reason: string | null;
  submission_number: number;
  created_at: string;
  patients?: { full_name: string; patient_code: string };
  staff_profiles?: { full_name: string; profession: ProfessionType };
  shifts?: { shift_label: string; shift_start: string; shift_end: string };
}

export interface InvoiceRecord {
  id: string;
  invoice_number: string;
  patient_id: string;
  issue_date: string;
  due_date: string;
  currency: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  amount_paid: number;
  status: 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'void';
  notes: string | null;
  patients?: { full_name: string; patient_code: string };
}

export interface PaymentRecord {
  id: string;
  payment_reference: string;
  invoice_id: string;
  patient_id: string;
  amount: number;
  currency: string;
  payment_method: 'mobile_money' | 'bank_transfer' | 'cash';
  external_reference: string | null;
  payment_date: string;
  verification_status: 'pending' | 'verified' | 'rejected';
  patients?: { full_name: string };
  invoices?: { invoice_number: string };
}

export interface MediaAsset {
  id: string;
  title: string;
  description: string | null;
  media_type: 'staff_introduction' | 'service_demonstration';
  category: string;
  staff_profile_id: string | null;
  staff_name_display: string | null;
  staff_title_display: string | null;
  video_storage_path: string;
  video_url: string | null;
  thumbnail_storage_path: string | null;
  thumbnail_url: string | null;
  involves_identifiable_patient: boolean;
  patient_consent_id: string | null;
  is_illustrative_demo: boolean;
  is_published: boolean;
  display_order: number;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_profile_id: string;
  event_name: string;
  category: string;
  title: string;
  message: string;
  deep_link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SystemStatus {
  supabasePublicConfigured: boolean;
  supabaseAdminConfigured: boolean;
  dbSchemaReady: boolean;
  hasInitialAdmin: boolean;
  sasusyncConfigured: boolean;
  sasusyncWebhookConfigured: boolean;
  sasusyncMode: 'sandbox' | 'production';
  timezone: string;
}

export interface ClientAgreementRecord {
  id: string;
  agreement_reference: string;
  service_request_id: string | null;
  patient_id: string;
  family_account_id: string | null;
  status: 'pending_signature' | 'verified_signed';
  agreement_data: Record<string, unknown>;
  finger_label: string | null;
  fingerprint_data_url: string | null;
  fingerprint_digest: string | null;
  fingerprint_metrics: Record<string, unknown> | null;
  signed_by_name: string | null;
  signed_at: string | null;
  whatsapp_report_sent_at: string | null;
  owner_sms_dispatched_at: string | null;
  created_at: string;
  updated_at: string;
  patients?: { full_name: string; patient_code: string };
  service_requests?: { request_reference: string; general_service_required: string; requester_phone: string };
}

