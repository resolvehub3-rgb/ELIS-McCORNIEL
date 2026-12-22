import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildAiCatalogJson,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSeoMetadata,
  buildSitemapXml,
  CANONICAL_SITE_URL,
  CLINICAL_JOB_OPENINGS,
  HOME_HEALTHCARE_FAQS,
  injectSeoIntoHtml,
  normalizePathname,
  OFFICIAL_ADDRESS,
  OFFICIAL_ADDRESS_DISPLAY,
  OFFICIAL_INSTAGRAM_URL,
  OFFICIAL_TELEPHONE,
  OFFICIAL_TIKTOK_URL,
  resolveBaseUrl,
  safeJsonLdStringify,
} from './seo';
import type { CompanySettings, ServiceDefinition } from '../types/database';

test('normalizePathname normalizes trailing slashes, queries, and empty strings', () => {
  assert.equal(normalizePathname(''), '/');
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('/careers/'), '/careers');
  assert.equal(normalizePathname('/request-care?ref=123#top'), '/request-care');
});

test('resolveBaseUrl prioritizes valid APP_URL and validates host headers', () => {
  assert.equal(
    resolveBaseUrl({ appUrl: 'https://care.elismccorniel.com/app', host: 'localhost:3000' }),
    'https://care.elismccorniel.com'
  );
  assert.equal(
    resolveBaseUrl({ appUrl: 'not-a-url', protocol: 'https', host: 'app.example.com' }),
    'https://app.example.com'
  );
  assert.equal(
    resolveBaseUrl({ appUrl: '', protocol: 'http', host: 'evil.com/<script>' }),
    'http://localhost:3000'
  );
});

test('public routes stay within Google snippet title (30-60) and description (120-160) budgets', () => {
  const routes = ['/', '/request-care', '/careers'];
  for (const pathname of routes) {
    const seo = buildSeoMetadata({
      pathname,
      baseUrl: 'https://care.elismccorniel.com',
    });
    assert.ok(
      seo.title.length >= 30 && seo.title.length <= 60,
      `Expected ${pathname} title length 30-60, got ${seo.title.length}: "${seo.title}"`
    );
    assert.ok(
      seo.description.length >= 120 && seo.description.length <= 160,
      `Expected ${pathname} description length 120-160, got ${seo.description.length}: "${seo.description}"`
    );
    assert.match(seo.robots, /^index, follow/);
    assert.equal(seo.canonicalUrl, `https://care.elismccorniel.com${pathname === '/' ? '/' : pathname}`);
  }
});

test('protected portals and login routes emit noindex, nofollow directives', () => {
  for (const pathname of ['/admin', '/admin/requests', '/family', '/professional', '/portal/login', '/activate']) {
    const seo = buildSeoMetadata({
      pathname,
      baseUrl: 'https://care.elismccorniel.com',
    });
    assert.equal(seo.robots, 'noindex, nofollow', `Expected noindex for ${pathname}`);
  }
});

test('careers route emits Schema.org JobPosting items for nurses and allied clinicians without fake salaries', () => {
  const seo = buildSeoMetadata({
    pathname: '/careers',
    baseUrl: 'https://care.elismccorniel.com',
  });
  const graph = seo.jsonLdGraph['@graph'] as Array<Record<string, unknown>>;
  const jobs = graph.filter((item) => item['@type'] === 'JobPosting');
  assert.equal(jobs.length, CLINICAL_JOB_OPENINGS.length);
  assert.ok(jobs.some((j) => String(j.title).includes('Registered Nurse')));
  for (const job of jobs) {
    assert.equal('baseSalary' in job, false);
    const org = job.hiringOrganization as Record<string, unknown>;
    assert.deepEqual(org.sameAs, [
      'https://care.elismccorniel.com/',
      OFFICIAL_INSTAGRAM_URL,
      OFFICIAL_TIKTOK_URL,
    ]);
  }
  const orgNodes = graph.filter((item) => item['@id'] === 'https://care.elismccorniel.com/#organization');
  assert.equal(orgNodes.length, 1);
});

