import React, { useMemo, useState } from 'react';
import { Check, Lock, Plus, Sparkles, X } from 'lucide-react';
import {
  CONDITION_COLOR_PALETTE,
  CONDITION_PRESETS,
  formatConditionRange,
  type ConditionRecord,
  type ConditionTemplate,
  type CreateConditionInput,
  type MetricType,
} from '../lib/medivaultStore';

interface AddConditionDrawerProps {
  existingConditions: ConditionRecord[];
  isPro?: boolean;
  onRequestUpgrade?: () => void;
  onClose: () => void;
  onAddCondition: (input: CreateConditionInput) => string | null;
}

type DrawerTab = 'templates' | 'custom';

const COLOR_LABELS: ReadonlyArray<string> = [
  'Teal',
  'Blue',
  'Purple',
  'Amber',
  'Red',
  'Green',
  'Cyan',
  'Indigo',
];

export function AddConditionDrawer({
  existingConditions,
  isPro = false,
  onRequestUpgrade,
  onClose,
  onAddCondition,
}: AddConditionDrawerProps) {
  const isAtFreeConditionLimit = !isPro && existingConditions.length >= 2;
  const [activeTab, setActiveTab] = useState<DrawerTab>('templates');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [metricType, setMetricType] = useState<MetricType>('single');
  const [unit, setUnit] = useState('');
  const [minNormal, setMinNormal] = useState('');
  const [maxNormal, setMaxNormal] = useState('');
  const [secondaryMin, setSecondaryMin] = useState('');
  const [secondaryMax, setSecondaryMax] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(CONDITION_COLOR_PALETTE[0]);

  const availablePresets = useMemo(() => {
    const existingNames = new Set(
      existingConditions.map((c) => c.name.trim().toLowerCase()),
    );
    return CONDITION_PRESETS.filter(
      (preset) => !existingNames.has(preset.name.trim().toLowerCase()),
    );
  }, [existingConditions]);

  const handleAddPreset = (preset: ConditionTemplate) => {
    setErrorMessage(null);
    if (isAtFreeConditionLimit) { setErrorMessage("Free plan supports up to 2 conditions. Upgrade to MediVault Pro for unlimited tracking."); return; }
    const err = onAddCondition({
      name: preset.name,
      metric_type: preset.metric_type,
      unit: preset.unit,
      min_normal: preset.min_normal,
      max_normal: preset.max_normal,
      secondary_min: preset.secondary_min,
      secondary_max: preset.secondary_max,
      color_hex: preset.color_hex,
    });
    if (err) {
      setErrorMessage(err);
      return;
    }
    onClose();
  };

  const handleSubmitCustom = (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const parsedMin = Number.parseFloat(minNormal);
    const parsedMax = Number.parseFloat(maxNormal);
    const parsedSecondaryMin =
      metricType === 'dual' ? Number.parseFloat(secondaryMin) : null;
    const parsedSecondaryMax =
      metricType === 'dual' ? Number.parseFloat(secondaryMax) : null;

    const err = onAddCondition({
      name,
      metric_type: metricType,
      unit,
      min_normal: parsedMin,
      max_normal: parsedMax,
      secondary_min: parsedSecondaryMin,
      secondary_max: parsedSecondaryMax,
      color_hex: selectedColor,
    });

    if (err) {
      setErrorMessage(err);
      return;
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Condition"
      className="absolute inset-0 z-20 bg-[#F8FAFC] flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 bg-white border-b border-slate-200">
        <h3 className="text-sm font-bold text-slate-900">Add Condition</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close add condition dialog"
          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="px-3.5 pt-3">
        <div
          role="tablist"
          aria-label="Condition mode"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-200/80 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'templates'}
            onClick={() => {
              setActiveTab('templates');
              setErrorMessage(null);
            }}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Templates
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'custom'}
            onClick={() => {
              setActiveTab('custom');
              setErrorMessage(null);
            }}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'custom'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {isAtFreeConditionLimit && (
          <div className="mx-5 mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-amber-900">
                <p className="font-bold">Free Plan Limit Reached (2 / 2 Conditions)</p>
                <p className="mt-0.5 text-amber-800">
                  Upgrade to MediVault Pro (₹199 one-time) to track unlimited health conditions.
                </p>
              </div>
            </div>
            {onRequestUpgrade && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestUpgrade();
                }}
                className="w-full py-2 px-3 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Upgrade to MediVault Pro — ₹199
              </button>
            )}
          </div>
        )}
        {errorMessage && (
        <div
          role="alert"
          className="mx-3.5 mt-2.5 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {activeTab === 'templates' ? (
          availablePresets.length > 0 ? (
            <div className="space-y-2">
              {availablePresets.map((preset) => (
                <div
                  key={preset.name}
                  className="bg-white rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: preset.color_hex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {preset.name}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {formatConditionRange(preset)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddPreset(preset)}
                    aria-label={`Add ${preset.name}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#CCFBF1] text-xs font-semibold text-[#0D9488] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 text-center">
              <div className="w-9 h-9 rounded-full bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center mx-auto mb-2">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="text-sm font-bold text-slate-900">
                All Templates Added
              </div>
            </div>
          )
        ) : (
          <form
            onSubmit={handleSubmitCustom}
            className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3"
            noValidate
          >
            <div>
              <label
                htmlFor="cond-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Name
              </label>
              <input
                id="cond-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Vitamin D, Heart Rate"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Reading Format
              </span>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setMetricType('single')}
                  className={`w-full text-left py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    metricType === 'single'
                      ? 'border-[#0D9488] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-slate-300 bg-[#F8FAFC] text-slate-700'
                  }`}
                >
                  Single Reading
                </button>
                <button
                  type="button"
                  onClick={() => setMetricType('dual')}
                  className={`w-full text-left py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    metricType === 'dual'
                      ? 'border-[#0D9488] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-slate-300 bg-[#F8FAFC] text-slate-700'
                  }`}
                >
                  Two Readings (e.g., Systolic / Diastolic)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="cond-unit"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Unit
              </label>
              <input
                id="cond-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. mg/dL, mmHg, bpm"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                {metricType === 'dual'
                  ? 'First Reading Normal Range'
                  : 'Normal Range'}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Normal Min"
                  type="number"
                  step="any"
                  value={minNormal}
                  onChange={(e) => setMinNormal(e.target.value)}
                  placeholder="Min"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
                <input
                  aria-label="Normal Max"
                  type="number"
                  step="any"
                  value={maxNormal}
                  onChange={(e) => setMaxNormal(e.target.value)}
                  placeholder="Max"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                />
              </div>
            </div>

            {metricType === 'dual' && (
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Second Reading Normal Range
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    aria-label="Second Reading Min"
                    type="number"
                    step="any"
                    value={secondaryMin}
                    onChange={(e) => setSecondaryMin(e.target.value)}
                    placeholder="Min"
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  />
                  <input
                    aria-label="Second Reading Max"
                    type="number"
                    step="any"
                    value={secondaryMax}
                    onChange={(e) => setSecondaryMax(e.target.value)}
                    placeholder="Max"
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-300 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  />
                </div>
              </div>
            )}

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Color
              </span>
              <div className="flex flex-wrap gap-2">
                {CONDITION_COLOR_PALETTE.map((hex, idx) => {
                  const selected = selectedColor === hex;
                  const colorName = COLOR_LABELS[idx] ?? `Color ${idx + 1}`;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSelectedColor(hex)}
                      aria-label={colorName}
                      aria-pressed={selected}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                        selected ? 'ring-2 ring-offset-2 ring-slate-800 scale-105' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Add Condition
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
