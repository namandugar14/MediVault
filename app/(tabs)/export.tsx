import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  deleteCondition,
  formatConditionRange,
  getConditions,
  getCurrentUser,
  getMedicalDocuments,
  getVitalLogs,
  initDatabase,
  updateUser,
  type Condition,
  type MedicalDocumentWithCondition,
  type User,
  type VitalLogWithCondition,
  createCondition,
} from '../../src/database/db';
import { supabase } from '../../src/lib/supabase';
import {
  buildClinicalReportHtml,
  generateAndShareDoctorPdf,
} from '../../src/utils/pdfReport';
import AddConditionModal from '../../src/components/AddConditionModal';
import RazorpayCheckoutModal, {
  type RazorpaySuccessPayload,
} from '../../src/components/RazorpayCheckoutModal';

type PeriodKey = '7d' | '30d' | '90d' | 'all';

interface PeriodOption {
  key: PeriodKey;
  label: string;
  days: number | null;
}

interface CheckoutSession {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

const PERIOD_OPTIONS: PeriodOption[] = [
  { key: '7d', label: 'Last 7 Days', days: 7 },
  { key: '30d', label: 'Last 30 Days', days: 30 },
  { key: '90d', label: 'Last 90 Days', days: 90 },
  { key: 'all', label: 'All History', days: null },
];

const RECIPIENT_EMAIL_STORAGE_KEY = 'medivault:official_report_email';
const PRO_STATUS_STORAGE_KEY = 'medivault:is_pro';
const PRO_PRICE_PAISE = 29900;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const AUTH_ROUTE = '/auth' as unknown as Href;

function filterLogsByDays(
  logs: VitalLogWithCondition[],
  days: number | null
): VitalLogWithCondition[] {
  if (days === null) return logs;
  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
  return logs.filter((log) => {
    const ts = new Date(log.recorded_at).getTime();
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

async function extractFunctionError(err: unknown, fallback: string): Promise<string> {
  if (err && typeof err === 'object') {
    const record = err as { message?: string; context?: Response };
    if (record.context && typeof record.context.json === 'function') {
      try {
        const body = (await record.context.json()) as { error?: string; message?: string };
        if (typeof body?.error === 'string' && body.error.trim()) {
          return body.error.trim();
        }
        if (typeof body?.message === 'string' && body.message.trim()) {
          return body.message.trim();
        }
      } catch {
        // Fall through to default error message
      }
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
  }
  return fallback;
}

export default function ExportAndProfileScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [allLogs, setAllLogs] = useState<VitalLogWithCondition[]>([]);
  const [allDocs, setAllDocs] = useState<MedicalDocumentWithCondition[]>([]);

  const [isPro, setIsPro] = useState(false);
  const [startingPayment, setStartingPayment] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [checkoutSession, setCheckoutSession] = useState<CheckoutSession | null>(null);

  const [pdfPeriod, setPdfPeriod] = useState<PeriodKey>('30d');
  const [selectedConditionIds, setSelectedConditionIds] = useState<number[]>([]);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const [recipientEmail, setRecipientEmail] = useState('');
  const [emailPeriod, setEmailPeriod] = useState<PeriodKey>('30d');
  const [sendingEmail, setSendingEmail] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('');
  const [editEmergencyContact, setEditEmergencyContact] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addConditionOpen, setAddConditionOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadData = useCallback(async () => {
    try {
      await initDatabase();
      const [currentUser, authRes, cachedPro] = await Promise.all([
        getCurrentUser(),
        supabase.auth.getUser(),
        AsyncStorage.getItem(PRO_STATUS_STORAGE_KEY),
      ]);

      setUser(currentUser);

      const cloudUser = authRes.data?.user;
      if (cloudUser?.email) {
        setAuthEmail(cloudUser.email);
      }

      const cloudIsPro = cloudUser?.user_metadata?.is_pro === true;
      if (cloudIsPro) {
        setIsPro(true);
        await AsyncStorage.setItem(PRO_STATUS_STORAGE_KEY, 'true');
      } else {
        setIsPro(cachedPro === 'true');
      }

      if (currentUser) {
        const [conds, logs, docs, savedEmail] = await Promise.all([
          getConditions(currentUser.id),
          getVitalLogs(undefined, 1000),
          getMedicalDocuments(),
          AsyncStorage.getItem(RECIPIENT_EMAIL_STORAGE_KEY),
        ]);
        setConditions(conds);
        setAllLogs(logs);
        setAllDocs(docs);
        setSelectedConditionIds((prev) =>
          prev.length === 0
            ? conds.map((c) => c.id)
            : prev.filter((id) => conds.some((c) => c.id === id))
        );
        if (savedEmail) {
          setRecipientEmail((prev) => (prev.trim() ? prev : savedEmail));
        }
      } else {
        setConditions([]);
        setAllLogs([]);
        setAllDocs([]);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to load your profile data.';
      Alert.alert('Load Error', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const activePdfPeriod = useMemo(
    () => PERIOD_OPTIONS.find((p) => p.key === pdfPeriod) ?? PERIOD_OPTIONS[1],
    [pdfPeriod]
  );

  const activeEmailPeriod = useMemo(
    () => PERIOD_OPTIONS.find((p) => p.key === emailPeriod) ?? PERIOD_OPTIONS[1],
    [emailPeriod]
  );

  const handleStartUpgrade = async () => {
    try {
      setStartingPayment(true);
      const receipt = `mv_pro_${Date.now()}`;
      const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
        body: {
          amountInPaise: PRO_PRICE_PAISE,
          currency: 'INR',
          receipt,
        },
      });

      if (error) {
        const message = await extractFunctionError(
          error,
          'Could not initiate checkout. Please try again.'
        );
        Alert.alert('Checkout Error', message);
        return;
      }

      const order = data as {
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        error?: string;
      } | null;

      if (!order || order.error || !order.orderId || !order.keyId) {
        Alert.alert('Checkout Error', order?.error ?? 'Invalid order response from server.');
        return;
      }

      setCheckoutSession({
        orderId: order.orderId,
        amount: order.amount ?? PRO_PRICE_PAISE,
        currency: order.currency ?? 'INR',
        keyId: order.keyId,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to start Razorpay checkout.';
      Alert.alert('Checkout Error', message);
    } finally {
      setStartingPayment(false);
    }
  };

  const handlePaymentSuccess = async (payload: RazorpaySuccessPayload) => {
    setCheckoutSession(null);
    setVerifyingPayment(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-razorpay-payment', {
        body: {
          razorpay_order_id: payload.razorpay_order_id,
          razorpay_payment_id: payload.razorpay_payment_id,
          razorpay_signature: payload.razorpay_signature,
        },
      });

      if (error) {
        const message = await extractFunctionError(
          error,
          'Payment received, but verification failed. Please contact support.'
        );
        Alert.alert('Verification Failed', message);
        return;
      }

      const result = data as { success?: boolean; verified?: boolean; error?: string } | null;
      if (!result?.success || !result?.verified) {
        Alert.alert('Verification Failed', result?.error ?? 'Could not verify payment signature.');
        return;
      }

      await AsyncStorage.setItem(PRO_STATUS_STORAGE_KEY, 'true');
      await supabase.auth.refreshSession();
      setIsPro(true);

      Alert.alert(
        'MediVault Pro Activated',
        'Thank you for upgrading! Your MediVault Pro features are now unlocked on your account.'
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error verifying your payment.';
      Alert.alert('Verification Error', message);
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handlePaymentFailure = (message: string) => {
    setCheckoutSession(null);
    Alert.alert('Payment Failed', message);
  };

  const toggleConditionSelection = (conditionId: number) => {
    setSelectedConditionIds((prev) =>
      prev.includes(conditionId)
        ? prev.filter((id) => id !== conditionId)
        : [...prev, conditionId]
    );
  };

  const handleGeneratePdf = async () => {
    try {
      if (!user) {
        Alert.alert('Profile Required', 'Please sign in to generate a health summary.');
        return;
      }

      const chosenConditions =
        selectedConditionIds.length > 0
          ? conditions.filter((c) => selectedConditionIds.includes(c.id))
          : conditions;

      const chosenIds = new Set(chosenConditions.map((c) => c.id));
      const filteredLogs = filterLogsByDays(
        allLogs.filter((l) => chosenIds.has(l.condition_id)),
        activePdfPeriod.days
      );
      const filteredDocs = allDocs.filter(
        (d) => d.condition_id === null || chosenIds.has(d.condition_id)
      );

      setGeneratingPdf(true);
      await generateAndShareDoctorPdf({
        user,
        conditions: chosenConditions,
        logs: filteredLogs,
        documents: filteredDocs,
        periodLabel: activePdfPeriod.label,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not generate PDF summary.';
      Alert.alert('Export Error', message);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleSendOfficialEmail = async () => {
    try {
      if (!user) {
        Alert.alert('Profile Required', 'Please sign in to send your health report.');
        return;
      }

      const trimmedEmail = recipientEmail.trim();
      if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
        Alert.alert('Invalid Email', 'Please enter a valid recipient email address.');
        return;
      }

      const filteredLogs = filterLogsByDays(allLogs, activeEmailPeriod.days);
      const reportHtml = buildClinicalReportHtml({
        user,
        conditions,
        logs: filteredLogs,
        documents: allDocs,
        periodLabel: activeEmailPeriod.label,
      });

      setSendingEmail(true);
      await AsyncStorage.setItem(RECIPIENT_EMAIL_STORAGE_KEY, trimmedEmail);

      const { data, error } = await supabase.functions.invoke('send-health-report', {
        body: {
          recipientEmail: trimmedEmail,
          patientName: user.name || 'Patient',
          periodLabel: activeEmailPeriod.label,
          reportHtml,
        },
      });

      if (error) {
        const message = await extractFunctionError(
          error,
          'Could not send the health report email. Please check your connection and try again.'
        );
        Alert.alert('Email Failed', message);
        return;
      }

      const responseData = data as { success?: boolean; error?: string } | null;
      if (responseData?.error) {
        Alert.alert('Email Failed', responseData.error);
        return;
      }

      Alert.alert(
        'Report Sent',
        `Your MediVault Health Summary (${activeEmailPeriod.label}) has been sent to ${trimmedEmail}.`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send health report email.';
      Alert.alert('Email Failed', message);
    } finally {
      setSendingEmail(false);
    }
  };

  const openEditProfile = () => {
    if (!user) return;
    setEditName(user.name ?? '');
    setEditAge(user.age !== null && user.age !== undefined ? String(user.age) : '');
    setEditBloodGroup(user.blood_group ?? '');
    setEditEmergencyContact(user.emergency_contact ?? '');
    setEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    try {
      if (!user) return;
      const trimmedName = editName.trim();
      if (!trimmedName) {
        Alert.alert('Name Required', 'Please enter your full name.');
        return;
      }

      const parsedAge = editAge.trim() ? Number(editAge.trim()) : null;
      if (parsedAge !== null && (Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130)) {
        Alert.alert('Invalid Age', 'Please enter a valid age between 0 and 130.');
        return;
      }

      setSavingProfile(true);
      await updateUser(user.id, {
        name: trimmedName,
        age: parsedAge ?? user.age,
        blood_group: editBloodGroup.trim(),
        emergency_contact: editEmergencyContact.trim(),
      });
      setEditModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to save profile changes.';
      Alert.alert('Update Error', message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteCondition = (condition: Condition) => {
    Alert.alert(
      'Remove Condition',
      `Remove "${condition.name}" and all of its logged readings?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCondition(condition.id);
              await loadData();
            } catch (err: unknown) {
              const message =
                err instanceof Error ? err.message : 'Unable to remove this condition.';
              Alert.alert('Delete Error', message);
            }
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of MediVault?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            setLoggingOut(true);
            await AsyncStorage.removeItem(PRO_STATUS_STORAGE_KEY);
            await supabase.auth.signOut();
            router.replace(AUTH_ROUTE);
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to log out.';
            Alert.alert('Sign Out Error', message);
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#0F766E" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Text style={styles.screenTitle}>Reports &amp; Profile</Text>
          <Text style={styles.screenSubtitle}>
            Share clinical summaries, email your history, and manage your health profile.
          </Text>
        </View>

        {/* MediVault Pro Card */}
        <View style={[styles.card, isPro ? styles.proActiveCard : styles.proUpgradeCard]}>
          <View style={styles.cardHeaderRow}>
            <View
              style={[
                styles.cardIconWrap,
                isPro ? styles.proActiveIconWrap : styles.proUpgradeIconWrap,
              ]}
            >
              <Ionicons
                name={isPro ? 'checkmark-circle' : 'sparkles-outline'}
                size={22}
                color={isPro ? '#047857' : '#B45309'}
              />
            </View>
            <View style={styles.cardTitleGroup}>
              <View style={styles.proTitleRow}>
                <Text style={styles.cardTitle}>MediVault Pro</Text>
                {isPro ? (
                  <View style={styles.proActiveBadge}>
                    <Text style={styles.proActiveBadgeText}>MediVault Pro Active</Text>
                  </View>
                ) : (
                  <View style={styles.proPriceBadge}>
                    <Text style={styles.proPriceBadgeText}>₹299 One-Time</Text>
                  </View>
                )}
              </View>
              <Text style={styles.cardSubtitle}>
                {isPro
                  ? 'All premium clinical reports, unlimited condition tracking, and automated email summaries are unlocked.'
                  : 'Unlock unlimited tracked conditions, priority PDF doctor packets, and automated clinical report emails.'}
              </Text>
            </View>
          </View>

          {!isPro ? (
            <Pressable
              onPress={() => void handleStartUpgrade()}
              disabled={startingPayment || verifyingPayment}
              style={[
                styles.proUpgradeButton,
                (startingPayment || verifyingPayment) && styles.buttonDisabled,
              ]}
            >
              {startingPayment || verifyingPayment ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="card-outline" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.primaryButtonText}>
                {verifyingPayment
                  ? 'Verifying Payment...'
                  : startingPayment
                    ? 'Preparing Checkout...'
                    : 'Upgrade to MediVault Pro — ₹299'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Automated Email History */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardIconWrap}>
              <Ionicons name="mail-outline" size={20} color="#0F766E" />
            </View>
            <View style={styles.cardTitleGroup}>
              <Text style={styles.cardTitle}>Automated Email History</Text>
              <Text style={styles.cardSubtitle}>
                Send a formatted health summary directly from MediVault Health.
              </Text>
            </View>
          </View>

          <Text style={styles.fieldLabel}>Recipient Email</Text>
          <TextInput
            style={styles.input}
            value={recipientEmail}
            onChangeText={setRecipientEmail}
            placeholder="doctor@example.com"
            placeholderTextColor="#94A3B8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!sendingEmail}
          />

          <Text style={styles.fieldLabel}>Timeframe</Text>
          <View style={styles.pillRow}>
            {PERIOD_OPTIONS.map((option) => {
              const active = emailPeriod === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setEmailPeriod(option.key)}
                  disabled={sendingEmail}
                  style={[styles.periodChip, active && styles.periodChipActive]}
                >
                  <Text style={[styles.periodChipText, active && styles.periodChipTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => void handleSendOfficialEmail()}
            disabled={sendingEmail}
            style={[styles.primaryButton, sendingEmail && styles.buttonDisabled]}
          >
            {sendingEmail ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
            )}
            <Text style={styles.primaryButtonText}>
              {sendingEmail ? 'Sending Report...' : 'Send Official Report Email'}
            </Text>
          </Pressable>

          <Text style={styles.footnoteText}>
            Reports are formatted as a clinical summary and sent directly from MediVault Health.
          </Text>
        </View>

        {/* Doctor PDF Summary */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardIconWrap}>
              <Ionicons name="document-text-outline" size={20} color="#0F766E" />
            </View>
            <View style={styles.cardTitleGroup}>
              <Text style={styles.cardTitle}>Doctor PDF Summary</Text>
              <Text style={styles.cardSubtitle}>
                Generate a printable PDF summary to save or share.
              </Text>
            </View>
          </View>

          <Text style={styles.fieldLabel}>Timeframe</Text>
          <View style={styles.pillRow}>
            {PERIOD_OPTIONS.map((option) => {
              const active = pdfPeriod === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setPdfPeriod(option.key)}
                  disabled={generatingPdf}
                  style={[styles.periodChip, active && styles.periodChipActive]}
                >
                  <Text style={[styles.periodChipText, active && styles.periodChipTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {conditions.length > 0 ? (
            <>
              <Text style={styles.fieldLabel}>Included Conditions</Text>
              <View style={styles.pillRow}>
                {conditions.map((cond) => {
                  const selected = selectedConditionIds.includes(cond.id);
                  return (
                    <Pressable
                      key={cond.id}
                      onPress={() => toggleConditionSelection(cond.id)}
                      style={[styles.filterChip, selected && styles.filterChipActive]}
                    >
                      <View style={[styles.colorDot, { backgroundColor: (cond as any).color || "#0F766E" }]} />
                      <Text
                        style={[styles.filterChipText, selected && styles.filterChipTextActive]}
                      >
                        {cond.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <Pressable
            onPress={() => void handleGeneratePdf()}
            disabled={generatingPdf}
            style={[styles.secondaryButton, generatingPdf && styles.buttonDisabled]}
          >
            {generatingPdf ? (
              <ActivityIndicator size="small" color="#0F766E" />
            ) : (
              <Ionicons name="share-outline" size={18} color="#0F766E" />
            )}
            <Text style={styles.secondaryButtonText}>
              {generatingPdf ? 'Preparing PDF...' : 'Generate & Share PDF'}
            </Text>
          </Pressable>
        </View>

        {/* Patient Profile */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Patient Profile</Text>
            <Pressable onPress={openEditProfile} style={styles.linkButton}>
              <Ionicons name="create-outline" size={16} color="#0F766E" />
              <Text style={styles.linkButtonText}>Edit</Text>
            </Pressable>
          </View>

          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Full Name</Text>
            <Text style={styles.profileValue}>{user?.name || 'Not set'}</Text>
          </View>
          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Age</Text>
            <Text style={styles.profileValue}>
              {user?.age !== null && user?.age !== undefined ? `${user.age} years` : 'Not set'}
            </Text>
          </View>
          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Blood Group</Text>
            <Text style={styles.profileValue}>{user?.blood_group || 'Not set'}</Text>
          </View>
          <View style={[styles.profileRow, styles.profileRowLast]}>
            <Text style={styles.profileLabel}>Emergency Contact</Text>
            <Text style={styles.profileValue}>{user?.emergency_contact || 'Not set'}</Text>
          </View>

          <Pressable
            onPress={handleSignOut}
            disabled={loggingOut}
            style={[styles.logoutButton, loggingOut && styles.buttonDisabled]}
          >
            <Ionicons name="log-out-outline" size={18} color="#B91C1C" />
            <Text style={styles.logoutButtonText}>
              {loggingOut ? 'Logging Out...' : 'Log Out'}
            </Text>
          </Pressable>
        </View>

        {/* Tracked Conditions */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Tracked Conditions</Text>
            <Pressable onPress={() => setAddConditionOpen(true)} style={styles.linkButton}>
              <Ionicons name="add-circle-outline" size={18} color="#0F766E" />
              <Text style={styles.linkButtonText}>Add Condition</Text>
            </Pressable>
          </View>

          {conditions.length === 0 ? (
            <Text style={styles.emptyText}>
              No conditions added yet. Tap &quot;Add Condition&quot; to start tracking.
            </Text>
          ) : (
            conditions.map((cond, idx) => (
              <View
                key={cond.id}
                style={[
                  styles.conditionRow,
                  idx === conditions.length - 1 && styles.profileRowLast,
                ]}
              >
                <View style={styles.conditionInfo}>
                  <View style={[styles.colorDotLarge, { backgroundColor: (cond as any).color || "#0F766E" }]} />
                  <View style={styles.conditionTextWrap}>
                    <Text style={styles.conditionName}>{cond.name}</Text>
                    <Text style={styles.conditionRange}>
                      Target: {formatConditionRange(cond)}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => handleDeleteCondition(cond)}
                  hitSlop={8}
                  style={styles.iconActionButton}
                >
                  <Ionicons name="trash-outline" size={18} color="#94A3B8" />
                </Pressable>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {checkoutSession ? (
        <RazorpayCheckoutModal
          visible={Boolean(checkoutSession)}
          orderId={checkoutSession.orderId}
          amount={checkoutSession.amount}
          currency={checkoutSession.currency}
          keyId={checkoutSession.keyId}
          userName={user?.name}
          userEmail={authEmail || user?.email || undefined}
          onSuccess={(payload) => void handlePaymentSuccess(payload)}
          onFailure={handlePaymentFailure}
          onClose={() => setCheckoutSession(null)}
        />
      ) : null}

      {editModalOpen ? (
        <Modal
          visible={editModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setEditModalOpen(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Edit Patient Profile</Text>

              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Your full name"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.fieldLabel}>Age</Text>
              <TextInput
                style={styles.input}
                value={editAge}
                onChangeText={setEditAge}
                placeholder="e.g. 34"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
              />

              <Text style={styles.fieldLabel}>Blood Group</Text>
              <TextInput
                style={styles.input}
                value={editBloodGroup}
                onChangeText={setEditBloodGroup}
                placeholder="e.g. O+"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
              />

              <Text style={styles.fieldLabel}>Emergency Contact</Text>
              <TextInput
                style={styles.input}
                value={editEmergencyContact}
                onChangeText={setEditEmergencyContact}
                placeholder="Name & phone number"
                placeholderTextColor="#94A3B8"
              />

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setEditModalOpen(false)}
                  style={styles.modalCancelBtn}
                  disabled={savingProfile}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleSaveProfile()}
                  style={[styles.modalSaveBtn, savingProfile && styles.buttonDisabled]}
                  disabled={savingProfile}
                >
                  <Text style={styles.modalSaveText}>
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {addConditionOpen && user ? (
        <AddConditionModal
          visible={addConditionOpen}
          onClose={() => setAddConditionOpen(false)}
          onSubmit={async (input) => {
            await createCondition(user.id, input);
            await loadData();
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  container: {
    padding: 16,
    paddingBottom: 36,
    gap: 16,
  },
  headerBlock: {
    marginBottom: 4,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
  screenSubtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  proActiveCard: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  proUpgradeCard: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  proActiveIconWrap: {
    backgroundColor: '#D1FAE5',
  },
  proUpgradeIconWrap: {
    backgroundColor: '#FEF3C7',
  },
  proTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  proActiveBadge: {
    backgroundColor: '#047857',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  proActiveBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  proPriceBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  proPriceBadgeText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700',
  },
  proUpgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F766E',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  cardIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitleGroup: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#475569',
    marginTop: 4,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  periodChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  periodChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  periodChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  periodChipTextActive: {
    color: '#FFFFFF',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0F766E',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#0F766E',
    fontWeight: '600',
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  colorDotLarge: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F766E',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    color: '#0F766E',
    fontSize: 15,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  footnoteText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 17,
    color: '#64748B',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  linkButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F766E',
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  profileRowLast: {
    borderBottomWidth: 0,
  },
  profileLabel: {
    fontSize: 14,
    color: '#64748B',
  },
  profileValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    maxWidth: '60%',
    textAlign: 'right',
  },
  logoutButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#B91C1C',
  },
  conditionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  conditionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  conditionTextWrap: {
    flex: 1,
  },
  conditionName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  conditionRange: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  iconActionButton: {
    padding: 6,
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    paddingVertical: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  modalSaveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#0F766E',
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