test('home route hydrates real Supabase companySettings and services into JSON-LD without fabricating unconfigured fields', () => {
  const unconfigured = buildSeoMetadata({
    pathname: '/',
    baseUrl: 'https://care.elismccorniel.com',
    companySettings: null,
  });
  const unconfiguredGraph = unconfigured.jsonLdGraph['@graph'] as Array<Record<string, unknown>>;
  const unconfiguredOrg = unconfiguredGraph.find((item) => item['@id'] === 'https://care.elismccorniel.com/#organization')!;
  assert.equal(unconfiguredOrg.telephone, OFFICIAL_TELEPHONE);
  assert.deepEqual(unconfiguredOrg.address, {
    '@type': 'PostalAddress',
    streetAddress: 'GO-0923-7545',
    addressLocality: 'Shai Osudoku',
    addressRegion: 'Greater Accra',
    addressCountry: 'GH',
  });
  assert.deepEqual(unconfiguredOrg.address, OFFICIAL_ADDRESS);
  assert.equal('priceRange' in unconfiguredOrg, false);
  assert.equal('email' in unconfiguredOrg, false);
  assert.deepEqual(unconfiguredOrg.sameAs, [
    'https://care.elismccorniel.com/',
    OFFICIAL_INSTAGRAM_URL,
    OFFICIAL_TIKTOK_URL,
  ]);
  assert.equal(
    unconfiguredGraph.filter((item) => item['@id'] === 'https://care.elismccorniel.com/#organization').length,
    1
  );

  const settings: CompanySettings = {
    id: 'cs-1',
    company_name: 'ELIS-McCORNIEL CONSULT LTD',
    manager_name: 'Francis Elikem Kosi Mawusi',
    tagline: null,
    about_overview: 'Coordinated clinical home care.',
    vision: null,
    mission: null,
    core_values: null,
    healthcare_approach: null,
    professional_standards: null,
    phone_primary: '+233 24 000 0000',
    phone_secondary: '+233 24 000 0000',
    email_public: 'care@elismccorniel.example',
    physical_address: 'Accra, Ghana',
    registration_number: 'CS-12345',
    license_number: null,
    logo_url: null,
    operational_timezone: 'Africa/Accra',
    sasusync_sender_id: null,
    sasusync_mode: 'sandbox',
    sasusync_low_balance_alert: false,
    sasusync_last_balance_note: null,
    configuration_status: 'active',
  };

  const services: ServiceDefinition[] = [
    {
      id: 'srv-1',
      slug: 'home-nursing',
      title: 'Home Nursing Care',
      short_description: 'Licensed bedside and post-op nursing at home.',
      full_description: null,
      care_delivery_modes: ['Visits'],
      is_published: true,
      display_order: 1,
    },
  ];

  const hydrated = buildSeoMetadata({
    pathname: '/',
    baseUrl: 'https://care.elismccorniel.com',
    companySettings: settings,
    services,
  });
  const graph = hydrated.jsonLdGraph['@graph'] as Array<Record<string, unknown>>;
  const org = graph.find((item) => item['@id'] === 'https://care.elismccorniel.com/#organization')!;
  assert.equal(org.telephone, '+233 24 000 0000');
  assert.equal(org.email, 'care@elismccorniel.example');
  assert.equal('priceRange' in org, false);
  assert.deepEqual(org.address, { '@type': 'PostalAddress', streetAddress: 'Accra, Ghana' });

  const faq = graph.find((item) => item['@type'] === 'FAQPage')!;
  const questions = faq.mainEntity as Array<Record<string, unknown>>;
  assert.equal(questions.length, HOME_HEALTHCARE_FAQS.length);
});

