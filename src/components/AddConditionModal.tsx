import React, { useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import {
  CONDITION_COLOR_PALETTE,
  CONDITION_PRESETS,
  ConditionTemplate,
  CreateConditionInput,
  formatConditionRange,
  MetricType,
} from '../database/db';

interface AddConditionModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (input: CreateConditionInput) => Promise<void>;
}

export default function AddConditionModal({
  visible,
  onClose,
  onSubmit,
}: AddConditionModalProps) {
  const [name, setName] = useState('');
  const [metricType, setMetricType] = useState<MetricType>('single');
  const [unit, setUnit] = useState('mg/dL');
  const [minNormal, setMinNormal] = useState('');
  const [maxNormal, setMaxNormal] = useState('');
  const [secondaryMin, setSecondaryMin] = useState('');
  const [secondaryMax, setSecondaryMax] = useState('');
  const [colorHex, setColorHex] = useState<string>(CONDITION_COLOR_PALETTE[0]);
  const [saving, setSaving] = useState(false);

  const applyPreset = (preset: ConditionTemplate) => {
    setName(preset.name);
    setMetricType(preset.metric_type);
    setUnit(preset.unit);
    setMinNormal(String(preset.min_normal));
    setMaxNormal(String(preset.max_normal));
    setSecondaryMin(preset.secondary_min !== null ? String(preset.secondary_min) : '');
    setSecondaryMax(preset.secondary_max !== null ? String(preset.secondary_max) : '');
    setColorHex(preset.color_hex);
  };

  const handleSave = async () => {
    if (saving) return;

    const minVal = Number(minNormal);
    const maxVal = Number(maxNormal);
    if (!name.trim() || !unit.trim()) {
      Alert.alert('Missing Details', 'Please enter a condition name and unit.');
      return;
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal >= maxVal) {
      Alert.alert('Invalid Target Range', 'Minimum target must be smaller than maximum target.');
      return;
    }

    let secMin: number | null = null;
    let secMax: number | null = null;
    if (metricType === 'dual') {
      secMin = Number(secondaryMin);
      secMax = Number(secondaryMax);
      if (!Number.isFinite(secMin) || !Number.isFinite(secMax) || secMin >= secMax) {
        Alert.alert(
          'Invalid Secondary Range',
          'Secondary minimum must be smaller than secondary maximum.'
        );
        return;
      }
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        metric_type: metricType,
        unit: unit.trim(),
        min_normal: minVal,
        max_normal: maxVal,
        secondary_min: secMin,
        secondary_max: secMax,
        color_hex: colorHex,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to add condition.';
      Alert.alert('Error', msg);
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Add Health Condition</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollBody}
          >
            <Text style={styles.label}>Quick Presets</Text>
            <View style={styles.presetGrid}>
              {CONDITION_PRESETS.map((preset) => (
                <Pressable
                  key={preset.name}
                  style={styles.presetChip}
                  onPress={() => applyPreset(preset)}
                >
                  <View style={[styles.presetDot, { backgroundColor: preset.color_hex }]} />
                  <View style={styles.flex}>
                    <Text style={styles.presetName}>{preset.name}</Text>
                    <Text style={styles.presetRange}>{formatConditionRange(preset)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Condition Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g., Blood Sugar"
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.label}>Reading Format</Text>
            <View style={styles.segmentRow}>
              <Pressable
                style={[styles.segmentBtn, metricType === 'single' && styles.segmentBtnActive]}
                onPress={() => setMetricType('single')}
              >
                <Text
                  style={[styles.segmentText, metricType === 'single' && styles.segmentTextActive]}
                >
                  Single Reading
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentBtn, metricType === 'dual' && styles.segmentBtnActive]}
                onPress={() => setMetricType('dual')}
              >
                <Text
                  style={[styles.segmentText, metricType === 'dual' && styles.segmentTextActive]}
                >
                  Two Readings
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Measurement Unit</Text>
            <TextInput
              style={styles.input}
              value={unit}
              onChangeText={setUnit}
              placeholder="mg/dL, mmHg, kg…"
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.label}>
                  {metricType === 'dual' ? 'Systolic Min' : 'Normal Min'}
                </Text>
                <TextInput
                  style={styles.input}
                  value={minNormal}
                  onChangeText={setMinNormal}
                  placeholder="70"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.label}>
                  {metricType === 'dual' ? 'Systolic Max' : 'Normal Max'}
                </Text>
                <TextInput
                  style={styles.input}
                  value={maxNormal}
                  onChangeText={setMaxNormal}
                  placeholder="140"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {metricType === 'dual' ? (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.label}>Diastolic Min</Text>
                  <TextInput
                    style={styles.input}
                    value={secondaryMin}
                    onChangeText={setSecondaryMin}
                    placeholder="60"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.label}>Diastolic Max</Text>
                  <TextInput
                    style={styles.input}
                    value={secondaryMax}
                    onChangeText={setSecondaryMax}
                    placeholder="80"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
            ) : null}

            <Text style={styles.label}>Accent Color</Text>
            <View style={styles.swatchRow}>
              {CONDITION_COLOR_PALETTE.map((swatch) => {
                const selected = colorHex === swatch;
                return (
                  <Pressable
                    key={swatch}
                    style={[
                      styles.swatch,
                      { backgroundColor: swatch },
                      selected && styles.swatchSelected,
                    ]}
                    onPress={() => setColorHex(swatch)}
                  >
                    {selected ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, saving && styles.disabledBtn]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Add Condition</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '88%',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  scrollBody: { paddingBottom: 12 },
  flex: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 12, marginBottom: 6 },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetDot: { width: 10, height: 10, borderRadius: 5 },
  presetName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  presetRange: { fontSize: 11, color: '#64748B', marginTop: 1 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: '#FFFFFF' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  segmentTextActive: { color: '#0F172A' },
  row: { flexDirection: 'row', gap: 10 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 2 },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: { borderWidth: 2, borderColor: '#0F172A' },
  footer: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  saveBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 11,
    backgroundColor: '#0D9488',
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.7 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
