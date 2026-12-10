import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import {
  BLOOD_GROUPS,
  Condition,
  createCondition,
  CreateConditionInput,
  deleteCondition,
  formatConditionRange,
  getConditions,
  getCurrentUser,
  getDoctorReportData,
  getSavedDoctorEmail,
  logoutUser,
  REPORT_PERIOD_OPTIONS,
  ReportPeriod,
  saveDoctorEmail,
  updateUser,
  User,
  validateEmail,
} from '../../src/database/db';
import {
  generateAndShareDoctorPdf,
  sendDoctorPdfViaEmail,
} from '../../src/utils/pdfReport';
import AddConditionModal from '../../src/components/AddConditionModal';

const AUTH_ROUTE = '/auth' as unknown as Href;

export default function ExportProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [conditions, setConditions] = useState<Condition[]>([]);

  const [selectedConditionIds, setSelectedConditionIds] = useState<number[]>([]);
  const [pdfPeriod, setPdfPeriod] = useState<ReportPeriod>('30');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('O+');
  const [editEmergencyContact, setEditEmergencyContact] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addConditionOpen, setAddConditionOpen] = useState(false);

  const [doctorEmail, setDoctorEmail] = useState('');
  const [emailPeriod, setEmailPeriod] = useState<ReportPeriod>('30');
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        router.replace(AUTH_ROUTE);
        return;
      }
      setUser(currentUser);

      const [conds, savedEmail] = await Promise.all([
        getConditions(currentUser.id),
        getSavedDoctorEmail(),
      ]);
      setConditions(conds);
      setSelectedConditionIds((prev) => {
        const valid = prev.filter((id) => conds.some((c) => c.id === id));
        return valid.length > 0 ? valid : conds.map((c) => c.id);
      });
      if (savedEmail) {
        setDoctorEmail((prev) => (prev ? prev : savedEmail));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load profile.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const toggleConditionSelection = (id: number) => {
    setSelectedConditionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const getDaysForPeriod = (period: ReportPeriod): number | null => {
    return REPORT_PERIOD_OPTIONS.find((opt) => opt.key === period)?.days ?? 30;
  };

  const handleGeneratePdf = async () => {
    if (!user || generatingPdf) return;
    if (conditions.length > 0 && selectedConditionIds.length === 0) {
      Alert.alert('Select Conditions', 'Please select at least one condition to include.');
      return;
    }

    setGeneratingPdf(true);
    try {
      const payload = await getDoctorReportData(
        user.id,
        selectedConditionIds,
        getDaysForPeriod(pdfPeriod)
      );
      await generateAndShareDoctorPdf(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not generate PDF report.';
      Alert.alert('Export Failed', msg);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const openEditProfile = () => {
    if (!user) return;
    setEditName(user.name);
    setEditAge(String(user.age));
    setEditBloodGroup(user.blood_group);
    setEditEmergencyContact(user.emergency_contact);
    setEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    if (!user || savingProfile) return;
    setSavingProfile(true);
    try {
      const updated = await updateUser(user.id, {
        name: editName,
        age: Number(editAge),
        blood_group: editBloodGroup,
        emergency_contact: editEmergencyContact,
      });
      setUser(updated);
      setEditModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update profile.';
      Alert.alert('Update Failed', msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddCondition = async (input: CreateConditionInput) => {
    if (!user) return;
    await createCondition(user.id, input);
    setAddConditionOpen(false);
    await loadData();
  };

  const handleDeleteCondition = (cond: Condition) => {
    Alert.alert('Remove Condition', `Delete "${cond.name}" and its logged readings?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCondition(cond.id);
            await loadData();
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Could not delete condition.';
            Alert.alert('Error', msg);
          }
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Sign out of your MediVault account on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await logoutUser();
            router.replace(AUTH_ROUTE);
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Could not log out.';
            Alert.alert('Error', msg);
          }
        },
      },
    ]);
  };

  const handleSendEmailReport = async () => {
    if (!user || sendingEmail) return;
    const cleanEmail = doctorEmail.trim();
    if (!validateEmail(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid recipient email address.');
      return;
    }

    setSendingEmail(true);
    try {
      await saveDoctorEmail(cleanEmail);
      const conditionIdsToUse =
        selectedConditionIds.length > 0 ? selectedConditionIds : conditions.map((c) => c.id);
      const payload = await getDoctorReportData(
        user.id,
        conditionIdsToUse,
        getDaysForPeriod(emailPeriod)
      );

      const result = await sendDoctorPdfViaEmail(payload, cleanEmail);

      if (result.status === 'unavailable') {
        Alert.alert(
          'No Mail App Configured',
          'Your PDF summary is ready, but no email app is set up on this device. Would you like to share the PDF directly instead?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Share PDF',
              onPress: async () => {
                try {
                  if (await Sharing.isAvailableAsync()) {
                    await Sharing.shareAsync(result.fileUri, {
                      mimeType: 'application/pdf',
                      UTI: 'com.adobe.pdf',
                    });
                  }
                } catch {
                  Alert.alert('Share Failed', 'Unable to open share sheet.');
                }
              },
            },
          ]
        );
      } else if (result.status === 'sent') {
        Alert.alert('Report Sent', `Your health summary was emailed to ${cleanEmail}.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send email report.';
      Alert.alert('Email Failed', msg);
    } finally {
      setSendingEmail(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Doctor PDF Summary</Text>
        <Text style={styles.sectionSub}>
          Generate a clean clinical report for your next visit.
        </Text>

        <Text style={styles.label}>Timeframe</Text>
        <View style={styles.periodRow}>
          {REPORT_PERIOD_OPTIONS.map((opt) => {
            const active = pdfPeriod === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.periodBtn, active && styles.periodBtnActive]}
                onPress={() => setPdfPeriod(opt.key)}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {opt.label.replace('Last ', '')}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {conditions.length > 0 ? (
          <>
            <Text style={styles.label}>Include Conditions</Text>
            <View style={styles.checkList}>
              {conditions.map((cond) => {
                const checked = selectedConditionIds.includes(cond.id);
                return (
                  <Pressable
                    key={cond.id}
                    style={[styles.checkChip, checked && styles.checkChipActive]}
                    onPress={() => toggleConditionSelection(cond.id)}
                  >
                    <Ionicons
                      name={checked ? 'checkbox' : 'square-outline'}
                      size={16}
                      color={checked ? '#0D9488' : '#64748B'}
                    />
                    <Text style={[styles.checkText, checked && styles.checkTextActive]}>
                      {cond.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        <Pressable
          style={[styles.primaryBtn, generatingPdf && styles.disabledBtn]}
          onPress={handleGeneratePdf}
          disabled={generatingPdf}
        >
          {generatingPdf ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="document-text-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Generate & Share PDF</Text>
            </>
          )}
        </Pressable>
      </View>

      {user ? (
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionTitle}>Patient Profile</Text>
            <Pressable style={styles.outlineBtn} onPress={openEditProfile}>
              <Text style={styles.outlineBtnText}>Edit Profile</Text>
            </Pressable>
          </View>

          <View style={styles.profileGrid}>
            <View style={styles.profileCell}>
              <Text style={styles.metaLabel}>Full Name</Text>
              <Text style={styles.metaValue}>{user.name}</Text>
            </View>
            <View style={styles.profileCell}>
              <Text style={styles.metaLabel}>Email</Text>
              <Text style={styles.metaValue}>{user.email || '—'}</Text>
            </View>
            <View style={styles.profileCell}>
              <Text style={styles.metaLabel}>Age & Blood Group</Text>
              <Text style={styles.metaValue}>
                {user.age} yrs • {user.blood_group}
              </Text>
            </View>
            <View style={styles.profileCell}>
              <Text style={styles.metaLabel}>Emergency Contact</Text>
              <Text style={styles.metaValue}>{user.emergency_contact}</Text>
            </View>
          </View>

          <Pressable style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color="#B91C1C" />
            <Text style={styles.logoutBtnText}>Log Out</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle}>Tracked Conditions</Text>
          <Pressable style={styles.smallPrimaryBtn} onPress={() => setAddConditionOpen(true)}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.smallPrimaryBtnText}>Add</Text>
          </Pressable>
        </View>

        {conditions.length === 0 ? (
          <Text style={styles.emptyText}>No tracked conditions yet.</Text>
        ) : (
          conditions.map((cond) => (
            <View key={cond.id} style={styles.condRow}>
              <View style={[styles.colorSwatch, { backgroundColor: cond.color_hex }]} />
              <View style={styles.flex}>
                <Text style={styles.condName}>{cond.name}</Text>
                <Text style={styles.condMeta}>Target: {formatConditionRange(cond)}</Text>
              </View>
              <Pressable onPress={() => handleDeleteCondition(cond)} hitSlop={8}>
                <Ionicons name="trash-outline" size={19} color="#94A3B8" />
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.emailHeader}>
          <View style={styles.emailIconWrap}>
            <Ionicons name="mail-outline" size={20} color="#0D9488" />
          </View>
          <View style={styles.flex}>
            <Text style={styles.sectionTitle}>Email Doctor Summary</Text>
            <Text style={styles.sectionSub}>
              Attach a PDF report for a specific period and send directly via mail.
            </Text>
          </View>
        </View>

        <Text style={styles.label}>Recipient Email</Text>
        <TextInput
          style={styles.input}
          value={doctorEmail}
          onChangeText={setDoctorEmail}
          placeholder="doctor@example.com"
          placeholderTextColor="#94A3B8"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Report Period</Text>
        <View style={styles.periodGrid}>
          {REPORT_PERIOD_OPTIONS.map((opt) => {
            const active = emailPeriod === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.periodTile, active && styles.periodTileActive]}
                onPress={() => setEmailPeriod(opt.key)}
              >
                <Text style={[styles.periodTileText, active && styles.periodTileTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          style={[styles.primaryBtn, sendingEmail && styles.disabledBtn]}
          onPress={handleSendEmailReport}
          disabled={sendingEmail}
        >
          {sendingEmail ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Send Report via Email</Text>
            </>
          )}
        </Pressable>
      </View>

      {editModalOpen ? (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => setEditModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Edit Profile</Text>

              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Full Name"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.label}>Age</Text>
              <TextInput
                style={styles.input}
                value={editAge}
                onChangeText={setEditAge}
                keyboardType="number-pad"
                maxLength={3}
              />

              <Text style={styles.label}>Blood Group</Text>
              <View style={styles.chipRow}>
                {BLOOD_GROUPS.map((bg) => {
                  const active = editBloodGroup === bg;
                  return (
                    <Pressable
                      key={bg}
                      style={[styles.bgChip, active && styles.bgChipActive]}
                      onPress={() => setEditBloodGroup(bg)}
                    >
                      <Text style={[styles.bgChipText, active && styles.bgChipTextActive]}>
                        {bg}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Emergency Contact</Text>
              <TextInput
                style={styles.input}
                value={editEmergencyContact}
                onChangeText={setEditEmergencyContact}
                placeholder="Name • Phone"
                placeholderTextColor="#94A3B8"
              />

              <View style={styles.modalActions}>
                <Pressable style={styles.cancelBtn} onPress={() => setEditModalOpen(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveModalBtn, savingProfile && styles.disabledBtn]}
                  onPress={handleSaveProfile}
                  disabled={savingProfile}
                >
                  <Text style={styles.saveModalBtnText}>
                    {savingProfile ? 'Saving…' : 'Save'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {addConditionOpen ? (
        <AddConditionModal
          visible
          onClose={() => setAddConditionOpen(false)}
          onSubmit={handleAddCondition}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 36, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  flex: { flex: 1 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  sectionSub: { fontSize: 13, color: '#64748B', marginTop: 3 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 12, marginBottom: 6 },
  periodRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 11,
    padding: 3,
    gap: 4,
  },
  periodBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  periodBtnActive: { backgroundColor: '#FFFFFF' },
  periodText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  periodTextActive: { color: '#0F172A' },
  checkList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  checkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  checkChipActive: { backgroundColor: '#F0FDFA', borderColor: '#0D9488' },
  checkText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  checkTextActive: { color: '#0F766E' },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledBtn: { opacity: 0.7 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  outlineBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  profileGrid: { gap: 10 },
  profileCell: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  metaLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', marginBottom: 2 },
  metaValue: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  logoutBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutBtnText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
  smallPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0D9488',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  smallPrimaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center', paddingVertical: 12 },
  condRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  colorSwatch: { width: 14, height: 14, borderRadius: 7 },
  condName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  condMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  emailHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  emailIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0F172A',
  },
  periodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  periodTile: {
    width: '48%',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  periodTileActive: { backgroundColor: '#F0FDFA', borderColor: '#0D9488' },
  periodTileText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  periodTileTextActive: { color: '#0F766E' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bgChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bgChipActive: { backgroundColor: '#CCFBF1', borderColor: '#0D9488' },
  bgChipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  bgChipTextActive: { color: '#0F766E' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  saveModalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: '#0D9488',
    alignItems: 'center',
  },
  saveModalBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
