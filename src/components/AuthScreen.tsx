import { LegalInfoSection } from './LegalInfoSection';
import React, { useState } from 'react';
import { Eye, EyeOff, HeartPulse, Loader2, MailCheck } from 'lucide-react';
import {
  BLOOD_GROUPS,
  validateEmail,
  type RegisterUserInput,
} from '../lib/medivaultStore';
import { supabase } from '../lib/supabaseClient';

interface AuthScreenProps {
  onLogin: (email: string, password: string) => string | null;
  onRegister: (input: RegisterUserInput) => string | null;
  onResetPassword?: (email: string, newPassword: string) => string | null;
}

export function AuthScreen({ onLogin, onRegister, onResetPassword }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [age, setAge] = useState('');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Email OTP Forgot Password state
  const [resetStep, setResetStep] = useState<'none' | 'request' | 'verify'>('none');
  const [generatedOtp, setGeneratedOtp] = useState<string>('');
  const [otpExpiresAt, setOtpExpiresAt] = useState<number>(0);
  const [enteredOtp, setEnteredOtp] = useState<string>('');
  const [isSendingCode, setIsSendingCode] = useState<boolean>(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const handleSwitchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setResetStep('none');
    setError(null);
    setResetSuccess(null);
  };

  const handleSendResetCode = async () => {
    setError(null);
    setResetSuccess(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) {
      setError('Please enter a valid email address first.');
      return;
    }
    if (!supabase) {
      setError('Email service is not configured.');
      return;
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    setIsSendingCode(true);
    try {
      const reportHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px;">
          <h2 style="color: #0F172A; margin: 0 0 8px;">MediVault Password Reset Code</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.5; margin: 0 0 20px;">
            Use the 6-digit verification code below to reset your MediVault password. This code expires in 10 minutes.
          </p>
          <div style="background: #F0FDFA; border: 1px solid #99F6E4; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 20px;">
            <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #0D9488;">${code}</span>
          </div>
          <p style="color: #64748B; font-size: 12px; margin: 0;">
            If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>
      `;

      const { data, error: invokeError } = await supabase.functions.invoke('send-health-report', {
        body: {
          recipientEmail: normalizedEmail,
          patientName: normalizedEmail.split('@')[0],
          periodLabel: 'Password Reset Verification Code',
          reportHtml,
        },
      });

      if (invokeError) {
        throw new Error(invokeError.message || 'Unable to send verification code.');
      }
      if (data && typeof data === 'object' && 'error' in data && data.error) {
        throw new Error(String(data.error));
      }

      setGeneratedOtp(code);
      setOtpExpiresAt(Date.now() + 10 * 60 * 1000);
      setEnteredOtp('');
      setPassword('');
      setResetStep('verify');
      setResetSuccess(`6-digit verification code sent to ${normalizedEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (mode === 'login' && resetStep === 'request') {
      void handleSendResetCode();
      return;
    }

    if (mode === 'login' && resetStep === 'verify') {
      if (!generatedOtp || Date.now() > otpExpiresAt) {
        setError('Verification code expired. Please request a new code.');
        return;
      }
      if (enteredOtp.trim() !== generatedOtp) {
        setError('Invalid 6-digit verification code. Please check your email.');
        return;
      }
      if (!onResetPassword) {
        setError('Password reset is unavailable.');
        return;
      }
      const res = onResetPassword(email, password);
      if (res) {
        setError(res);
        return;
      }
      setResetStep('none');
      setGeneratedOtp('');
      setEnteredOtp('');
      setPassword('');
      setResetSuccess('Email verified & password updated! Log in with your new password.');
      return;
    }

    if (mode === 'login') {
      const result = onLogin(email, password);
      if (result) setError(result);
      return;
    }

    const parsedAge = Number.parseInt(age, 10);
    const result = onRegister({
      name,
      email,
      password,
      age: parsedAge,
      blood_group: bloodGroup,
      emergency_contact: emergencyContact,
    });
    if (result) setError(result);
  };

  return (
    <div className="w-full max-w-[430px] min-h-screen sm:min-h-[844px] bg-[#F8FAFC] sm:rounded-[36px] sm:shadow-2xl sm:border sm:border-slate-200/90 flex flex-col justify-between p-6 overflow-y-auto">
      <div className="pt-4">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center mb-3 shadow-xs">
            <HeartPulse className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
            MediVault
          </h1>
          <p className="text-xs text-[#64748B] mt-1 max-w-[270px]">
            Personal health records and vitals, stored privately on your device.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/75 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => handleSwitchMode('login')}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('signup')}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          {mode === 'login' && resetStep !== 'none' && (
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                <MailCheck className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
                {resetStep === 'request' ? 'Reset Password via Email Code' : 'Verify Code & Set New Password'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setResetStep('none');
                  setError(null);
                  setResetSuccess(null);
                }}
                className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
              >
                Back to Login
              </button>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Naman Dugar"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              disabled={mode === 'login' && resetStep === 'verify'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] disabled:opacity-70 text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
          </div>

          {mode === 'login' && resetStep === 'verify' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  6-Digit Email Verification Code
                </label>
                <button
                  type="button"
                  disabled={isSendingCode}
                  onClick={() => void handleSendResetCode()}
                  className="text-[11px] font-semibold text-[#0D9488] hover:underline cursor-pointer"
                >
                  {isSendingCode ? 'Resending...' : 'Resend Code'}
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={enteredOtp}
                onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit code"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />
            </div>
          )}

          {!(mode === 'login' && resetStep === 'request') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {mode === 'login' && resetStep === 'verify' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' && resetStep === 'verify' ? 'Enter new password (min 6 chars)' : 'Enter password'}
                  className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Age
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="28"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Blood Group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  required
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name & Phone (+91 ...)"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
              </div>
            </>
          )}

          {mode === 'login' && resetStep === 'none' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setResetStep('request');
                  setError(null);
                  setResetSuccess(null);
                  setPassword('');
                }}
                className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
          )}

          {resetSuccess && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {resetSuccess}
            </p>
          )}

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSendingCode}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-70 text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {isSendingCode ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Sending Code...
              </>
            ) : mode === 'signup' ? (
              'Create Account'
            ) : resetStep === 'request' ? (
              'Send 6-Digit Reset Code'
            ) : resetStep === 'verify' ? (
              'Verify Code & Update Password'
            ) : (
              'Log In'
            )}
          </button>
        </form>
        <LegalInfoSection variant="footer" />
      </div>
    </div>
  );
}
