import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, QrCode, Sparkles } from 'lucide-react';
import { fetchUpgradeStatus } from '../lib/supabaseClient';
import { PRO_AMOUNT, type UpgradeRequestRecord } from '../lib/upiUpgrade';
import { UpiUpgradeModal } from './UpiUpgradeModal';

interface MediVaultProCardProps {
  userEmail?: string;
}

export function MediVaultProCard({ userEmail = '' }: MediVaultProCardProps) {
  const [isPro, setIsPro] = useState(false);
  const [latestRequest, setLatestRequest] = useState<UpgradeRequestRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadProStatus = useCallback(async () => {
    const snapshot = await fetchUpgradeStatus(userEmail);
    setIsPro(snapshot.isPro);
    setLatestRequest(snapshot.latestRequest);
  }, [userEmail]);

  useEffect(() => {
    void loadProStatus();
  }, [loadProStatus]);

  const isPending = !isPro && latestRequest?.status === 'pending';

  return (
    <>
      <div
        className={`rounded-2xl p-4 border space-y-3 ${
          isPro
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-amber-50/80 border-amber-200'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isPro
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {isPro ? (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            ) : isPending ? (
              <Clock className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900">MediVault Pro</h2>
              {isPro ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[11px] font-bold">
                  MediVault Pro Active
                </span>
              ) : isPending ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                  Verification Pending
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                  ₹{PRO_AMOUNT} One-Time
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {isPro
                ? 'All premium clinical PDF packets, unlimited condition tracking, and automated email summaries are unlocked.'
                : isPending
                  ? `UTR ${latestRequest?.utr_number} submitted. MediVault Pro unlocks as soon as payment is confirmed.`
                  : 'Unlock unlimited tracked conditions, priority PDF doctor summaries, and automated email reports.'}
            </p>
          </div>
        </div>

        {!isPro && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {isPending ? (
              <>
                <Clock className="w-4 h-4" aria-hidden="true" />
                View Verification Status
              </>
            ) : (
              <>
                <QrCode className="w-4 h-4" aria-hidden="true" />
                Upgrade to MediVault Pro — ₹{PRO_AMOUNT}
              </>
            )}
          </button>
        )}
      </div>

      <UpiUpgradeModal
        isOpen={isModalOpen}
        defaultEmail={userEmail}
        onClose={() => {
          setIsModalOpen(false);
          void loadProStatus();
        }}
        onStatusChange={(next) => {
          setIsPro(next.isPro);
          setLatestRequest(next.latestRequest);
        }}
      />
    </>
  );
}
