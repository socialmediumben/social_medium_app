'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import type { ChartConfiguration, ChartDataset } from 'chart.js';
import {
  Shield,
  Home,
  BarChart3,
  RefreshCw,
  Save,
  FolderOpen,
  Printer,
  Settings,
  Info,
  Ticket,
  MapPin,
  Users,
  Sparkles,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CalendarRange,
  AlertCircle,
  CheckCircle2,
  Eye,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useDevMode } from '@/context/DevModeContext';
import { useStaffData } from '@/context/StaffDataContext';
import {
  CLUB_CHART_PALETTE,
  DEFAULT_LEDGER_KEYWORD_FILTERS,
  DOW_KEYS,
  DOW_LABELS,
  DOW_ORDER,
  DashboardActivity,
  DashboardEvent,
  DashboardPresetConfig,
  DateRangeFilter,
  EMPTY_DATE_FILTER,
  KeywordIncludeMatchMode,
  LedgerKeywordFilter,
  STAFF_CHART_PALETTE,
  SectionHelpKey,
  ToggleSeriesState,
  buildKeywordFiltersFromLegacyExclude,
  cycleKeywordFilterState,
  cycleSeriesState,
  evaluateLedgerKeywordFilters,
  extractStaffNames,
  fetchDashboardEvents,
  formatChartDateWithDOW,
  formatDateToMMDDYY,
  formatWeekLabel,
  getWeekStartDate,
  loadClubStateMap,
  loadDowStateMap,
  loadLedgerIncludeMatchMode,
  loadLedgerKeywordFilters,
  loadStaffStateMap,
  matchesLedgerKeyword,
  normalizeLedgerKeywordFilters,
  saveClubStateMap,
  saveDowStateMap,
  saveLedgerIncludeMatchMode,
  saveLedgerKeywordFilters,
  saveStaffStateMap,
} from '@/lib/staff-dashboard';
import { ChartCanvas } from './dashboard/ChartCanvas';
import { DateRangeControls } from './dashboard/DateRangeControls';
import { SeriesToggleCard } from './dashboard/SeriesToggleCard';
import { LedgerKeywordFilterBar } from './dashboard/LedgerKeywordFilterBar';
import {
  ActivityDetailModal,
  DashboardSettingsModal,
  PresetModal,
  SectionHelpModal,
} from './dashboard/DashboardModals';

interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

type SortField =
  | 'Activity Date'
  | 'Activity Subject'
  | 'Activity Type'
  | 'Account ID'
  | 'Created By'
  | 'Status'
  | 'Priority';

const CHART_TEXT_COLOR = '#57534e';
const CHART_GRID_COLOR = 'rgba(120, 113, 108, 0.12)';
const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(28, 25, 23, 0.94)',
  titleColor: '#ffffff',
  bodyColor: '#e7e5e4',
  borderColor: 'rgba(255, 255, 255, 0.12)',
  borderWidth: 1,
  padding: 10,
  cornerRadius: 10,
};

