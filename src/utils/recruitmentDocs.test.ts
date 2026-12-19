import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RECRUITMENT_MAX_FILE_BYTES,
  buildRecruitmentStoragePath,
  formatFileSize,
  getFilenameFromStoragePath,
  isSafeRecruitmentStoragePath,
  parseRecruitmentDocuments,
  serializeRecruitmentDocuments,
  validateRecruitmentFile,
} from './recruitmentDocs';

test('validateRecruitmentFile enforces Word documents for CV slot', () => {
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

  const pdfRejected = validateRecruitmentFile('cv', {
    name: 'CV.pdf',
    type: 'application/pdf',
    size: 12_000,
  });
  assert.equal(pdfRejected.ok, false);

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

  assert.equal(isSafeRecruitmentStoragePath('applications/cv/../secret.pdf'), false);
  assert.equal(isSafeRecruitmentStoragePath('/etc/passwd'), false);
  assert.equal(isSafeRecruitmentStoragePath('https://evil.com/file.pdf'), false);
  assert.equal(isSafeRecruitmentStoragePath('javascript:alert(1)'), false);
  assert.equal(isSafeRecruitmentStoragePath('other-folder/file.pdf'), false);
});

test('serializeRecruitmentDocuments and parseRecruitmentDocuments round-trip cleanly and stay legacy-compatible', () => {
  const serialized = serializeRecruitmentDocuments({
    cv: 'applications/cv/1700000000000_a1b2c3d4_resume.docx',
    licence: 'applications/licence/1700000000001_e5f6g7h8_nmc.pdf',
    passport: 'applications/passport/1700000000002_i9j0k1l2_id.jpg',
  });
  assert.ok(serialized);
  assert.deepEqual(parseRecruitmentDocuments(serialized), {
    cv: 'applications/cv/1700000000000_a1b2c3d4_resume.docx',
    licence: 'applications/licence/1700000000001_e5f6g7h8_nmc.pdf',
    passport: 'applications/passport/1700000000002_i9j0k1l2_id.jpg',
  });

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
