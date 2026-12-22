import { supabase } from "./lib/supabaseClient";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MobileAppPreview,
  type MobileTabId,
} from './components/MobileAppPreview';
import {
  addMedicalDocumentInState,
  addVitalLogInState,
  buildDatabaseSummary,
  createConditionInState,
  deleteConditionInState,
  deleteMedicalDocumentInState,
  deleteVitalLogInState,
  loadVaultState,
  loginUserInState,
  resetUserPasswordInState,
  logoutUserInState,
  registerUserInState,
  saveDoctorEmailInState,
  saveVaultState,
  updateUserInState,
  type AddMedicalDocumentInput,
  type AddVitalLogInput,
  type CreateConditionInput,
  type RegisterUserInput,
  type UpdateUserInput,
  type VaultDatabaseState,
} from './lib/medivaultStore';

export default function App() {
  const [vaultState, setVaultState] = useState<VaultDatabaseState>(() => loadVaultState());
  const [isBooting, setIsBooting] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1';
  });
  const [activeTab, setActiveTab] = useState<MobileTabId>('index');

  useEffect(() => {
    if (!isBooting) return;
    const timer = window.setTimeout(() => {
      setIsBooting(false);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [isBooting]);

  const summary = useMemo(() => buildDatabaseSummary(vaultState), [vaultState]);

  const handleRegister = useCallback((input: RegisterUserInput): string | null => {
    try {
      const result = registerUserInState(vaultState, input);
      saveVaultState(result.state);
  if (supabase) {
    void supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: input.name.trim() } },
    });
  }
      setVaultState(result.state);
      setActiveTab("index");
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Unable to create account.";
    }
  }, [vaultState]);

  const handleLogin = useCallback((email: string, password: string): string | null => {
    try {
      const result = loginUserInState(vaultState, email, password);
      if (supabase) {
        void supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
      }
      saveVaultState(result.state);
      setVaultState(result.state);
      setActiveTab("index");
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid email or password.";
    }
  }, [vaultState]);

  const handleResetPassword = useCallback((email: string, newPassword: string): string | null => {
    try {
      const next = resetUserPasswordInState(vaultState, email, newPassword);
      saveVaultState(next);
      setVaultState(next);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Unable to reset password.";
    }
  }, [vaultState]);

  const handleLogout = useCallback(() => {
    setVaultState((prev) => {
      if (supabase) void supabase.auth.signOut();
      const next = logoutUserInState(prev);
      saveVaultState(next);
      return next;
    });
    setActiveTab('index');
  }, []);

  const handleUpdateProfile = useCallback(
    (userId: number, input: UpdateUserInput): string | null => {
      try {
        setVaultState((prev) => {
          const result = updateUserInState(prev, userId, input);
          saveVaultState(result.state);
          return result.state;
        });
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : 'Unable to update patient profile.';
      }
    },
    [],
  );

  const handleAddCondition = useCallback(
    (userId: number, input: CreateConditionInput): string | null => {
      try {
        setVaultState((prev) => {
          const result = createConditionInState(prev, userId, input);
          saveVaultState(result.state);
          return result.state;
        });
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : 'Unable to add health condition.';
      }
    },
    [],
  );

  const handleDeleteCondition = useCallback((conditionId: number) => {
    setVaultState((prev) => {
      const next = deleteConditionInState(prev, conditionId);
      saveVaultState(next);
      return next;
    });
  }, []);

  const handleAddVitalLog = useCallback((input: AddVitalLogInput): string | null => {
    try {
      setVaultState((prev) => {
        const result = addVitalLogInState(prev, input);
        saveVaultState(result.state);
        return result.state;
      });
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Unable to save vital reading.';
    }
  }, []);

  const handleDeleteVitalLog = useCallback((logId: number) => {
    setVaultState((prev) => {
      const next = deleteVitalLogInState(prev, logId);
      saveVaultState(next);
      return next;
    });
  }, []);

  const handleAddMedicalDocument = useCallback(
    (input: AddMedicalDocumentInput): string | null => {
      try {
        setVaultState((prev) => {
          const result = addMedicalDocumentInState(prev, input);
          saveVaultState(result.state);
          return result.state;
        });
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : 'Unable to save medical document.';
      }
    },
    [],
  );

  const handleDeleteMedicalDocument = useCallback((docId: number) => {
    setVaultState((prev) => {
      const next = deleteMedicalDocumentInState(prev, docId);
      saveVaultState(next);
      return next;
    });
  }, []);

  const handleSaveDoctorEmail = useCallback((email: string): string | null => {
    try {
      setVaultState((prev) => {
        const next = saveDoctorEmailInState(prev, email);
        saveVaultState(next);
        return next;
      });
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Unable to save recipient email.';
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex flex-col items-center justify-center sm:py-6 sm:px-4">
      <MobileAppPreview
        summary={summary}
        isBooting={isBooting}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogin={handleLogin}
        onResetPassword={handleResetPassword}
        onRegister={handleRegister}
        onLogout={handleLogout}
        onUpdateProfile={handleUpdateProfile}
        onAddCondition={handleAddCondition}
        onDeleteCondition={handleDeleteCondition}
        onAddVitalLog={handleAddVitalLog}
        onDeleteVitalLog={handleDeleteVitalLog}
        onAddMedicalDocument={handleAddMedicalDocument}
        onDeleteMedicalDocument={handleDeleteMedicalDocument}
        onSaveDoctorEmail={handleSaveDoctorEmail}
      />
    </div>
  );
}
