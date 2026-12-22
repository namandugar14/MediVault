import { supabase } from "../lib/supabase";
import React, { useEffect, useState } from 'react';
import {
  Activity,
  FileText,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  PlusCircle,
  Trash2,
  UserCircle,
} from 'lucide-react';
import {
  BLOOD_GROUPS,
  formatConditionRange,
  type AddMedicalDocumentInput,
  type AddVitalLogInput,
  type CreateConditionInput,
  type DatabaseSummary,
  type RegisterUserInput,
  type UpdateUserInput,
} from '../lib/medivaultStore';
import { AddConditionDrawer } from './AddConditionDrawer';
import { AuthScreen } from './AuthScreen';
import { DashboardTab } from './DashboardTab';
import { DoctorExportCard } from './DoctorExportCard';
import { EmailDoctorCard } from './EmailDoctorCard';
import { isCachedProEmail } from '../lib/supabaseClient';
import { MediVaultProCard } from './MediVaultProCard';
import { LegalInfoSection } from './LegalInfoSection';
import { ReportsVaultTab } from './ReportsVaultTab';
import { VitalsLogTab } from './VitalsLogTab';

export type MobileTabId = 'index' | 'log' | 'vault' | 'export';

interface MobileAppPreviewProps {
  summary: DatabaseSummary;
  isBooting: boolean;
  activeTab: MobileTabId;
  onSelectTab: (tab: MobileTabId) => void;
  onLogin: (email: string, password: string) => string | null;
  onResetPassword?: (email: string, newPassword: string) => string | null;
  onRegister: (input: RegisterUserInput) => string | null;
  onLogout: () => void;
  onUpdateProfile: (userId: number, input: UpdateUserInput) => string | null;
  onAddCondition: (userId: number, input: CreateConditionInput) => string | null;
  onDeleteCondition: (conditionId: number) => void;
  onAddVitalLog: (input: AddVitalLogInput) => string | null;
  onDeleteVitalLog: (logId: number) => void;
  onAddMedicalDocument: (input: AddMedicalDocumentInput) => string | null;
  onDeleteMedicalDocument: (docId: number) => void;
  onSaveDoctorEmail: (email: string) => string | null;
}

const TAB_ITEMS: ReadonlyArray<{
  id: MobileTabId;
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'index', title: 'Dashboard', Icon: Activity },
  { id: 'log', title: 'Add', Icon: PlusCircle },
  { id: 'vault', title: 'Reports', Icon: FileText },
  { id: 'export', title: 'Export & Profile', Icon: UserCircle },
];

