import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  Condition,
  ConditionTrendData,
  formatConditionRange,
  getConditions,
  getConditionTrendData,
  getCurrentUser,
  User,
} from '../../src/database/db';
import VitalTrendChart from '../../src/components/VitalTrendChart';

type WindowOption = { label: string; days: number | null };

const TIME_WINDOWS: WindowOption[] = [
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: 'All', days: null },
];

const AUTH_ROUTE = '/auth' as unknown as Href;
const LOG_ROUTE = '/(tabs)/log' as unknown as Href;
const EXPORT_ROUTE = '/(tabs)/export' as unknown as Href;

function formatReading(
  value1: number,
  value2: number | null,
  metricType: Condition['metric_type'],
  unit: string
): string {
  if (metricType === 'dual' && value2 !== null) {
    return `${value1}/${value2} ${unit}`;
  }
  return `${value1} ${unit}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function DashboardScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [selectedConditionId, setSelectedConditionId] = useState<number | null>(null);
  const [selectedDays, setSelectedDays] = useState<number | null>(30);
  const [trendData, setTrendData] = useState<ConditionTrendData | null>(null);

  const loadDashboard = useCallback(
    async (overrideConditionId?: number | null, overrideDays?: number | null) => {
      try {
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          router.replace(AUTH_ROUTE);
          return;
        }
        setUser(currentUser);

        const condList = await getConditions(currentUser.id);
        setConditions(condList);

        const activeCondId =
          overrideConditionId !== undefined
            ? overrideConditionId
            : selectedConditionId && condList.some((c) => c.id === selectedConditionId)
            ? selectedConditionId
            : condList[0]?.id ?? null;

        setSelectedConditionId(activeCondId);

        const activeDays = overrideDays !== undefined ? overrideDays : selectedDays;

        if (activeCondId) {
          const data = await getConditionTrendData(activeCondId, activeDays);
          setTrendData(data);
        } else {
          setTrendData(null);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load dashboard.';
        Alert.alert('Dashboard Error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router, selectedConditionId, selectedDays]
  );

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleSelectCondition = async (condId: number) => {
    try {
      setSelectedConditionId(condId);
      const data = await getConditionTrendData(condId, selectedDays);
      setTrendData(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load condition trend.';
      Alert.alert('Error', msg);
    }
  };

  const handleSelectWindow = async (days: number | null) => {
    try {
      setSelectedDays(days);
      if (selectedConditionId) {
        const data = await getConditionTrendData(selectedConditionId, days);
        setTrendData(data);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update timeframe.';
      Alert.alert('Error', msg);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  const activeCondition = trendData?.condition ?? null;
  const summary = trendData?.summary ?? null;
  const recentPoints = trendData ? [...trendData.points].reverse().slice(0, 6) : [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadDashboard();
          }}
          tintColor="#0D9488"
        />
      }
    >
      <View style={styles.greetingRow}>
        <View style={styles.flex}>
          <Text style={styles.greeting}>Hello, {user?.name ?? 'Patient'}</Text>
          <Text style={styles.subGreeting}>Track your daily readings and health trends</Text>
        </View>
        <Pressable style={styles.quickAddBtn} onPress={() => router.push(LOG_ROUTE)}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.quickAddText}>Log</Text>
        </Pressable>
      </View>

      {conditions.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="heart-outline" size={34} color="#94A3B8" />
          <Text style={styles.emptyTitle}>No Conditions Tracked Yet</Text>
          <Text style={styles.emptyText}>
            Add a health condition in Export & Profile to start charting your vitals.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push(EXPORT_ROUTE)}>
            <Text style={styles.primaryBtnText}>Manage Conditions</Text>
          </Pressable>
        </View>
      ) : (
        <>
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
                    styles.conditionPill,
                    active && { backgroundColor: cond.color_hex, borderColor: cond.color_hex },
                  ]}
                  onPress={() => handleSelectCondition(cond.id)}
                >
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: active ? '#FFFFFF' : cond.color_hex },
                    ]}
                  />
                  <Text style={[styles.conditionPillText, active && styles.conditionPillTextActive]}>
                    {cond.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.windowRow}>
            {TIME_WINDOWS.map((win) => {
              const active = selectedDays === win.days;
              return (
                <Pressable
                  key={win.label}
                  style={[styles.windowBtn, active && styles.windowBtnActive]}
                  onPress={() => handleSelectWindow(win.days)}
                >
                  <Text style={[styles.windowText, active && styles.windowTextActive]}>
                    {win.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {trendData && activeCondition && summary ? (
            <>
              <View style={styles.kpiGrid}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Latest</Text>
                  <Text style={styles.kpiValue}>
                    {summary.latest
                      ? formatReading(
                          summary.latest.value_1,
                          summary.latest.value_2,
                          activeCondition.metric_type,
                          activeCondition.unit
                        )
                      : '—'}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Average</Text>
                  <Text style={styles.kpiValue}>
                    {summary.avg_1 !== null
                      ? formatReading(
                          summary.avg_1,
                          summary.avg_2,
                          activeCondition.metric_type,
                          activeCondition.unit
                        )
                      : '—'}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>In Range</Text>
                  <Text style={styles.kpiValue}>
                    {summary.count > 0 ? `${summary.in_range_pct}%` : '—'}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Target</Text>
                  <Text style={styles.kpiValueSmall}>{formatConditionRange(activeCondition)}</Text>
                </View>
              </View>

              <View style={styles.chartCard}>
                <View style={styles.chartHeader}>
                  <Text style={styles.sectionTitle}>{activeCondition.name} Trend</Text>
                  <Text style={styles.sectionSubtitle}>
                    {summary.count} {summary.count === 1 ? 'reading' : 'readings'}
                  </Text>
                </View>
                <View pointerEvents="none">
                  <VitalTrendChart condition={activeCondition} points={trendData.points} />
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.chartHeader}>
                  <Text style={styles.sectionTitle}>Recent Readings</Text>
                  <Pressable onPress={() => router.push(LOG_ROUTE)}>
                    <Text style={styles.linkText}>Add Reading</Text>
                  </Pressable>
                </View>

                {recentPoints.length === 0 ? (
                  <Text style={styles.emptyInline}>
                    No readings logged for this period yet. Tap Add to record your first entry.
                  </Text>
                ) : (
                  recentPoints.map((pt) => {
                    const badgeStyle =
                      pt.status === 'normal'
                        ? styles.badgeNormal
                        : pt.status === 'high'
                        ? styles.badgeHigh
                        : styles.badgeLow;
                    const badgeTextStyle =
                      pt.status === 'normal'
                        ? styles.badgeTextNormal
                        : pt.status === 'high'
                        ? styles.badgeTextHigh
                        : styles.badgeTextLow;
                    const statusLabel =
                      pt.status === 'normal'
                        ? 'In Range'
                        : pt.status === 'high'
                        ? 'High'
                        : 'Low';

                    return (
                      <View key={pt.id} style={styles.readingRow}>
                        <View style={styles.flex}>
                          <Text style={styles.readingVal}>
                            {formatReading(
                              pt.value_1,
                              pt.value_2,
                              activeCondition.metric_type,
                              activeCondition.unit
                            )}
                          </Text>
                          <Text style={styles.readingMeta}>
                            {pt.context_tag} • {formatDate(pt.recorded_at)}
                          </Text>
                          {pt.notes ? <Text style={styles.readingNotes}>{pt.notes}</Text> : null}
                        </View>
                        <View style={[styles.statusBadge, badgeStyle]}>
                          <Text style={[styles.statusBadgeText, badgeTextStyle]}>
                            {statusLabel}
                          </Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  flex: { flex: 1 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greeting: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  subGreeting: { fontSize: 13, color: '#64748B', marginTop: 2 },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0D9488',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  quickAddText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  pillRow: { gap: 8, paddingVertical: 2 },
  conditionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  colorDot: { width: 8, height: 8, borderRadius: 4 },
  conditionPillText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  conditionPillTextActive: { color: '#FFFFFF' },
  windowRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  windowBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  windowBtnActive: { backgroundColor: '#FFFFFF' },
  windowText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  windowTextActive: { color: '#0F172A' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 4 },
  kpiValue: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  kpiValueSmall: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  sectionSubtitle: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  linkText: { fontSize: 13, fontWeight: '600', color: '#0D9488' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 8 },
  emptyInline: { fontSize: 13, color: '#64748B', textAlign: 'center', paddingVertical: 14 },
  primaryBtn: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  readingVal: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  readingMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  readingNotes: { fontSize: 12, color: '#475569', marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeNormal: { backgroundColor: '#ECFDF5' },
  badgeHigh: { backgroundColor: '#FEF2F2' },
  badgeLow: { backgroundColor: '#EFF6FF' },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextNormal: { color: '#047857' },
  badgeTextHigh: { color: '#B91C1C' },
  badgeTextLow: { color: '#1D4ED8' },
});
