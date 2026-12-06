import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWhatsAppDeepLink,
  extractGroundedSources,
  resolveCompanyWhatsAppNumber,
  sanitizeExternalHttpUrl,
  sanitizeWhatsAppNumber,
} from './complianceAndWhatsapp';

test('sanitizeExternalHttpUrl allows only http/https URLs', () => {
  assert.equal(sanitizeExternalHttpUrl('https://hefra.gov.gh/standards'), 'https://hefra.gov.gh/standards');
  assert.equal(sanitizeExternalHttpUrl('http://example.com/update'), 'http://example.com/update');
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<script>'), null);
  assert.equal(sanitizeExternalHttpUrl(''), null);
});

test('extractGroundedSources extracts deduplicated verified links', () => {
  const sources = extractGroundedSources([
    { web: { uri: 'https://www.moh.gov.gh/guidelines', title: 'Ministry of Health Guidelines' } },
    { web: { uri: 'https://www.moh.gov.gh/guidelines', title: 'Duplicate Entry' } },
    { web: { uri: 'javascript:alert(1)', title: 'Malicious Link' } },
    { web: { uri: 'https://nmc.gov.gh/licensing', title: 'NMC Ghana Licensing' } },
  ]);

  assert.equal(sources.length, 2);
  assert.deepEqual(sources[0], {
    title: 'Ministry of Health Guidelines',
    uri: 'https://www.moh.gov.gh/guidelines',
    domain: 'moh.gov.gh',
  });
  assert.deepEqual(sources[1], {
    title: 'NMC Ghana Licensing',
    uri: 'https://nmc.gov.gh/licensing',
    domain: 'nmc.gov.gh',
  });
});

test('sanitizeWhatsAppNumber normalizes Ghana local and international formats', () => {
  assert.equal(sanitizeWhatsAppNumber('024 123 4567'), '233241234567');
  assert.equal(sanitizeWhatsAppNumber('+233 30 200 1122'), '233302001122');
  assert.equal(sanitizeWhatsAppNumber('00233201112233'), '233201112233');
  assert.equal(sanitizeWhatsAppNumber('12345'), null);
  assert.equal(sanitizeWhatsAppNumber(''), null);
});

test('resolveCompanyWhatsAppNumber prefers secondary WhatsApp care line over primary phone', () => {
  assert.equal(
    resolveCompanyWhatsAppNumber({
      phone_primary: '+233 30 111 1111',
      phone_secondary: '024 987 6543',
    }),
    '233249876543'
  );
  assert.equal(
    resolveCompanyWhatsAppNumber({
      phone_primary: '+233 30 111 1111',
      phone_secondary: null,
    }),
    '233301111111'
  );
  assert.equal(resolveCompanyWhatsAppNumber(null), null);
});

test('buildWhatsAppDeepLink encodes message and validates number', () => {
  assert.equal(
    buildWhatsAppDeepLink('024 555 0199', 'Hello ELIS-McCORNIEL Care Desk'),
    'https://wa.me/233245550199?text=Hello%20ELIS-McCORNIEL%20Care%20Desk'
  );
  assert.equal(buildWhatsAppDeepLink(null, 'Hello'), null);
});
