import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import {
  BLOOD_GROUPS,
  logoutUser,
  syncCloudUserProfile,
  validateEmail,
} from '../src/database/db';
import {
  hasSupabaseAuthPayload,
  isPasswordRecoveryActive,
  isSupabaseConfigured,
  parseSupabaseAuthUrl,
  setPasswordRecoveryActive,
  supabase,
} from '../src/lib/supabase';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';
const TABS_ROUTE = '/(tabs)' as unknown as Href;

export default function AuthScreen() {
  const router = useRouter();
  const incomingUrl = Linking.useURL();
  const lastHandledUrlRef = useRef<string | null>(null);

  const [mode, setMode] = useState<AuthMode>(isPasswordRecoveryActive() ? 'reset' : 'login');
  const [submitting, setSubmitting] = useState(false);
  const [processingLink, setProcessingLink] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [emergencyContact, setEmergencyContact] = useState('');

  const handleAuthDeepLink = useCallback(
    async (rawUrl: string | null | undefined) => {
      if (!rawUrl || lastHandledUrlRef.current === rawUrl) return;

      const parsed = parseSupabaseAuthUrl(rawUrl);
      if (!hasSupabaseAuthPayload(parsed)) return;

      lastHandledUrlRef.current = rawUrl;

      if (parsed.errorDescription) {
        setPasswordRecoveryActive(false);
        Alert.alert('Link Expired or Invalid', parsed.errorDescription);
        return;
      }

      const isRecoveryFlow = parsed.type === 'recovery' || isPasswordRecoveryActive();
      if (isRecoveryFlow) {
        setPasswordRecoveryActive(true);
      }

      setProcessingLink(true);
      try {
        if (parsed.accessToken && parsed.refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) {
            throw new Error(error.message);
          }

          if (parsed.type === 'recovery' || isRecoveryFlow) {
            setPasswordRecoveryActive(true);
            setPassword('');
            setConfirmPassword('');
            setInfoBanner('Recovery link verified. Enter your new password below.');
            setMode('reset');
            return;
          }

          if (data.session?.user?.email) {
            const meta = (data.session.user.user_metadata ?? {}) as Record<string, unknown>;
            await syncCloudUserProfile({
              email: data.session.user.email,
              name: typeof meta.name === 'string' ? meta.name : undefined,
              age: typeof meta.age === 'number' ? meta.age : undefined,
              blood_group: typeof meta.blood_group === 'string' ? meta.blood_group : undefined,
              emergency_contact:
                typeof meta.emergency_contact === 'string' ? meta.emergency_contact : undefined,
            });
            router.replace(TABS_ROUTE);
          }
          return;
        }

        if (parsed.code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
          if (error) {
            throw new Error(error.message);
          }

          if (parsed.type === 'recovery' || isRecoveryFlow) {
            setPasswordRecoveryActive(true);
            setPassword('');
            setConfirmPassword('');
            setInfoBanner('Recovery link verified. Enter your new password below.');
            setMode('reset');
            return;
          }

          if (data.session?.user?.email) {
            const meta = (data.session.user.user_metadata ?? {}) as Record<string, unknown>;
            await syncCloudUserProfile({
              email: data.session.user.email,
              name: typeof meta.name === 'string' ? meta.name : undefined,
              age: typeof meta.age === 'number' ? meta.age : undefined,
              blood_group: typeof meta.blood_group === 'string' ? meta.blood_group : undefined,
              emergency_contact:
                typeof meta.emergency_contact === 'string' ? meta.emergency_contact : undefined,
            });
            router.replace(TABS_ROUTE);
          }
        }
      } catch (err) {
        setPasswordRecoveryActive(false);
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not verify the reset link. Please request a new one.';
        Alert.alert('Reset Link Error', msg);
      } finally {
        setProcessingLink(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (incomingUrl) {
      handleAuthDeepLink(incomingUrl);
    }
  }, [incomingUrl, handleAuthDeepLink]);

  useEffect(() => {
    const linkSub = Linking.addEventListener('url', ({ url }) => {
      handleAuthDeepLink(url);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryActive(true);
        setPassword('');
        setConfirmPassword('');
        setInfoBanner('Recovery link verified. Enter your new password below.');
        setMode('reset');
      }
    });

    return () => {
      linkSub.remove();
      authListener.subscription.unsubscribe();
    };
  }, [handleAuthDeepLink]);

  const ensureConfigured = (): boolean => {
    if (!isSupabaseConfigured) {
      Alert.alert(
        'Cloud Auth Not Configured',
        'Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env and restart Expo with npx expo start -c.'
      );
      return false;
    }
    return true;
  };

  async function handleLogin() {
    if (!ensureConfigured()) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (!password) {
      Alert.alert('Missing Password', 'Please enter your password.');
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    const userEmail = data.user?.email ?? cleanEmail;
    const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
    const rawAge = typeof meta.age === 'number' ? meta.age : Number(meta.age);

    await syncCloudUserProfile({
      email: userEmail,
      name: typeof meta.name === 'string' ? meta.name : undefined,
      age: Number.isFinite(rawAge) && rawAge > 0 ? rawAge : undefined,
      blood_group: typeof meta.blood_group === 'string' ? meta.blood_group : undefined,
      emergency_contact:
        typeof meta.emergency_contact === 'string' ? meta.emergency_contact : undefined,
    });

    setPasswordRecoveryActive(false);
    router.replace(TABS_ROUTE);
  }

  async function handleSignUp() {
    if (!ensureConfigured()) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanContact = emergencyContact.trim();
    const parsedAge = Number(age);

    if (!cleanName) {
      Alert.alert('Missing Name', 'Please enter your full name.');
      return;
    }
    if (!validateEmail(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      Alert.alert('Invalid Age', 'Please enter a valid age between 1 and 120.');
      return;
    }
    if (!cleanContact) {
      Alert.alert('Missing Contact', 'Please enter an emergency contact.');
      return;
    }

    const redirectTo = Linking.createURL('/auth');
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          name: cleanName,
          age: Math.round(parsedAge),
          blood_group: bloodGroup,
          emergency_contact: cleanContact,
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (data.session) {
      await syncCloudUserProfile({
        email: cleanEmail,
        name: cleanName,
        age: Math.round(parsedAge),
        blood_group: bloodGroup,
        emergency_contact: cleanContact,
      });
      setPasswordRecoveryActive(false);
      router.replace(TABS_ROUTE);
      return;
    }

    setInfoBanner(
      `Verification email sent to ${cleanEmail}. Confirm your email, then log in below.`
    );
    setPassword('');
    setMode('login');
  }

  async function handleForgotPassword() {
    if (!ensureConfigured()) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter the email address for your account.');
      return;
    }

    const redirectTo = Linking.createURL('/auth');
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });

    if (error) {
      throw new Error(error.message);
    }

    setInfoBanner(
      `Reset link sent to ${cleanEmail}. Open the link on this device to set a new password.`
    );
  }

  async function handleUpdatePassword() {
    if (!ensureConfigured()) return;
    if (!password || password.length < 6) {
      Alert.alert('Weak Password', 'New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords Do Not Match', 'Please make sure both password fields match.');
      return;
    }

    const { data, error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    const userEmail = data.user?.email;
    if (userEmail) {
      const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
      const rawAge = typeof meta.age === 'number' ? meta.age : Number(meta.age);
      await syncCloudUserProfile({
        email: userEmail,
        name: typeof meta.name === 'string' ? meta.name : undefined,
        age: Number.isFinite(rawAge) && rawAge > 0 ? rawAge : undefined,
        blood_group: typeof meta.blood_group === 'string' ? meta.blood_group : undefined,
        emergency_contact:
          typeof meta.emergency_contact === 'string' ? meta.emergency_contact : undefined,
      });
    }

    setPasswordRecoveryActive(false);
    setPassword('');
    setConfirmPassword('');
    setInfoBanner(null);

    Alert.alert('Password Updated', 'Your password has been reset successfully.');
    router.replace(TABS_ROUTE);
  }

  async function handleCancelRecovery() {
    setPasswordRecoveryActive(false);
    setInfoBanner(null);
    setPassword('');
    setConfirmPassword('');
    try {
      await supabase.auth.signOut();
      await logoutUser();
    } catch {
      // Ignore offline sign-out error
    }
    setMode('login');
  }

  async function handleSubmit() {
    if (submitting || processingLink) return;
    setSubmitting(true);
    setInfoBanner(null);
    try {
      if (mode === 'login') {
        await handleLogin();
      } else if (mode === 'signup') {
        await handleSignUp();
      } else if (mode === 'forgot') {
        await handleForgotPassword();
      } else if (mode === 'reset') {
        await handleUpdatePassword();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      const title =
        mode === 'login'
          ? 'Log In Failed'
          : mode === 'signup'
          ? 'Sign Up Failed'
          : mode === 'forgot'
          ? 'Reset Request Failed'
          : 'Password Update Failed';
      Alert.alert(title, message);
    } finally {
      setSubmitting(false);
    }
  }

  const switchMode = (next: AuthMode) => {
    setInfoBanner(null);
    setPassword('');
    setConfirmPassword('');
    setMode(next);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandBlock}>
            <View style={styles.logoBadge}>
              <Ionicons name="medkit" size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>MediVault</Text>
            <Text style={styles.brandSubtitle}>
              Your private offline health record and vitals tracker.
            </Text>
          </View>

          <View style={styles.card}>
            {processingLink ? (
              <View style={styles.processingBox}>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={styles.processingText}>Verifying recovery link…</Text>
              </View>
            ) : (
              <>
                {mode === 'login' || mode === 'signup' ? (
                  <View style={styles.segmentWrap}>
                    <Pressable
                      style={[styles.segmentBtn, mode === 'login' && styles.segmentBtnActive]}
                      onPress={() => switchMode('login')}
                    >
                      <Text
                        style={[styles.segmentText, mode === 'login' && styles.segmentTextActive]}
                      >
                        Log In
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[styles.segmentBtn, mode === 'signup' && styles.segmentBtnActive]}
                      onPress={() => switchMode('signup')}
                    >
                      <Text
                        style={[styles.segmentText, mode === 'signup' && styles.segmentTextActive]}
                      >
                        Sign Up
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.modeHeader}>
                    <Text style={styles.modeTitle}>
                      {mode === 'forgot' ? 'Reset Password' : 'Set New Password'}
                    </Text>
                    <Text style={styles.modeDesc}>
                      {mode === 'forgot'
                        ? 'Enter your email and we will send a recovery link to reset your password.'
                        : 'Choose a strong new password for your MediVault account.'}
                    </Text>
                  </View>
                )}

                {infoBanner ? (
                  <View style={styles.infoBanner}>
                    <Ionicons name="checkmark-circle" size={18} color="#0F766E" />
                    <Text style={styles.infoBannerText}>{infoBanner}</Text>
                  </View>
                ) : null}

                {mode === 'signup' ? (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Full Name</Text>
                    <TextInput
                      style={styles.input}
                      value={name}
                      onChangeText={setName}
                      placeholder="Jordan Rivera"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="words"
                    />
                  </View>
                ) : null}

                {mode !== 'reset' ? (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Email</Text>
                    <TextInput
                      style={styles.input}
                      value={email}
                      onChangeText={setEmail}
                      placeholder="you@example.com"
                      placeholderTextColor="#94A3B8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                ) : null}

                {mode !== 'forgot' ? (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>
                      {mode === 'reset' ? 'New Password' : 'Password'}
                    </Text>
                    <View style={styles.passwordWrap}>
                      <TextInput
                        style={styles.passwordInput}
                        value={password}
                        onChangeText={setPassword}
                        placeholder={
                          mode === 'login' ? 'Enter your password' : 'At least 6 characters'
                        }
                        placeholderTextColor="#94A3B8"
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <Pressable
                        style={styles.eyeButton}
                        onPress={() => setShowPassword((prev) => !prev)}
                        hitSlop={8}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color="#64748B"
                        />
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {mode === 'reset' ? (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Confirm New Password</Text>
                    <View style={styles.passwordWrap}>
                      <TextInput
                        style={styles.passwordInput}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        placeholder="Re-enter new password"
                        placeholderTextColor="#94A3B8"
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <Pressable
                        style={styles.eyeButton}
                        onPress={() => setShowConfirmPassword((prev) => !prev)}
                        hitSlop={8}
                      >
                        <Ionicons
                          name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color="#64748B"
                        />
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {mode === 'login' ? (
                  <Pressable
                    style={styles.forgotLinkRow}
                    onPress={() => switchMode('forgot')}
                    hitSlop={6}
                  >
                    <Text style={styles.forgotLinkText}>Forgot Password?</Text>
                  </Pressable>
                ) : null}

                {mode === 'signup' ? (
                  <>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Age</Text>
                      <TextInput
                        style={styles.input}
                        value={age}
                        onChangeText={setAge}
                        placeholder="34"
                        placeholderTextColor="#94A3B8"
                        keyboardType="number-pad"
                        maxLength={3}
                      />
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Blood Group</Text>
                      <View style={styles.chipRow}>
                        {BLOOD_GROUPS.map((bg) => {
                          const active = bloodGroup === bg;
                          return (
                            <Pressable
                              key={bg}
                              style={[styles.chip, active && styles.chipActive]}
                              onPress={() => setBloodGroup(bg)}
                            >
                              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                {bg}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Emergency Contact</Text>
                      <TextInput
                        style={styles.input}
                        value={emergencyContact}
                        onChangeText={setEmergencyContact}
                        placeholder="Alex Rivera • +1 555-0192"
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </>
                ) : null}

                <Pressable
                  style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {mode === 'login'
                        ? 'Log In'
                        : mode === 'signup'
                        ? 'Create Account'
                        : mode === 'forgot'
                        ? 'Send Reset Link'
                        : 'Update Password'}
                    </Text>
                  )}
                </Pressable>

                {mode === 'login' || mode === 'signup' ? (
                  <Pressable
                    style={styles.switchLink}
                    onPress={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                  >
                    <Text style={styles.switchLinkText}>
                      {mode === 'login'
                        ? "Don't have an account? Sign Up"
                        : 'Already have an account? Log In'}
                    </Text>
                  </Pressable>
                ) : mode === 'forgot' ? (
                  <Pressable style={styles.switchLink} onPress={() => switchMode('login')}>
                    <Text style={styles.switchLinkText}>Back to Log In</Text>
                  </Pressable>
                ) : (
                  <Pressable style={styles.switchLink} onPress={handleCancelRecovery}>
                    <Text style={styles.switchLinkText}>Cancel & Back to Log In</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingBottom: 36 },
  brandBlock: { alignItems: 'center', marginBottom: 24 },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: { fontSize: 28, fontWeight: '700', color: '#0F172A', letterSpacing: -0.4 },
  brandSubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 280,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  processingBox: { alignItems: 'center', paddingVertical: 28, gap: 12 },
  processingText: { fontSize: 14, fontWeight: '600', color: '#475569' },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: '#FFFFFF' },
  segmentText: { fontSize: 14, fontWeight: '600', color: '#64748B' },
  segmentTextActive: { color: '#0F172A' },
  modeHeader: { marginBottom: 16 },
  modeTitle: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  modeDesc: { fontSize: 13, color: '#64748B', marginTop: 4, lineHeight: 19 },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 11,
    padding: 12,
    marginBottom: 14,
  },
  infoBannerText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#0F766E', lineHeight: 18 },
  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  eyeButton: { padding: 6 },
  forgotLinkRow: { alignSelf: 'flex-end', marginBottom: 10, marginTop: -4 },
  forgotLinkText: { fontSize: 13, fontWeight: '600', color: '#0D9488' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: { backgroundColor: '#CCFBF1', borderColor: '#0D9488' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#0F766E' },
  primaryBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnDisabled: { opacity: 0.7 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  switchLink: { marginTop: 16, alignItems: 'center', paddingVertical: 4 },
  switchLinkText: { fontSize: 13, fontWeight: '600', color: '#0D9488' },
});