test('safeJsonLdStringify escapes closing script tags to prevent XSS', () => {
  const serialized = safeJsonLdStringify({
    name: 'Test </script><script>alert(1)</script> & Co',
  });
  assert.equal(serialized.includes('</script>'), false);
  assert.ok(serialized.includes('\\u003c/script\\u003e'));
  assert.ok(serialized.includes('\\u0026'));
});

test('buildRobotsTxt and buildSitemapXml list public routes and disallow private portals', () => {
  const robots = buildRobotsTxt('https://care.elismccorniel.com/');
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Allow: \/request-care/);
  assert.match(robots, /Allow: \/careers/);
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Sitemap: https:\/\/care\.elismccorniel\.com\/sitemap\.xml/);

  const sitemap = buildSitemapXml('https://care.elismccorniel.com/', '2026-12-17T06:00:00Z');
  assert.match(sitemap, /<loc>https:\/\/care\.elismccorniel\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/care\.elismccorniel\.com\/request-care<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/care\.elismccorniel\.com\/careers<\/loc>/);
  assert.equal(sitemap.includes('/admin'), false);
});

test('injectSeoIntoHtml updates head title, canonical, og tags, crawler tags, hreflang, and JSON-LD cleanly', () => {
  const template = `<!doctype html><html><head><title>Old</title><meta name="description" content="Old" /></head><body></body></html>`;
  const seo = buildSeoMetadata({
    pathname: '/careers',
    baseUrl: 'https://www.elismccornielconsultltd.com',
  });
  const result = injectSeoIntoHtml(template, seo);
  assert.ok(result.includes('<title>Nursing Recruitment &amp; Healthcare Jobs | ELIS-McCORNIEL</title>'));
  assert.ok(result.includes('<link rel="canonical" href="https://www.elismccornielconsultltd.com/careers" />'));
  assert.ok(result.includes('<link rel="alternate" hreflang="en-GH" href="https://www.elismccornielconsultltd.com/careers" />'));
  assert.ok(result.includes('<meta name="googlebot" content="index, follow'));
  assert.ok(result.includes('<meta name="bingbot" content="index, follow'));
  assert.ok(result.includes('<meta property="og:image:alt" content='));
  assert.ok(result.includes('<script id="app-structured-data" type="application/ld+json">'));
  assert.ok(result.includes('Elis-McCorniel Consult'));
  assert.ok(result.includes(OFFICIAL_INSTAGRAM_URL));
  assert.ok(result.includes(OFFICIAL_TIKTOK_URL));
  assert.ok(result.includes('data-lcp-preload="true"'));
  assert.ok(result.includes('careers_team_backdrop_1796399642629-640.webp'));
  assert.equal(result.includes('<title>Old</title>'), false);
});

