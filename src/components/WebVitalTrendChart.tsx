import React, { useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  evaluateVitalStatus,
  type ConditionRecord,
  type VitalLogRecord,
} from '../lib/medivaultStore';

interface WebVitalTrendChartProps {
  condition: ConditionRecord;
  logs: ReadonlyArray<VitalLogRecord>;
}

const CHART_WIDTH = 328;
const CHART_HEIGHT = 176;
const PAD_TOP = 14;
const PAD_RIGHT = 12;
const PAD_BOTTOM = 24;
const PAD_LEFT = 38;

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(5, 10);
  }
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function formatAxisNumber(value: number): string {
  if (Math.abs(value) >= 100) return String(Math.round(value));
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function buildSvgPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
}

export function WebVitalTrendChart({ condition, logs }: WebVitalTrendChartProps) {
  const model = useMemo(() => {
    if (logs.length < 2) return null;

    const isDual =
      condition.metric_type === 'dual' &&
      condition.secondary_min !== null &&
      condition.secondary_max !== null;

    const allValues: number[] = [condition.min_normal, condition.max_normal];
    if (isDual && condition.secondary_min !== null && condition.secondary_max !== null) {
      allValues.push(condition.secondary_min, condition.secondary_max);
    }
    for (const log of logs) {
      allValues.push(log.value_1);
      if (isDual && log.value_2 !== null) {
        allValues.push(log.value_2);
      }
    }

    const rawMin = Math.min(...allValues);
    const rawMax = Math.max(...allValues);
    const span = Math.max(rawMax - rawMin, 1);
    const pad = span * 0.14;
    const domainMin = Math.max(0, rawMin - pad);
    const domainMax = rawMax + pad;
    const domainSpan = Math.max(domainMax - domainMin, 1);

    const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const getX = (index: number) =>
      PAD_LEFT + (index / Math.max(logs.length - 1, 1)) * plotWidth;
    const getY = (value: number) =>
      PAD_TOP + (1 - (value - domainMin) / domainSpan) * plotHeight;

    const primaryPoints = logs.map((log, index) => {
      const evaluation = evaluateVitalStatus(condition, log.value_1, log.value_2);
      const isPrimaryOut =
        log.value_1 > condition.max_normal || log.value_1 < condition.min_normal;
      const pointColor =
        isPrimaryOut || (!isDual && evaluation.status !== 'normal')
          ? log.value_1 > condition.max_normal
            ? '#DC2626'
            : '#D97706'
          : condition.color_hex;

      return {
        id: log.id,
        x: getX(index),
        y: getY(log.value_1),
        value: log.value_1,
        color: pointColor,
      };
    });

    const secondaryPoints = isDual
      ? logs
          .map((log, index) => {
            if (log.value_2 === null) return null;
            const isOut =
              (condition.secondary_max !== null &&
                log.value_2 > condition.secondary_max) ||
              (condition.secondary_min !== null &&
                log.value_2 < condition.secondary_min);
            const pointColor = isOut
              ? condition.secondary_max !== null && log.value_2 > condition.secondary_max
                ? '#DC2626'
                : '#D97706'
              : '#475569';
            return {
              id: log.id,
              x: getX(index),
              y: getY(log.value_2),
              value: log.value_2,
              color: pointColor,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
      : [];

    const yTicks = Array.from({ length: 4 }, (_, idx) => {
      const value = domainMin + (domainSpan * idx) / 3;
      return { value, y: getY(value), label: formatAxisNumber(value) };
    });

    const maxXLabels = Math.min(logs.length, 4);
    const xIndices = new Set<number>();
    for (let i = 0; i < maxXLabels; i += 1) {
      xIndices.add(Math.round((i * (logs.length - 1)) / Math.max(maxXLabels - 1, 1)));
    }
    const xTicks = Array.from(xIndices)
      .sort((a, b) => a - b)
      .map((index) => ({
        index,
        x: getX(index),
        label: formatShortDate(logs[index].recorded_at),
      }));

    return {
      isDual,
      plotWidth,
      primaryPath: buildSvgPath(primaryPoints),
      secondaryPath: buildSvgPath(secondaryPoints),
      primaryPoints,
      secondaryPoints,
      yTicks,
      xTicks,
      normalTopY: getY(condition.max_normal),
      normalBottomY: getY(condition.min_normal),
      secondaryTopY:
        isDual && condition.secondary_max !== null ? getY(condition.secondary_max) : null,
      secondaryBottomY:
        isDual && condition.secondary_min !== null ? getY(condition.secondary_min) : null,
    };
  }, [condition, logs]);

  if (!model) {
    return (
      <div
        data-testid="trend-chart-empty"
        className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-6 flex flex-col items-center justify-center text-center"
      >
        <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] flex items-center justify-center mb-2">
          <TrendingUp className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
        </div>
        <p className="text-xs font-bold text-slate-900">
          Log at least 2 readings to view your trend chart
        </p>
        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed max-w-[240px]">
          {logs.length === 1
            ? `1 ${condition.name} reading logged in this window — add 1 more to plot your trend.`
            : `No ${condition.name} readings recorded in the selected time range yet.`}
        </p>
      </div>
    );
  }

  return (
    <div data-testid="trend-chart-svg-wrapper" className="w-full">
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`${condition.name} trend chart with ${logs.length} readings`}
      >
        {/* Y-Axis grid lines and labels */}
        {model.yTicks.map((tick, idx) => (
          <g key={`y-${idx}`}>
            <line
              x1={PAD_LEFT}
              y1={tick.y}
              x2={CHART_WIDTH - PAD_RIGHT}
              y2={tick.y}
              stroke="#E2E8F0"
              strokeWidth={1}
            />
            <text
              x={PAD_LEFT - 7}
              y={tick.y + 3}
              fontSize={9.5}
              fill="#64748B"
              textAnchor="end"
              className="font-mono"
            >
              {tick.label}
            </text>
          </g>
        ))}

        {/* Shaded Normal Target Range Band */}
        <rect
          x={PAD_LEFT}
          y={model.normalTopY}
          width={model.plotWidth}
          height={Math.max(model.normalBottomY - model.normalTopY, 2)}
          fill="#0D9488"
          fillOpacity={0.11}
        />
        <line
          x1={PAD_LEFT}
          y1={model.normalTopY}
          x2={CHART_WIDTH - PAD_RIGHT}
          y2={model.normalTopY}
          stroke="#0D9488"
          strokeWidth={1}
          strokeDasharray="4,4"
          strokeOpacity={0.65}
        />
        <line
          x1={PAD_LEFT}
          y1={model.normalBottomY}
          x2={CHART_WIDTH - PAD_RIGHT}
          y2={model.normalBottomY}
          stroke="#0D9488"
          strokeWidth={1}
          strokeDasharray="4,4"
          strokeOpacity={0.65}
        />

        {/* Secondary Normal Range Band for Dual Metrics */}
        {model.isDual && model.secondaryTopY !== null && model.secondaryBottomY !== null && (
          <rect
            x={PAD_LEFT}
            y={model.secondaryTopY}
            width={model.plotWidth}
            height={Math.max(model.secondaryBottomY - model.secondaryTopY, 2)}
            fill="#64748B"
            fillOpacity={0.08}
          />
        )}

        {/* Secondary Diastolic Dashed Line */}
        {model.isDual && model.secondaryPath && (
          <path
            d={model.secondaryPath}
            fill="none"
            stroke="#475569"
            strokeWidth={2}
            strokeDasharray="5,4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Primary Solid Line */}
        <path
          d={model.primaryPath}
          fill="none"
          stroke={condition.color_hex}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Secondary Points */}
        {model.secondaryPoints.map((pt) => (
          <circle
            key={`sec-${pt.id}`}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill={pt.color}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        ))}

        {/* Primary Points */}
        {model.primaryPoints.map((pt) => (
          <circle
            key={`pri-${pt.id}`}
            cx={pt.x}
            cy={pt.y}
            r={4.2}
            fill={pt.color}
            stroke="#FFFFFF"
            strokeWidth={1.8}
          />
        ))}

        {/* X-Axis Date Labels */}
        {model.xTicks.map((tick, idx) => {
          const anchor =
            idx === 0
              ? 'start'
              : idx === model.xTicks.length - 1
              ? 'end'
              : 'middle';
          return (
            <text
              key={`x-${tick.index}`}
              x={tick.x}
              y={CHART_HEIGHT - 6}
              fontSize={9.5}
              fill="#64748B"
              textAnchor={anchor}
            >
              {tick.label}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="mt-1.5 flex flex-wrap items-center gap-3 px-1">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
          <span
            className="w-3.5 h-0.5 rounded-full inline-block"
            style={{ backgroundColor: condition.color_hex }}
            aria-hidden="true"
          />
          {model.isDual ? 'Systolic' : condition.name}
        </div>
        {model.isDual && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <span
              className="w-3.5 border-t-2 border-dashed border-slate-600 inline-block"
              aria-hidden="true"
            />
            Diastolic
          </div>
        )}
        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
          <span
            className="w-3 h-2.5 rounded-xs bg-[#0D9488]/20 border border-[#0D9488] inline-block"
            aria-hidden="true"
          />
          Normal Target
        </div>
      </div>
    </div>
  );
}