export function MobileAppPreview({
  summary,
  isBooting,
  activeTab,
  onSelectTab,
  onLogin,
  onResetPassword,
  onRegister,
  onLogout,
  onUpdateProfile,
  onAddCondition,
  onDeleteCondition,
  onAddVitalLog,
  onDeleteVitalLog,
  onAddMedicalDocument,
  onDeleteMedicalDocument,
  onSaveDoctorEmail,
}: MobileAppPreviewProps) {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isProUser, setIsProUser] = useState<boolean>(() => isCachedProEmail(summary.activeUser?.email));
  useEffect(() => {
    setIsProUser(isCachedProEmail(summary.activeUser?.email));
  }, [summary.activeUser?.email]);
  const handleRequestUpgrade = () => {
    onSelectTab("export");
  };
  const [isAddConditionOpen, setIsAddConditionOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const currentTabMeta = TAB_ITEMS.find((t) => t.id === activeTab) ?? TAB_ITEMS[0];

  const handleOpenEditProfile = () => {
    if (!summary.activeUser) return;
    setName(summary.activeUser.name);
    setAge(String(summary.activeUser.age));
    setBloodGroup(summary.activeUser.blood_group);
    setEmergencyContact(summary.activeUser.emergency_contact);
    setFormError(null);
    setIsEditingProfile(true);
  };

  const handleSubmitProfile = (event: React.FormEvent) => {
    event.preventDefault();
    if (!summary.activeUser) return;
    setFormError(null);
    const parsedAge = Number.parseInt(age, 10);

    const error = onUpdateProfile(summary.activeUser.id, {
      name,
      age: parsedAge,
      blood_group: bloodGroup,
      emergency_contact: emergencyContact,
    });

    if (error) {
      setFormError(error);
      return;
    }

    setIsEditingProfile(false);
  };

  return (
    <section
      aria-label="MediVault application"
      className="w-full sm:max-w-[430px] mx-auto flex flex-col bg-[#F8FAFC] sm:bg-white sm:rounded-3xl sm:border sm:border-slate-200 overflow-hidden sm:shadow-sm"
    >
      <div className="relative flex flex-col min-h-screen sm:min-h-[780px] sm:h-[820px] bg-[#F8FAFC]">
        {isBooting ? (
          <div
            className="flex-1 flex flex-col items-center justify-center px-6 text-center"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="w-8 h-8 text-[#0D9488] animate-spin" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-900">
              MediVault
            </h2>
          </div>
        ) : !summary.activeUser ? (
          <AuthScreen onLogin={onLogin} onRegister={onRegister} onResetPassword={onResetPassword} />
        ) : (
          <>
            {/* Screen Top Header */}
            <header className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-slate-200">
              <h1 className="text-base font-bold tracking-tight text-slate-900 truncate">
                {currentTabMeta.title}
              </h1>
              {isCachedProEmail(summary.activeUser.email) && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-bold shrink-0">
                  PRO
                </span>
              )}
            </header>

            {/* Scrollable Screen Body */}
            <main className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {activeTab === 'index' && (
                <DashboardTab
                  summary={summary}
                  onOpenProfileTab={() => onSelectTab('export')}
                />
              )}

              {activeTab === 'log' && (
                <VitalsLogTab
                  conditions={summary.conditions}
                  vitalLogs={summary.vitalLogs}
                  onAddVitalLog={onAddVitalLog}
                  onDeleteVitalLog={onDeleteVitalLog}
                  onOpenProfileTab={() => onSelectTab('export')}
                />
              )}

              {activeTab === 'vault' && (
                <ReportsVaultTab
                  isPro={isProUser}
                  onRequestUpgrade={handleRequestUpgrade}
                  conditions={summary.conditions}
                  documents={summary.medicalDocuments}
                  onAddMedicalDocument={onAddMedicalDocument}
                  onDeleteMedicalDocument={onDeleteMedicalDocument}
                />
              )}

              {activeTab === 'export' && (
                <>
                  {/* Card 0: MediVault Pro (Direct UPI ₹199) */}
                  <MediVaultProCard userEmail={summary.activeUser.email} onProUnlocked={() => setIsProUser(true)} />

                  {/* Card 1: Doctor PDF Summary */}
                  <DoctorExportCard summary={summary} isPro={isProUser} onRequestUpgrade={handleRequestUpgrade} />

                  {/* Card 2: Patient Profile */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-sm font-bold text-slate-900">
                        Patient Profile
                      </h2>

                      {!isEditingProfile && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleOpenEditProfile}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#CCFBF1] text-xs font-semibold text-[#0D9488] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingProfile(false);
                              setIsAddConditionOpen(false);
                              onLogout();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-700 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    Log Out
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm("This will permanently delete your MediVault account and all saved data. Continue?")) return;
                      const { data: { session } } = await supabase.auth.getSession();
                      if (!session) {
                        alert("Please log in again before deleting your account.");
                        return;
                      }
                      const { error } = await supabase.functions.invoke("delete-account", {
                        headers: { Authorization: `Bearer ${session.access_token}` },
                      });
                      if (error) {
                        alert("Could not delete account: " + error.message);
                        return;
                      }
                      localStorage.clear();
                      await supabase.auth.signOut();
                      window.location.reload();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Delete Account
                  </button>
                        </div>
                      )}
                    </div>

                    {!isEditingProfile ? (
                      <dl className="divide-y divide-slate-100">
                        <div className="py-2 first:pt-0">
                          <dt className="text-xs text-slate-500">Name</dt>
                          <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                            {summary.activeUser.name}
                          </dd>
                        </div>
                        {summary.activeUser.email && (
                          <div className="py-2">
                            <dt className="text-xs text-slate-500">Email</dt>
                            <dd className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                              {summary.activeUser.email}
                            </dd>
                          </div>
                        )}
                        <div className="py-2">
                          <dt className="text-xs text-slate-500">Age & Blood Group</dt>
                          <dd className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                            {summary.activeUser.age} yrs · {summary.activeUser.blood_group}
                          </dd>
                        </div>
                        <div className="py-2 last:pb-0">
                          <dt className="text-xs text-slate-500">Emergency Contact</dt>
                          <dd className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                            {summary.activeUser.emergency_contact}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <form onSubmit={handleSubmitProfile} className="space-y-2.5" noValidate>
                        <div>
                          <label
                            htmlFor="mv-name"
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Full Name
                          </label>
                          <input
                            id="mv-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Aarav Mehta"
                            className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor="mv-age"
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Age
                            </label>
                            <input
                              id="mv-age"
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={130}
                              value={age}
                              onChange={(e) => setAge(e.target.value)}
                              placeholder="34"
                              className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="mv-blood"
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Blood Group
                            </label>
                            <select
                              id="mv-blood"
                              value={bloodGroup}
                              onChange={(e) => setBloodGroup(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                            >
                              {BLOOD_GROUPS.map((group) => (
                                <option key={group} value={group}>
                                  {group}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="mv-emergency"
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Emergency Contact
                          </label>
                          <input
                            id="mv-emergency"
                            type="tel"
                            value={emergencyContact}
                            onChange={(e) => setEmergencyContact(e.target.value)}
                            placeholder="e.g. +1 555-0148"
                            className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                          />
                        </div>

                        {formError && (
                          <p role="alert" className="text-xs font-medium text-red-700">
                            {formError}
                          </p>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingProfile(false);
                              setFormError(null);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Card 3: Tracked Conditions */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-sm font-bold text-slate-900">
                        Tracked Conditions
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingDeleteId(null);
                          setIsAddConditionOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>

                    {summary.conditions.length > 0 ? (
                      <div className="divide-y divide-slate-100">
                        {summary.conditions.map((condition) => {
                          const isConfirming = pendingDeleteId === condition.id;
                          return (
                            <div key={condition.id} className="py-2.5 first:pt-0 last:pb-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: condition.color_hex }}
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-slate-900 truncate">
                                      {condition.name}
                                    </div>
                                    <div className="text-xs text-slate-500 tabular-nums">
                                      {formatConditionRange(condition)}
                                    </div>
                                  </div>
                                </div>

                                {!isConfirming ? (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(condition.id)}
                                    aria-label={`Delete ${condition.name}`}
                                    className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteId(null)}
                                      className="px-2 py-1 rounded-md border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteCondition(condition.id);
                                        setPendingDeleteId(null);
                                      }}
                                      aria-label={`Confirm delete ${condition.name}`}
                                      className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-[11px] font-semibold text-white cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No conditions added yet.</p>
                    )}
                  </div>

                  {/* Card 4: Email Doctor Summary */}
                  <EmailDoctorCard
                    isPro={isProUser}
                    onRequestUpgrade={handleRequestUpgrade}
                    summary={summary}
                    onSaveDoctorEmail={onSaveDoctorEmail}
                  />
                                  {/* Card 4: About, Privacy & Policies */}
                  <LegalInfoSection variant="card" />
                </>
              )}
            </main>

            {/* Bottom Tab Bar */}
            <nav
              aria-label="MediVault bottom tabs"
              className="grid grid-cols-4 bg-white border-t border-slate-200 px-1 py-1.5"
            >
              {TAB_ITEMS.map(({ id, title, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setIsAddConditionOpen(false);
                      setPendingDeleteId(null);
                      onSelectTab(id);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl px-1 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#0D9488]'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[10px] font-semibold leading-none tracking-tight whitespace-nowrap">
                      {title}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Add Condition Modal Overlay */}
            {isAddConditionOpen && (
              <AddConditionDrawer
                isPro={isProUser}
                onRequestUpgrade={handleRequestUpgrade}
                existingConditions={summary.conditions}
                onClose={() => setIsAddConditionOpen(false)}
                onAddCondition={(input) => onAddCondition(summary.activeUser!.id, input)}
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
