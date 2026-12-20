import type { CompanySettings, ServiceDefinition } from '../types/database';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface ClinicalJobOpening {
  slug: string;
  title: string;
  professionCode: 'nurse' | 'doctor' | 'physiotherapist' | 'dietician';
  employmentTypes: string[];
  description: string;
  qualifications: string;
  responsibilities: string;
}

export interface SeoMetadataResult {
  pathname: string;
  title: string;
  description: string;
  keywords: string;
  robots: string;
  canonicalUrl: string;
  ogType: 'website';
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogSiteName: string;
  ogLocale: string;
  twitterCard: 'summary_large_image';
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  jsonLdGraph: Record<string, unknown>;
}

export const DEFAULT_BRAND_NAME = 'ELIS-McCORNIEL CONSULT LTD';

export const HOME_HEALTHCARE_FAQS: readonly FaqEntry[] = [
  {
    question: 'What home healthcare services does ELIS-McCORNIEL CONSULT LTD provide?',
    answer:
      'We coordinate licensed home nursing care, medical doctor home consultations, physiotherapy rehabilitation, clinical dietician nutrition planning, hospital bedside support, and 24-hour rotating live-in elderly care.',
  },
  {
    question: 'How do families request a home nurse, doctor, or physiotherapist?',
    answer:
      'Families can submit an initial request online through our Request Healthcare Services page without creating an account. Management reviews care needs, confirms scheduling and pricing, and onboard families into a secure Family Care Portal.',
  },
  {
    question: 'Are healthcare professionals verified before patient assignment?',
    answer:
      'Yes. All nurses, medical doctors, physiotherapists, and clinical dieticians undergo qualification and regulatory registration verification by administration prior to portal activation and assignment.',
  },
  {
    question: 'How can registered nurses and healthcare professionals apply for recruitment?',
    answer:
      'Qualified nurses, medical doctors, physiotherapists, and dieticians can submit their clinical credentials, registration PIN, and supporting CV or licence directly through our Careers & Recruitment portal.',
  },
] as const;

export const CLINICAL_JOB_OPENINGS: readonly ClinicalJobOpening[] = [
  {
    slug: 'registered-nurse-home-hospital-care',
    title: 'Registered Nurse — Home & Hospital Bedside Care',
    professionCode: 'nurse',
    employmentTypes: ['FULL_TIME', 'PART_TIME', 'CONTRACTOR'],
    description:
      'Deliver skilled home nursing care, vital signs monitoring, post-operative wound care, medication administration tracking, and structured daily nursing reports across day, night, and 24-hour rotating shifts.',
    qualifications:
      'Licensed Registered Nurse with active regulatory body registration PIN and clinical bedside experience.',
    responsibilities:
      'Conduct patient assessments, execute supervised nursing care plans, complete attendance confirmations, and submit shift handover documentation.',
  },
  {
    slug: 'medical-doctor-home-consultations',
    title: 'Medical Doctor — Home Consultations & Care Supervision',
    professionCode: 'doctor',
    employmentTypes: ['PART_TIME', 'CONTRACTOR'],
    description:
      'Provide scheduled home physician consultations, diagnostic reviews, treatment recommendations, and multidisciplinary supervision for home-based and elderly care patients.',
    qualifications:
      'Registered Medical Doctor with valid medical council registration and home or outpatient clinical assessment experience.',
    responsibilities:
      'Evaluate patient clinical progress, advise family representatives, and guide nursing and rehabilitation care plans.',
  },
  {
    slug: 'physiotherapist-home-rehabilitation',
    title: 'Physiotherapist — Home Mobility & Recovery Programmes',
    professionCode: 'physiotherapist',
    employmentTypes: ['FULL_TIME', 'PART_TIME', 'CONTRACTOR'],
    description:
      'Deliver orthopaedic, neurological, post-surgical, and stroke rehabilitation sessions in patient homes with structured mobility progress reporting.',
    qualifications:
      'Licensed Physiotherapist with recognised clinical degree and valid allied health registration.',
    responsibilities:
      'Design progressive home rehabilitation exercises, track functional recovery milestones, and document therapy sessions.',
  },
  {
    slug: 'clinical-dietician-nutrition-care',
    title: 'Clinical Dietician — Home Nutrition & Recovery Care',
    professionCode: 'dietician',
    employmentTypes: ['PART_TIME', 'CONTRACTOR'],
    description:
      'Conduct clinical nutritional assessments and develop practical meal plans supporting chronic disease management, post-hospitalisation recovery, and healthy ageing.',
    qualifications:
      'Certified Clinical Dietician with valid allied health professional registration.',
    responsibilities:
      'Perform dietary evaluations, tailor patient meal plans, and provide ongoing nutrition progress reviews.',
  },
] as const;

