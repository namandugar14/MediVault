import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Loader2, QrCode, Sparkles } from "lucide-react";
import { fetchUpgradeStatus, isCachedProEmail, setCachedProEmail, supabase } from "../lib/supabaseClient";
import { PRO_AMOUNT, type UpgradeRequestRecord } from "../lib/upiUpgrade";
import { UpiUpgradeModal } from "./UpiUpgradeModal";

interface MediVaultProCardProps {
  userEmail?: string;
  onProUnlocked?: () => void;
}

export function MediVaultProCard({ userEmail = "", onProUnlocked }: MediVaultProCardProps) {
  const [isPro, setIsPro] = useState<boolean>(() => isCachedProEmail(userEmail));
  const [latestRequest, setLatestRequest] = useState<UpgradeRequestRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReloadingPro, setIsReloadingPro] = useState(false);
  const wasProRef = useRef<boolean>(isCachedProEmail(userEmail));

  const triggerProReload = useCallback(() => {
    if (userEmail) setCachedProEmail(userEmail, true);
    setIsReloadingPro(true);
    onProUnlocked?.();
    window.setTimeout(() => {
      window.location.reload();
    }, 1200);
  }, [userEmail, onProUnlocked]);

  const loadProStatus = useCallback(async () => {
    if (!userEmail) return;
    const snapshot = await fetchUpgradeStatus(userEmail);
    setLatestRequest(snapshot.latestRequest);

    if (snapshot.isPro) {
      setIsPro(true);
      if (!wasProRef.current) {
        wasProRef.current = true;
        triggerProReload();
      }
    } else {
      setIsPro(false);
    }
  }, [userEmail, triggerProReload]);

  useEffect(() => {
    wasProRef.current = isCachedProEmail(userEmail);
    setIsPro(wasProRef.current);
    void loadProStatus();
  }, [userEmail, loadProStatus]);

  useEffect(() => {
    if (!userEmail || isPro) return;
    const interval = window.setInterval(() => {
      void loadProStatus();
    }, 4000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadProStatus();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const channel = supabase
      ?.channel(`pro-upgrade-${userEmail.toLowerCase()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "pro_upgrade_requests" },
        () => {
          void loadProStatus();
        },
      )
      .subscribe();

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [userEmail, isPro, loadProStatus]);

  const isPending = !isPro && latestRequest?.status === "pending";

  return (
    <>
      <div
        className={`rounded-2xl p-4 border space-y-3 ${
          isPro
            ? "bg-emerald-50 border-emerald-200"
            : "bg-amber-50/80 border-amber-200"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isPro
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {isReloadingPro ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : isPro ? (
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
              {isReloadingPro
                ? "Payment approved! Reloading MediVault Pro with all features unlocked..."
                : isPro
                  ? "All premium clinical PDF packets, unlimited condition tracking, and automated email summaries are unlocked."
                  : isPending
                    ? `UTR ${latestRequest?.utr_number} submitted. Checking for approval automatically...`
                    : "Unlock unlimited tracked conditions, priority PDF doctor summaries, and automated email reports."}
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
          setLatestRequest(next.latestRequest);
          if (next.isPro && !wasProRef.current) {
            wasProRef.current = true;
            setIsPro(true);
            triggerProReload();
          } else {
            setIsPro(next.isPro);
          }
        }}
      />
    </>
  );
}
