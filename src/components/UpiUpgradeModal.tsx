import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import {
  fetchUpgradeStatus,
  submitProUpgradeRequest,
} from '../lib/supabaseClient';
import {
  PRO_AMOUNT,
  QR_IMAGE_URL,
  sanitizeUtrInput,
  UPGRADE_CONFIRMATION_MESSAGE,
  UPI_ID,
  UPI_URL,
  validateUpgradeSubmission,
  type UpgradeRequestRecord,
} from '../lib/upiUpgrade';

interface UpiUpgradeModalProps {
  isOpen: boolean;
  defaultEmail?: string;
  onClose: () => void;
  onStatusChange: (status: {
    isPro: boolean;
    latestRequest: UpgradeRequestRecord | null;
  }) => void;
}

export function UpiUpgradeModal({
  isOpen,
  defaultEmail = '',
  onClose,
  onStatusChange,
}: UpiUpgradeModalProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState(defaultEmail);
  const [utr, setUtr] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrLoadError, setQrLoadError] = useState(false);

  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [latestRequest, setLatestRequest] = useState<UpgradeRequestRecord | null>(null);
  const [justSubmittedRecord, setJustSubmittedRecord] = useState<UpgradeRequestRecord | null>(null);

  const isEmailLocked = Boolean(session?.user?.email);

  const refreshStatus = async () => {
    setIsCheckingStatus(true);
    try {
      const snapshot = await fetchUpgradeStatus(defaultEmail);
      setSession(snapshot.session);
      setIsPro(snapshot.isPro);
      setLatestRequest(snapshot.latestRequest);
      if (snapshot.session?.user?.email) {
        setEmail(snapshot.session.user.email);
      } else if (defaultEmail) {
        setEmail((prev) => (prev.trim() ? prev : defaultEmail));
      }
      onStatusChange({
        isPro: snapshot.isPro,
        latestRequest: snapshot.latestRequest,
      });
    } finally {
      setIsCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setJustSubmittedRecord(null);
    setQrLoadError(false);
    setCopied(false);
    void refreshStatus();
  }, [isOpen, defaultEmail]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyUpiId = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(UPI_ID);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = UPI_ID;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const activeEmail = isEmailLocked ? (session?.user?.email ?? email) : email;
    const validationError = validateUpgradeSubmission({ email: activeEmail, utr });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitProUpgradeRequest({
        session,
        email: activeEmail,
        utr,
      });

      if (result.error) {
        setErrorMessage(result.error);
        return;
      }

      if (result.record) {
        setJustSubmittedRecord(result.record);
        setLatestRequest(result.record);
        setUtr('');
        onStatusChange({
          isPro: result.record.status === 'approved',
          latestRequest: result.record,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to submit payment reference.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const activePending =
    justSubmittedRecord ?? (latestRequest?.status === 'pending' ? latestRequest : null);
  const isRejected = !justSubmittedRecord && latestRequest?.status === 'rejected';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upi-upgrade-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-[#F8FAFC] sm:rounded-2xl rounded-t-2xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="upi-upgrade-modal-title"
              className="text-sm font-bold text-slate-900 truncate"
            >
              Upgrade to MediVault Pro — ₹{PRO_AMOUNT}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {isCheckingStatus && !latestRequest && !isPro ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 text-[#0D9488] animate-spin" aria-hidden="true" />
              <p className="text-xs font-medium">Checking upgrade status...</p>
            </div>
          ) : isPro ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-emerald-950">MediVault Pro Active!</h3>
              <p className="text-xs text-emerald-800 leading-relaxed">
                Your ₹{PRO_AMOUNT} upgrade is confirmed. Unlimited conditions, clinical PDF
                summaries, and automated email reports are unlocked.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : activePending ? (
            <div
              role="status"
              aria-live="polite"
              className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3.5 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                {justSubmittedRecord ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Clock className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  {justSubmittedRecord ? 'Payment Reference Submitted' : 'Verification Pending'}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {UPGRADE_CONFIRMATION_MESSAGE}
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Submitted 12-Digit UTR
                </div>
                <div className="text-base font-bold text-slate-900 tracking-wider tabular-nums">
                  {activePending.utr_number}
                </div>
                <div className="text-xs text-slate-500">{activePending.email}</div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void refreshStatus()}
                  disabled={isCheckingStatus}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Refresh Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJustSubmittedRecord(null);
                    setLatestRequest(null);
                    setErrorMessage(null);
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Submit Another
                </button>
              </div>
            </div>
          ) : (
            <>
              {isRejected && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-left"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-red-800 leading-relaxed">
                    <span className="font-bold block">Previous UTR Not Matched</span>
                    UTR <span className="font-semibold tabular-nums">{latestRequest?.utr_number}</span>{' '}
                    could not be verified. Please check your UPI receipt and submit a valid 12-digit
                    UTR below.
                  </div>
                </div>
              )}

              {/* Step 1: Pay ₹199 via UPI */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#CCFBF1] text-[#0F766E] text-[11px] font-bold uppercase tracking-wide">
                    Step 1
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Pay ₹{PRO_AMOUNT} via UPI
                  </h3>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Scan this QR code with GPay, PhonePe, Paytm, or BHIM, or tap the UPI button
                  below on mobile.
                </p>

                <div className="flex justify-center">
                  <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                    {qrLoadError ? (
                      <div className="w-[184px] h-[184px] flex flex-col items-center justify-center gap-2 text-center px-3 text-slate-500">
                        <QrCode className="w-9 h-9 text-slate-400" aria-hidden="true" />
                        <span className="text-xs">
                          QR preview unavailable. Copy the UPI ID below to pay ₹{PRO_AMOUNT}.
                        </span>
                      </div>
                    ) : (
                      <img
                        src={QR_IMAGE_URL}
                        alt={`Scan to pay ₹${PRO_AMOUNT} to ${UPI_ID} for MediVault Pro`}
                        width={184}
                        height={184}
                        onError={() => setQrLoadError(true)}
                        className="w-[184px] h-[184px] object-contain rounded-lg"
                      />
                    )}
                  </div>
                </div>

                {/* UPI ID & Copy Button */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      UPI ID
                    </div>
                    <div className="text-sm font-bold text-slate-900 select-all truncate">
                      {UPI_ID}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUpiId()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] text-xs font-semibold text-[#0F766E] transition-colors shrink-0 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy UPI ID
                      </>
                    )}
                  </button>
                </div>

                {/* Mobile UPI Deep-Link */}
                <a
                  href={UPI_URL}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  Pay ₹{PRO_AMOUNT} via UPI App
                </a>
              </div>

              {/* Step 2: Submit 12-Digit UTR */}
              <form
                onSubmit={(e) => void handleSubmit(e)}
                noValidate
                className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#CCFBF1] text-[#0F766E] text-[11px] font-bold uppercase tracking-wide">
                    Step 2
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Submit 12-Digit UTR / Ref No.
                  </h3>
                </div>

                <div>
                  <label
                    htmlFor="upi-upgrade-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Account Email
                  </label>
                  <input
                    id="upi-upgrade-email"
                    type="email"
                    value={email}
                    readOnly={isEmailLocked}
                    onChange={(e) => {
                      if (!isEmailLocked) {
                        setEmail(e.target.value);
                        setErrorMessage(null);
                      }
                    }}
                    placeholder="you@example.com"
                    required
                    className={`w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] ${
                      isEmailLocked
                        ? 'bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed'
                        : 'bg-[#F8FAFC] border-slate-300 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="upi-upgrade-utr"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      UTR / UPI Reference Number
                    </label>
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {utr.length} / 12 digits
                    </span>
                  </div>
                  <input
                    id="upi-upgrade-utr"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{12}"
                    maxLength={12}
                    value={utr}
                    onChange={(e) => {
                      setUtr(sanitizeUtrInput(e.target.value));
                      setErrorMessage(null);
                    }}
                    placeholder="Enter 12-digit UTR / Ref No."
                    required
                    disabled={isSubmitting}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm font-semibold tracking-wider text-slate-900 placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  />
                </div>

                {errorMessage && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      Submit for Verification
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
