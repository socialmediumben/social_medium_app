'use client';

import React from 'react';
import { Calendar, RotateCcw } from 'lucide-react';
import {
  DATE_PRESET_OPTIONS,
  DatePresetKey,
  DateRangeFilter,
  getRelativeDateRange,
} from '@/lib/staff-dashboard';

interface DateRangeControlsProps {
  value: DateRangeFilter;
  onChange: (next: DateRangeFilter) => void;
  onApply: (next: DateRangeFilter) => void;
  onClear: () => void;
  applyLabel?: string;
  compact?: boolean;
  ariaPrefix?: string;
}

export function DateRangeControls({
  value,
  onChange,
  onApply,
  onClear,
  applyLabel = 'Apply',
  compact = true,
  ariaPrefix = 'Date range',
}: DateRangeControlsProps) {
  const handlePresetChange = (preset: DatePresetKey) => {
    if (preset === 'custom') {
      const next: DateRangeFilter = { ...value, preset: 'custom' };
      onChange(next);
      onApply(next);
      return;
    }
    const { after, before } = getRelativeDateRange(preset);
    const next: DateRangeFilter = { preset, after, before };
    onChange(next);
    onApply(next);
  };

  const handleAfterChange = (after: string) => {
    onChange({ preset: 'custom', after, before: value.before });
  };

  const handleBeforeChange = (before: string) => {
    onChange({ preset: 'custom', after: value.after, before });
  };

  const inputPadding = compact ? 'px-2 py-1.5 text-xs' : 'px-2.5 py-2 text-xs sm:text-sm';

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <div className="relative flex items-center">
        <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
        <select
          value={value.preset}
          onChange={(e) => handlePresetChange(e.target.value as DatePresetKey)}
          aria-label={`${ariaPrefix} preset`}
          className={`pl-7 pr-6 ${compact ? 'py-1.5 text-xs' : 'py-2 text-xs sm:text-sm'} rounded-xl bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-indigo-400 focus:outline-none font-medium text-stone-700 cursor-pointer transition-colors`}
        >
          {DATE_PRESET_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-semibold text-stone-500">From</span>
        <input
          type="date"
          value={value.after}
          onChange={(e) => handleAfterChange(e.target.value)}
          aria-label={`${ariaPrefix} from date`}
          className={`${inputPadding} rounded-xl bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-indigo-400 focus:outline-none text-stone-700 font-medium transition-colors`}
        />
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-semibold text-stone-500">To</span>
        <input
          type="date"
          value={value.before}
          onChange={(e) => handleBeforeChange(e.target.value)}
          aria-label={`${ariaPrefix} to date`}
          className={`${inputPadding} rounded-xl bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-indigo-400 focus:outline-none text-stone-700 font-medium transition-colors`}
        />
      </div>

      <button
        type="button"
        onClick={() => onApply(value)}
        className={`${compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'} rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-colors shadow-2xs cursor-pointer`}
      >
        {applyLabel}
      </button>

      <button
        type="button"
        onClick={onClear}
        title="Reset to All Time"
        className={`${compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs sm:text-sm'} rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer`}
      >
        <RotateCcw className="w-3 h-3" />
        <span>All Time</span>
      </button>
    </div>
  );
}
