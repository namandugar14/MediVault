import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  VITAL_CONTEXT_TAGS,
  evaluateVitalStatus,
  type AddVitalLogInput,
  type ConditionRecord,
  type VitalLogWithCondition,
  type VitalStatus,
} from '../lib/medivaultStore';

interface VitalsLogTabProps {
  conditions: ConditionRecord[];
  vitalLogs: VitalLogWithCondition[];
  onAddVitalLog: (input: AddVitalLogInput) => string | null;
  onDeleteVitalLog: (logId: number) => void;
  onOpenProfileTab: () => void;
}

function getStatusColor(status: VitalStatus): string {
  if (status === 'high') return 'text-red-700';
  if (status === 'low') return 'text-amber-700';
  return 'text-[#0F766E]';
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function VitalsLogTab({
  conditions,
  vitalLogs,
  onAddVitalLog,
  onDeleteVitalLog,
  onOpenProfileTab,
}: VitalsLogTabProps) {
  const [selectedConditionId, setSelectedConditionId] = useState<number | null>(
    conditions[0]?.id ?? null,
  );
  const [value1Text, setValue1Text] = useState('');
  const [value2Text, setValue2Text] = useState('');
  const [contextTag, setContextTag] = useState<string>(VITAL_CONTEXT_TAGS[0]);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteLogId, setPendingDeleteLogId] = useState<number | null>(null);

  useEffect(() => {
    if (conditions.length === 0) {
      setSelectedConditionId(null);
      return;
    }
    if (!conditions.some((c) => c.id === selectedConditionId)) {
      setSelectedConditionId(conditions[0].id);
    }
  }, [conditions, selectedConditionId]);

  const activeCondition = useMemo(
    () => conditions.find((c) => c.id === selectedConditionId) ?? null,
    [conditions, selectedConditionId],
  );

  const liveEvaluation = useMemo(() => {
    if (!activeCondition) return null;
    const v1 = Number.parseFloat(value1Text);
    if (!Number.isFinite(v1) || v1 <= 0) return null;

    if (activeCondition.metric_type === 'dual') {
      const v2 = Number.parseFloat(value2Text);
      if (!Number.isFinite(v2) || v2 <= 0) return null;
      return evaluateVitalStatus(activeCondition, v1, v2);
    }
    return evaluateVitalStatus(activeCondition, v1, null);
  }, [activeCondition, value1Text, value2Text]);

  const handleSelectCondition = (id: number) => {
    setSelectedConditionId(id);
    setValue1Text('');
    setValue2Text('');
    setFormError(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeCondition) return;
    setFormError(null);

    const parsedV1 = Number.parseFloat(value1Text);
    const parsedV2 =
      activeCondition.metric_type === 'dual' ? Number.parseFloat(value2Text) : null;

    const error = onAddVitalLog({
      condition_id: activeCondition.id,
      value_1: parsedV1,
      value_2: parsedV2,
      context_tag: contextTag,
      notes: notes.trim() || null,
    });

    if (error) {
      setFormError(error);
      return;
    }

    setValue1Text('');
    setValue2Text('');
    setNotes('');
  };

  if (conditions.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">No Tracked Conditions</h3>
        <button
          type="button"
          onClick={onOpenProfileTab}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Set Up Profile
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Vitals Entry Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-3"
      >
        {/* Condition Selector */}
        <div
          role="radiogroup"
          aria-label="Select condition to log"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {conditions.map((condition) => {
            const isSelected = condition.id === activeCondition?.id;
            return (
              <button
                key={condition.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectCondition(condition.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0D9488] border-[#0D9488] text-white'
                    : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-slate-300'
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

        {/* Numeric Input(s) */}
        {activeCondition && (
          activeCondition.metric_type === 'dual' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="vital-systolic"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Systolic ({activeCondition.unit})
                </label>
                <input
                  id="vital-systolic"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={value1Text}
                  onChange={(e) => {
                    setValue1Text(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="120"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm font-semibold text-slate-900 placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label
                  htmlFor="vital-diastolic"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Diastolic ({activeCondition.unit})
                </label>
                <input
                  id="vital-diastolic"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={value2Text}
                  onChange={(e) => {
                    setValue2Text(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="80"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm font-semibold text-slate-900 placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="vital-single-value"
                  className="text-xs font-semibold text-slate-700"
                >
                  Reading ({activeCondition.unit})
                </label>
                {liveEvaluation && (
                  <span
                    className={`text-xs font-semibold ${getStatusColor(liveEvaluation.status)}`}
                  >
                    {liveEvaluation.label}
                  </span>
                )}
              </div>
              <input
                id="vital-single-value"
                type="number"
                inputMode="decimal"
                step="any"
                value={value1Text}
                onChange={(e) => {
                  setValue1Text(e.target.value);
                  setFormError(null);
                }}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm font-semibold text-slate-900 placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>
          )
        )}

        {/* Context Tags */}
        <div className="flex flex-wrap gap-1.5">
          {VITAL_CONTEXT_TAGS.map((tag) => {
            const selected = contextTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setContextTag(tag)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  selected
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-[#F8FAFC] border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        {/* Optional Note */}
        <input
          id="vital-notes"
          type="text"
          aria-label="Note"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add a note (optional)"
          className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
        />

        {formError && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {formError}
          </p>
        )}

        <button
          type="submit"
          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Save Reading
        </button>
      </form>

      {/* Recent Readings */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">Recent Readings</h3>

        {vitalLogs.length === 0 ? (
          <p className="text-xs text-slate-500 py-1">No readings yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {vitalLogs.map((log) => {
              const evaluation = evaluateVitalStatus(
                {
                  metric_type: log.metric_type,
                  min_normal: log.min_normal,
                  max_normal: log.max_normal,
                  secondary_min: log.secondary_min,
                  secondary_max: log.secondary_max,
                  unit: log.condition_unit,
                },
                log.value_1,
                log.value_2,
              );
              const isConfirming = pendingDeleteLogId === log.id;
              const readingText =
                log.metric_type === 'dual' && log.value_2 !== null
                  ? `${log.value_1}/${log.value_2}`
                  : String(log.value_1);

              return (
                <div key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: log.condition_color }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-slate-800 truncate">
                          {log.condition_name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{log.context_tag}</span>
                      </div>

                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="text-base font-bold text-slate-900 tabular-nums">
                          {readingText}{' '}
                          <span className="text-xs font-medium text-slate-500">
                            {log.condition_unit}
                          </span>
                        </span>
                        <span
                          className={`text-xs font-semibold ${getStatusColor(evaluation.status)}`}
                        >
                          {evaluation.label}
                        </span>
                      </div>

                      {log.notes && (
                        <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                          {log.notes}
                        </p>
                      )}
                      <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {formatTimestamp(log.recorded_at)}
                      </div>
                    </div>

                    {!isConfirming ? (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteLogId(log.id)}
                        aria-label={`Delete ${log.condition_name} reading`}
                        className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPendingDeleteLogId(null)}
                          className="px-2 py-1 rounded-md border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteVitalLog(log.id);
                            setPendingDeleteLogId(null);
                          }}
                          className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
