import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, Eye, Loader2, Lock, Mail, Printer, Sparkles, X } from "lucide-react";
import { validateEmail, type DatabaseSummary } from "../lib/medivaultStore";
import {
  buildReportFileName,
  DOCTOR_REPORT_RANGE_OPTIONS,
  filterDoctorReportData,
  generateDoctorReportHtml,
  type DoctorReportRangeKey,
} from "../lib/pdfReportHtml";
import { supabase } from "../lib/supabaseClient";

interface EmailDoctorCardProps {
  summary: DatabaseSummary;
  isPro?: boolean;
  onRequestUpgrade?: () => void;
  onSaveDoctorEmail: (email: string) => string | null;
}

export function EmailDoctorCard({ summary, isPro = false, onRequestUpgrade, onSaveDoctorEmail }: EmailDoctorCardProps) {
  const [recipientEmail, setRecipientEmail] = useState(summary.savedDoctorEmail);
  const [rangeKey, setRangeKey] = useState<DoctorReportRangeKey>("30D");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentSuccessMessage, setSentSuccessMessage] = useState<string | null>(null);
  const [composedModal, setComposedModal] = useState<{
    recipient: string;
    subject: string;
    body: string;
    fileName: string;
    html: string;
    logCount: number;
    docCount: number;
  } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (summary.savedDoctorEmail && !recipientEmail) {
      setRecipientEmail(summary.savedDoctorEmail);
    }
  }, [summary.savedDoctorEmail, recipientEmail]);

  const activeRange = useMemo(
    () => DOCTOR_REPORT_RANGE_OPTIONS.find((opt) => opt.key === rangeKey) ?? DOCTOR_REPORT_RANGE_OPTIONS[1],
    [rangeKey],
  );

  if (!summary.activeUser) return null;

  const buildPreparedReport = (normalizedEmail: string) => {
    const filtered = filterDoctorReportData({
      allConditions: summary.conditions,
      selectedConditionIds: summary.conditions.map((c) => c.id),
      allVitalLogs: summary.vitalLogs,
      allDocuments: summary.medicalDocuments,
      days: activeRange.days,
      includeDocuments: true,
    });
    const now = new Date();
    const fileName = buildReportFileName(now);
    const html = generateDoctorReportHtml({
      user: summary.activeUser!,
      conditions: filtered.conditions,
      vitalLogs: filtered.vitalLogs,
      documents: filtered.documents,
      timeframeLabel: activeRange.label,
      days: activeRange.days,
      includeDocuments: true,
      generatedAt: now,
    });
    const subject = `MediVault Health Summary — ${summary.activeUser!.name} (${activeRange.label})`;
    const body = `Hello,\n\nAttached is my MediVault health summary for ${activeRange.label}, covering ${filtered.vitalLogs.length} vital readings and ${filtered.documents.length} linked reports.\n\nPatient: ${summary.activeUser!.name}\nBlood Group: ${summary.activeUser!.blood_group}`;
    return { recipient: normalizedEmail, subject, body, fileName, html, logCount: filtered.vitalLogs.length, docCount: filtered.documents.length };
  };

  const handleSendViaEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSentSuccessMessage(null);

    const normalizedEmail = recipientEmail.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) {
      setErrorMessage("Please enter a valid recipient email address.");
      return;
    }
    if (summary.conditions.length === 0) {
      setErrorMessage("Add at least one tracked condition first.");
      return;
    }
    const saveErr = onSaveDoctorEmail(normalizedEmail);
    if (saveErr) {
      setErrorMessage(saveErr);
      return;
    }

    setIsSending(true);
    try {
      const prepared = buildPreparedReport(normalizedEmail);
      if (!supabase) {
        throw new Error("Supabase client is not initialized.");
      }
      const { data, error } = await supabase.functions.invoke("send-health-report", {
        body: {
          recipientEmail: normalizedEmail,
          patientName: summary.activeUser!.name,
          periodLabel: activeRange.label,
          reportHtml: prepared.html,
        },
      });
      if (error) throw new Error(error.message || "Unable to send email report.");
      if (data && typeof data === "object" && "error" in data && data.error) {
        throw new Error(String(data.error));
      }
      setSentSuccessMessage(`Health summary (${activeRange.label}) sent to ${normalizedEmail}.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to send email report.");
    } finally {
      setIsSending(false);
    }
  };

  const handleOpenPreview = () => {
    setErrorMessage(null);
    const normalizedEmail = recipientEmail.trim().toLowerCase() || "doctor@example.com";
    if (summary.conditions.length === 0) {
      setErrorMessage("Add at least one tracked condition first.");
      return;
    }
    setComposedModal(buildPreparedReport(normalizedEmail));
  };

  const handleDownloadReport = () => {
    if (!composedModal) return;
    const blob = new Blob([composedModal.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = composedModal.fileName.replace(/\.pdf$/i, ".html");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {}
  };

  const mailtoHref = composedModal
    ? `mailto:${encodeURIComponent(composedModal.recipient)}?subject=${encodeURIComponent(composedModal.subject)}&body=${encodeURIComponent(composedModal.body)}`
    : "#";

  return (
    <>
      <form onSubmit={handleSendViaEmail} noValidate className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Email Doctor Summary</h3>
          <button type="button" onClick={handleOpenPreview} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-xs font-semibold text-slate-700 transition-colors cursor-pointer">
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Preview
          </button>
        </div>

        <div>
          <label htmlFor="doctor-recipient-email" className="block text-xs font-semibold text-slate-700 mb-1">Recipient Email</label>
          <input
            id="doctor-recipient-email"
            type="email"
            value={recipientEmail}
            onChange={(e) => { setRecipientEmail(e.target.value); setErrorMessage(null); setSentSuccessMessage(null); }}
            placeholder="doctor@example.com"
            className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
          />
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-1.5">Period</span>
          <div className="grid grid-cols-2 gap-1.5">
            {DOCTOR_REPORT_RANGE_OPTIONS.map((option) => {
              const active = rangeKey === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => { setRangeKey(option.key); setSentSuccessMessage(null); }}
                  aria-pressed={active}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${active ? "bg-[#0F172A] text-white border-[#0F172A]" : "bg-[#F8FAFC] text-slate-700 border-slate-200 hover:border-slate-300"}`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {errorMessage && <p role="alert" className="text-xs font-medium text-red-700">{errorMessage}</p>}

        {sentSuccessMessage && (
          <div role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{sentSuccessMessage}</span>
          </div>
        )}

        {isPro ? (
          <button type="submit" disabled={isSending} className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-70 text-white text-sm font-semibold transition-colors cursor-pointer">
            {isSending ? (<><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />Sending Email...</>) : (<><Mail className="w-4 h-4" aria-hidden="true" />Send Report via Email</>)}
          </button>
        ) : (
          <div className="space-y-2">
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Direct automated email delivery is a <strong>MediVault Pro</strong> feature. Free users can use Preview &amp; Open Mail App.</span>
            </div>
            <button type="button" onClick={() => onRequestUpgrade?.()} className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              Unlock Direct Doctor Emails — ₹199
            </button>
          </div>
        )}
      </form>

      {composedModal && (
        <div role="dialog" aria-modal="true" aria-label="Email Doctor Summary Preview" className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-[#F8FAFC]">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">Report Preview · {composedModal.recipient}</h4>
                <p className="text-xs text-slate-500 tabular-nums">{composedModal.logCount} {composedModal.logCount === 1 ? "reading" : "readings"} · {composedModal.docCount} {composedModal.docCount === 1 ? "report" : "reports"}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a href={mailtoHref} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition-colors"><Mail className="w-3.5 h-3.5" aria-hidden="true" />Open Mail App</a>
                <button type="button" onClick={handlePrintPdf} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"><Printer className="w-3.5 h-3.5" aria-hidden="true" />Save PDF</button>
                <button type="button" onClick={handleDownloadReport} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"><Download className="w-3.5 h-3.5" aria-hidden="true" />Download</button>
                <button type="button" onClick={() => setComposedModal(null)} aria-label="Close email preview" className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" aria-hidden="true" /></button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-3 sm:p-5 overflow-hidden">
              <iframe ref={iframeRef} title="Email Report Attachment Preview" srcDoc={composedModal.html} className="w-full h-[64vh] bg-white rounded-xl border border-slate-200 shadow-xs" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