export const PUBLIC_INDEXABLE_PATHS = ['/', '/request-care', '/careers'] as const;

export function normalizePathname(rawPathname: string): string {
  const pathOnly = rawPathname.split('?')[0].split('#')[0].trim();
  if (!pathOnly || pathOnly === '/') return '/';
  const normalized = pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
  return normalized.length > 1 && normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
}

export function resolveBaseUrl(input: {
  appUrl?: string | null;
  protocol?: string | null;
  host?: string | null;
}): string {
  const rawAppUrl = input.appUrl?.trim();
  if (rawAppUrl) {
    try {
      const parsed = new URL(rawAppUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed APP_URL and fall back to request host
    }
  }

  const host = input.host?.trim();
  if (host && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host)) {
    const protocol = input.protocol === 'https' ? 'https' : 'http';
    return `${protocol}://${host}`;
  }

  return 'http://localhost:3000';
}

export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildAbsoluteImageUrl(baseUrl: string, imagePath: string | null | undefined, fallbackPath: string): string {
  const candidate = imagePath?.trim() || fallbackPath;
  if (/^https?:\/\//i.test(candidate)) {
    return candidate;
  }
  const normalizedPath = candidate.startsWith('/') ? candidate : `/${candidate}`;
  return `${baseUrl}${normalizedPath}`;
}

function buildOrganizationEntity(
  baseUrl: string,
  companySettings: CompanySettings | null
): Record<string, unknown> {
  const brandName = companySettings?.company_name?.trim() || DEFAULT_BRAND_NAME;
  const organization: Record<string, unknown> = {
    '@type': ['MedicalOrganization', 'MedicalBusiness'],
    '@id': `${baseUrl}/#organization`,
    name: brandName,
    url: `${baseUrl}/`,
    description:
      companySettings?.about_overview?.trim() ||
      'Coordinated home healthcare services including home nursing, medical doctor consultations, physiotherapy, clinical dietetics, hospital bedside support, and healthcare recruitment.',
    medicalSpecialty: [
      'Nursing',
      'PrimaryCare',
      'Physiotherapy',
      'DietNutrition',
      'Geriatric',
    ],
    logo: buildAbsoluteImageUrl(baseUrl, companySettings?.logo_url, '/assets/aistudio/Elikem_10cb03e0.png'),
    image: `${baseUrl}/src/assets/images/hero_home_nursing_1796395292639.jpg`,
  };

  if (companySettings?.phone_primary?.trim()) {
    organization.telephone = companySettings.phone_primary.trim();
  }
  if (companySettings?.email_public?.trim()) {
    organization.email = companySettings.email_public.trim();
  }
  if (companySettings?.physical_address?.trim()) {
    organization.address = {
      '@type': 'PostalAddress',
      streetAddress: companySettings.physical_address.trim(),
    };
  }
  if (companySettings?.registration_number?.trim()) {
    organization.identifier = companySettings.registration_number.trim();
  }

  return organization;
}

