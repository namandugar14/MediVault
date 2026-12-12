import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  FileText,
  Lock,
  Image as ImageIcon,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AddMedicalDocumentInput,
  ConditionRecord,
  MedicalDocumentWithCondition,
} from '../lib/medivaultStore';

interface ReportsVaultTabProps {
  conditions: ConditionRecord[];
  documents: MedicalDocumentWithCondition[];
  isPro?: boolean;
  onRequestUpgrade?: () => void;
  onAddMedicalDocument: (input: AddMedicalDocumentInput) => string | null;
  onDeleteMedicalDocument: (docId: number) => void;
}

interface DraftUpload {
  mode: 'pdf' | 'image';
  sourceUri: string;
  fileName: string;
  fileType: string;
}

type VaultFilter = 'all' | 'general' | number;

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReportsVaultTab({
  conditions,
  documents,
  isPro = false,
  onRequestUpgrade,
  onAddMedicalDocument,
  onDeleteMedicalDocument,
}: ReportsVaultTabProps) {
  const isAtFreeVaultLimit = !isPro && documents.length >= 3;
  const [filter, setFilter] = useState<VaultFilter>('all');
  const [draft, setDraft] = useState<DraftUpload | null>(null);
  const [title, setTitle] = useState('');
  const [documentDate, setDocumentDate] = useState(getTodayIsoDate());
  const [linkedConditionId, setLinkedConditionId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<MedicalDocumentWithCondition | null>(null);
  const [pendingDeleteDocId, setPendingDeleteDocId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredDocuments = useMemo(() => {
    if (filter === 'all') return documents;
    if (filter === 'general') return documents.filter((d) => d.condition_id === null);
    return documents.filter((d) => d.condition_id === filter);
  }, [documents, filter]);

  const openUploadModal = (mode: 'pdf' | 'image') => {
    setFormError(null);
    setDocumentDate(getTodayIsoDate());
    setLinkedConditionId(null);
    setTitle('');
    if (mode === 'pdf') {
      setDraft({
        mode: 'pdf',
        sourceUri: 'local://lab_report.pdf',
        fileName: 'lab_report.pdf',
        fileType: 'application/pdf',
      });
    } else {
      setDraft({
        mode: 'image',
        sourceUri: 'local://scan_photo.jpg',
        fileName: 'scan_photo.jpg',
        fileType: 'image/jpeg',
      });
    }
  };

  const handleLocalFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !draft) return;

    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
    if (!title.trim()) {
      setTitle(cleanTitle);
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDraft({
            mode: 'image',
            sourceUri: reader.result,
            fileName: file.name,
            fileType: file.type || 'image/jpeg',
          });
        }
      };
      reader.readAsDataURL(file);
    } else {
      setDraft({
        mode: 'pdf',
        sourceUri: `local://${file.name}`,
        fileName: file.name,
        fileType: file.type || 'application/pdf',
      });
    }
  };

  const handleSaveDocument = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    setFormError(null);

    if (isAtFreeVaultLimit) {
      setErrorMessage("Free plan allows up to 3 uploaded reports. Upgrade to MediVault Pro for unlimited storage.");
      onRequestUpgrade?.();
      return;
    }
    const error = onAddMedicalDocument({
      condition_id: linkedConditionId,
      title,
      source_uri: draft.sourceUri,
      file_name: draft.fileName,
      file_type: draft.fileType,
      document_date: documentDate,
    });

    if (error) {
      setFormError(error);
      return;
    }

    setDraft(null);
    setTitle('');
    setLinkedConditionId(null);
  };

  return (
    <div className="space-y-3">
      {/* Upload Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => openUploadModal('pdf')}
          className="flex items-center justify-center gap-2 min-h-[46px] px-3 py-2.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          Upload PDF
        </button>

        <button
          type="button"
          onClick={() => openUploadModal('image')}
          className="flex items-center justify-center gap-2 min-h-[46px] px-3 py-2.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Camera className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
          Photo
        </button>
      </div>

      {/* Condition Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            filter === 'all'
              ? 'bg-slate-900 border-slate-900 text-white'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilter('general')}
          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            filter === 'general'
              ? 'bg-slate-900 border-slate-900 text-white'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          General
        </button>
        {conditions.map((condition) => {
          const active = filter === condition.id;
          return (
            <button
              key={condition.id}
              type="button"
              onClick={() => setFilter(condition.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {condition.name}
            </button>
          );
        })}
      </div>

      {/* Document Cards */}
      {filteredDocuments.length === 0 ? (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 text-center">
          <p className="text-xs text-slate-500">No reports saved yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredDocuments.map((doc) => {
            const isImage = doc.file_type.startsWith('image/');
            const isConfirming = pendingDeleteDocId === doc.id;

            return (
              <div
                key={doc.id}
                className="bg-white rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer group"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isImage
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'bg-[#F0FDFA] text-[#0D9488]'
                    }`}
                  >
                    {isImage ? (
                      <ImageIcon className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 group-hover:text-[#0D9488] transition-colors truncate">
                      {doc.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 truncate">
                        {doc.condition_color && (
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: doc.condition_color }}
                            aria-hidden="true"
                          />
                        )}
                        {doc.condition_name ?? 'General'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">{doc.document_date}</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {!isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        aria-label={`Share ${doc.title}`}
                        className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-[#F0FDFA] text-slate-600 hover:text-[#0D9488] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteDocId(doc.id)}
                        aria-label={`Delete ${doc.title}`}
                        className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteDocId(null)}
                        className="px-2 py-1 rounded-md border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteMedicalDocument(doc.id);
                          setPendingDeleteDocId(null);
                        }}
                        className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Save Report Modal */}
      {draft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save Report"
          className="absolute inset-0 z-20 bg-slate-900/45 flex items-end sm:items-center justify-center p-3"
        >
          <form
            onSubmit={handleSaveDocument}
            noValidate
            className="w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-4 space-y-3 max-h-[90%] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Save Report</h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Close save modal"
                className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 truncate">
                  {draft.mode === 'image' ? 'Photo Selected' : 'PDF Document Selected'}
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={draft.mode === 'pdf' ? '.pdf,application/pdf,image/*' : 'image/*'}
                onChange={handleLocalFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Change
              </button>
            </div>

            <div>
              <label
                htmlFor="vault-doc-title"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Title
              </label>
              <input
                id="vault-doc-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. HbA1c Lab Report"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label
                htmlFor="vault-doc-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Date
              </label>
              <input
                id="vault-doc-date"
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Condition
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setLinkedConditionId(null)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                    linkedConditionId === null
                      ? 'bg-[#0D9488] border-[#0D9488] text-white'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-600'
                  }`}
                >
                  General
                </button>
                {conditions.map((condition) => {
                  const selected = linkedConditionId === condition.id;
                  return (
                    <button
                      key={condition.id}
                      type="button"
                      onClick={() => setLinkedConditionId(condition.id)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                        selected
                          ? 'bg-[#0D9488] border-[#0D9488] text-white'
                          : 'bg-[#F8FAFC] border-slate-200 text-slate-600'
                      }`}
                    >
                      {condition.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Save Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clean Document Preview Modal (no URIs, no MIME types, no developer copy) */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.title}`}
          className="absolute inset-0 z-20 bg-slate-900/45 flex items-end sm:items-center justify-center p-3"
        >
          <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {previewDoc.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {previewDoc.condition_name ?? 'General'} · {previewDoc.document_date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close document preview"
                className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {previewDoc.file_uri.startsWith('data:image/') ? (
              <img
                src={previewDoc.file_uri}
                alt={previewDoc.title}
                className="w-full max-h-56 object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {previewDoc.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    {previewDoc.file_type.startsWith('image/') ? 'Photo' : 'PDF Document'}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPreviewDoc(null)}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
