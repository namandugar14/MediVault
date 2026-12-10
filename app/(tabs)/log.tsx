import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  addVitalLog,
  Condition,
  CONTEXT_TAGS,
  deleteVitalLog,
  evaluateVitalStatus,
  getConditions,
  getCurrentUser,
  getVitalLogs,
  VitalLogWithCondition,
} from '../../src/database/db';

const AUTH_ROUTE = '/auth' as unknown as Href;

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AddReadingScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [selectedConditionId, setSelectedConditionId] = useState<number | null>(null);
  const [value1, setValue1] = useState('');
  const [value2, setValue2] = useState('');
  const [contextTag, setContextTag] = useState<string>(CONTEXT_TAGS[0]);
  const [notes, setNotes] = useState('');
  const [logs, setLogs] = useState<VitalLogWithCondition[]>([]);

  const loadData = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        router.replace(AUTH_ROUTE);
        return;
      }
      const [conds, recent] = await Promise.all([
        getConditions(currentUser.id),
        getVitalLogs(undefined, 30),
      ]);
      setConditions(conds);
      setLogs(recent);
      setSelectedConditionId((prev) =>
        prev && conds.some((c) => c.id === prev) ? prev : conds[0]?.id ?? null
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load readings.';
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

  const selectedCondition = conditions.find((c) => c.id === selectedConditionId) ?? null;

  const handleSave = async () => {
    if (!selectedCondition || saving) return;

    const num1 = Number(value1);
    if (!value1.trim() || !Number.isFinite(num1) || num1 <= 0) {
      Alert.alert('Invalid Reading', `Please enter a valid ${selectedCondition.name} value.`);
      return;
    }

    let num2: number | null = null;
    if (selectedCondition.metric_type === 'dual') {
      const parsed2 = Number(value2);
      if (!value2.trim() || !Number.isFinite(parsed2) || parsed2 <= 0) {
        Alert.alert('Invalid Reading', 'Please enter both systolic and diastolic values.');
        return;
      }
      num2 = parsed2;
    }

    setSaving(true);
    try {
      await addVitalLog({
        condition_id: selectedCondition.id,
        value_1: num1,
        value_2: num2,
        context_tag: contextTag,
        notes,
      });
      setValue1('');
      setValue2('');
      setNotes('');
      await loadData();
      Alert.alert('Saved', `${selectedCondition.name} reading recorded.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save reading.';
      Alert.alert('Save Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = (logId: number) => {
    Alert.alert('Delete Reading', 'Remove this reading from your history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteVitalLog(logId);
            await loadData();
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Could not delete reading.';
            Alert.alert('Error', msg);
          }
        },
      },
    ]);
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
        <Text style={styles.sectionTitle}>Add Reading</Text>

        {conditions.length === 0 ? (
          <Text style={styles.emptyText}>
            Add a condition in Export & Profile before logging readings.
          </Text>
        ) : (
          <>
            <Text style={styles.label}>Condition</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pillRow}
            >
              {conditions.map((cond) => {
                const active = cond.id === selectedConditionId;
                return (
                  <Pressable
                    key={cond.id}
                    style={[
                      styles.pill,
                      active && { backgroundColor: cond.color_hex, borderColor: cond.color_hex },
                    ]}
                    onPress={() => {
                      setSelectedConditionId(cond.id);
                      setValue1('');
                      setValue2('');
                    }}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>
                      {cond.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {selectedCondition ? (
              <>
                <View style={styles.inputRow}>
                  <View style={styles.flex}>
                    <Text style={styles.label}>
                      {selectedCondition.metric_type === 'dual'
                        ? `Systolic (${selectedCondition.unit})`
                        : `Value (${selectedCondition.unit})`}
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={value1}
                      onChangeText={setValue1}
                      placeholder={
                        selectedCondition.metric_type === 'dual'
                          ? `${selectedCondition.max_normal}`
                          : `${selectedCondition.min_normal}`
                      }
                      placeholderTextColor="#94A3B8"
                      keyboardType="decimal-pad"
                    />
                  </View>

                  {selectedCondition.metric_type === 'dual' ? (
                    <View style={styles.flex}>
                      <Text style={styles.label}>Diastolic ({selectedCondition.unit})</Text>
                      <TextInput
                        style={styles.input}
                        value={value2}
                        onChangeText={setValue2}
                        placeholder={`${selectedCondition.secondary_max ?? 80}`}
                        placeholderTextColor="#94A3B8"
                        keyboardType="decimal-pad"
                      />
                    </View>
                  ) : null}
                </View>

                <Text style={styles.label}>Context</Text>
                <View style={styles.tagGrid}>
                  {CONTEXT_TAGS.map((tag) => {
                    const active = contextTag === tag;
                    return (
                      <Pressable
                        key={tag}
                        style={[styles.tagChip, active && styles.tagChipActive]}
                        onPress={() => setContextTag(tag)}
                      >
                        <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>
                          {tag}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Notes (Optional)</Text>
                <TextInput
                  style={[styles.input, styles.notesInput]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="How you felt, medication taken, meal details…"
                  placeholderTextColor="#94A3B8"
                  multiline
                />

                <Pressable
                  style={[styles.saveBtn, saving && styles.disabledBtn]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.saveBtnText}>Save Reading</Text>
                    </>
                  )}
                </Pressable>
              </>
            ) : null}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Recent History</Text>
        {logs.length === 0 ? (
          <Text style={styles.emptyText}>No readings logged yet.</Text>
        ) : (
          logs.map((log) => {
            const status = evaluateVitalStatus(
              {
                metric_type: log.metric_type,
                min_normal: log.min_normal,
                max_normal: log.max_normal,
                secondary_min: log.secondary_min,
                secondary_max: log.secondary_max,
                unit: log.condition_unit,
              },
              log.value_1,
              log.value_2
            );
            const readingText =
              log.metric_type === 'dual' && log.value_2 !== null
                ? `${log.value_1}/${log.value_2} ${log.condition_unit}`
                : `${log.value_1} ${log.condition_unit}`;
            const statusLabel =
              status === 'normal' ? 'In Range' : status === 'high' ? 'High' : 'Low';
            const badgeStyle =
              status === 'normal'
                ? styles.badgeNormal
                : status === 'high'
                ? styles.badgeHigh
                : styles.badgeLow;
            const badgeTextStyle =
              status === 'normal'
                ? styles.badgeTextNormal
                : status === 'high'
                ? styles.badgeTextHigh
                : styles.badgeTextLow;

            return (
              <View key={log.id} style={styles.logRow}>
                <View style={[styles.dot, { backgroundColor: log.condition_color }]} />
                <View style={styles.flex}>
                  <Text style={styles.logTitle}>
                    {log.condition_name} • {readingText}
                  </Text>
                  <Text style={styles.logMeta}>
                    {log.context_tag} • {formatDate(log.recorded_at)}
                  </Text>
                  {log.notes ? <Text style={styles.logNotes}>{log.notes}</Text> : null}
                </View>
                <View style={[styles.badge, badgeStyle]}>
                  <Text style={[styles.badgeText, badgeTextStyle]}>{statusLabel}</Text>
                </View>
                <Pressable onPress={() => handleDeleteLog(log.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color="#94A3B8" />
                </Pressable>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  flex: { flex: 1 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 10, marginBottom: 6 },
  pillRow: { gap: 8, paddingBottom: 4 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  pillTextActive: { color: '#FFFFFF' },
  inputRow: { flexDirection: 'row', gap: 10 },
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
  notesInput: { minHeight: 70, textAlignVertical: 'top' },
  tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tagChipActive: { backgroundColor: '#CCFBF1', borderColor: '#0D9488' },
  tagChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  tagChipTextActive: { color: '#0F766E' },
  saveBtn: {
    marginTop: 16,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledBtn: { opacity: 0.7 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center', paddingVertical: 12 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  logTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  logMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  logNotes: { fontSize: 12, color: '#475569', marginTop: 3 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeNormal: { backgroundColor: '#ECFDF5' },
  badgeHigh: { backgroundColor: '#FEF2F2' },
  badgeLow: { backgroundColor: '#EFF6FF' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextNormal: { color: '#047857' },
  badgeTextHigh: { color: '#B91C1C' },
  badgeTextLow: { color: '#1D4ED8' },
});