function getStatusBadgeClasses(status?: string): string {
  const lower = (status || '').toLowerCase();
  if (lower === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (lower === 'in progress') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (lower === 'deferred') return 'bg-violet-50 text-violet-700 border-violet-200';
  if (lower === 'cancelled') return 'bg-stone-100 text-stone-500 border-stone-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

function getPriorityBadgeClasses(priority?: string): string {
  const lower = (priority || '').toLowerCase();
  if (lower === 'high') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (lower === 'low') return 'bg-stone-100 text-stone-600 border-stone-200';
  return 'bg-indigo-50 text-indigo-700 border-indigo-200';
}

export function StaffDashboardTab() {
  const { setMode, isStaffMode, canAccessStaff } = useDevMode();
  const { dashboard, statuses: syncStatuses, refreshModule } = useStaffData();

  // Shared server status & data from Master Sync (with local override only when a custom Events date range is applied)
  const statusState = dashboard.statusState;
  const statusData = dashboard.statusData;
  const activities = dashboard.activities;
  const activitiesError = dashboard.activitiesError;
  const dashboardSyncState = syncStatuses.dashboard.state;
  const activitiesLoading =
    (dashboardSyncState === 'idle' || dashboardSyncState === 'syncing') &&
    activities.length === 0 &&
    !activitiesError;
  const lastSyncedAt = useMemo(
    () => (dashboard.lastSyncedAt ? new Date(dashboard.lastSyncedAt) : null),
    [dashboard.lastSyncedAt]
  );

  const [filteredEventsOverride, setFilteredEventsOverride] = useState<DashboardEvent[] | null>(null);
  const [filteredEventsLoading, setFilteredEventsLoading] = useState(false);
  const [filteredEventsError, setFilteredEventsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const events = filteredEventsOverride ?? dashboard.events;
  const eventsError = filteredEventsError ?? dashboard.eventsError;
  const eventsLoading =
    filteredEventsLoading ||
    ((dashboardSyncState === 'idle' || dashboardSyncState === 'syncing') &&
      dashboard.events.length === 0 &&
      !dashboard.eventsError);

  // Date range filters (draft + applied for responsive typing & explicit Apply)
  const [globalRange, setGlobalRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [eventsRange, setEventsRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [checkinsRange, setCheckinsRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [appliedCheckinsRange, setAppliedCheckinsRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [staffRange, setStaffRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [appliedStaffRange, setAppliedStaffRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [clubRange, setClubRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [appliedClubRange, setAppliedClubRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [ledgerRange, setLedgerRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);
  const [appliedLedgerRange, setAppliedLedgerRange] = useState<DateRangeFilter>(EMPTY_DATE_FILTER);

  // 3-State toggle maps (persisted in localStorage)
  const [dowStateMap, setDowStateMap] = useState<Record<string, ToggleSeriesState>>(() => loadDowStateMap());
  const [staffStateMap, setStaffStateMap] = useState<Record<string, ToggleSeriesState>>(() => loadStaffStateMap());
  const [clubStateMap, setClubStateMap] = useState<Record<string, ToggleSeriesState>>(() => loadClubStateMap());

  // Activity Ledger filter, sort, pagination state
  const [tableSearch, setTableSearch] = useState('');
  const [keywordFilters, setKeywordFilters] = useState<LedgerKeywordFilter[]>(() =>
    loadLedgerKeywordFilters()
  );
  const [includeMatchMode, setIncludeMatchMode] = useState<KeywordIncludeMatchMode>(() =>
    loadLedgerIncludeMatchMode()
  );
  const [filterType, setFilterType] = useState('');
  const [filterMemberId, setFilterMemberId] = useState('');
  const [filterAssignedTo, setFilterAssignedTo] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [sortField, setSortField] = useState<SortField>('Activity Date');
  const [sortAsc, setSortAsc] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals & Toasts
  const [selectedActivity, setSelectedActivity] = useState<DashboardActivity | null>(null);
  const [helpSection, setHelpSection] = useState<SectionHelpKey | null>(null);
  const [presetModalMode, setPresetModalMode] = useState<'save' | 'load' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  // ─── Data Fetchers ──────────────────────────────────────────────────────────

  const loadStatus = useCallback(async () => {
    await refreshModule('dashboard', true);
  }, [refreshModule]);

  const loadEvents = useCallback(async (range: DateRangeFilter, forceRefresh = false) => {
    if (!range.after && !range.before) {
      setFilteredEventsOverride(null);
      setFilteredEventsError(null);
      setFilteredEventsLoading(false);
      return;
    }
    setFilteredEventsLoading(true);
    setFilteredEventsError(null);
    try {
      const list = await fetchDashboardEvents(
        range.after || undefined,
        range.before || undefined,
        forceRefresh
      );
      setFilteredEventsOverride(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load events.';
      setFilteredEventsError(msg);
    } finally {
      setFilteredEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isStaffMode) return;
    if (dashboardSyncState === 'idle' && activities.length === 0) {
      refreshModule('dashboard', false);
    }
  }, [isStaffMode, dashboardSyncState, activities.length, refreshModule]);

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    notify('Refreshing live Neon CRM data...', 'info');
    await Promise.all([
      refreshModule('dashboard', true),
      eventsRange.after || eventsRange.before ? loadEvents(eventsRange, true) : Promise.resolve(),
    ]);
    setIsRefreshing(false);
  };

  // ─── Global Date Range Actions ──────────────────────────────────────────────

  const handleApplyGlobalRange = (range: DateRangeFilter) => {
    setGlobalRange(range);
    setEventsRange(range);
    setCheckinsRange(range);
    setAppliedCheckinsRange(range);
    setStaffRange(range);
    setAppliedStaffRange(range);
    setClubRange(range);
    setAppliedClubRange(range);
    setLedgerRange(range);
    setAppliedLedgerRange(range);
    setCurrentPage(1);
    loadEvents(range);
    notify('Applied global date range to all charts and ledger.', 'success');
  };

  const handleClearGlobalRange = () => {
    setGlobalRange(EMPTY_DATE_FILTER);
    setEventsRange(EMPTY_DATE_FILTER);
    setCheckinsRange(EMPTY_DATE_FILTER);
    setAppliedCheckinsRange(EMPTY_DATE_FILTER);
    setStaffRange(EMPTY_DATE_FILTER);
    setAppliedStaffRange(EMPTY_DATE_FILTER);
    setClubRange(EMPTY_DATE_FILTER);
    setAppliedClubRange(EMPTY_DATE_FILTER);
    setLedgerRange(EMPTY_DATE_FILTER);
    setAppliedLedgerRange(EMPTY_DATE_FILTER);
    setCurrentPage(1);
    loadEvents(EMPTY_DATE_FILTER);
    notify('Reset date range to All Time.', 'info');
  };

  // ─── 3-State Toggle Handlers ────────────────────────────────────────────────

  const handleToggleDow = (dayKey: string) => {
    setDowStateMap((prev) => {
      const next = { ...prev, [dayKey]: cycleSeriesState(prev[dayKey] || 'full') };
      saveDowStateMap(next);
      return next;
    });
  };

  const handleToggleStaff = (staffName: string) => {
    setStaffStateMap((prev) => {
      const next = { ...prev, [staffName]: cycleSeriesState(prev[staffName] || 'full') };
      saveStaffStateMap(next);
      return next;
    });
  };

  const handleToggleClub = (clubName: string) => {
    setClubStateMap((prev) => {
      const next = { ...prev, [clubName]: cycleSeriesState(prev[clubName] || 'full') };
      saveClubStateMap(next);
      return next;
    });
  };

  // ─── Activity Ledger Keyword Filter Handlers ────────────────────────────────

  const handleToggleKeyword = (keyword: string) => {
    const lower = keyword.toLowerCase();
    setKeywordFilters((prev) => {
      const next = prev.map((f) =>
        f.keyword.toLowerCase() === lower
          ? { ...f, state: cycleKeywordFilterState(f.state) }
          : f
      );
      saveLedgerKeywordFilters(next);
      return next;
    });
    setCurrentPage(1);
  };

  const handleAddKeyword = (keyword: string, state: 'include' | 'exclude') => {
    const clean = keyword.trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    setKeywordFilters((prev) => {
      const exists = prev.some((f) => f.keyword.toLowerCase() === lower);
      const next = exists
        ? prev.map((f) => (f.keyword.toLowerCase() === lower ? { ...f, state } : f))
        : [...prev, { keyword: clean, state, isCustom: true }];
      saveLedgerKeywordFilters(next);
      return next;
    });
    setCurrentPage(1);
  };

  const handleRemoveKeyword = (keyword: string) => {
    const lower = keyword.toLowerCase();
    setKeywordFilters((prev) => {
      const next = prev.filter((f) => f.keyword.toLowerCase() !== lower);
      saveLedgerKeywordFilters(next);
      return next;
    });
    setCurrentPage(1);
  };

  const handleClearAllKeywordStates = () => {
    setKeywordFilters((prev) => {
      const next = prev.map((f) => ({ ...f, state: 'neutral' as const }));
      saveLedgerKeywordFilters(next);
      return next;
    });
    setCurrentPage(1);
  };

  const handleResetDefaultKeywordStates = () => {
    const defaultMap = new Map(
      DEFAULT_LEDGER_KEYWORD_FILTERS.map((d) => [d.keyword.toLowerCase(), d.state])
    );
    setKeywordFilters((prev) => {
      const next = prev.map((f) => ({
        ...f,
        state: defaultMap.get(f.keyword.toLowerCase()) ?? ('neutral' as const),
      }));
      saveLedgerKeywordFilters(next);
      return next;
    });
    setCurrentPage(1);
  };

  const handleIncludeMatchModeChange = (mode: KeywordIncludeMatchMode) => {
    setIncludeMatchMode(mode);
    saveLedgerIncludeMatchMode(mode);
    setCurrentPage(1);
  };

  // ─── Preset Config Serialization ────────────────────────────────────────────

  const getCurrentPresetConfig = useCallback((): DashboardPresetConfig => {
    return {
      version: '2.0.0',
      savedAt: new Date().toISOString(),
      globalDate: globalRange,
      charts: {
        events: eventsRange,
        checkins: appliedCheckinsRange,
        staff: appliedStaffRange,
        clubCheckins: appliedClubRange,
        ledger: appliedLedgerRange,
      },
      dowStateMap: { ...dowStateMap },
      staffStateMap: { ...staffStateMap },
      clubStateMap: { ...clubStateMap },
      tableFilters: {
        search: tableSearch,
        exclude: keywordFilters
          .filter((f) => f.state === 'exclude')
          .map((f) => f.keyword)
          .join(', '),
        keywordFilters: keywordFilters.map((f) => ({ ...f })),
        includeMatchMode,
        status: filterStatus,
        priority: filterPriority,
        type: filterType,
        memberId: filterMemberId,
        assignedTo: filterAssignedTo,
      },
    };
  }, [
    globalRange,
    eventsRange,
    appliedCheckinsRange,
    appliedStaffRange,
    appliedClubRange,
    appliedLedgerRange,
    dowStateMap,
    staffStateMap,
    clubStateMap,
    tableSearch,
    keywordFilters,
    includeMatchMode,
    filterStatus,
    filterPriority,
    filterType,
    filterMemberId,
    filterAssignedTo,
  ]);

  const applyPresetConfig = useCallback(
    (config: DashboardPresetConfig) => {
      if (!config) return;
      if (config.globalDate) setGlobalRange({ ...EMPTY_DATE_FILTER, ...config.globalDate });

      const nextEvents = config.charts?.events
        ? { ...EMPTY_DATE_FILTER, ...config.charts.events }
        : EMPTY_DATE_FILTER;
      const nextCheckins = config.charts?.checkins
        ? { ...EMPTY_DATE_FILTER, ...config.charts.checkins }
        : EMPTY_DATE_FILTER;
      const nextStaff = config.charts?.staff
        ? { ...EMPTY_DATE_FILTER, ...config.charts.staff }
        : EMPTY_DATE_FILTER;
      const nextClub = config.charts?.clubCheckins
        ? { ...EMPTY_DATE_FILTER, ...config.charts.clubCheckins }
        : EMPTY_DATE_FILTER;
      const nextLedger = config.charts?.ledger
        ? { ...EMPTY_DATE_FILTER, ...config.charts.ledger }
        : config.globalDate
        ? { ...EMPTY_DATE_FILTER, ...config.globalDate }
        : EMPTY_DATE_FILTER;

      setEventsRange(nextEvents);
      setCheckinsRange(nextCheckins);
      setAppliedCheckinsRange(nextCheckins);
      setStaffRange(nextStaff);
      setAppliedStaffRange(nextStaff);
      setClubRange(nextClub);
      setAppliedClubRange(nextClub);
      setLedgerRange(nextLedger);
      setAppliedLedgerRange(nextLedger);

      if (config.dowStateMap && typeof config.dowStateMap === 'object') {
        setDowStateMap(config.dowStateMap);
        saveDowStateMap(config.dowStateMap);
      }
      if (config.staffStateMap && typeof config.staffStateMap === 'object') {
        setStaffStateMap(config.staffStateMap);
        saveStaffStateMap(config.staffStateMap);
      }
      if (config.clubStateMap && typeof config.clubStateMap === 'object') {
        setClubStateMap(config.clubStateMap);
        saveClubStateMap(config.clubStateMap);
      }

      if (config.tableFilters) {
        setTableSearch(config.tableFilters.search || '');
        if (Array.isArray(config.tableFilters.keywordFilters)) {
          const normalized = normalizeLedgerKeywordFilters(config.tableFilters.keywordFilters);
          setKeywordFilters(normalized);
          saveLedgerKeywordFilters(normalized);
        } else if (config.tableFilters.exclude !== undefined) {
          const migrated = buildKeywordFiltersFromLegacyExclude(config.tableFilters.exclude);
          setKeywordFilters(migrated);
          saveLedgerKeywordFilters(migrated);
        }
        if (
          config.tableFilters.includeMatchMode === 'all' ||
          config.tableFilters.includeMatchMode === 'any'
        ) {
          setIncludeMatchMode(config.tableFilters.includeMatchMode);
          saveLedgerIncludeMatchMode(config.tableFilters.includeMatchMode);
        }
        setFilterStatus(config.tableFilters.status || '');
        setFilterPriority(config.tableFilters.priority || '');
        setFilterType(config.tableFilters.type || '');
        setFilterMemberId(config.tableFilters.memberId || '');
        setFilterAssignedTo(config.tableFilters.assignedTo || '');
      }

      setCurrentPage(1);
      loadEvents(nextEvents);
    },
    [loadEvents]
  );

  // ─── Print Report (Scoped without affecting /profile thermal nametag print) ─

  const handlePrintDashboard = () => {
    const styleId = 'staff-dashboard-print-override';
    const existing = document.getElementById(styleId);
    if (existing) existing.remove();

    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      @page { size: auto !important; margin: 0.45in !important; }
      @media print {
        html, body {
          width: auto !important;
          height: auto !important;
          max-width: none !important;
          max-height: none !important;
          overflow: visible !important;
          background: #ffffff !important;
        }
        body * { visibility: hidden !important; }
        #staff-dashboard-printable, #staff-dashboard-printable * {
          visibility: visible !important;
        }
        #staff-dashboard-printable {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
        }
        .dashboard-no-print { display: none !important; }
      }
    `;
    document.head.appendChild(styleEl);

    const cleanup = () => {
      const el = document.getElementById(styleId);
      if (el) el.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 3000);
  };

  // ─── Chart 1: Event Attendance Config ───────────────────────────────────────

  const totalEventRegistrants = useMemo(
    () => events.reduce((sum, ev) => sum + (Number(ev.Registrants) || 0), 0),
    [events]
  );

  const eventsChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (events.length === 0) return null;

    return {
      type: 'bar',
      data: {
        labels: events.map((e) => {
          const name = e['Event Name'] || 'Untitled Event';
          return name.length > 28 ? `${name.substring(0, 26)}…` : name;
        }),
        datasets: [
          {
            label: 'Registrants',
            data: events.map((e) => Number(e.Registrants) || 0),
            backgroundColor: 'rgba(59, 192, 205, 0.78)',
            borderColor: '#344ea2',
            borderWidth: 1,
            borderRadius: 6,
            hoverBackgroundColor: 'rgba(52, 78, 162, 0.88)',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...CHART_TOOLTIP_STYLE,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return events[idx]?.['Event Name'] || '';
              },
              label: (item) => {
                const ev = events[item.dataIndex];
                if (!ev) return '';
                return [
                  `Registrants: ${ev.Registrants}`,
                  `Date: ${formatChartDateWithDOW(ev['Event Date'])}`,
                  ev.Category ? `Category: ${ev.Category}` : '',
                ].filter(Boolean);
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { color: CHART_TEXT_COLOR, font: { size: 10 }, maxRotation: 45 },
            grid: { color: CHART_GRID_COLOR },
          },
          y: {
            beginAtZero: true,
            ticks: { color: CHART_TEXT_COLOR, font: { size: 11 }, stepSize: 1 },
            grid: { color: CHART_GRID_COLOR },
          },
        },
      },
    };
  }, [events]);

  // ─── Chart 2: Check-Ins Over Time + Day-of-Week Breakdown ───────────────────

  const checkinsComputed = useMemo(() => {
    let checkins = activities.filter((a) => {
      const subject = (a['Activity Subject'] || '').trim().toLowerCase();
      return subject === 'check-in';
    });

    if (appliedCheckinsRange.after) {
      checkins = checkins.filter((a) => (a['Activity Date'] || '') >= appliedCheckinsRange.after);
    }
    if (appliedCheckinsRange.before) {
      checkins = checkins.filter((a) => (a['Activity Date'] || '') <= appliedCheckinsRange.before);
    }

    // Day-of-week totals & averages
    const daysMap: Record<string, { name: string; total: number; dateSet: Set<string> }> = {};
    DOW_ORDER.forEach((key) => {
      daysMap[key] = { name: DOW_LABELS[key], total: 0, dateSet: new Set() };
    });

    const dateCounts: Record<string, number> = {};

    checkins.forEach((a) => {
      const dateStr = a['Activity Date'];
      if (!dateStr) return;
      const d = new Date(`${dateStr}T00:00:00`);
      if (Number.isNaN(d.getTime())) return;
      const dKey = DOW_KEYS[d.getDay()];

      if (daysMap[dKey]) {
        daysMap[dKey].total += 1;
        daysMap[dKey].dateSet.add(dateStr);
      }

      if ((dowStateMap[dKey] || 'full') !== 'ignored') {
        dateCounts[dateStr] = (dateCounts[dateStr] || 0) + 1;
      }
    });

    const sortedDates = Object.keys(dateCounts).sort();

    let sumForAvg = 0;
    let countForAvg = 0;
    sortedDates.forEach((dStr) => {
      const d = new Date(`${dStr}T00:00:00`);
      const dKey = DOW_KEYS[d.getDay()];
      const state = dowStateMap[dKey] || 'full';
      if (state === 'full' || state === 'avg_only') {
        sumForAvg += dateCounts[dStr];
        countForAvg += 1;
      }
    });
    const avg = countForAvg > 0 ? sumForAvg / countForAvg : 0;

    const lineData = sortedDates.map((dStr) => {
      const d = new Date(`${dStr}T00:00:00`);
      const dKey = DOW_KEYS[d.getDay()];
      return (dowStateMap[dKey] || 'full') === 'full' ? dateCounts[dStr] : null;
    });

    const dowCards = DOW_ORDER.map((dayKey) => {
      const item = daysMap[dayKey];
      const numOcc = item.dateSet.size || 1;
      return {
        key: dayKey,
        label: item.name,
        total: item.total,
        avg: item.total > 0 ? item.total / numOcc : 0,
        state: dowStateMap[dayKey] || 'full',
      };
    });

    const config: ChartConfiguration | null =
      sortedDates.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: sortedDates.map((d) => formatChartDateWithDOW(d)),
              datasets: [
                {
                  label: 'Check-Ins',
                  data: lineData,
                  borderColor: '#e11d48',
                  backgroundColor: 'rgba(225, 29, 72, 0.10)',
                  pointBackgroundColor: '#e11d48',
                  pointRadius: 3.5,
                  pointHoverRadius: 6,
                  fill: true,
                  tension: 0.35,
                  borderWidth: 2,
                  spanGaps: true,
                },
                {
                  label: `Daily Average (${avg.toFixed(1)}/day)`,
                  data: sortedDates.map(() => Number(avg.toFixed(2))),
                  borderColor: '#0891b2',
                  borderDash: [6, 6],
                  pointRadius: 0,
                  fill: false,
                  borderWidth: 2,
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: {
                  display: true,
                  position: 'top',
                  labels: {
                    color: CHART_TEXT_COLOR,
                    font: { size: 11, weight: 'bold' },
                    usePointStyle: true,
                    boxWidth: 8,
                  },
                },
                tooltip: CHART_TOOLTIP_STYLE,
              },
              scales: {
                x: {
                  ticks: { color: CHART_TEXT_COLOR, font: { size: 10 }, maxRotation: 45 },
                  grid: { color: CHART_GRID_COLOR },
                },
                y: {
                  beginAtZero: true,
                  ticks: { color: CHART_TEXT_COLOR, font: { size: 11 }, stepSize: 1 },
                  grid: { color: CHART_GRID_COLOR },
                },
              },
            },
          };

    return {
      totalCheckins: checkins.length,
      dailyAvg: avg,
      dowCards,
      config,
    };
  }, [activities, appliedCheckinsRange, dowStateMap]);

  // ─── Chart 3: Activities by Staff Member (Cumulative Multi-Line) ────────────

  const staffComputed = useMemo(() => {
    let data = activities;
    if (appliedStaffRange.after) {
      data = data.filter((a) => (a['Activity Date'] || '') >= appliedStaffRange.after);
    }
    if (appliedStaffRange.before) {
      data = data.filter((a) => (a['Activity Date'] || '') <= appliedStaffRange.before);
    }

    const allStaffMap: Record<string, number> = {};
    data.forEach((a) => {
      extractStaffNames(a['Created By']).forEach((user) => {
        allStaffMap[user] = (allStaffMap[user] || 0) + 1;
      });
    });

    const staffNames = Object.keys(allStaffMap).sort((a, b) => allStaffMap[b] - allStaffMap[a]);
    const activeStaff = staffNames.filter((name) => (staffStateMap[name] || 'full') === 'full');
    const avgOnlyStaff = staffNames.filter((name) => (staffStateMap[name] || 'full') === 'avg_only');
    const avgContributors = [...activeStaff, ...avgOnlyStaff];

    const uniqueDates = new Set(data.map((a) => a['Activity Date']).filter(Boolean) as string[]);
    const numDays = uniqueDates.size || 1;

    const staffCards = staffNames.map((name, idx) => {
      const state = staffStateMap[name] || 'full';
      const activeIdx = activeStaff.indexOf(name);
      const color =
        STAFF_CHART_PALETTE[
          (activeIdx >= 0 ? activeIdx : activeStaff.length + idx) % STAFF_CHART_PALETTE.length
        ];
      return {
        name,
        total: allStaffMap[name],
        avg: allStaffMap[name] / numDays,
        state,
        color,
      };
    });

    let sortedDates = Array.from(uniqueDates).sort();
    if (sortedDates.length === 0) {
      if (appliedStaffRange.after && appliedStaffRange.before) {
        sortedDates = [appliedStaffRange.after, appliedStaffRange.before];
      } else {
        return {
          totalActivities: data.length,
          staffCount: staffNames.length,
          staffCards,
          config: null as ChartConfiguration | null,
        };
      }
    }

    const minDateStr = appliedStaffRange.after || sortedDates[0];
    const maxDateStr = appliedStaffRange.before || sortedDates[sortedDates.length - 1];

    const timelineDates: string[] = [];
    const curr = new Date(`${minDateStr}T00:00:00`);
    const end = new Date(`${maxDateStr}T00:00:00`);
    if (!Number.isNaN(curr.getTime()) && !Number.isNaN(end.getTime()) && curr <= end) {
      // Safety cap to avoid giant loops on malformed dates
      let guard = 0;
      while (curr <= end && guard < 3660) {
        const y = curr.getFullYear();
        const m = String(curr.getMonth() + 1).padStart(2, '0');
        const d = String(curr.getDate()).padStart(2, '0');
        timelineDates.push(`${y}-${m}-${d}`);
        curr.setDate(curr.getDate() + 1);
        guard++;
      }
    } else {
      timelineDates.push(...sortedDates);
    }

    const staffDailyMap: Record<string, Record<string, number>> = {};
    avgContributors.forEach((s) => {
      staffDailyMap[s] = {};
    });

    data.forEach((a) => {
      const date = a['Activity Date'];
      if (!date) return;
      extractStaffNames(a['Created By']).forEach((staff) => {
        if (staffDailyMap[staff]) {
          staffDailyMap[staff][date] = (staffDailyMap[staff][date] || 0) + 1;
        }
      });
    });

    const datasets: ChartDataset<'line'>[] = activeStaff.map((staff, i) => {
      let cumSum = 0;
      const cumData = timelineDates.map((date) => {
        cumSum += staffDailyMap[staff][date] || 0;
        return cumSum;
      });
      const color = STAFF_CHART_PALETTE[i % STAFF_CHART_PALETTE.length];
      return {
        label: staff,
        data: cumData,
        borderColor: color,
        backgroundColor: `${color}1f`,
        pointBackgroundColor: color,
        pointRadius: timelineDates.length > 30 ? 2 : 3.5,
        pointHoverRadius: 6,
        fill: false,
        tension: 0.3,
        borderWidth: 2,
      };
    });

    if (avgContributors.length > 0) {
      const cumSums: Record<string, number> = {};
      avgContributors.forEach((s) => {
        cumSums[s] = 0;
      });
      const overallAvgData = timelineDates.map((date) => {
        avgContributors.forEach((s) => {
          cumSums[s] += staffDailyMap[s][date] || 0;
        });
        const totalCum = avgContributors.reduce((sum, s) => sum + cumSums[s], 0);
        return Number((totalCum / avgContributors.length).toFixed(2));
      });
      datasets.push({
        label: `Overall Avg (${avgContributors.length} staff)`,
        data: overallAvgData,
        borderColor: '#1c1917',
        borderWidth: 2.5,
        borderDash: [8, 4],
        pointRadius: 0,
        fill: false,
        tension: 0.3,
      });
    }

    const config: ChartConfiguration | null =
      datasets.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: timelineDates.map((d) => formatChartDateWithDOW(d)),
              datasets,
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: CHART_TOOLTIP_STYLE,
              },
              scales: {
                x: {
                  ticks: { color: CHART_TEXT_COLOR, font: { size: 10 }, maxRotation: 45 },
                  grid: { color: CHART_GRID_COLOR },
                },
                y: {
                  beginAtZero: true,
                  ticks: { color: CHART_TEXT_COLOR, font: { size: 11 }, stepSize: 1 },
                  grid: { color: CHART_GRID_COLOR },
                },
              },
            },
          };

    return {
      totalActivities: data.length,
      staffCount: staffNames.length,
      staffCards,
      config,
    };
  }, [activities, appliedStaffRange, staffStateMap]);

  // ─── Chart 4: Club Check-Ins by Club (Weekly Multi-Line) ────────────────────

  const clubComputed = useMemo(() => {
    let clubCheckins = activities.filter((a) => {
      const subject = (a['Activity Subject'] || '').toLowerCase();
      const type = (a['Activity Type'] || '').toLowerCase();
      return subject.includes('club check-in') || type.includes('club check-in');
    });

    if (appliedClubRange.after) {
      clubCheckins = clubCheckins.filter((a) => (a['Activity Date'] || '') >= appliedClubRange.after);
    }
    if (appliedClubRange.before) {
      clubCheckins = clubCheckins.filter((a) => (a['Activity Date'] || '') <= appliedClubRange.before);
    }

    const clubNamesSet = new Set<string>();
    const weekStartDatesSet = new Set<string>();
    const clubWeeklyCounts: Record<string, Record<string, number>> = {};

    clubCheckins.forEach((a) => {
      const clubName = (a['Activity Subject'] || 'Other Club Check-In').trim();
      const weekStart = getWeekStartDate(a['Activity Date']);
      if (!weekStart) return;
      clubNamesSet.add(clubName);
      weekStartDatesSet.add(weekStart);
      if (!clubWeeklyCounts[clubName]) clubWeeklyCounts[clubName] = {};
      clubWeeklyCounts[clubName][weekStart] = (clubWeeklyCounts[clubName][weekStart] || 0) + 1;
    });

    const sortedWeekStarts = Array.from(weekStartDatesSet).sort();
    const sortedClubNames = Array.from(clubNamesSet).sort();
    const numWeeks = sortedWeekStarts.length || 1;
    const weekLabels = sortedWeekStarts.map((w) => formatWeekLabel(w));

    const clubCards = sortedClubNames.map((clubName, idx) => {
      const weeklyData = clubWeeklyCounts[clubName] || {};
      const total = Object.values(weeklyData).reduce((sum, v) => sum + v, 0);
      return {
        name: clubName,
        total,
        avg: total / numWeeks,
        state: clubStateMap[clubName] || 'full',
        color: CLUB_CHART_PALETTE[idx % CLUB_CHART_PALETTE.length],
      };
    });

    const datasets: ChartDataset<'line'>[] = [];
    const activeClubAverages: number[] = [];

    sortedClubNames.forEach((clubName, idx) => {
      const state = clubStateMap[clubName] || 'full';
      if (state === 'ignored') return;

      const weeklySeries = sortedWeekStarts.map((w) => clubWeeklyCounts[clubName][w] || 0);
      const clubTotal = weeklySeries.reduce((sum, v) => sum + v, 0);
      const clubAvg = clubTotal / numWeeks;
      activeClubAverages.push(clubAvg);

      if (state === 'full') {
        const color = CLUB_CHART_PALETTE[idx % CLUB_CHART_PALETTE.length];
        datasets.push({
          label: clubName,
          data: weeklySeries,
          borderColor: color,
          backgroundColor: `${color}1f`,
          pointBackgroundColor: color,
          pointRadius: 4.5,
          pointHoverRadius: 7,
          fill: false,
          tension: 0.3,
          borderWidth: 2,
        });

        datasets.push({
          label: `${clubName} Avg (${clubAvg.toFixed(1)}/wk)`,
          data: sortedWeekStarts.map(() => Number(clubAvg.toFixed(2))),
          borderColor: color,
          borderDash: [5, 5],
          pointRadius: 0,
          fill: false,
          borderWidth: 1.5,
        });
      }
    });

    const overallWeeklyAvg =
      activeClubAverages.length > 0
        ? activeClubAverages.reduce((sum, v) => sum + v, 0) / activeClubAverages.length
        : 0;

    if (activeClubAverages.length > 0 && sortedWeekStarts.length > 0) {
      datasets.push({
        label: `Overall Average (${overallWeeklyAvg.toFixed(1)}/wk)`,
        data: sortedWeekStarts.map(() => Number(overallWeeklyAvg.toFixed(2))),
        borderColor: '#1c1917',
        borderWidth: 2.5,
        borderDash: [8, 4],
        pointRadius: 0,
        fill: false,
      });
    }

    const config: ChartConfiguration | null =
      sortedWeekStarts.length === 0 || datasets.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: weekLabels,
              datasets,
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: CHART_TOOLTIP_STYLE,
              },
              scales: {
                x: {
                  ticks: { color: CHART_TEXT_COLOR, font: { size: 10 }, maxRotation: 45 },
                  grid: { color: CHART_GRID_COLOR },
                },
                y: {
                  beginAtZero: true,
                  ticks: { color: CHART_TEXT_COLOR, font: { size: 11 }, stepSize: 1 },
                  grid: { color: CHART_GRID_COLOR },
                },
              },
            },
          };

    return {
      totalClubCheckins: clubCheckins.length,
      clubCount: sortedClubNames.length,
      clubCards,
      config,
    };
  }, [activities, appliedClubRange, clubStateMap]);

  // ─── Activity Ledger Dropdown Options, Filtering, Sorting & Pagination ──────

  const ledgerOptions = useMemo(() => {
    const types = Array.from(
      new Set(activities.map((a) => a['Activity Type']).filter(Boolean) as string[])
    ).sort();
    const members = Array.from(
      new Set(
        activities
          .map((a) => String(a['Account ID'] || a['Client ID'] || ''))
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
    const staff = Array.from(
      new Set(activities.flatMap((a) => extractStaffNames(a['Created By'])).filter(Boolean))
    ).sort();
    return { types, members, staff };
  }, [activities]);

  const ledgerDateActivities = useMemo(() => {
    if (!appliedLedgerRange.after && !appliedLedgerRange.before) return activities;
    return activities.filter((a) => {
      const actDate = a['Activity Date'] || '';
      if (appliedLedgerRange.after && actDate < appliedLedgerRange.after) return false;
      if (appliedLedgerRange.before && actDate > appliedLedgerRange.before) return false;
      return true;
    });
  }, [activities, appliedLedgerRange]);

  const ledgerKeywordCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of keywordFilters) {
      const lower = f.keyword.trim().toLowerCase();
      if (!lower) continue;
      let count = 0;
      for (const a of ledgerDateActivities) {
        if (matchesLedgerKeyword(a, f.keyword)) count++;
      }
      counts[lower] = count;
    }
    return counts;
  }, [ledgerDateActivities, keywordFilters]);

  const filteredLedger = useMemo(() => {
    const searchLower = tableSearch.toLowerCase().trim();

    const matched = ledgerDateActivities.filter((a) => {
      if (!evaluateLedgerKeywordFilters(a, keywordFilters, includeMatchMode)) {
        return false;
      }

      if (searchLower) {
        const subjectLower = (a['Activity Subject'] || '').toLowerCase();
        const typeLower = (a['Activity Type'] || '').toLowerCase();
        const notesLower = (a['Activity Note'] || '').toLowerCase();
        const clientLower = (a['Client Name'] || '').toLowerCase();
        const staffLower = (a['Created By'] || '').toLowerCase();
        const accountIdLower = String(a['Account ID'] || a['Client ID'] || '').toLowerCase();
        if (
          !subjectLower.includes(searchLower) &&
          !typeLower.includes(searchLower) &&
          !notesLower.includes(searchLower) &&
          !clientLower.includes(searchLower) &&
          !staffLower.includes(searchLower) &&
          !accountIdLower.includes(searchLower)
        ) {
          return false;
        }
      }

      if (filterStatus && (a.Status || '').toLowerCase() !== filterStatus.toLowerCase()) return false;
      if (filterPriority && (a.Priority || '').toLowerCase() !== filterPriority.toLowerCase()) return false;
      if (filterType && (a['Activity Type'] || '') !== filterType) return false;

      if (filterMemberId) {
        const mid = String(a['Account ID'] || a['Client ID'] || '');
        if (mid !== filterMemberId) return false;
      }

      if (filterAssignedTo && !extractStaffNames(a['Created By']).includes(filterAssignedTo)) {
        return false;
      }

      return true;
    });

    matched.sort((a, b) => {
      if (sortField === 'Activity Date') {
        const ta = new Date(a['Activity Date'] || 0).getTime();
        const tb = new Date(b['Activity Date'] || 0).getTime();
        return sortAsc ? ta - tb : tb - ta;
      }
      const valA = String(
        sortField === 'Account ID' ? a['Account ID'] || a['Client ID'] || '' : a[sortField] || ''
      ).toLowerCase();
      const valB = String(
        sortField === 'Account ID' ? b['Account ID'] || b['Client ID'] || '' : b[sortField] || ''
      ).toLowerCase();
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return matched;
  }, [
    ledgerDateActivities,
    tableSearch,
    keywordFilters,
    includeMatchMode,
    filterStatus,
    filterPriority,
    filterType,
    filterMemberId,
    filterAssignedTo,
    sortField,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLedger.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = filteredLedger.length === 0 ? 0 : (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, filteredLedger.length);
  const paginatedRows = filteredLedger.slice(startIdx, endIdx);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-stone-400 shrink-0" />;
    return sortAsc ? (
      <ArrowUp className="w-3 h-3 text-indigo-600 shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-indigo-600 shrink-0" />
    );
  };

  const handleExportCsv = () => {
    if (filteredLedger.length === 0) {
      notify('No activities to export.', 'error');
      return;
    }

    const headers = [
      'Activity ID',
      'Activity Date',
      'Subject',
      'Type',
      'Member ID',
      'Assigned To',
      'Status',
      'Priority',
      'Notes',
    ];
    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = [
      headers.join(','),
      ...filteredLedger.map((a) =>
        [
          escapeCsv(a['Activity ID']),
          escapeCsv(formatDateToMMDDYY(a['Activity Date'])),
          escapeCsv(a['Activity Subject']),
          escapeCsv(a['Activity Type']),
          escapeCsv(a['Client ID'] || a['Account ID']),
          escapeCsv(a['Created By']),
          escapeCsv(a.Status),
          escapeCsv(a.Priority),
          escapeCsv(a['Activity Note']),
        ].join(',')
      ),
    ];

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `social_medium_activities_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredLedger.length} activities to CSV.`, 'success');
  };

  // ─── Staff Mode Guard ───────────────────────────────────────────────────────

  if (!isStaffMode) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
          <Shield className="w-8 h-8" />
        </div>
        <h1 className="font-fredoka text-2xl sm:text-3xl font-bold text-stone-900 mb-2">
          Staff Mode Required
        </h1>
        <p className="text-stone-600 text-sm sm:text-base leading-relaxed mb-6 font-roboto max-w-lg mx-auto">
          {canAccessStaff ? (
            <>
              You have authorized staff permissions. Switch to <strong>Staff Mode</strong> to view live event attendance, check-in trends, and the constituent activity ledger.
            </>
          ) : (
            <>
              The <strong>Staff Operations Dashboard</strong> is reserved for staff members and system administrators. Your account must be an active staff member or have the <strong>App Developer</strong> role checked in the member system.
            </>
          )}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {canAccessStaff && (
            <button
              type="button"
              onClick={() => setMode('staff')}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>Enable Staff Mode</span>
            </button>
          )}
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>Return to Home</span>
          </Link>
        </div>
      </div>
    );
  }

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  return (
    <div id="staff-dashboard-printable" className="space-y-5">
      {/* Top Hero Banner — Matches Retention / Outreach / Contacts Report Tabs */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-stone-900 via-stone-900 to-indigo-950 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h2 className="font-fredoka text-xl sm:text-2xl font-bold tracking-tight">
              Staff Dashboard
            </h2>

            {statusState === 'connected' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-mono text-[10px] font-bold uppercase tracking-wider">
                <Wifi className="w-3 h-3" />
                <span>API Connected</span>
              </span>
            ) : statusState === 'loading' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 font-mono text-[10px] font-bold uppercase tracking-wider">
                <span>Checking API...</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 font-mono text-[10px] font-bold uppercase tracking-wider">
                <WifiOff className="w-3 h-3" />
                <span>
                  {statusState === 'unconfigured'
                    ? 'API Unconfigured'
                    : statusState === 'offline'
                    ? 'Server Offline'
                    : 'API Error'}
                </span>
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-stone-300 max-w-2xl">
            Live analytics for <strong>Event Attendance</strong>, <strong>Space Check-Ins</strong>,{' '}
            <strong>Staff Activity Progress</strong>, <strong>Club Check-Ins</strong>, and the searchable{' '}
            <strong>Activity Ledger</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-stone-400 font-mono">
            <span>{activities.length.toLocaleString()} Activities Loaded</span>
            <span>•</span>
            <span>{events.length.toLocaleString()} Events in Range</span>
            {lastSyncedAt && (
              <>
                <span>•</span>
                <span>
                  Synced {lastSyncedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Hero Action Buttons */}
        <div className="dashboard-no-print flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setPresetModalMode('save')}
            title="Save current filter preset or export JSON"
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-sky-300" />
            <span>Save Preset</span>
          </button>

          <button
            type="button"
            onClick={() => setPresetModalMode('load')}
            title="Load saved preset or import JSON"
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>Load Preset</span>
          </button>

          <button
            type="button"
            onClick={handlePrintDashboard}
            title="Print or save PDF report"
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-stone-300" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Scheduled Email Digest & API Proxy Settings"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-stone-200 border border-white/15 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleRefreshAll}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Global Date Range Toolbar */}
      <div className="dashboard-no-print p-4 rounded-2xl bg-white border border-stone-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <CalendarRange className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-fredoka text-sm sm:text-base font-bold text-stone-900">
              Global Date Range
            </h3>
            <p className="text-[11px] text-stone-500">
              Applies simultaneously to all 4 charts and the Activity Ledger.
            </p>
          </div>
        </div>

        <DateRangeControls
          value={globalRange}
          onChange={setGlobalRange}
          onApply={handleApplyGlobalRange}
          onClear={handleClearGlobalRange}
          applyLabel="Apply All"
          compact={false}
          ariaPrefix="Global date range"
        />
      </div>

      {/* Quick KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Event Attendance</span>
            <Ticket className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
            {totalEventRegistrants.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            Registrants across {events.length} {events.length === 1 ? 'event' : 'events'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Space Check-Ins</span>
            <MapPin className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
            {checkinsComputed.totalCheckins.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            Avg {checkinsComputed.dailyAvg.toFixed(1)} check-ins/day
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Staff Activities</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
            {staffComputed.totalActivities.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            Across {staffComputed.staffCount} staff {staffComputed.staffCount === 1 ? 'member' : 'members'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Club Check-Ins</span>
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
            {clubComputed.totalClubCheckins.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            Across {clubComputed.clubCount} active {clubComputed.clubCount === 1 ? 'club' : 'clubs'}
          </div>
        </div>
      </div>

      {/* Chart 1: Event Attendance */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-sky-50/80 to-indigo-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-sky-200/70 text-sky-600 flex items-center justify-center shadow-2xs shrink-0">
              <Ticket className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                Event Attendance
              </h3>
              <button
                type="button"
                onClick={() => setHelpSection('events')}
                title="View report details & data source"
                className="dashboard-no-print p-1 rounded-full text-stone-400 hover:text-indigo-600 hover:bg-white/80 transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="dashboard-no-print">
            <DateRangeControls
              value={eventsRange}
              onChange={setEventsRange}
              onApply={(next) => loadEvents(next)}
              onClear={() => {
                setEventsRange(EMPTY_DATE_FILTER);
                loadEvents(EMPTY_DATE_FILTER);
              }}
              ariaPrefix="Event attendance"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <ChartCanvas
            config={eventsChartConfig}
            isLoading={eventsLoading}
            error={eventsError}
            emptyMessage="No events found for the selected date range."
          />
        </div>
      </section>

      {/* Chart 2: Check-Ins Over Time */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-rose-50/80 to-pink-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-rose-200/70 text-rose-600 flex items-center justify-center shadow-2xs shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                Check-Ins Over Time
              </h3>
              <button
                type="button"
                onClick={() => setHelpSection('checkins')}
                title="View report details & data source"
                className="dashboard-no-print p-1 rounded-full text-stone-400 hover:text-indigo-600 hover:bg-white/80 transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="dashboard-no-print">
            <DateRangeControls
              value={checkinsRange}
              onChange={setCheckinsRange}
              onApply={(next) => setAppliedCheckinsRange(next)}
              onClear={() => {
                setCheckinsRange(EMPTY_DATE_FILTER);
                setAppliedCheckinsRange(EMPTY_DATE_FILTER);
              }}
              ariaPrefix="Check-ins"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Check-Ins Breakdown by Day of Week
              </h4>
              <span className="dashboard-no-print text-[11px] text-stone-400">
                Click any card to cycle: Chart + Avg → Avg Only → Ignored
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {checkinsComputed.dowCards.map((card) => (
                <SeriesToggleCard
                  key={card.key}
                  label={card.label}
                  total={card.total}
                  avgLabel={`Avg: ${card.avg.toFixed(1)}/day`}
                  state={card.state}
                  onToggle={() => handleToggleDow(card.key)}
                />
              ))}
            </div>
          </div>

          <ChartCanvas
            config={checkinsComputed.config}
            isLoading={activitiesLoading}
            error={activitiesError}
            emptyMessage="No exact 'Check-In' activities found for the selected range."
          />
        </div>
      </section>

      {/* Chart 3: Activities by Staff Member */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-indigo-50/80 to-violet-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-indigo-200/70 text-indigo-600 flex items-center justify-center shadow-2xs shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                Activities by Staff Member
              </h3>
              <button
                type="button"
                onClick={() => setHelpSection('staff')}
                title="View report details & data source"
                className="dashboard-no-print p-1 rounded-full text-stone-400 hover:text-indigo-600 hover:bg-white/80 transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="dashboard-no-print">
            <DateRangeControls
              value={staffRange}
              onChange={setStaffRange}
              onApply={(next) => setAppliedStaffRange(next)}
              onClear={() => {
                setStaffRange(EMPTY_DATE_FILTER);
                setAppliedStaffRange(EMPTY_DATE_FILTER);
              }}
              ariaPrefix="Staff activities"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Staff Breakdown (Cumulative Running Total)
              </h4>
              <span className="dashboard-no-print text-[11px] text-stone-400">
                Dashed dark line = cumulative Overall Average across included staff
              </span>
            </div>

            {staffComputed.staffCards.length === 0 ? (
              <div className="py-4 text-center text-xs text-stone-400 italic">
                {activitiesLoading ? 'Loading staff breakdown...' : 'No staff activity data in this range.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {staffComputed.staffCards.map((card) => (
                  <SeriesToggleCard
                    key={card.name}
                    label={card.name}
                    total={card.total}
                    avgLabel={`Avg: ${card.avg.toFixed(1)}/day`}
                    state={card.state}
                    dotColor={card.color}
                    onToggle={() => handleToggleStaff(card.name)}
                  />
                ))}
              </div>
            )}
          </div>

          <ChartCanvas
            config={staffComputed.config}
            isLoading={activitiesLoading}
            error={activitiesError}
            emptyMessage="No staff activity timeline available for the selected range."
          />
        </div>
      </section>

      {/* Chart 4: Club Check-Ins by Club */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-emerald-50/80 to-teal-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-emerald-200/70 text-emerald-600 flex items-center justify-center shadow-2xs shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                Club Check-Ins by Club
              </h3>
              <button
                type="button"
                onClick={() => setHelpSection('clubCheckins')}
                title="View report details & data source"
                className="dashboard-no-print p-1 rounded-full text-stone-400 hover:text-indigo-600 hover:bg-white/80 transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="dashboard-no-print">
            <DateRangeControls
              value={clubRange}
              onChange={setClubRange}
              onApply={(next) => setAppliedClubRange(next)}
              onClear={() => {
                setClubRange(EMPTY_DATE_FILTER);
                setAppliedClubRange(EMPTY_DATE_FILTER);
              }}
              ariaPrefix="Club check-ins"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Clubs Breakdown (Weekly Trend)
              </h4>
              <span className="dashboard-no-print text-[11px] text-stone-400">
                Dashed lines show per-club &amp; overall weekly averages
              </span>
            </div>

            {clubComputed.clubCards.length === 0 ? (
              <div className="py-4 text-center text-xs text-stone-400 italic">
                {activitiesLoading ? 'Loading club breakdown...' : 'No club check-in data in this range.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {clubComputed.clubCards.map((card) => (
                  <SeriesToggleCard
                    key={card.name}
                    label={card.name}
                    total={card.total}
                    avgLabel={`Avg: ${card.avg.toFixed(1)}/wk`}
                    state={card.state}
                    dotColor={card.color}
                    onToggle={() => handleToggleClub(card.name)}
                  />
                ))}
              </div>
            )}
          </div>

          <ChartCanvas
            config={clubComputed.config}
            isLoading={activitiesLoading}
            error={activitiesError}
            emptyMessage="No club check-in activities found for the selected range."
          />
        </div>
      </section>

      {/* Section 5: Activity Ledger */}
      <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-stone-50/90 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-stone-200 text-indigo-600 flex items-center justify-center shadow-2xs shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                Activity Ledger
              </h3>
              <button
                type="button"
                onClick={() => setHelpSection('ledger')}
                title="View report details & data source"
                className="dashboard-no-print p-1 rounded-full text-stone-400 hover:text-indigo-600 hover:bg-white transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <span className="ml-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-[10px] font-bold">
                {filteredLedger.length.toLocaleString()} {filteredLedger.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>
          </div>

          <div className="dashboard-no-print">
            <DateRangeControls
              value={ledgerRange}
              onChange={setLedgerRange}
              onApply={(next) => {
                setAppliedLedgerRange(next);
                setCurrentPage(1);
              }}
              onClear={() => {
                setLedgerRange(EMPTY_DATE_FILTER);
                setAppliedLedgerRange(EMPTY_DATE_FILTER);
                setCurrentPage(1);
              }}
              ariaPrefix="Activity ledger"
            />
          </div>
        </div>

        {/* Ledger Search & Keyword Filter Toolbar */}
        <LedgerKeywordFilterBar
          searchValue={tableSearch}
          onSearchChange={(val) => {
            setTableSearch(val);
            setCurrentPage(1);
          }}
          keywordFilters={keywordFilters}
          keywordCounts={ledgerKeywordCounts}
          includeMatchMode={includeMatchMode}
          onIncludeMatchModeChange={handleIncludeMatchModeChange}
          onToggleKeyword={handleToggleKeyword}
          onAddKeyword={handleAddKeyword}
          onRemoveKeyword={handleRemoveKeyword}
          onClearAllKeywordStates={handleClearAllKeywordStates}
          onResetDefaultKeywordStates={handleResetDefaultKeywordStates}
          onExportCsv={handleExportCsv}
        />

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-stone-50/80 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="px-4 py-3 align-top">
                  <button
                    type="button"
                    onClick={() => handleSort('Activity Date')}
                    className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                  >
                    <span>Date</span>
                    {renderSortIcon('Activity Date')}
                  </button>
                </th>
                <th className="px-4 py-3 align-top">
                  <button
                    type="button"
                    onClick={() => handleSort('Activity Subject')}
                    className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                  >
                    <span>Subject</span>
                    {renderSortIcon('Activity Subject')}
                  </button>
                </th>
                <th className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSort('Activity Type')}
                      className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                    >
                      <span>Type</span>
                      {renderSortIcon('Activity Type')}
                    </button>
                    <select
                      value={filterType}
                      onChange={(e) => {
                        setFilterType(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Filter by Type"
                      className="dashboard-no-print px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-medium normal-case tracking-normal text-stone-700 max-w-[130px]"
                    >
                      <option value="">All Types</option>
                      {ledgerOptions.types.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </th>
                <th className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSort('Account ID')}
                      className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                    >
                      <span>Member</span>
                      {renderSortIcon('Account ID')}
                    </button>
                    <select
                      value={filterMemberId}
                      onChange={(e) => {
                        setFilterMemberId(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Filter by Member ID"
                      className="dashboard-no-print px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-medium normal-case tracking-normal text-stone-700 max-w-[130px]"
                    >
                      <option value="">All Members</option>
                      {ledgerOptions.members.map((m) => (
                        <option key={m} value={m}>
                          #{m}
                        </option>
                      ))}
                    </select>
                  </div>
                </th>
                <th className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSort('Created By')}
                      className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                    >
                      <span>Assigned To</span>
                      {renderSortIcon('Created By')}
                    </button>
                    <select
                      value={filterAssignedTo}
                      onChange={(e) => {
                        setFilterAssignedTo(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Filter by Assigned Staff"
                      className="dashboard-no-print px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-medium normal-case tracking-normal text-stone-700 max-w-[130px]"
                    >
                      <option value="">All Staff</option>
                      {ledgerOptions.staff.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </th>
                <th className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSort('Status')}
                      className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                    >
                      <span>Status</span>
                      {renderSortIcon('Status')}
                    </button>
                    <select
                      value={filterStatus}
                      onChange={(e) => {
                        setFilterStatus(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Filter by Status"
                      className="dashboard-no-print px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-medium normal-case tracking-normal text-stone-700"
                    >
                      <option value="">All Statuses</option>
                      <option value="Pending">Pending</option>
                      <option value="Completed">Completed</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Deferred">Deferred</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                </th>
                <th className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSort('Priority')}
                      className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                    >
                      <span>Priority</span>
                      {renderSortIcon('Priority')}
                    </button>
                    <select
                      value={filterPriority}
                      onChange={(e) => {
                        setFilterPriority(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Filter by Priority"
                      className="dashboard-no-print px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-medium normal-case tracking-normal text-stone-700"
                    >
                      <option value="">All Priorities</option>
                      <option value="High">High</option>
                      <option value="Normal">Normal</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </th>
                <th className="dashboard-no-print px-4 py-3 align-top text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs sm:text-sm">
              {activitiesLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-stone-400">
                    Loading activities ledger...
                  </td>
                </tr>
              ) : activitiesError ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-rose-600 font-medium">
                    Error: {activitiesError}
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-stone-400 italic">
                    No matching activities found.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((a, idx) => {
                  const statusLower = (a.Status || '').toLowerCase();
                  const isPending = statusLower === 'pending' || statusLower === 'in progress';
                  const parsedDate = a['Activity Date'] ? new Date(`${a['Activity Date']}T00:00:00`) : null;
                  const isOverdue = Boolean(
                    isPending && parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate < todayMidnight
                  );
                  const memberVal = a['Client Name']
                    ? `${a['Client Name']} (#${a['Client ID'] || a['Account ID'] || '—'})`
                    : `Member #${a['Client ID'] || a['Account ID'] || '—'}`;

                  return (
                    <tr
                      key={`${a['Activity ID'] || 'row'}-${idx}`}
                      className="hover:bg-stone-50/90 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-stone-700">
                        <div className="flex items-center gap-1.5">
                          <span className={isOverdue ? 'text-rose-700 font-bold' : ''}>
                            {formatDateToMMDDYY(a['Activity Date']) || '—'}
                          </span>
                          {isOverdue && (
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-sans font-bold">
                              Overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className="px-4 py-3 font-semibold text-stone-900 max-w-[260px] truncate"
                        title={a['Activity Subject'] || ''}
                      >
                        {a['Activity Subject'] || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs text-stone-600 whitespace-nowrap">
                        {a['Activity Type'] || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs text-stone-700 max-w-[200px] truncate" title={memberVal}>
                        {memberVal}
                      </td>
                      <td className="px-3 py-3 text-xs text-stone-600 max-w-[160px] truncate" title={a['Created By'] || ''}>
                        {a['Created By'] || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold ${getStatusBadgeClasses(
                            a.Status
                          )}`}
                        >
                          {a.Status || 'Pending'}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold ${getPriorityBadgeClasses(
                            a.Priority
                          )}`}
                        >
                          {a.Priority || 'Normal'}
                        </span>
                      </td>
                      <td className="dashboard-no-print px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedActivity(a)}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-indigo-50 hover:text-indigo-700 text-stone-700 font-semibold text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="dashboard-no-print px-4 sm:px-5 py-3 bg-stone-50/70 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
          <div className="flex items-center gap-3">
            <span className="font-medium">
              Showing {filteredLedger.length === 0 ? 0 : startIdx + 1}–{endIdx} of{' '}
              {filteredLedger.length.toLocaleString()} entries
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              aria-label="Rows per page"
              className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-xs font-medium text-stone-700 cursor-pointer"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 disabled:opacity-40 font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-bold">
              {safePage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 disabled:opacity-40 font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Modals */}
      <ActivityDetailModal activity={selectedActivity} onClose={() => setSelectedActivity(null)} />
      <SectionHelpModal section={helpSection} onClose={() => setHelpSection(null)} />
      <PresetModal
        mode={presetModalMode}
        onClose={() => setPresetModalMode(null)}
        getCurrentConfig={getCurrentPresetConfig}
        onApplyConfig={applyPresetConfig}
        onNotify={notify}
      />
      <DashboardSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={statusData?.config || null}
        onSaved={async () => {
          await loadStatus();
          if (eventsRange.after || eventsRange.before) {
            await loadEvents(eventsRange, true);
          }
        }}
        onNotify={notify}
      />

      {/* Native Toast Notifications */}
      {toasts.length > 0 && (
        <div className="dashboard-no-print fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2.5 rounded-xl border shadow-lg text-xs font-semibold flex items-center gap-2 ${
                t.type === 'success'
                  ? 'bg-emerald-950 text-emerald-100 border-emerald-700'
                  : t.type === 'error'
                  ? 'bg-rose-950 text-rose-100 border-rose-700'
                  : 'bg-stone-900 text-stone-100 border-stone-700'
              }`}
            >
              {t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : t.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