test('buildLlmsTxt and buildAiCatalogJson emit valid ARD v1.0 discovery resources using real public routes', () => {
  const llms = buildLlmsTxt('https://www.elismccornielconsultltd.com/');
  assert.match(llms, /^# ELIS-McCORNIEL CONSULT LTD/m);
  assert.ok(llms.includes('https://www.elismccornielconsultltd.com/request-care'));
  assert.ok(llms.includes('https://www.elismccornielconsultltd.com/careers'));
  assert.ok(llms.includes(OFFICIAL_INSTAGRAM_URL));
  assert.ok(llms.includes(OFFICIAL_TIKTOK_URL));
  assert.equal(llms.includes('/admin'), false);

  const catalog = buildAiCatalogJson('https://www.elismccornielconsultltd.com/') as {
    specVersion: string;
    host: { displayName: string; identifier: string };
    entries: Array<{ identifier: string; displayName: string; type: string; url: string }>;
  };
  assert.equal(catalog.specVersion, '1.0');
  assert.equal(catalog.host.identifier, 'did:web:www.elismccornielconsultltd.com');
  assert.ok(Array.isArray(catalog.entries) && catalog.entries.length >= 4);
  for (const entry of catalog.entries) {
    assert.match(entry.identifier, /^urn:air:elismccornielconsultltd\.com:/);
    assert.ok(entry.url.startsWith('https://www.elismccornielconsultltd.com/'));
    assert.equal(entry.url.includes('/admin'), false);
  }
});

test('static index.html #organization JSON-LD exactly matches dynamic buildSeoMetadata output', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const scriptMatches = [
    ...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];
  assert.equal(scriptMatches.length, 1, 'Expected exactly one JSON-LD script in index.html');
  const parsed = JSON.parse(scriptMatches[0][1].trim()) as {
    '@graph': Array<Record<string, unknown>>;
  };
  const staticOrgs = parsed['@graph'].filter(
    (node) => node['@id'] === `${CANONICAL_SITE_URL}/#organization`
  );
  assert.equal(staticOrgs.length, 1, 'Expected exactly one #organization entity in index.html');

  const dynamicHome = buildSeoMetadata({
    pathname: '/',
    baseUrl: CANONICAL_SITE_URL,
    companySettings: null,
  });
  const dynamicGraph = dynamicHome.jsonLdGraph['@graph'] as Array<Record<string, unknown>>;
  const dynamicOrgs = dynamicGraph.filter(
    (node) => node['@id'] === `${CANONICAL_SITE_URL}/#organization`
  );
  assert.equal(dynamicOrgs.length, 1, 'Expected exactly one #organization entity in dynamic home');
  assert.deepEqual(staticOrgs[0], dynamicOrgs[0]);
  assert.equal('priceRange' in staticOrgs[0], false);
});

test('companySettings containing GO-0923-7545 or local phone format preserves full confirmed address and E.164 telephone', () => {
  const partialSettings: CompanySettings = {
    id: 'cs-live',
    company_name: 'ELIS-McCORNIEL CONSULT LTD',
    manager_name: 'Francis Elikem Kosi Mawusi',
    tagline: null,
    about_overview: null,
    vision: null,
    mission: null,
    core_values: null,
    healthcare_approach: null,
    professional_standards: null,
    phone_primary: '055 453 0752',
    phone_secondary: null,
    email_public: null,
    physical_address: OFFICIAL_ADDRESS_DISPLAY,
    registration_number: null,
    license_number: null,
    logo_url: null,
    operational_timezone: 'Africa/Accra',
    sasusync_sender_id: null,
    sasusync_mode: 'sandbox',
    sasusync_low_balance_alert: false,
    sasusync_last_balance_note: null,
    configuration_status: 'active',
  };

  for (const pathname of ['/', '/request-care', '/careers']) {
    const seo = buildSeoMetadata({
      pathname,
      baseUrl: CANONICAL_SITE_URL,
      companySettings: partialSettings,
    });
    const graph = seo.jsonLdGraph['@graph'] as Array<Record<string, unknown>>;
    const orgs = graph.filter((item) => item['@id'] === `${CANONICAL_SITE_URL}/#organization`);
    assert.equal(orgs.length, 1, `Expected 1 #organization node on ${pathname}`);
    assert.equal(orgs[0].telephone, OFFICIAL_TELEPHONE);
    assert.deepEqual(orgs[0].address, OFFICIAL_ADDRESS);
    assert.equal('priceRange' in orgs[0], false);
    assert.deepEqual(orgs[0].sameAs, [
      `${CANONICAL_SITE_URL}/`,
      OFFICIAL_INSTAGRAM_URL,
      OFFICIAL_TIKTOK_URL,
    ]);

    if (pathname === '/careers') {
      const jobs = graph.filter((item) => item['@type'] === 'JobPosting');
      assert.ok(jobs.length > 0);
      for (const job of jobs) {
        const place = job.jobLocation as { address: Record<string, string> };
        assert.deepEqual(place.address, OFFICIAL_ADDRESS);
      }
    }
  }
});
