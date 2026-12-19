import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_FINGERPRINT_DATA_URL_LENGTH,
  RECRUITMENT_MAX_FILE_BYTES,
  areAllRecruitmentDocsUploaded,
  buildApprovalSmsMessage,
  buildRecruitmentStoragePath,
  buildVerificationFormStoragePath,
  formatFileSize,
  getFilenameFromStoragePath,
  getMissingRecruitmentDocs,
  isSafePngDataUrl,
  isSafeRecruitmentStoragePath,
  parseRecruitmentDocuments,
  serializeRecruitmentDocuments,
  validateRecruitmentFile,
  validateVerificationFormFile,
} from './recruitmentDocs';

test('validateRecruitmentFile enforces Word or PDF documents for CV slot', () => {
  const docx = validateRecruitmentFile('cv', {
    name: 'Ama_Mensah_CV.docx',
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: 48_000,
  });
  assert.equal(docx.ok, true);
  if (docx.ok) {
    assert.equal(
      docx.contentType,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
  }

  const docNoMime = validateRecruitmentFile('cv', {
    name: 'Legacy_Resume.DOC',
    type: '',
    size: 32_000,
  });
  assert.equal(docNoMime.ok, true);
  if (docNoMime.ok) {
    assert.equal(docNoMime.contentType, 'application/msword');
  }

  const pdfAccepted = validateRecruitmentFile('cv', {
    name: 'CV.pdf',
    type: 'application/pdf',
    size: 12_000,
  });
  assert.equal(pdfAccepted.ok, true);
  if (pdfAccepted.ok) {
    assert.equal(pdfAccepted.contentType, 'application/pdf');
  }

  const pdfNoMimeAccepted = validateRecruitmentFile('cv', {
    name: 'Resume.PDF',
    type: '',
    size: 24_000,
  });
  assert.equal(pdfNoMimeAccepted.ok, true);
  if (pdfNoMimeAccepted.ok) {
    assert.equal(pdfNoMimeAccepted.contentType, 'application/pdf');
  }

  const imageRejected = validateRecruitmentFile('cv', {
    name: 'cv_photo.png',
    type: 'image/png',
    size: 12_000,
  });
  assert.equal(imageRejected.ok, false);

  const mimeSpoofRejected = validateRecruitmentFile('cv', {
    name: 'fake.docx',
    type: 'application/x-msdownload',
    size: 12_000,
  });
  assert.equal(mimeSpoofRejected.ok, false);
});

test('validateRecruitmentFile enforces PDF only for Licence slot', () => {
  const ok = validateRecruitmentFile('licence', {
    name: 'NMC_Licence_2026.pdf',
    type: 'application/pdf',
    size: 120_000,
  });
  assert.equal(ok.ok, true);

  const imgRejected = validateRecruitmentFile('licence', {
    name: 'licence.png',
    type: 'image/png',
    size: 80_000,
  });
  assert.equal(imgRejected.ok, false);
});

test('validateRecruitmentFile allows JPG, PNG, PDF for Passport slot and enforces size limits', () => {
  assert.equal(
    validateRecruitmentFile('passport', {
      name: 'passport.jpg',
      type: 'image/jpeg',
      size: 250_000,
    }).ok,
    true
  );
  assert.equal(
    validateRecruitmentFile('passport', {
      name: 'passport.png',
      type: 'image/png',
      size: 250_000,
    }).ok,
    true
  );
  assert.equal(
    validateRecruitmentFile('passport', {
      name: 'passport.pdf',
      type: 'application/pdf',
      size: 250_000,
    }).ok,
    true
  );
  assert.equal(
    validateRecruitmentFile('passport', {
      name: 'passport.webp',
      type: 'image/webp',
      size: 250_000,
    }).ok,
    false
  );
  assert.equal(
    validateRecruitmentFile('passport', {
      name: 'empty.png',
      type: 'image/png',
      size: 0,
    }).ok,
    false
  );
  assert.equal(
    validateRecruitmentFile('passport', {
      name: 'huge.pdf',
      type: 'application/pdf',
      size: RECRUITMENT_MAX_FILE_BYTES + 1,
    }).ok,
    false
  );
});

test('storage path builder and safety validator block traversal and unsafe URLs', () => {
  const path = buildRecruitmentStoragePath('cv', '../../my cv (final).docx', 1700000000000, 'ab12cd34');
  assert.equal(path, 'applications/cv/1700000000000_ab12cd34_my_cv_final_.docx');
  assert.equal(isSafeRecruitmentStoragePath(path), true);
  assert.equal(isSafeRecruitmentStoragePath('applications/1700000000000_legacy.pdf'), true);

  const verPath = buildVerificationFormStoragePath('app-123', '../Verification Form.pdf', 1700000000000, 'xy99zz11');
  assert.equal(verPath, 'verifications/app-123/1700000000000_xy99zz11_Verification_Form.pdf');
  assert.equal(isSafeRecruitmentStoragePath(verPath), true);

  assert.equal(isSafeRecruitmentStoragePath('verifications/app-123/../secret.pdf'), false);
  assert.equal(isSafeRecruitmentStoragePath('applications/cv/../secret.pdf'), false);
  assert.equal(isSafeRecruitmentStoragePath('/etc/passwd'), false);
  assert.equal(isSafeRecruitmentStoragePath('https://evil.com/file.pdf'), false);
  assert.equal(isSafeRecruitmentStoragePath('javascript:alert(1)'), false);
  assert.equal(isSafeRecruitmentStoragePath('other-folder/file.pdf'), false);
});

test('serializeRecruitmentDocuments and parseRecruitmentDocuments round-trip cleanly and stay legacy-compatible', () => {
  const validHash = 'a'.repeat(64);
  const validDigest = 'b'.repeat(64);
  const samplePng = 'data:image/png;base64,iVBORw0KGgo=';

  const serialized = serializeRecruitmentDocuments({
    cv: 'applications/cv/1700000000000_a1b2c3d4_resume.docx',
    licence: 'applications/licence/1700000000001_e5f6g7h8_nmc.pdf',
    passport: 'applications/passport/1700000000002_i9j0k1l2_id.jpg',
    verification: {
      verification_reference: 'EMC-VER-2026-0001',
      token_hash: validHash,
      verification_form_path: 'verifications/app1/1700000000003_z9y8x7w6_form.pdf',
      verification_form_name: 'Onboarding_Verification.pdf',
      approval_note: 'Please confirm your details.',
      status: 'verified',
      expires_at: '2026-12-26T00:00:00.000Z',
      finger_label: 'Right Thumb',
      full_name_confirmed: 'Ama Mensah',
      declaration_accepted: true,
      fingerprint_digest: validDigest,
      fingerprint_data_url: samplePng,
      verified_at: '2026-12-19T12:00:00.000Z',
    },
  });
  assert.ok(serialized);
  assert.deepEqual(parseRecruitmentDocuments(serialized), {
    cv: 'applications/cv/1700000000000_a1b2c3d4_resume.docx',
    licence: 'applications/licence/1700000000001_e5f6g7h8_nmc.pdf',
    passport: 'applications/passport/1700000000002_i9j0k1l2_id.jpg',
    verification: {
      verification_reference: 'EMC-VER-2026-0001',
      token_hash: validHash,
      verification_form_path: 'verifications/app1/1700000000003_z9y8x7w6_form.pdf',
      verification_form_name: 'Onboarding_Verification.pdf',
      approval_note: 'Please confirm your details.',
      status: 'verified',
      expires_at: '2026-12-26T00:00:00.000Z',
      finger_label: 'Right Thumb',
      full_name_confirmed: 'Ama Mensah',
      declaration_accepted: true,
      fingerprint_digest: validDigest,
      fingerprint_data_url: samplePng,
      verified_at: '2026-12-19T12:00:00.000Z',
    },
  });

  // Malformed hash or unsafe fingerprint image URLs are dropped silently
  const stripped = serializeRecruitmentDocuments({
    verification: {
      token_hash: 'not-a-sha256',
      fingerprint_digest: 'bad',
      fingerprint_data_url: 'data:image/svg+xml;base64,PHN2Zz4=',
      verification_form_path: 'https://evil.example/form.pdf',
    },
  });
  assert.equal(stripped, null);

  assert.equal(serializeRecruitmentDocuments({}), null);
  assert.deepEqual(parseRecruitmentDocuments('applications/1700000000000_old_cv.pdf'), {
    legacy: 'applications/1700000000000_old_cv.pdf',
  });
  assert.deepEqual(parseRecruitmentDocuments('invalid-json{'), {});
  assert.equal(
    getFilenameFromStoragePath('applications/cv/1700000000000_a1b2c3d4_resume.docx'),
    'resume.docx'
  );
  assert.equal(formatFileSize(1536), '1.5 KB');
});

test('validateVerificationFormFile accepts PDF, Word, JPG, PNG and rejects disallowed types', () => {
  assert.equal(
    validateVerificationFormFile({
      name: 'form.pdf',
      type: 'application/pdf',
      size: 50_000,
    }).ok,
    true
  );
  assert.equal(
    validateVerificationFormFile({
      name: 'form.docx',
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 40_000,
    }).ok,
    true
  );
  assert.equal(
    validateVerificationFormFile({
      name: 'form.doc',
      type: 'application/msword',
      size: 40_000,
    }).ok,
    true
  );
  assert.equal(
    validateVerificationFormFile({
      name: 'form.jpg',
      type: 'image/jpeg',
      size: 40_000,
    }).ok,
    true
  );
  assert.equal(
    validateVerificationFormFile({
      name: 'form.png',
      type: 'image/png',
      size: 40_000,
    }).ok,
    true
  );
  assert.equal(
    validateVerificationFormFile({
      name: 'form.exe',
      type: 'application/octet-stream',
      size: 40_000,
    }).ok,
    false
  );
  assert.equal(
    validateVerificationFormFile({
      name: 'form.pdf',
      type: 'application/pdf',
      size: RECRUITMENT_MAX_FILE_BYTES + 10,
    }).ok,
    false
  );
});

test('isSafePngDataUrl and buildApprovalSmsMessage enforce strict format and include verification link', () => {
  assert.equal(isSafePngDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafePngDataUrl('data:image/jpeg;base64,/9j/4AAQ='), false);
  assert.equal(isSafePngDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafePngDataUrl('javascript:alert(1)'), false);
  assert.equal(
    isSafePngDataUrl(`data:image/png;base64,${'A'.repeat(MAX_FINGERPRINT_DATA_URL_LENGTH)}`),
    false
  );

  const sms = buildApprovalSmsMessage({
    applicantName: 'Ama Mensah',
    applicationReference: 'EMC-REC-2026-0042',
    verificationLink: 'https://elismccorniel.com/verify-documents?token=abc123',
  });
  assert.ok(sms.includes('ELIS-McCORNIEL CONSULT LTD'));
  assert.ok(sms.includes('Ama'));
  assert.ok(sms.includes('EMC-REC-2026-0042'));
  assert.ok(sms.includes('https://elismccorniel.com/verify-documents?token=abc123'));
  assert.ok(sms.toLowerCase().includes('approved'));
  assert.ok(sms.toLowerCase().includes('fingerprint'));
});

test('getMissingRecruitmentDocs and areAllRecruitmentDocsUploaded require all 3 distinct slot uploads', () => {
  const cvPath = 'applications/cv/1700000000000_a1b2c3d4_cv.docx';
  const licencePath = 'applications/licence/1700000000001_e5f6g7h8_licence.pdf';
  const passportPath = 'applications/passport/1700000000002_i9j0k1l2_passport.jpg';

  assert.deepEqual(getMissingRecruitmentDocs({}), ['cv', 'licence', 'passport']);
  assert.equal(areAllRecruitmentDocsUploaded({}), false);

  assert.deepEqual(getMissingRecruitmentDocs({ cv: cvPath }), ['licence', 'passport']);
  assert.deepEqual(
    getMissingRecruitmentDocs({ cv: cvPath, licence: licencePath }),
    ['passport']
  );

  // Rejects reusing a path from the wrong slot
  assert.deepEqual(
    getMissingRecruitmentDocs({ cv: cvPath, licence: cvPath, passport: passportPath }),
    ['licence']
  );

  // Rejects unsafe/traversal paths
  assert.deepEqual(
    getMissingRecruitmentDocs({
      cv: 'applications/cv/../secret.docx',
      licence: licencePath,
      passport: passportPath,
    }),
    ['cv']
  );

  assert.deepEqual(
    getMissingRecruitmentDocs({ cv: cvPath, licence: licencePath, passport: passportPath }),
    []
  );
  assert.equal(
    areAllRecruitmentDocsUploaded({ cv: cvPath, licence: licencePath, passport: passportPath }),
    true
  );
});