function buildServiceCatalogEntities(
  baseUrl: string,
  services?: ServiceDefinition[]
): Record<string, unknown>[] {
  if (services && services.length > 0) {
    return services
      .filter((srv) => srv.is_published)
      .map((srv) => ({
        '@type': 'MedicalTherapy',
        name: srv.title,
        description: srv.short_description || srv.full_description || srv.title,
        provider: { '@id': `${baseUrl}/#organization` },
        url: `${baseUrl}/request-care`,
      }));
  }

  return [
    {
      '@type': 'MedicalTherapy',
      name: 'Home Nursing Care',
      description:
        'Skilled registered nursing visits, day and night shifts, post-hospitalisation support, vital observations, and wound care at home.',
      provider: { '@id': `${baseUrl}/#organization` },
      url: `${baseUrl}/request-care`,
    },
    {
      '@type': 'MedicalTherapy',
      name: 'Medical Doctor Home Consultations',
      description:
        'Scheduled physician evaluations, clinical care reviews, and family consultations conducted at home.',
      provider: { '@id': `${baseUrl}/#organization` },
      url: `${baseUrl}/request-care`,
    },
    {
      '@type': 'MedicalTherapy',
      name: 'Home Physiotherapy Services',
      description:
        'Guided orthopaedic, neurological, post-surgical, and stroke mobility rehabilitation delivered at home.',
      provider: { '@id': `${baseUrl}/#organization` },
      url: `${baseUrl}/request-care`,
    },
    {
      '@type': 'MedicalTherapy',
      name: 'Clinical Dietician Services',
      description:
        'Therapeutic nutritional assessments and tailored meal plans for recovery and chronic care.',
      provider: { '@id': `${baseUrl}/#organization` },
      url: `${baseUrl}/request-care`,
    },
    {
      '@type': 'MedicalTherapy',
      name: '24-Hour Live-In & Hospital Bedside Support',
      description:
        'Rotating 12-hour and 24-hour nursing and bedside care coverage at home or in hospital settings.',
      provider: { '@id': `${baseUrl}/#organization` },
      url: `${baseUrl}/request-care`,
    },
  ];
}

