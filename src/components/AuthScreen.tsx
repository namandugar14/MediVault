import React, { useState } from 'react';
import { Eye, EyeOff, HeartPulse } from 'lucide-react';
import {
  BLOOD_GROUPS,
  type RegisterUserInput,
} from '../lib/medivaultStore';

interface AuthScreenProps {
  onLogin: (email: string, password: string) => string | null;
  onRegister: (input: RegisterUserInput) => string | null;
  onResetPassword?: (email: string, emergencyContact: string, newPassword: string) => string | null;
}

export function AuthScreen({ onLogin, onRegister, onResetPassword }: AuthScreenProps) {
  const [isResetting, setIsResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [age, setAge] = useState('');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSwitchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setIsResetting(false);
    setError(null);
    setResetSuccess(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (mode === 'login' && isResetting) {
      if (!onResetPassword) {
        setError("Password reset is unavailable.");
        return;
      }
      const res = onResetPassword(email, emergencyContact, password);
      if (res) {
        setError(res);
        return;
      }
      setIsResetting(false);
      setPassword("");
      setEmergencyContact("");
      setResetSuccess("Password updated! You can now log in with your new password.");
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
    <div className="flex-1 overflow-y-auto px-5 py-7 bg-[#F8FAFC] flex flex-col justify-center">
      <div className="w-full max-w-sm mx-auto space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#F0FDFA] border border-[#CCFBF1] flex items-center justify-center mx-auto">
            <HeartPulse className="w-6 h-6 text-[#0D9488]" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            MediVault
          </h1>
          <p className="text-xs text-slate-500">
            Personal health records and vitals, stored privately on your device.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
          <div
            role="tablist"
            aria-label="Account mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleSwitchMode('login')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => handleSwitchMode('signup')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            {mode === 'login' && isResetting && (
            <div className="space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Reset Local Password</span>
                <button
                  type="button"
                  onClick={() => {
                    setIsResetting(false);
                    setError(null);
                  }}
                  className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
                >
                  Back to Login
                </button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered Emergency Contact
                </label>
                <input
                  type="text"
                  required
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Enter the emergency contact saved on signup"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Enter your email above, your registered emergency contact here, and your new password in the password field.
              </p>
            </div>
          )}

          {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                  className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="auth-age"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Age
                    </label>
                    <input
                      id="auth-age"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={130}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="34"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-blood"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Blood Group
                    </label>
                    <select
                      id="auth-blood"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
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
                    htmlFor="auth-emergency"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Emergency Contact
                  </label>
                  <input
                    id="auth-emergency"
                    type="tel"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="e.g. +1 555-0148"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  />
                </div>
              </>
            )}

            {resetSuccess && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {resetSuccess}
            </p>
          )}
          {mode === 'login' && !isResetting && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsResetting(true);
                  setError(null);
                  setResetSuccess(null);
                  setPassword("");
                }}
                className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
          )}
          {error && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {mode === 'login' ? (isResetting ? 'Reset Password' : 'Log In') : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
