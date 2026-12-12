export const UPI_ID = '9300004501@ybl';
export const MERCHANT_NAME = 'MediVault';
export const PRO_AMOUNT = '199';
export const PRO_AMOUNT_NUMBER = 199;

export const UPI_URL =
  'upi://pay?pa=9300004501%40ybl&pn=MediVault&am=199&cu=INR&tn=MediVault%20Pro%20Upgrade';

export const QR_IMAGE_URL =
  'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=' +
  encodeURIComponent(UPI_URL);

export const UTR_REGEX = /^\d{12}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const DUPLICATE_UTR_MESSAGE = 'This UTR number has already been submitted.';
export const UPGRADE_CONFIRMATION_MESSAGE =
  'Payment reference submitted! Your MediVault Pro access will be activated shortly.';

export interface UpgradeInsertPayload {
  user_id: string | null;
  email: string;
  amount: number;
  utr_number: string;
}

export interface UpgradeRequestRecord {
  id: string;
  user_id: string | null;
  email: string;
  amount: number;
  utr_number: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at: string;
}

export function sanitizeUtrInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 12);
}

export function isValidUtr(utr: string): boolean {
  return UTR_REGEX.test(utr.trim());
}

export function isValidUpgradeEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length > 0 && trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

export function validateUpgradeSubmission(input: {
  email: string;
  utr: string;
}): string | null {
  if (!isValidUpgradeEmail(input.email)) {
    return 'Please enter a valid email address for your MediVault account.';
  }
  if (!isValidUtr(input.utr)) {
    return 'Please enter a valid 12-digit numeric UTR / UPI Reference Number.';
  }
  return null;
}

export function buildUpgradeInsertPayload(input: {
  userId?: string | null;
  email: string;
  utr: string;
}): UpgradeInsertPayload {
  return {
    user_id: input.userId ?? null,
    email: input.email.trim().toLowerCase(),
    amount: PRO_AMOUNT_NUMBER,
    utr_number: sanitizeUtrInput(input.utr),
  };
}

export function mapUpgradeError(
  error: { code?: string; message?: string } | null | undefined,
): string {
  if (!error) return 'Unable to submit payment reference. Please try again.';
  if (error.code === '23505') {
    return DUPLICATE_UTR_MESSAGE;
  }
  if (typeof error.message === 'string' && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return 'Unable to submit payment reference. Please try again.';
}