export function buildSeoMetadata(params: {
  pathname: string;
  baseUrl: string;
  companySettings?: CompanySettings | null;
  services?: ServiceDefinition[];
}): SeoMetadataResult {
  const pathname = normalizePathname(params.pathname);
  const baseUrl = params.baseUrl.replace(/\/$/, '');
  const companySettings = params.companySettings ?? null;
  const brandName = companySettings?.company_name?.trim() || DEFAULT_BRAND_NAME;
  const orgEntity = buildOrganizationEntity(baseUrl, companySettings);
  const addressCountryOrText = companySettings?.physical_address?.trim() || 'Ghana';

  if (pathname === '/request-care') {
    const title = 'Request Home Healthcare & Nursing | ELIS-McCORNIEL';
    const description =
      'Book home nursing, medical doctor consultations, physiotherapy, or 24-hour elderly care online with ELIS-McCORNIEL CONSULT LTD. Fast scheduling confirmation.';
    const canonicalUrl = `${baseUrl}/request-care`;
    const ogImage = `${baseUrl}/src/assets/images/hero_doctor_consultation_1796395293180.jpg`;

    return {
      pathname,
      title,
      description,
      keywords:
        'book home nurse, request home healthcare, medical doctor home visit, home physiotherapy booking, hospital bedside nurse, 24 hour elderly home care, ELIS-McCORNIEL',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      canonicalUrl,
      ogType: 'website',
      ogTitle: title,
      ogDescription: description,
      ogImage,
      ogSiteName: brandName,
      ogLocale: 'en_GB',
      twitterCard: 'summary_large_image',
      twitterTitle: title,
      twitterDescription: description,
      twitterImage: ogImage,
      jsonLdGraph: {
        '@context': 'https://schema.org',
        '@graph': [
          orgEntity,
          {
            '@type': 'MedicalWebPage',
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: title,
            description,
            isPartOf: { '@id': `${baseUrl}/#website` },
            about: { '@id': `${baseUrl}/#organization` },
            potentialAction: {
              '@type': 'ReserveAction',
              target: canonicalUrl,
              name: 'Request Home Healthcare Services',
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
              { '@type': 'ListItem', position: 2, name: 'Request Healthcare Services', item: canonicalUrl },
            ],
          },
          ...buildServiceCatalogEntities(baseUrl, params.services),
        ],
      },
    };
  }

  if (pathname === '/careers') {
    const title = 'Nurse & Healthcare Recruitment | ELIS-McCORNIEL';
    const description =
      'Apply for registered nurse, medical doctor, physiotherapist, and dietician positions with ELIS-McCORNIEL CONSULT LTD. Verified clinical career opportunities.';
    const canonicalUrl = `${baseUrl}/careers`;
    const ogImage = `${baseUrl}/src/assets/images/careers_team_backdrop_1796399642629.jpg`;

    const jobPostings = CLINICAL_JOB_OPENINGS.map((job) => ({
      '@type': 'JobPosting',
      '@id': `${canonicalUrl}#${job.slug}`,
      title: job.title,
      description: `${job.description} Qualifications: ${job.qualifications} Responsibilities: ${job.responsibilities}`,
      employmentType: job.employmentTypes,
      hiringOrganization: {
        '@type': 'Organization',
        name: brandName,
        sameAs: `${baseUrl}/`,
        logo: buildAbsoluteImageUrl(baseUrl, companySettings?.logo_url, '/assets/aistudio/Elikem_10cb03e0.png'),
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'GH',
          streetAddress: addressCountryOrText,
        },
      },
      industry: 'Home Healthcare & Clinical Services',
      occupationalCategory:
        job.professionCode === 'nurse'
          ? 'Registered Nurses'
          : job.professionCode === 'doctor'
            ? 'Physicians and Surgeons'
            : job.professionCode === 'physiotherapist'
              ? 'Physical Therapists'
              : 'Dietitians and Nutritionists',
      directApply: true,
      url: canonicalUrl,
    }));

    return {
      pathname,
      title,
      description,
      keywords:
        'nurse recruitment, registered nurse jobs, home care nurse hiring, healthcare recruitment, medical doctor vacancies, physiotherapist jobs, clinical dietician recruitment',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      canonicalUrl,
      ogType: 'website',
      ogTitle: title,
      ogDescription: description,
      ogImage,
      ogSiteName: brandName,
      ogLocale: 'en_GB',
      twitterCard: 'summary_large_image',
      twitterTitle: title,
      twitterDescription: description,
      twitterImage: ogImage,
      jsonLdGraph: {
        '@context': 'https://schema.org',
        '@graph': [
          orgEntity,
          {
            '@type': 'CollectionPage',
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: title,
            description,
            isPartOf: { '@id': `${baseUrl}/#website` },
            about: { '@id': `${baseUrl}/#organization` },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
              { '@type': 'ListItem', position: 2, name: 'Nurse & Healthcare Recruitment', item: canonicalUrl },
            ],
          },
          ...jobPostings,
        ],
      },
    };
  }

  const isPrivatePortal =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/family') ||
    pathname.startsWith('/professional') ||
    pathname === '/portal' ||
    pathname === '/portal/login' ||
    pathname === '/activate' ||
    pathname === '/family-activate' ||
    pathname === '/verify-documents';

  if (isPrivatePortal) {
    const portalTitle = pathname.startsWith('/admin')
      ? 'Clinical Admin Operations | ELIS-McCORNIEL'
      : pathname.startsWith('/family')
        ? 'Family Care Portal | ELIS-McCORNIEL'
        : pathname.startsWith('/professional')
          ? 'Practitioner Care Portal | ELIS-McCORNIEL'
          : pathname === '/activate'
            ? 'Practitioner Activation | ELIS-McCORNIEL'
            : pathname === '/family-activate'
              ? 'Family Portal Setup | ELIS-McCORNIEL'
              : pathname === '/verify-documents'
                ? 'Document & Fingerprint Verification | ELIS-McCORNIEL'
                : 'Staff & Family Portal Sign In | ELIS-McCORNIEL';
    const description =
      'Authorised access portal for ELIS-McCORNIEL CONSULT LTD clinical administration, practitioners, and verified family representatives.';
    const canonicalUrl = `${baseUrl}${pathname}`;
    const ogImage = `${baseUrl}/src/assets/images/portal_login_backdrop_1796398771289.jpg`;

    return {
      pathname,
      title: portalTitle,
      description,
      keywords: 'ELIS-McCORNIEL healthcare portal, clinical portal login',
      robots: 'noindex, nofollow',
      canonicalUrl,
      ogType: 'website',
      ogTitle: portalTitle,
      ogDescription: description,
      ogImage,
      ogSiteName: brandName,
      ogLocale: 'en_GB',
      twitterCard: 'summary_large_image',
      twitterTitle: portalTitle,
      twitterDescription: description,
      twitterImage: ogImage,
      jsonLdGraph: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: brandName,
        applicationCategory: 'MedicalApplication',
        operatingSystem: 'All',
        url: `${baseUrl}/`,
      },
    };
  }

  // Default Home Route (`/`)
  const title = 'ELIS-McCORNIEL | Home Healthcare & Nursing Services';
  const description =
    'Trusted home healthcare, skilled nursing care, medical doctor visits, physiotherapy, and dietician services coordinated by ELIS-McCORNIEL CONSULT LTD.';
  const canonicalUrl = `${baseUrl}/`;
  const ogImage = `${baseUrl}/src/assets/images/hero_home_nursing_1796395292639.jpg`;

  return {
    pathname: '/',
    title,
    description,
    keywords:
      'home healthcare services, home nursing care, nurse recruitment, medical doctor home consultations, physiotherapy at home, clinical dietician, 24 hour elderly care, hospital bedside care, ELIS-McCORNIEL CONSULT LTD',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    canonicalUrl,
    ogType: 'website',
    ogTitle: title,
    ogDescription: description,
    ogImage,
    ogSiteName: brandName,
    ogLocale: 'en_GB',
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: ogImage,
    jsonLdGraph: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${baseUrl}/#website`,
          url: `${baseUrl}/`,
          name: brandName,
          publisher: { '@id': `${baseUrl}/#organization` },
        },
        orgEntity,
        {
          '@type': 'WebApplication',
          '@id': `${baseUrl}/#webapp`,
          name: brandName,
          applicationCategory: 'MedicalApplication',
          operatingSystem: 'All',
          url: `${baseUrl}/`,
          description,
        },
        {
          '@type': 'OfferCatalog',
          '@id': `${baseUrl}/#services`,
          name: 'Home Healthcare & Clinical Care Services',
          itemListElement: buildServiceCatalogEntities(baseUrl, params.services).map((srv, idx) => ({
            '@type': 'Offer',
            position: idx + 1,
            itemOffered: srv,
          })),
        },
        {
          '@type': 'FAQPage',
          '@id': `${baseUrl}/#faq`,
          mainEntity: HOME_HEALTHCARE_FAQS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    },
  };
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /request-care',
    'Allow: /careers',
    'Disallow: /admin',
    'Disallow: /family',
    'Disallow: /professional',
    'Disallow: /portal',
    'Disallow: /activate',
    'Disallow: /family-activate',
    'Disallow: /api/',
    '',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(baseUrl: string, lastModifiedIso?: string): string {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const lastmod = (lastModifiedIso || new Date().toISOString()).slice(0, 10);
  const urls = [
    { loc: `${cleanBase}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${cleanBase}/request-care`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${cleanBase}/careers`, changefreq: 'weekly', priority: '0.9' },
  ];

  const entries = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function injectSeoIntoHtml(html: string, seo: SeoMetadataResult): string {
  const titleTag = `<title>${escapeHtmlAttr(seo.title)}</title>`;
  const seoHeadTags = [
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="keywords" content="${escapeHtmlAttr(seo.keywords)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:type" content="${seo.ogType}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(seo.ogSiteName)}" />`,
    `<meta property="og:locale" content="${escapeHtmlAttr(seo.ogLocale)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta name="twitter:card" content="${seo.twitterCard}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.twitterTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.twitterDescription)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(seo.twitterImage)}" />`,
    `<script id="app-structured-data" type="application/ld+json">${safeJsonLdStringify(seo.jsonLdGraph)}</script>`,
  ].join('\n    ');

  let updated = html;

  // Replace existing title
  if (/<title>[\s\S]*?<\/title>/i.test(updated)) {
    updated = updated.replace(/<title>[\s\S]*?<\/title>/i, titleTag);
  } else {
    updated = updated.replace('</head>', `    ${titleTag}\n  </head>`);
  }

  // Strip static placeholder tags that will be cleanly re-emitted
  updated = updated
    .replace(/<meta\s+name=["']description["'][\s\S]*?\/>/gi, '')
    .replace(/<meta\s+name=["']keywords["'][\s\S]*?\/>/gi, '')
    .replace(/<meta\s+name=["']robots["'][\s\S]*?\/>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][\s\S]*?\/>/gi, '')
    .replace(/<meta\s+property=["']og:(?:type|site_name|locale|url|title|description|image)["'][\s\S]*?\/>/gi, '')
    .replace(/<meta\s+name=["']twitter:(?:card|title|description|image)["'][\s\S]*?\/>/gi, '')
    .replace(/<script[^>]*id=["']app-structured-data["'][^>]*>[\s\S]*?<\/script>/gi, '');

  return updated.replace('</head>', `    ${seoHeadTags}\n  </head>`);
}
