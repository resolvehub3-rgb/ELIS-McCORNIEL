import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLLABORATING_MOU_CLAUSES,
  COLLABORATING_MOU_HEADER,
  buildAdminCollaboratingMouSmsMessage,
  getDefaultProfessionalCategory,
  getDefaultRegistrationBody,
  isCollaboratingProfessionalRole,
  validateCollaboratingMouFields,
} from './collaboratingMou';

test('isCollaboratingProfessionalRole includes doctors, physiotherapists, dieticians, and other roles only', () => {
  assert.equal(isCollaboratingProfessionalRole('doctor'), true);
  assert.equal(isCollaboratingProfessionalRole('physiotherapist'), true);
  assert.equal(isCollaboratingProfessionalRole('dietician'), true);
  assert.equal(isCollaboratingProfessionalRole('other'), true);
  assert.equal(isCollaboratingProfessionalRole('nurse'), false);
  assert.equal(isCollaboratingProfessionalRole('  NURSE  '), false);
  assert.equal(isCollaboratingProfessionalRole(''), false);
});

test('COLLABORATING_MOU_CLAUSES preserves all 16 verbatim clauses and company signatory', () => {
  assert.equal(COLLABORATING_MOU_CLAUSES.length, 16);
  assert.equal(COLLABORATING_MOU_CLAUSES[0].title, 'INTRODUCTION');
  assert.equal(COLLABORATING_MOU_CLAUSES[15].title, 'DECLARATION AND ACCEPTANCE');
  assert.equal(COLLABORATING_MOU_HEADER.companySignatoryName, 'Francis Elikem Kosi Mawusi');
  assert.equal(COLLABORATING_MOU_HEADER.companySignatoryPosition, 'Manager');
  assert.equal(COLLABORATING_MOU_HEADER.endMarker, 'END OF MEMORANDUM OF UNDERSTANDING');
  assert.equal(getDefaultRegistrationBody('doctor'), 'Medical and Dental Council (MDC) Ghana');
  assert.equal(getDefaultRegistrationBody('physiotherapist'), 'Allied Health Professions Council (AHPC) Ghana');
  assert.equal(getDefaultProfessionalCategory('other'), 'Other Healthcare Professional');
});

test('validateCollaboratingMouFields accepts valid submission with optional witness', () => {
  const result = validateCollaboratingMouFields({
    effective_date: '2026-12-22',
    professional_full_name: 'Dr. Kofi Mensah',
    professional_category: 'Medical Doctor',
    professional_registration_number: 'MDC/RN/20481',
    professional_registration_body: 'Medical and Dental Council (MDC) Ghana',
    professional_signature_date: '2026-12-22',
    witness_full_name: 'Ama Boateng',
    witness_address_contact: '0240001122',
    witness_signature_name: '',
    witness_date: '2026-12-22',
    declaration_accepted: true,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.witness_full_name, 'Ama Boateng');
    assert.equal(result.data.witness_signature_name, 'Ama Boateng');
    assert.equal(result.data.declaration_accepted, true);
  }
});

test('validateCollaboratingMouFields accepts valid submission without witness and rejects missing declaration', () => {
  const okWithoutWitness = validateCollaboratingMouFields({
    effective_date: '2026-12-22',
    professional_full_name: 'Akosua Osei',
    professional_category: 'Physiotherapist',
    professional_registration_number: 'AHPC/PT/8821',
    professional_registration_body: 'Allied Health Professions Council (AHPC) Ghana',
    declaration_accepted: true,
  });
  assert.equal(okWithoutWitness.ok, true);
  if (okWithoutWitness.ok) {
    assert.equal(okWithoutWitness.data.witness_full_name, null);
    assert.equal(okWithoutWitness.data.witness_date, null);
  }

  const missingDecl = validateCollaboratingMouFields({
    effective_date: '2026-12-22',
    professional_full_name: 'Akosua Osei',
    professional_category: 'Physiotherapist',
    professional_registration_number: 'AHPC/PT/8821',
    professional_registration_body: 'Allied Health Professions Council (AHPC) Ghana',
    declaration_accepted: false,
  });
  assert.equal(missingDecl.ok, false);

  const witnessContactWithoutName = validateCollaboratingMouFields({
    effective_date: '2026-12-22',
    professional_full_name: 'Akosua Osei',
    professional_category: 'Clinical Dietician',
    professional_registration_number: 'AHPC/DT/102',
    professional_registration_body: 'Allied Health Professions Council (AHPC) Ghana',
    witness_address_contact: '0241112233',
    declaration_accepted: true,
  });
  assert.equal(witnessContactWithoutName.ok, false);
});

test('buildAdminCollaboratingMouSmsMessage includes witness name when provided', () => {
  const msg = buildAdminCollaboratingMouSmsMessage({
    applicantName: 'Dr. Kofi Mensah',
    applicationReference: 'EMC-REC-123',
    phone: '+233240001122',
    packetReference: 'EMC-MOU-456',
    professionalCategory: 'Medical Doctor',
    witnessName: 'Ama Boateng',
  });
  assert.match(msg, /MEDICAL DOCTOR/);
  assert.match(msg, /EMC-MOU-456/);
  assert.match(msg, /Witness: Ama Boateng/);
});
