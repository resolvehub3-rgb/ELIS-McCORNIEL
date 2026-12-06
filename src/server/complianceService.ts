import { GoogleGenAI } from '@google/genai';
import {
  extractGroundedSources,
  type GroundedSource,
  type RawGroundingChunk,
} from '../utils/complianceAndWhatsapp.js';

export type ComplianceFocusArea =
  | 'general'
  | 'ghana_hefra'
  | 'nursing_council'
  | 'infection_control'
  | 'patient_privacy';

const FOCUS_CONTEXT: Record<ComplianceFocusArea, string> = {
  general:
    'home healthcare delivery, clinical consultancy, medical governance, and healthcare workforce licensing standards in Ghana and internationally',
  ghana_hefra:
    'Health Facilities Regulatory Agency (HeFRA) Ghana licensing, inspection standards, home health facility compliance, and Ministry of Health Ghana directives',
  nursing_council:
    'Nursing and Midwifery Council (NMC) Ghana and Medical and Dental Council Ghana registration, CPD credits, scope of practice, and practitioner supervision',
  infection_control:
    'WHO and Ghana Health Service infection prevention and control (IPC), home wound care hygiene, PPE, and clinical waste safety protocols',
  patient_privacy:
    'Ghana Data Protection Act 2012 (Act 843), patient confidentiality, medical record consent, and ethical clinical documentation standards',
};

export interface ComplianceLookupResult {
  query: string;
  focusArea: ComplianceFocusArea;
  summary: string;
  sources: GroundedSource[];
  searchQueries: string[];
  retrievedAt: string;
}

export class ComplianceServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function lookupHealthcareComplianceUpdates(params: {
  query: string;
  focusArea?: string;
}): Promise<ComplianceLookupResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ComplianceServiceError(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets to enable live compliance search.',
      503
    );
  }

  const trimmedQuery = params.query.trim();
  if (!trimmedQuery || trimmedQuery.length < 3) {
    throw new ComplianceServiceError('Please enter a compliance topic of at least 3 characters.', 400);
  }
  if (trimmedQuery.length > 400) {
    throw new ComplianceServiceError('Compliance query must be 400 characters or fewer.', 400);
  }

  const normalizedFocus: ComplianceFocusArea =
    params.focusArea && params.focusArea in FOCUS_CONTEXT
      ? (params.focusArea as ComplianceFocusArea)
      : 'general';

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const currentDate = new Date().toISOString().slice(0, 10);
  const prompt = [
    `Date reference: ${currentDate}.`,
    `Context: Administrative & clinical compliance research for ELIS-McCORNIEL CONSULT LTD, a coordinated home healthcare and medical consultancy provider in Ghana.`,
    `Primary regulatory domain: ${FOCUS_CONTEXT[normalizedFocus]}.`,
    `Administrator search query: "${trimmedQuery}"`,
    'Instructions:',
    '1. Use live Google Search results to find the latest authoritative healthcare regulatory, licensing, safety, or privacy updates relevant to this query.',
    '2. Provide a concise executive briefing (max 320 words) organized with clear plain-text headings and bullet points starting with "- ".',
    '3. Highlight regulatory bodies, effective dates or recent updates found, and practical operational actions for home healthcare management.',
    '4. Do not invent citations or dates; state clearly if a standard is general guidance versus a newly published circular.',
  ].join('\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a healthcare regulatory & clinical compliance analyst supporting home healthcare administrators. Respond cleanly in plain structured prose with concise "- " bullet points and no markdown links or HTML.',
        tools: [{ googleSearch: {} }],
      },
    });

    const summary = (response.text ?? '').trim();
    if (!summary) {
      throw new ComplianceServiceError(
        'The compliance search service returned an empty summary. Please refine your query and try again.',
        502
      );
    }

    const candidate = response.candidates?.[0];
    const groundingMetadata = candidate?.groundingMetadata as
      | {
          groundingChunks?: RawGroundingChunk[];
          webSearchQueries?: string[];
        }
      | undefined;

    const sources = extractGroundedSources(groundingMetadata?.groundingChunks);
    const searchQueries = Array.isArray(groundingMetadata?.webSearchQueries)
      ? groundingMetadata.webSearchQueries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
      : [];

    return {
      query: trimmedQuery,
      focusArea: normalizedFocus,
      summary,
      sources,
      searchQueries,
      retrievedAt: new Date().toISOString(),
    };
  } catch (err) {
    if (err instanceof ComplianceServiceError) {
      throw err;
    }

    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status)
        : 500;
    const rawMsg = err instanceof Error ? err.message : 'Unable to fetch compliance updates right now.';

    if (status === 403 || status === 400 || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
      throw new ComplianceServiceError(
        'Gemini API key was rejected. Please verify your GEMINI_API_KEY in Settings > Secrets.',
        status === 400 ? 400 : 403
      );
    }
    if (status === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      throw new ComplianceServiceError(
        'Live compliance search quota was temporarily reached. Please wait briefly or check your Gemini quota in Settings > Secrets.',
        429
      );
    }

    throw new ComplianceServiceError(rawMsg, status >= 400 && status < 600 ? status : 500);
  }
}
