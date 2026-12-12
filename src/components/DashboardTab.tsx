import React, { useEffect, useMemo, useState } from 'react';
import {
  TIME_RANGE_OPTIONS,
  computeConditionTrendData,
  type DatabaseSummary,
  type TimeRangeDays,
  type VitalStatus,
} from '../lib/medivaultStore';
import { WebVitalTrendChart } from './WebVitalTrendChart';

interface DashboardTabProps {
  summary: DatabaseSummary;
  onOpenProfileTab: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getStatusClasses(status: VitalStatus): string {
  if (status === 'high') {
    return 'text-red-700';
  }
  if (status === 'low') {
    return 'text-amber-700';
  }
  return 'text-[#0F766E]';
}

function formatMetricValue(
  value1: number,
  value2: number | null,
  unit: string,
): string {
  if (value2 !== null) {
    return `${value1}/${value2} ${unit}`;
  }
  return `${value1} ${unit}`;
}

export function DashboardTab({
  summary,
  onOpenProfileTab,
}: DashboardTabProps) {
  const [selectedConditionId, setSelectedConditionId] = useState<number | null>(
    summary.conditions[0]?.id ?? null,
  );
  const [selectedRangeDays, setSelectedRangeDays] = useState<TimeRangeDays>(30);

  useEffect(() => {
    if (summary.conditions.length === 0) {
      setSelectedConditionId(null);
      return;
    }
    if (!summary.conditions.some((c) => c.id === selectedConditionId)) {
      setSelectedConditionId(summary.conditions[0].id);
    }
  }, [summary.conditions, selectedConditionId]);

  const activeCondition = useMemo(
    () => summary.conditions.find((c) => c.id === selectedConditionId) ?? null,
    [summary.conditions, selectedConditionId],
  );

  const trendData = useMemo(() => {
    if (!activeCondition) return null;
    return computeConditionTrendData(
      activeCondition,
      summary.vitalLogs,
      selectedRangeDays,
    );
  }, [activeCondition, summary.vitalLogs, selectedRangeDays]);

  if (!summary.activeUser) {
    return (
      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
        <h3 className="text-base font-bold text-slate-900">
          Welcome to MediVault
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Set up your profile to begin tracking vitals, trends, and lab reports.
        </p>
        <button
          type="button"
          onClick={onOpenProfileTab}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Set Up Profile
        </button>
      </div>
    );
  }

  const user = summary.activeUser;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <div className="space-y-3">
      {/* Clean Patient Greeting Header */}
      <div className="px-0.5 pt-0.5 flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{getGreeting()},</p>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 truncate">
            {firstName}
          </h3>
        </div>
        <span className="text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          {user.age} yrs · {user.blood_group}
        </span>
      </div>

      {summary.conditions.length > 0 && activeCondition ? (
        <>
          {/* Condition Selector */}
          <div
            role="radiogroup"
            aria-label="Select condition"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {summary.conditions.map((condition) => {
              const isSelected = condition.id === activeCondition.id;
              return (
                <button
                  key={condition.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedConditionId(condition.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#0D9488] border-[#0D9488] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{
                      backgroundColor: isSelected ? '#FFFFFF' : condition.color_hex,
                    }}
                    aria-hidden="true"
                  />
                  {condition.name}
                </button>
              );
            })}
          </div>

          {/* Time Range Filter */}
          <div
            role="radiogroup"
            aria-label="Select time range"
            className="grid grid-cols-4 gap-1.5"
          >
            {TIME_RANGE_OPTIONS.map((option) => {
              const active = selectedRangeDays === option.days;
              return (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedRangeDays(option.days)}
                  className={`py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Trend Chart */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <WebVitalTrendChart
              condition={activeCondition}
              logs={trendData?.logs ?? []}
            />
          </div>

          {/* 3 Key Stat Cards: Latest, Average, In-Range % */}
          <div className="space-y-2">
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-slate-500">Latest</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
                  {trendData?.stats.latest
                    ? formatMetricValue(
                        trendData.stats.latest.value_1,
                        trendData.stats.latest.value_2,
                        activeCondition.unit,
                      )
                    : '—'}
                </div>
              </div>
              {trendData?.stats.latest && (
                <div className="text-right shrink-0">
                  <div
                    className={`text-xs font-semibold ${getStatusClasses(
                      trendData.stats.latest.evaluation.status,
                    )}`}
                  >
                    {trendData.stats.latest.evaluation.label}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {trendData.stats.latest.context_tag}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Average</div>
                <div className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                  {trendData?.stats.average
                    ? formatMetricValue(
                        trendData.stats.average.value_1,
                        trendData.stats.average.value_2,
                        activeCondition.unit,
                      )
                    : '—'}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
                <div className="text-xs font-medium text-slate-500">In-Range</div>
                <div
                  className={`mt-0.5 text-base font-bold tabular-nums ${
                    trendData?.stats.inRangePercent !== null &&
                    trendData?.stats.inRangePercent !== undefined
                      ? trendData.stats.inRangePercent >= 70
                        ? 'text-[#0F766E]'
                        : 'text-amber-700'
                      : 'text-slate-400'
                  }`}
                >
                  {trendData?.stats.inRangePercent !== null &&
                  trendData?.stats.inRangePercent !== undefined
                    ? `${trendData.stats.inRangePercent}%`
                    : '—'}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
          <h4 className="text-sm font-bold text-slate-900">No Tracked Conditions</h4>
          <button
            type="button"
            onClick={onOpenProfileTab}
            className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
          >
            Add Condition
          </button>
        </div>
      )}
    </div>
  );
}
