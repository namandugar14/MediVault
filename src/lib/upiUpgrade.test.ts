import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpgradeInsertPayload,
  DUPLICATE_UTR_MESSAGE,
  isValidUpgradeEmail,
  isValidUtr,
  mapUpgradeError,
  MERCHANT_NAME,
  PRO_AMOUNT,
  PRO_AMOUNT_NUMBER,
  QR_IMAGE_URL,
  sanitizeUtrInput,
  UPI_ID,
  UPI_URL,
  validateUpgradeSubmission,
} from './upiUpgrade';

test('UPI constants match ₹199 NPCI specification', () => {
  assert.equal(UPI_ID, '9300004501@ybl');
  assert.equal(MERCHANT_NAME, 'MediVault');
  assert.equal(PRO_AMOUNT, '199');
  assert.equal(PRO_AMOUNT_NUMBER, 199);
  assert.equal(
    UPI_URL,
    'upi://pay?pa=9300004501%40ybl&pn=MediVault&am=199&cu=INR&tn=MediVault%20Pro%20Upgrade',
  );
  assert.equal(
    QR_IMAGE_URL,
    'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=' +
      encodeURIComponent(UPI_URL),
  );
});

test('sanitizeUtrInput strips non-digits and caps at 12 digits', () => {
  assert.equal(sanitizeUtrInput('4123-4567 8901abc99'), '412345678901');
  assert.equal(sanitizeUtrInput('abc'), '');
});

test('isValidUtr enforces exactly 12 numeric digits', () => {
  assert.equal(isValidUtr('412345678901'), true);
  assert.equal(isValidUtr('41234567890'), false);
  assert.equal(isValidUtr('4123456789012'), false);
  assert.equal(isValidUtr('41234567890a'), false);
});

test('validateUpgradeSubmission validates email and 12-digit UTR', () => {
  assert.equal(isValidUpgradeEmail('patient@example.com'), true);
  assert.equal(isValidUpgradeEmail('not-an-email'), false);

  assert.equal(
    validateUpgradeSubmission({ email: 'bad', utr: '412345678901' }),
    'Please enter a valid email address for your MediVault account.',
  );
  assert.equal(
    validateUpgradeSubmission({ email: 'patient@example.com', utr: '12345' }),
    'Please enter a valid 12-digit numeric UTR / UPI Reference Number.',
  );
  assert.equal(
    validateUpgradeSubmission({ email: 'patient@example.com', utr: '412345678901' }),
    null,
  );
});

test('buildUpgradeInsertPayload normalizes email and sets amount to 199', () => {
  const payload = buildUpgradeInsertPayload({
    userId: 'user-123',
    email: '  Patient@Example.COM ',
    utr: '412345678901',
  });
  assert.deepEqual(payload, {
    user_id: 'user-123',
    email: 'patient@example.com',
    amount: 199,
    utr_number: '412345678901',
  });

  const anonPayload = buildUpgradeInsertPayload({
    userId: null,
    email: 'guest@example.com',
    utr: '999988887777',
  });
  assert.equal(anonPayload.user_id, null);
  assert.equal(anonPayload.amount, 199);
});

test('mapUpgradeError handles duplicate UTR Postgres code 23505', () => {
  assert.equal(
    mapUpgradeError({ code: '23505', message: 'duplicate key value violates unique constraint' }),
    DUPLICATE_UTR_MESSAGE,
  );
  assert.equal(
    mapUpgradeError({ code: '42501', message: 'Permission denied' }),
    'Permission denied',
  );
});
