import React, { useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  FileText,
  Info,
  Mail,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';

export type LegalDocKey = 'about' | 'privacy' | 'terms' | 'disclaimer' | 'support';

interface LegalDoc {
  key: LegalDocKey;
  title: string;
  subtitle: string;
  updatedAt: string;
  sections: { heading: string; body: string }[];
}

const LEGAL_DOCS: Record<LegalDocKey, LegalDoc> = {
  about: {
    key: 'about',
    title: 'About MediVault',
    subtitle: 'Personal Health Vault & Doctor Summary Companion',
    updatedAt: 'December 2026',
    sections: [
      {
        heading: 'Our Mission',
        body: 'MediVault helps individuals and families track chronic health conditions, log daily vitals, store diagnostic reports, and share structured PDF summaries with their doctors in seconds.',
      },
      {
        heading: 'Local-First Architecture',
        body: 'Your health logs, condition ranges, and uploaded reports are stored locally in your browser vault for instant offline-ready access, while account authentication and Pro membership verification sync securely via Supabase.',
      },
      {
        heading: 'Version & Platform',
        body: 'MediVault Web v1.0 — designed for mobile and desktop browsers with one-tap doctor PDF exports and direct email sharing.',
      },
    ],
  },
  privacy: {
    key: 'privacy',
    title: 'Privacy Policy',
    subtitle: 'How your personal and health data is handled',
    updatedAt: 'December 2026',
    sections: [
      {
        heading: '1. Local-First Health Storage',
        body: 'Vital readings, condition targets, and uploaded medical documents remain stored locally on your device inside browser storage unless you explicitly export a PDF or send a report to your doctor.',
      },
      {
        heading: '2. Account & Upgrade Metadata',
        body: 'When you create an account, reset your password via email OTP, or submit a 12-digit UPI UTR for MediVault Pro, your email address, encrypted authentication credentials, and payment verification status are processed through Supabase and Brevo strictly to provide account access and Pro activation.',
      },
      {
        heading: '3. No Sale of Health Data',
        body: 'MediVault never sells, rents, or shares your personal health records or contact details with advertisers or third-party data brokers.',
      },
      {
        heading: '4. Data Deletion',
        body: 'You can delete individual vitals, conditions, or reports anytime inside the app, or clear your local browser storage to wipe local vault records from your device.',
      },
    ],
  },
  terms: {
    key: 'terms',
    title: 'Terms & Refund Policy',
    subtitle: 'Usage terms and MediVault Pro lifetime access',
    updatedAt: 'December 2026',
    sections: [
      {
        heading: '1. Acceptable Use',
        body: 'MediVault is intended for personal health record organization and sharing summaries with healthcare professionals. You are responsible for maintaining the confidentiality of your login credentials.',
      },
      {
        heading: '2. MediVault Pro (₹199 One-Time)',
        body: 'MediVault Pro is a one-time ₹199 upgrade unlocked via UPI UTR verification. Once approved, Pro features—including unlimited conditions, full-history PDF exports, unlimited vault uploads, and direct doctor email sharing—remain active for your account.',
      },
      {
        heading: '3. Payment & Refund Support',
        body: 'If a valid ₹199 UPI payment is not automatically verified or if you entered an incorrect UTR, contact support with your payment screenshot and 12-digit UTR for manual verification or refund review within 48 hours.',
      },
    ],
  },
  disclaimer: {
    key: 'disclaimer',
    title: 'Medical Disclaimer',
    subtitle: 'Important notice regarding health insights',
    updatedAt: 'December 2026',
    sections: [
      {
        heading: 'Not Medical Advice',
        body: 'MediVault is a personal record-keeping and reporting tool only. Reference ranges, status badges, and trend charts do not constitute medical diagnosis, clinical advice, or treatment recommendations.',
      },
      {
        heading: 'Consult a Qualified Physician',
        body: 'Always seek the advice of a licensed doctor or qualified healthcare provider regarding any medical condition, abnormal vital reading, or medication decision. In a medical emergency, contact local emergency services immediately.',
      },
    ],
  },
  support: {
    key: 'support',
    title: 'Help & Contact Support',
    subtitle: 'Payment verification, account recovery & feedback',
    updatedAt: 'December 2026',
    sections: [
      {
        heading: 'UPI Pro Verification Help',
        body: 'After paying ₹199 via UPI, enter the exact 12-digit UTR / Reference Number in the Upgrade modal. If verification takes longer than a few minutes, email your registered MediVault email and 12-digit UTR to our support desk.',
      },
      {
        heading: 'Contact Desk',
        body: 'Support Email: namandugar2006@gmail.com • Typical response time: within 24 hours.',
      },
    ],
  },
};

interface LegalInfoSectionProps {
  variant?: 'card' | 'footer';
}

export const LegalInfoSection: React.FC<LegalInfoSectionProps> = ({
  variant = 'card',
}) => {
  const [selectedDoc, setSelectedDoc] = useState<LegalDocKey | null>(null);

  const items: { key: LegalDocKey; label: string; icon: React.ReactNode }[] = [
    { key: 'about', label: 'About MediVault', icon: <Info className="w-4 h-4 text-[#0D9488]" /> },
    { key: 'privacy', label: 'Privacy Policy', icon: <ShieldCheck className="w-4 h-4 text-[#0D9488]" /> },
    { key: 'terms', label: 'Terms & Refund Policy', icon: <FileText className="w-4 h-4 text-[#0D9488]" /> },
    { key: 'disclaimer', label: 'Medical Disclaimer', icon: <Stethoscope className="w-4 h-4 text-amber-600" /> },
    { key: 'support', label: 'Help & Support', icon: <Mail className="w-4 h-4 text-[#0D9488]" /> },
  ];

  const activeDoc = selectedDoc ? LEGAL_DOCS[selectedDoc] : null;

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="flex items-center gap-2 mb-2.5">
            <BookOpen className="w-4 h-4 text-[#0D9488]" />
            <h2 className="text-sm font-bold text-slate-900">
              About, Privacy & Policies
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelectedDoc(item.key)}
                className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-1.5 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-700">
                  {item.icon}
                  {item.label}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            ))}
          </div>

          <p className="mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-400 text-center">
            MediVault v1.0 • Local-First Health Vault
          </p>
        </div>
      ) : (
        <div className="mt-4 pt-3 border-t border-slate-200/80 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-500">
            <button type="button" onClick={() => setSelectedDoc('about')} className="hover:text-[#0D9488] cursor-pointer">
              About
            </button>
            <span>•</span>
            <button type="button" onClick={() => setSelectedDoc('privacy')} className="hover:text-[#0D9488] cursor-pointer">
              Privacy Policy
            </button>
            <span>•</span>
            <button type="button" onClick={() => setSelectedDoc('terms')} className="hover:text-[#0D9488] cursor-pointer">
              Terms
            </button>
            <span>•</span>
            <button type="button" onClick={() => setSelectedDoc('disclaimer')} className="hover:text-[#0D9488] cursor-pointer">
              Medical Disclaimer
            </button>
            <span>•</span>
            <button type="button" onClick={() => setSelectedDoc('support')} className="hover:text-[#0D9488] cursor-pointer">
              Support
            </button>
          </div>
        </div>
      )}

      {activeDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedDoc(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{activeDoc.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeDoc.subtitle} • Updated {activeDoc.updatedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {activeDoc.sections.map((sec) => (
                <div key={sec.heading}>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    {sec.heading}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
