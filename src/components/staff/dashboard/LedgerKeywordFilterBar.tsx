'use client';

import React from 'react';
import {
  Search,
  Ban,
  Download,
  Plus,
  Check,
  X,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_LEDGER_KEYWORD_FILTERS,
  KeywordFilterState,
  KeywordIncludeMatchMode,
  LedgerKeywordFilter,
} from '@/lib/staff-dashboard';

interface LedgerKeywordFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  keywordFilters: LedgerKeywordFilter[];
  keywordCounts: Record<string, number>;
  includeMatchMode: KeywordIncludeMatchMode;
  onIncludeMatchModeChange: (mode: KeywordIncludeMatchMode) => void;
  onToggleKeyword: (keyword: string) => void;
  onAddKeyword: (keyword: string, state: 'include' | 'exclude') => void;
  onRemoveKeyword: (keyword: string) => void;
  onClearAllKeywordStates: () => void;
  onResetDefaultKeywordStates: () => void;
  onExportCsv: () => void;
}

export function LedgerKeywordFilterBar({
  searchValue,
  onSearchChange,
  keywordFilters,
  keywordCounts,
  includeMatchMode,
  onIncludeMatchModeChange,
  onToggleKeyword,
  onAddKeyword,
  onRemoveKeyword,
  onClearAllKeywordStates,
  onResetDefaultKeywordStates,
  onExportCsv,
}: LedgerKeywordFilterBarProps) {
  const trimmedSearch = searchValue.trim();

  const includeCount = keywordFilters.filter((f) => f.state === 'include').length;
  const excludeCount = keywordFilters.filter((f) => f.state === 'exclude').length;
  const activeCount = includeCount + excludeCount;

  const isDefaultStates = keywordFilters.every((f) => {
    const def = DEFAULT_LEDGER_KEYWORD_FILTERS.find(
      (d) => d.keyword.toLowerCase() === f.keyword.toLowerCase()
    );
    const expected: KeywordFilterState = def ? def.state : 'neutral';
    return f.state === expected;
  });

  const handleAddFromSearch = (mode: 'include' | 'exclude') => {
    const clean = searchValue.trim().replace(/^[+-]+\s*/, '').trim();
    if (!clean) return;
    onAddKeyword(clean, mode);
    onSearchChange('');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const raw = searchValue.trim();
    if (!raw) return;
    e.preventDefault();

    if (e.shiftKey) {
      handleAddFromSearch('exclude');
      return;
    }
    if (raw.startsWith('-') && raw.slice(1).trim()) {
      handleAddFromSearch('exclude');
      return;
    }
    handleAddFromSearch('include');
  };

  return (
    <div className="dashboard-no-print p-4 border-b border-stone-100 space-y-3 bg-white">
      {/* Row 1: Search Bar + Add as Include/Exclude Keyword + Export CSV */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search subject, member, staff, or notes — or save as a custom filter..."
            title="Live search as you type. Press Enter to add as a Filter In chip, or Shift+Enter to add as a Filter Out chip."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-indigo-400 focus:outline-none text-xs sm:text-sm text-stone-800 transition-colors"
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              title="Clear search text"
              className="p-1 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 absolute right-2 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!trimmedSearch}
            onClick={() => handleAddFromSearch('include')}
            title={
              trimmedSearch
                ? `Add "${trimmedSearch}" as a Filter In (include) keyword chip (Enter)`
                : 'Type a custom keyword in the search bar to filter in'
            }
            className={`flex-1 sm:flex-none px-3 py-2 rounded-xl border font-semibold text-xs transition-all inline-flex items-center justify-center gap-1.5 ${
              trimmedSearch
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800 shadow-2xs cursor-pointer'
                : 'bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Filter In</span>
          </button>

          <button
            type="button"
            disabled={!trimmedSearch}
            onClick={() => handleAddFromSearch('exclude')}
            title={
              trimmedSearch
                ? `Add "${trimmedSearch}" as a Filter Out (exclude) keyword chip (Shift+Enter)`
                : 'Type a custom keyword in the search bar to filter out'
            }
            className={`flex-1 sm:flex-none px-3 py-2 rounded-xl border font-semibold text-xs transition-all inline-flex items-center justify-center gap-1.5 ${
              trimmedSearch
                ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800 shadow-2xs cursor-pointer'
                : 'bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed'
            }`}
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Filter Out</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Row 2: Keyword Filter Chips */}
      <div className="space-y-2 pt-0.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-stone-500">
              <SlidersHorizontal className="w-3 h-3 text-indigo-500" />
              <span>Keyword Filters</span>
            </span>
            {includeCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                {includeCount} In
              </span>
            )}
            {excludeCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                {excludeCount} Out
              </span>
            )}
            <span className="hidden sm:inline text-stone-400">
              Click any chip to cycle: Off → Filter In → Filter Out
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {includeCount >= 2 && (
              <div
                className="inline-flex items-center rounded-lg bg-stone-100 border border-stone-200 p-0.5"
                title="Choose whether multiple Filter In chips match ANY keyword (OR) or ALL keywords (AND)"
              >
                <span className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Match
                </span>
                <button
                  type="button"
                  onClick={() => onIncludeMatchModeChange('any')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    includeMatchMode === 'any'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Any
                </button>
                <button
                  type="button"
                  onClick={() => onIncludeMatchModeChange('all')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    includeMatchMode === 'all'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  All
                </button>
              </div>
            )}

            {activeCount > 0 && (
              <button
                type="button"
                onClick={onClearAllKeywordStates}
                className="px-2 py-0.5 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-100 font-semibold transition-colors cursor-pointer"
                title="Turn off all keyword filters to show every activity"
              >
                Show All
              </button>
            )}

            {!isDefaultStates && (
              <button
                type="button"
                onClick={onResetDefaultKeywordStates}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 font-semibold transition-colors cursor-pointer"
                title="Reset keyword filters to default (Check-In filtered out)"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {keywordFilters.map((item) => {
            const isInclude = item.state === 'include';
            const isExclude = item.state === 'exclude';
            const count = keywordCounts[item.keyword.toLowerCase()] ?? 0;

            const pillClasses = isInclude
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-2xs'
              : isExclude
              ? 'bg-rose-50 border-rose-300 text-rose-800 shadow-2xs'
              : 'bg-stone-50 border-stone-200 text-stone-600 hover:border-stone-300 hover:bg-stone-100/80';

            const countClasses = isInclude
              ? 'bg-emerald-200/70 text-emerald-900'
              : isExclude
              ? 'bg-rose-200/70 text-rose-900'
              : 'bg-stone-200/70 text-stone-600';

            const nextActionLabel = isInclude
              ? 'Filter Out (exclude)'
              : isExclude
              ? 'Off (neutral)'
              : 'Filter In (include only)';

            const stateTitle = isInclude
              ? `Filtering IN "${item.keyword}" — click to switch to ${nextActionLabel}`
              : isExclude
              ? `Filtering OUT "${item.keyword}" — click to switch to ${nextActionLabel}`
              : `"${item.keyword}" filter is Off — click to switch to ${nextActionLabel}`;

            if (item.isCustom) {
              return (
                <div
                  key={item.keyword.toLowerCase()}
                  className={`inline-flex items-center rounded-full border text-xs font-semibold transition-all overflow-hidden ${pillClasses}`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleKeyword(item.keyword)}
                    title={stateTitle}
                    className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 cursor-pointer hover:bg-black/[0.03] transition-colors"
                  >
                    {isInclude ? (
                      <Check className="w-3 h-3 text-emerald-600 shrink-0 stroke-[2.75]" />
                    ) : isExclude ? (
                      <Ban className="w-3 h-3 text-rose-600 shrink-0" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                    )}
                    {isInclude && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                        In
                      </span>
                    )}
                    {isExclude && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                        Out
                      </span>
                    )}
                    <span className="max-w-[160px] truncate">{item.keyword}</span>
                    <span
                      className={`px-1.5 py-[1px] rounded-full font-mono text-[10px] font-bold leading-tight ${countClasses}`}
                    >
                      {count.toLocaleString()}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveKeyword(item.keyword)}
                    aria-label={`Remove custom filter ${item.keyword}`}
                    title={`Remove custom keyword "${item.keyword}"`}
                    className={`pr-2 pl-1 py-1 border-l transition-colors cursor-pointer ${
                      isInclude
                        ? 'border-emerald-200/80 text-emerald-600 hover:bg-emerald-200/50 hover:text-emerald-900'
                        : isExclude
                        ? 'border-rose-200/80 text-rose-600 hover:bg-rose-200/50 hover:text-rose-900'
                        : 'border-stone-200/80 text-stone-400 hover:bg-stone-200/60 hover:text-stone-700'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            }

            return (
              <button
                key={item.keyword.toLowerCase()}
                type="button"
                onClick={() => onToggleKeyword(item.keyword)}
                title={stateTitle}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition-all cursor-pointer select-none ${pillClasses}`}
              >
                {isInclude ? (
                  <Check className="w-3 h-3 text-emerald-600 shrink-0 stroke-[2.75]" />
                ) : isExclude ? (
                  <Ban className="w-3 h-3 text-rose-600 shrink-0" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-stone-300 shrink-0" />
                )}
                {isInclude && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                    In
                  </span>
                )}
                {isExclude && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                    Out
                  </span>
                )}
                <span>{item.keyword}</span>
                <span
                  className={`px-1.5 py-[1px] rounded-full font-mono text-[10px] font-bold leading-tight ${countClasses}`}
                >
                  {count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
