import React, { useEffect } from 'react';
import type { CompanySettings, ServiceDefinition } from '../types/database';
import { CANONICAL_SITE_URL, buildSeoMetadata, safeJsonLdStringify } from '../utils/seo';

interface SeoHeadManagerProps {
  path: string;
  companySettings: CompanySettings | null;
  services?: ServiceDefinition[];
}

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let meta = document.head.querySelector(`meta[${selectorAttr}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(selectorAttr, attrValue);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertAlternateHreflang(hreflang: string, href: string): void {
  let link = document.head.querySelector(
    `link[rel="alternate"][hreflang="${hreflang}"]`
  ) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', hreflang);
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLdScript(data: Record<string, unknown>): void {
  let script = document.getElementById('app-structured-data') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'app-structured-data';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = safeJsonLdStringify(data);
}

export const SeoHeadManager: React.FC<SeoHeadManagerProps> = ({
  path,
  companySettings,
  services,
}) => {
  useEffect(() => {
    const seo = buildSeoMetadata({
      pathname: path,
      baseUrl: CANONICAL_SITE_URL,
      companySettings,
      services,
    });

    document.title = seo.title;

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'keywords', seo.keywords);
    upsertMetaTag('name', 'author', seo.ogSiteName);
    upsertMetaTag('name', 'application-name', 'ELIS-McCORNIEL');
    upsertMetaTag('name', 'robots', seo.robots);
    upsertMetaTag('name', 'googlebot', seo.robots);
    upsertMetaTag('name', 'bingbot', seo.robots);
    upsertMetaTag('name', 'geo.region', 'GH-AA');
    upsertMetaTag('name', 'geo.placename', 'Accra, Ghana');

    upsertCanonicalLink(seo.canonicalUrl);
    upsertAlternateHreflang('en', seo.canonicalUrl);
    upsertAlternateHreflang('en-GH', seo.canonicalUrl);
    upsertAlternateHreflang('x-default', seo.canonicalUrl);

    upsertMetaTag('property', 'og:type', seo.ogType);
    upsertMetaTag('property', 'og:site_name', seo.ogSiteName);
    upsertMetaTag('property', 'og:locale', seo.ogLocale);
    upsertMetaTag('property', 'og:url', seo.canonicalUrl);
    upsertMetaTag('property', 'og:title', seo.ogTitle);
    upsertMetaTag('property', 'og:description', seo.ogDescription);
    upsertMetaTag('property', 'og:image', seo.ogImage);
    upsertMetaTag('property', 'og:image:alt', seo.ogImageAlt);

    upsertMetaTag('name', 'twitter:card', seo.twitterCard);
    upsertMetaTag('name', 'twitter:url', seo.canonicalUrl);
    upsertMetaTag('name', 'twitter:title', seo.twitterTitle);
    upsertMetaTag('name', 'twitter:description', seo.twitterDescription);
    upsertMetaTag('name', 'twitter:image', seo.twitterImage);
    upsertMetaTag('name', 'twitter:image:alt', seo.twitterImageAlt);

    upsertJsonLdScript(seo.jsonLdGraph);
  }, [path, companySettings, services]);

  return null;
};
