import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Lock,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import type { DatabaseSummary } from '../lib/medivaultStore';
import {
  buildReportFileName,
  DOCTOR_REPORT_RANGE_OPTIONS,
  filterDoctorReportData,
  generateDoctorReportHtml,
  type DoctorReportRangeKey,
} from '../lib/pdfReportHtml';

interface DoctorExportCardProps {
  summary: DatabaseSummary;
  isPro?: boolean;
  onRequestUpgrade?: () => void;
}

export function DoctorExportCard({ summary, isPro = false, onRequestUpgrade }: DoctorExportCardProps) {
  const [rangeKey, setRangeKey] = useState<DoctorReportRangeKey>('30D');
  const [selectedConditionIds, setSelectedConditionIds] = useState<number[]>(() =>
    summary.conditions.map((c) => c.id),
  );
  const [includeDocuments, setIncludeDocuments] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewModal, setPreviewModal] = useState<{
    fileName: string;
    html: string;
    logCount: number;
    docCount: number;
  } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const conditionIdsSignature = summary.conditions.map((c) => c.id).join(',');
  useEffect(() => {
    setSelectedConditionIds((prev) => {
      const validIds = new Set(summary.conditions.map((c) => c.id));
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length > 0) return kept;
      return summary.conditions.map((c) => c.id);
    });
  }, [conditionIdsSignature, summary.conditions]);

  const activeRange = useMemo(
    () =>
      DOCTOR_REPORT_RANGE_OPTIONS.find((opt) => opt.key === rangeKey) ??
      DOCTOR_REPORT_RANGE_OPTIONS[1],
    [rangeKey],
  );

  const toggleCondition = (conditionId: number) => {
    setErrorMessage(null);
    setSelectedConditionIds((prev) =>
      prev.includes(conditionId)
        ? prev.filter((id) => id !== conditionId)
        : [...prev, conditionId],
    );
  };

  const handleGenerateReport = () => {
    if (!summary.activeUser) {
      setErrorMessage('Set up your profile first.');
      return;
    }
    if (selectedConditionIds.length === 0) {
      setErrorMessage('Select at least one condition.');
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    window.setTimeout(() => {
      try {
        const filtered = filterDoctorReportData({
          allConditions: summary.conditions,
          selectedConditionIds,
          allVitalLogs: summary.vitalLogs,
          allDocuments: summary.medicalDocuments,
          days: activeRange.days,
          includeDocuments,
        });

        const now = new Date();
        const html = generateDoctorReportHtml({
          user: summary.activeUser!,
          conditions: filtered.conditions,
          vitalLogs: filtered.vitalLogs,
          documents: filtered.documents,
          timeframeLabel: activeRange.label,
          days: activeRange.days,
          includeDocuments,
          generatedAt: now,
        });

        setPreviewModal({
          fileName: buildReportFileName(now),
          html,
          logCount: filtered.vitalLogs.length,
          docCount: filtered.documents.length,
        });
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Unable to generate PDF summary.',
        );
      } finally {
        setIsGenerating(false);
      }
    }, 150);
  };

  const handlePrintIframe = () => {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      // Fallback handled by Download HTML button
    }
  };

  const handleDownloadHtml = () => {
    if (!previewModal) return;
    const blob = new Blob([previewModal.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = previewModal.fileName.replace(/\.pdf$/i, '.html');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!summary.activeUser) {
    return null;
  }

  return (
    <>
      <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Doctor PDF Summary</h3>

        {/* Date Range */}
        <div className="grid grid-cols-2 gap-1.5">
          {DOCTOR_REPORT_RANGE_OPTIONS.map((option) => {
            const active = rangeKey === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => {
                  const locked = !isPro && (option.key === "90D" || option.key === "ALL");
                  if (locked) {
                    setErrorMessage("Last 90 Days & All History PDF exports require MediVault Pro.");
                    onRequestUpgrade?.();
                    return;
                  }
                  setErrorMessage(null);
                  setRangeKey(option.key);
                }}
                aria-pressed={active}
                className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {option.label}{!isPro && (option.key === "90D" || option.key === "ALL") ? " 🔒" : ""}
              </button>
            );
          })}
        </div>

        {/* Included Conditions */}
        {summary.conditions.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-700">Conditions</span>
              <button
                type="button"
                onClick={() =>
                  setSelectedConditionIds(
                    selectedConditionIds.length === summary.conditions.length
                      ? []
                      : summary.conditions.map((c) => c.id),
                  )
                }
                className="text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] cursor-pointer"
              >
                {selectedConditionIds.length === summary.conditions.length
                  ? 'Clear'
                  : 'All'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {summary.conditions.map((condition) => {
                const selected = selectedConditionIds.includes(condition.id);
                return (
                  <button
                    key={condition.id}
                    type="button"
                    onClick={() => toggleCondition(condition.id)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#F0FDFA] text-[#0F766E] border-[#0D9488]'
                        : 'bg-[#F8FAFC] text-slate-500 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: condition.color_hex }}
                      aria-hidden="true"
                    />
                    <span>{condition.name}</span>
                    {selected && (
                      <Check className="w-3 h-3 text-[#0D9488]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Include Reports Index Switch */}
        <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
          <span className="text-xs font-semibold text-slate-800">
            Include Reports List
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={includeDocuments}
            aria-label="Include Reports List"
            onClick={() => setIncludeDocuments((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              includeDocuments ? 'bg-[#0D9488]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                includeDocuments ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {errorMessage && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          onClick={handleGenerateReport}
          disabled={isGenerating}
          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-70 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Generating PDF...
            </>
          ) : (
            <>
              <FileText className="w-4 h-4" aria-hidden="true" />
              Generate &amp; Share PDF
            </>
          )}
        </button>
      </div>

      {/* Printable Clinical Report Modal */}
      {previewModal !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Doctor PDF Summary Preview"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-[#F8FAFC]">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">
                  Health Summary PDF
                </h4>
                <p className="text-xs text-slate-500 tabular-nums">
                  {previewModal.logCount}{' '}
                  {previewModal.logCount === 1 ? 'reading' : 'readings'} ·{' '}
                  {previewModal.docCount}{' '}
                  {previewModal.docCount === 1 ? 'report' : 'reports'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrintIframe}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  aria-label="Close PDF preview"
                  className="w-8 h-8 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 p-3 sm:p-5 overflow-hidden">
              <iframe
                ref={iframeRef}
                title="MediVault Health Summary Preview"
                srcDoc={previewModal.html}
                className="w-full h-[68vh] bg-white rounded-xl border border-slate-200 shadow-xs"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
