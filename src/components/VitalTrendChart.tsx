import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { Condition, TrendPoint, VitalStatus } from '../database/db';

interface VitalTrendChartProps {
  condition: Condition;
  points: TrendPoint[];
}

function getPointFill(status: VitalStatus, baseColor: string): string {
  if (status === 'high') return '#DC2626';
  if (status === 'low') return '#2563EB';
  return baseColor;
}

function formatAxisDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function VitalTrendChart({ condition, points }: VitalTrendChartProps) {
  const [chartWidth, setChartWidth] = useState<number>(300);

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = Math.floor(event.nativeEvent.layout.width);
    if (measured > 120 && measured !== chartWidth) {
      setChartWidth(measured);
    }
  };

  if (points.length === 0) {
    return (
      <View style={styles.emptyWrap} onLayout={handleLayout}>
        <Text style={styles.emptyText}>Log readings to see your trend chart.</Text>
      </View>
    );
  }

  const height = 190;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = Math.max(120, chartWidth - padLeft - padRight);
  const plotH = height - padTop - padBottom;

  const isDual = condition.metric_type === 'dual';
  const allValues: number[] = [
    condition.min_normal,
    condition.max_normal,
    ...points.map((p) => p.value_1),
  ];

  if (isDual) {
    if (condition.secondary_min !== null) allValues.push(condition.secondary_min);
    if (condition.secondary_max !== null) allValues.push(condition.secondary_max);
    for (const p of points) {
      if (p.value_2 !== null) allValues.push(p.value_2);
    }
  }

  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(rawMax - rawMin, 10);
  const yMin = Math.max(0, rawMin - span * 0.14);
  const yMax = rawMax + span * 0.14;
  const ySpan = Math.max(yMax - yMin, 1);

  const xForIndex = (idx: number): number => {
    if (points.length === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (points.length - 1)) * plotW;
  };

  const yForValue = (val: number): number => {
    const ratio = (val - yMin) / ySpan;
    return padTop + plotH - ratio * plotH;
  };

  const bandTop = yForValue(condition.max_normal);
  const bandBottom = yForValue(condition.min_normal);
  const bandHeight = Math.max(2, bandBottom - bandTop);

  const primaryPolyline = points
    .map((p, i) => `${xForIndex(i).toFixed(1)},${yForValue(p.value_1).toFixed(1)}`)
    .join(' ');

  const secondaryPoints = isDual
    ? points
        .map((p, i) =>
          p.value_2 !== null
            ? { x: xForIndex(i), y: yForValue(p.value_2), status: p.status, id: p.id }
            : null
        )
        .filter((item): item is { x: number; y: number; status: VitalStatus; id: number } => item !== null)
    : [];

  const secondaryPolyline = secondaryPoints
    .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');

  const yTicks = [yMin, yMin + ySpan / 2, yMax];
  const xLabelIndices =
    points.length <= 3
      ? points.map((_, idx) => idx)
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <View onLayout={handleLayout}>
      <Svg width={chartWidth} height={height}>
        <Rect
          x={padLeft}
          y={bandTop}
          width={plotW}
          height={bandHeight}
          fill="#10B981"
          fillOpacity={0.12}
          rx={4}
        />
        <Line
          x1={padLeft}
          y1={bandTop}
          x2={padLeft + plotW}
          y2={bandTop}
          stroke="#10B981"
          strokeWidth={1}
          strokeDasharray="4,4"
          strokeOpacity={0.65}
        />
        <Line
          x1={padLeft}
          y1={bandBottom}
          x2={padLeft + plotW}
          y2={bandBottom}
          stroke="#10B981"
          strokeWidth={1}
          strokeDasharray="4,4"
          strokeOpacity={0.65}
        />

        {yTicks.map((tick, idx) => {
          const y = yForValue(tick);
          return (
            <React.Fragment key={`ytick-${idx}`}>
              <Line
                x1={padLeft}
                y1={y}
                x2={padLeft + plotW}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <SvgText
                x={padLeft - 6}
                y={y + 4}
                fontSize={10}
                fill="#64748B"
                textAnchor="end"
              >
                {Math.round(tick)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {points.length > 1 ? (
          <Polyline
            points={primaryPolyline}
            fill="none"
            stroke={condition.color_hex}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}

        {secondaryPoints.length > 1 ? (
          <Polyline
            points={secondaryPolyline}
            fill="none"
            stroke="#64748B"
            strokeWidth={2}
            strokeDasharray="4,3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}

        {points.map((point, idx) => (
          <Circle
            key={`p1-${point.id}`}
            cx={xForIndex(idx)}
            cy={yForValue(point.value_1)}
            r={4.5}
            fill={getPointFill(point.status, condition.color_hex)}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        ))}

        {secondaryPoints.map((pt) => (
          <Circle
            key={`p2-${pt.id}`}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill={getPointFill(pt.status, '#64748B')}
            stroke="#FFFFFF"
            strokeWidth={1.2}
          />
        ))}

        {xLabelIndices.map((idx) => (
          <SvgText
            key={`xlabel-${idx}`}
            x={xForIndex(idx)}
            y={height - 6}
            fontSize={10}
            fill="#64748B"
            textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
          >
            {formatAxisDate(points[idx].recorded_at)}
          </SvgText>
        ))}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: '#10B981', opacity: 0.35 }]} />
          <Text style={styles.legendText}>Normal Target</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} />
          <Text style={styles.legendText}>High</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
          <Text style={styles.legendText}>Low</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  emptyText: { fontSize: 13, color: '#64748B' },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { width: 12, height: 8, borderRadius: 2 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, fontWeight: '600', color: '#64748B' },
});
