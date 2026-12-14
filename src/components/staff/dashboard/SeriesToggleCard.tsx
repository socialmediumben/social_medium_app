'use client';

import React from 'react';
import { ToggleSeriesState } from '@/lib/staff-dashboard';

interface SeriesToggleCardProps {
  label: string;
  total: number;
  avgLabel: string;
  state: ToggleSeriesState;
  dotColor?: string;
  onToggle: () => void;
}

export function SeriesToggleCard({
  label,
  total,
  avgLabel,
  state,
  dotColor,
  onToggle,
}: SeriesToggleCardProps) {
  const isFull = state === 'full';
  const isAvgOnly = state === 'avg_only';
  const isIgnored = state === 'ignored';

  const cardClasses = isFull
    ? 'bg-white border-indigo-200 hover:border-indigo-400 shadow-2xs'
    : isAvgOnly
    ? 'bg-amber-50/50 border-dashed border-amber-300 hover:border-amber-500'
    : 'bg-stone-50/80 border-stone-200 opacity-55 hover:opacity-85';

  const badgeClasses = isFull
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : isAvgOnly
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-stone-100 text-stone-500 border-stone-200';

  const badgeText = isFull ? 'Chart + Avg' : isAvgOnly ? 'Avg Only' : 'Ignored';

  return (
    <button
      type="button"
      onClick={onToggle}
      title={`Click to cycle ${label} (${badgeText})`}
      className={`relative rounded-xl border p-2.5 text-center transition-all cursor-pointer select-none flex flex-col items-center justify-between gap-1 ${cardClasses}`}
    >
      <div className="flex items-center justify-center gap-1.5 w-full min-w-0">
        {dotColor && (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
            style={{ backgroundColor: isIgnored ? '#d6d3d1' : dotColor }}
          />
        )}
        <span
          className="text-xs font-bold text-stone-700 truncate"
          title={label}
        >
          {label}
        </span>
      </div>

      <div className="font-fredoka text-xl font-bold text-stone-900 leading-tight">
        {total.toLocaleString()}
      </div>

      <div className="text-[11px] font-medium text-stone-500 leading-none">
        {avgLabel}
      </div>

      <span
        className={`mt-0.5 inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold tracking-tight ${badgeClasses}`}
      >
        {badgeText}
      </span>
    </button>
  );
}
