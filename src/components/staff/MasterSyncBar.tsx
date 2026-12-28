'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  Zap,
  Clock,
} from 'lucide-react';
import {
  STAFF_SYNC_MODULES,
  StaffSyncModuleKey,
  useStaffData,
} from '@/context/StaffDataContext';

function formatRelativeAge(ts: number | null, nowMs: number): string {
  if (!ts) return 'Not synced';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 15) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

export function MasterSyncBar() {
  const {
    statuses,
    lastMasterSyncAt,
    isMasterSyncing,
    activeWave,
    syncedCount,
    errorCount,
    totalModules,
    runMasterSync,
    refreshModule,
  } = useStaffData();

  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Tick every 30s to keep "2m ago" fresh
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Close popover on outside click
  useEffect(() => {
    if (!isPopoverOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isPopoverOpen]);

  const progressPct = Math.round(((syncedCount + errorCount) / Math.max(totalModules, 1)) * 100);
  const allReady = !isMasterSyncing && syncedCount === totalModules && errorCount === 0;
  const hasErrors = !isMasterSyncing && errorCount > 0;

  const waveLabel =
    activeWave === 1
      ? 'Wave 1/3 · Contacts'
      : activeWave === 2
      ? 'Wave 2/3 · Operations'
      : activeWave === 3
      ? 'Wave 3/3 · Analytics'
      : 'Syncing...';

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-2">
      {/* Status Pill (opens per-module breakdown) */}
      <button
        type="button"
        onClick={() => setIsPopoverOpen((v) => !v)}
        className={`group relative overflow-hidden px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
          isMasterSyncing
            ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
            : hasErrors
            ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100/70'
            : allReady
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100/70'
            : 'bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200/70'
        }`}
        title="View per-widget sync status"
      >
        {isMasterSyncing ? (
          <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin shrink-0" />
        ) : hasErrors ? (
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        ) : allReady ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <Clock className="w-3.5 h-3.5 text-stone-500 shrink-0" />
        )}

        <span className="whitespace-nowrap">
          {isMasterSyncing
            ? `Syncing ${syncedCount}/${totalModules} · ${waveLabel}`
            : hasErrors
            ? `${syncedCount}/${totalModules} Synced · ${errorCount} issue${errorCount === 1 ? '' : 's'}`
            : allReady
            ? `All ${totalModules} Synced · ${formatRelativeAge(lastMasterSyncAt, nowMs)}`
            : `${syncedCount}/${totalModules} Ready`}
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 opacity-60 transition-transform ${
            isPopoverOpen ? 'rotate-180' : ''
          }`}
        />

        {/* Animated slim progress bar along bottom edge while syncing */}
        {isMasterSyncing && (
          <span
            className="absolute left-0 bottom-0 h-0.5 bg-indigo-500 transition-all duration-300"
            style={{ width: `${Math.max(12, progressPct)}%` }}
          />
        )}
      </button>

      {/* Primary Master Sync Force-Refresh Button */}
      <button
        type="button"
        onClick={() => runMasterSync(true)}
        disabled={isMasterSyncing}
        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed"
        title="Force refresh all Staff widgets from Neon CRM in 3 rate-limit-safe waves"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isMasterSyncing ? 'animate-spin' : ''}`} />
        <span>{isMasterSyncing ? 'Syncing All...' : 'Master Sync'}</span>
      </button>

      {/* Module Breakdown Popover */}
      {isPopoverOpen && (
        <div className="absolute right-0 sm:left-0 top-full mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-stone-200 shadow-xl z-40 overflow-hidden">
          <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-indigo-600" />
              <div>
                <p className="text-xs font-extrabold text-stone-900">
                  Staff Master Sync Status
                </p>
                <p className="text-[11px] text-stone-500">
                  Synced modules switch tabs instantly (0ms).
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-700">
              {syncedCount}/{totalModules}
            </span>
          </div>

          <div className="divide-y divide-stone-100 max-h-80 overflow-y-auto">
            {STAFF_SYNC_MODULES.map((mod) => {
              const st = statuses[mod.key];
              const isBusy = st.state === 'syncing';
              return (
                <div
                  key={mod.key}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-stone-50/70"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    {st.state === 'syncing' ? (
                      <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
                    ) : st.state === 'ready' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : st.state === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-stone-300 shrink-0" />
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-stone-800 truncate">{mod.label}</p>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-stone-100 text-stone-500">
                          W{mod.wave}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] truncate ${
                          st.state === 'error' ? 'text-rose-600' : 'text-stone-500'
                        }`}
                        title={st.error || undefined}
                      >
                        {st.state === 'syncing'
                          ? 'Syncing from Neon...'
                          : st.state === 'error'
                          ? st.error || 'Sync failed'
                          : st.updatedAt
                          ? `Synced ${formatRelativeAge(st.updatedAt, nowMs)}`
                          : 'Queued'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => refreshModule(mod.key as StaffSyncModuleKey, true)}
                    disabled={isBusy}
                    className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 hover:text-stone-900 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                    title={`Refresh ${mod.label}`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
