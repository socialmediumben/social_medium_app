'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Sparkles,
  RefreshCw,
  UserPlus,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRightLeft,
  UserX,
  TrendingUp,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  Search,
  Mail,
  MessageSquare,
  Phone,
  Calendar,
  ArrowRight,
  X,
  BarChart3,
  Info,
  AlertCircle,
  Puzzle,
} from 'lucide-react';
import { useDevMode } from '@/context/DevModeContext';
import {
  FailedTransactionCategory,
  FunnelStage,
  MembershipChangeType,
  StaffHighlightsData,
} from '@/lib/types';
import { fetchStaffHighlights } from '@/lib/neon';
import {
  getGoogleVoiceAccountIndex,
  getGoogleVoiceCallUrl,
  getGoogleVoiceHelperVersion,
  getGoogleVoiceTextUrl,
} from '@/lib/google-voice';
import { MemberStatsCard } from '@/components/MemberStatsCard';
import { GoogleVoiceHelperModal } from './GoogleVoiceHelperModal';

type TimeframePreset = '7d' | '30d' | '90d' | 'this_year' | 'all' | 'custom';
type MembershipFilter = 'all' | 'new' | 'upgrade_to_full' | 'downgrade_to_club' | 'tier_change' | 'canceled';
type FailedCategoryFilter = 'all' | 'membership' | 'store' | 'other';

function formatCurrency(amount: number): string {
  const safe = Number(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

function getLocalISODate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function funnelStagePillClasses(stage: string): string {
  switch (stage) {
    case 'Leader':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'Active':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Participant':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'Special Interests':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Lead':
      return 'bg-cyan-100 text-cyan-800 border-cyan-200';
    case 'Nope':
      return 'bg-stone-200 text-stone-700 border-stone-300';
    default:
      return 'bg-stone-100 text-stone-500 border-stone-200';
  }
}

function membershipChangeBadgeStyle(type: MembershipChangeType): {
  classes: string;
  icon: React.ReactNode;
} {
  switch (type) {
    case 'new_member':
      return {
        classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        icon: <UserPlus className="w-3.5 h-3.5 text-emerald-600" />,
      };
    case 'rejoined':
      return {
        classes: 'bg-teal-50 text-teal-800 border-teal-200',
        icon: <UserPlus className="w-3.5 h-3.5 text-teal-600" />,
      };
    case 'upgrade_to_full':
      return {
        classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        icon: <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600" />,
      };
    case 'downgrade_to_club':
      return {
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: <ArrowDownRight className="w-3.5 h-3.5 text-amber-600" />,
      };
    case 'tier_change':
      return {
        classes: 'bg-sky-50 text-sky-800 border-sky-200',
        icon: <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600" />,
      };
    case 'canceled':
    default:
      return {
        classes: 'bg-rose-50 text-rose-800 border-rose-200',
        icon: <UserX className="w-3.5 h-3.5 text-rose-600" />,
      };
  }
}

function failedCategoryBadge(category: FailedTransactionCategory): { label: string; classes: string } {
  switch (category) {
    case 'membership':
      return { label: 'Membership', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    case 'store':
      return { label: 'Store', classes: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'event':
      return { label: 'Event', classes: 'bg-violet-50 text-violet-700 border-violet-200' };
    case 'donation':
      return { label: 'Donation', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    default:
      return { label: 'Other', classes: 'bg-stone-100 text-stone-600 border-stone-200' };
  }
}

export function StaffHighlightsTab() {
  const { isStaffMode } = useDevMode();

  const [data, setData] = useState<StaffHighlightsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Global Timeframe & Search
  const [timeframe, setTimeframe] = useState<TimeframePreset>('30d');
  const [customFrom, setCustomFrom] = useState<string>(() => getLocalISODate(-30));
  const [customTo, setCustomTo] = useState<string>(() => getLocalISODate(0));
  const [searchQuery, setSearchQuery] = useState('');

  // Per-section sub-filters
  const [membershipFilter, setMembershipFilter] = useState<MembershipFilter>('all');
  const [funnelTargetFilter, setFunnelTargetFilter] = useState<'all' | FunnelStage>('all');
  const [failedCatFilter, setFailedCatFilter] = useState<FailedCategoryFilter>('all');
  const [unresolvedOnly, setUnresolvedOnly] = useState<boolean>(false);

  // Member SM Stats inspection modal
  const [inspectMember, setInspectMember] = useState<{
    accountId: string;
    name: string;
    membershipStatus?: string;
  } | null>(null);

  // Google Voice Helper Extension state
  const [gvHelperVersion, setGvHelperVersion] = useState<string | null>(() => getGoogleVoiceHelperVersion());
  const [gvAccountIndex, setGvAccountIndex] = useState<string>(() => getGoogleVoiceAccountIndex());
  const [isGvHelperModalOpen, setIsGvHelperModalOpen] = useState(false);

  useEffect(() => {
    const onReady = () => setGvHelperVersion(getGoogleVoiceHelperVersion());
    const onSettings = () => setGvAccountIndex(getGoogleVoiceAccountIndex());
    window.addEventListener('sm_gv_helper_ready', onReady);
    window.addEventListener('sm_gv_settings_updated', onSettings);
    return () => {
      window.removeEventListener('sm_gv_helper_ready', onReady);
      window.removeEventListener('sm_gv_settings_updated', onSettings);
    };
  }, []);

  const isLoading = !data && !error;

  const loadHighlights = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setIsRefreshing(true);
    setError(null);
    const res = await fetchStaffHighlights(forceRefresh);
    if (res.success && res.data) {
      setData(res.data);
    } else {
      setError(res.error || 'Failed to load Staff Highlights.');
    }
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    if (!isStaffMode) return;
    let active = true;
    fetchStaffHighlights(false).then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setData(res.data);
        setError(null);
      } else {
        setError(res.error || 'Failed to load Staff Highlights.');
      }
    });
    return () => {
      active = false;
    };
  }, [isStaffMode]);

  // Effective date range
  const dateBounds = useMemo(() => {
    const today = data?.todayISO || getLocalISODate(0);
    if (timeframe === 'all') return { from: '', to: '' };
    if (timeframe === 'custom') return { from: customFrom, to: customTo };
    if (timeframe === 'this_year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
    const days = timeframe === '7d' ? 7 : timeframe === '90d' ? 90 : 30;
    return { from: getLocalISODate(-days), to: today };
  }, [timeframe, customFrom, customTo, data?.todayISO]);

  const inRange = useCallback(
    (isoDate: string) => {
      if (!isoDate) return timeframe === 'all';
      if (dateBounds.from && isoDate < dateBounds.from) return false;
      if (dateBounds.to && isoDate > dateBounds.to) return false;
      return true;
    },
    [dateBounds, timeframe]
  );

  const searchLower = searchQuery.trim().toLowerCase();

  // Filtered Membership Changes (within date range + search)
  const rangedMembershipChanges = useMemo(() => {
    const list = data?.membershipChanges || [];
    return list.filter((m) => {
      if (!inRange(m.date)) return false;
      if (!searchLower) return true;
      return (
        m.memberName.toLowerCase().includes(searchLower) ||
        m.accountId.toLowerCase().includes(searchLower) ||
        (m.fromLevel || '').toLowerCase().includes(searchLower) ||
        (m.toLevel || '').toLowerCase().includes(searchLower) ||
        m.changeLabel.toLowerCase().includes(searchLower) ||
        m.detail.toLowerCase().includes(searchLower)
      );
    });
  }, [data?.membershipChanges, inRange, searchLower]);

  const visibleMembershipChanges = useMemo(() => {
    if (membershipFilter === 'all') return rangedMembershipChanges;
    if (membershipFilter === 'new') {
      return rangedMembershipChanges.filter(
        (m) => m.changeType === 'new_member' || m.changeType === 'rejoined'
      );
    }
    return rangedMembershipChanges.filter((m) => m.changeType === membershipFilter);
  }, [rangedMembershipChanges, membershipFilter]);

  const membershipCounts = useMemo(() => {
    let newOrRejoined = 0;
    let upgraded = 0;
    let downgraded = 0;
    let otherTier = 0;
    let canceled = 0;
    for (const m of rangedMembershipChanges) {
      if (m.changeType === 'new_member' || m.changeType === 'rejoined') newOrRejoined++;
      else if (m.changeType === 'upgrade_to_full') upgraded++;
      else if (m.changeType === 'downgrade_to_club') downgraded++;
      else if (m.changeType === 'tier_change') otherTier++;
      else if (m.changeType === 'canceled') canceled++;
    }
    return { newOrRejoined, upgraded, downgraded, otherTier, canceled };
  }, [rangedMembershipChanges]);

  // Filtered Funnel Stage Changes
  const rangedFunnelChanges = useMemo(() => {
    const list = data?.funnelStageChanges || [];
    return list.filter((f) => {
      if (!inRange(f.date)) return false;
      if (!searchLower) return true;
      return (
        f.memberName.toLowerCase().includes(searchLower) ||
        f.accountId.toLowerCase().includes(searchLower) ||
        f.fromLabel.toLowerCase().includes(searchLower) ||
        f.toLabel.toLowerCase().includes(searchLower) ||
        f.changedBy.toLowerCase().includes(searchLower)
      );
    });
  }, [data?.funnelStageChanges, inRange, searchLower]);

  const visibleFunnelChanges = useMemo(() => {
    if (funnelTargetFilter === 'all') return rangedFunnelChanges;
    return rangedFunnelChanges.filter((f) => f.toStage === funnelTargetFilter);
  }, [rangedFunnelChanges, funnelTargetFilter]);

  // Filtered Failed Transactions
  const rangedFailedTx = useMemo(() => {
    const list = data?.failedTransactions || [];
    return list.filter((t) => {
      if (!inRange(t.date)) return false;
      if (!searchLower) return true;
      return (
        t.memberName.toLowerCase().includes(searchLower) ||
        t.accountId.toLowerCase().includes(searchLower) ||
        t.itemDescription.toLowerCase().includes(searchLower) ||
        (t.membershipLevel || '').toLowerCase().includes(searchLower) ||
        t.originDetail.toLowerCase().includes(searchLower)
      );
    });
  }, [data?.failedTransactions, inRange, searchLower]);

  const visibleFailedTx = useMemo(() => {
    return rangedFailedTx.filter((t) => {
      if (unresolvedOnly && t.resolved) return false;
      if (failedCatFilter === 'membership') return t.category === 'membership';
      if (failedCatFilter === 'store') return t.category === 'store';
      if (failedCatFilter === 'other') return t.category !== 'membership' && t.category !== 'store';
      return true;
    });
  }, [rangedFailedTx, failedCatFilter, unresolvedOnly]);

  const unresolvedFailedStats = useMemo(() => {
    const unresolved = rangedFailedTx.filter((t) => !t.resolved);
    const totalAmount = unresolved.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    return { count: unresolved.length, totalAmount };
  }, [rangedFailedTx]);

  if (!isStaffMode) return null;

  const breakdown = data?.funnelBreakdown;

  return (
    <div className="space-y-5">
      {/* Top Hero Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-stone-900 via-stone-900 to-sky-950 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <h2 className="font-fredoka text-xl sm:text-2xl font-bold tracking-tight">
              Staff Highlights
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-200 font-mono text-[10px] font-bold uppercase tracking-wider">
              Operations Pulse
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-300 max-w-2xl">
            At-a-glance feed of <strong>Membership Changes</strong> (new members, Club ↔ Full upgrades/downgrades, cancellations),{' '}
            <strong>Funnel Stage Transitions</strong> (including <strong>Lead</strong>), and <strong>Failed Transactions</strong>.
          </p>
          {data && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-stone-400 font-mono">
              <span>{rangedMembershipChanges.length} Membership Events</span>
              <span>•</span>
              <span>{rangedFunnelChanges.length} Funnel Changes</span>
              <span>•</span>
              <span>{rangedFailedTx.length} Failed Transactions</span>
              {data.generatedAt && (
                <>
                  <span>•</span>
                  <span>
                    Synced {new Date(data.generatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{' '}
                    {data.cached ? '(5m cache)' : '(live)'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setIsGvHelperModalOpen(true)}
            className={`px-3 py-2 rounded-xl border font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              gvHelperVersion
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-200'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-stone-200'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span>{gvHelperVersion ? 'GV Helper Active' : 'GV Helper'}</span>
          </button>

          <button
            type="button"
            disabled={isRefreshing || isLoading}
            onClick={() => loadHighlights(true)}
            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Live Data</span>
          </button>
        </div>
      </div>

      {/* Timeframe & Search Controls Bar */}
      <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: '7d', label: 'Last 7 Days' },
                { key: '30d', label: 'Last 30 Days' },
                { key: '90d', label: 'Last 90 Days' },
                { key: 'this_year', label: 'This Year' },
                { key: 'all', label: 'All Time' },
                { key: 'custom', label: 'Custom Range' },
              ] as Array<{ key: TimeframePreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTimeframe(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  timeframe === opt.key
                    ? 'bg-stone-900 text-white shadow-2xs'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member, tier, or item..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-sky-400 focus:outline-none text-xs sm:text-sm text-stone-800"
            />
          </div>
        </div>

        {timeframe === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
            <Calendar className="w-4 h-4 text-stone-400" />
            <span className="text-xs font-semibold text-stone-500">From</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-700"
            />
            <span className="text-xs font-semibold text-stone-500">To</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-700"
            />
          </div>
        )}
      </div>

      {/* Loading / Error States */}
      {isLoading ? (
        <div className="p-12 rounded-2xl bg-white border border-stone-200 shadow-xs flex flex-col items-center justify-center gap-3 text-stone-500">
          <div className="w-7 h-7 rounded-full border-2 border-sky-200 border-t-sky-600 animate-spin" />
          <p className="text-sm font-medium">Loading live Membership, Funnel Stage, and Transaction highlights...</p>
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-fredoka font-bold text-base">Unable to Load Staff Highlights</h3>
              <p className="text-xs sm:text-sm text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadHighlights(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                <span>New &amp; Upgraded</span>
                <UserPlus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
                {(membershipCounts.newOrRejoined + membershipCounts.upgraded).toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {membershipCounts.newOrRejoined} new/rejoined · {membershipCounts.upgraded} Club → Full
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                <span>Downgrades &amp; Canceled</span>
                <UserX className="w-4 h-4 text-rose-600" />
              </div>
              <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
                {(membershipCounts.downgraded + membershipCounts.canceled).toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {membershipCounts.downgraded} Full → Club · {membershipCounts.canceled} canceled/ended
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                <span>Funnel Stage Changes</span>
                <TrendingUp className="w-4 h-4 text-cyan-600" />
              </div>
              <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
                {rangedFunnelChanges.length.toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {breakdown ? `${breakdown.Lead} Leads · ${breakdown.Active} Active · ${breakdown.Leader} Leaders` : 'Tracked live'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                <span>Failed Transactions</span>
                <CreditCard className="w-4 h-4 text-rose-600" />
              </div>
              <div className="font-fredoka text-2xl font-bold text-stone-900 mt-1">
                {rangedFailedTx.length.toLocaleString()}
              </div>
              <div className="text-[11px] text-rose-600 font-semibold mt-0.5">
                {unresolvedFailedStats.count} unresolved ({formatCurrency(unresolvedFailedStats.totalAmount)})
              </div>
            </div>
          </div>

          {/* ─── Section 1: Changes in Membership ────────────────────────────── */}
          <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-emerald-50/80 to-sky-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-emerald-200/70 text-emerald-600 flex items-center justify-center shadow-2xs shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                      Changes in Membership
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800 font-mono text-[10px] font-bold">
                      {visibleMembershipChanges.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    New members, Club ↔ Full upgrades &amp; downgrades, tier switches, and canceled/lapsed memberships.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'all', label: `All (${rangedMembershipChanges.length})` },
                    { key: 'new', label: `New (${membershipCounts.newOrRejoined})` },
                    { key: 'upgrade_to_full', label: `Club → Full (${membershipCounts.upgraded})` },
                    { key: 'downgrade_to_club', label: `Full → Club (${membershipCounts.downgraded})` },
                    { key: 'tier_change', label: `Other Switch (${membershipCounts.otherTier})` },
                    { key: 'canceled', label: `Canceled / Ended (${membershipCounts.canceled})` },
                  ] as Array<{ key: MembershipFilter; label: string }>
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setMembershipFilter(pill.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      membershipFilter === pill.key
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white hover:bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {visibleMembershipChanges.length === 0 ? (
              <div className="p-8 text-center text-xs sm:text-sm text-stone-400 italic">
                No membership changes match the selected timeframe and filter.
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {visibleMembershipChanges.map((item) => {
                  const style = membershipChangeBadgeStyle(item.changeType);
                  const gvText = getGoogleVoiceTextUrl(item.phone, {
                    name: item.memberName,
                    accountIndex: gvAccountIndex,
                  });
                  const gvCall = getGoogleVoiceCallUrl(item.phone, gvAccountIndex);

                  return (
                    <li
                      key={item.id}
                      className="px-4 sm:px-5 py-3.5 hover:bg-stone-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold shrink-0 ${style.classes}`}
                        >
                          {style.icon}
                          <span>{item.changeLabel}</span>
                        </span>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectMember({
                                  accountId: item.accountId,
                                  name: item.memberName,
                                  membershipStatus: item.currentStatus,
                                })
                              }
                              className="text-sm font-bold text-stone-900 hover:text-[#344ea2] transition-colors cursor-pointer text-left"
                            >
                              {item.memberName}
                            </button>
                            <span className="text-[11px] font-mono text-stone-400">#{item.accountId}</span>
                            {item.currentStatus && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  item.currentStatus.toLowerCase() === 'active'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-stone-100 text-stone-500 border-stone-200'
                                }`}
                              >
                                Currently {item.currentStatus}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-700">
                            {item.fromLevel && item.toLevel ? (
                              <>
                                <span className="px-2 py-0.5 rounded-md bg-stone-100 font-semibold text-stone-700">
                                  {item.fromLevel}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 font-semibold text-indigo-800">
                                  {item.toLevel}
                                </span>
                              </>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-stone-100 font-semibold text-stone-800">
                                {item.toLevel || item.fromLevel || 'Membership'}
                              </span>
                            )}
                            <span className="text-stone-400">•</span>
                            <span className="text-stone-500">{item.detail}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 md:justify-end shrink-0">
                        {item.amount > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-stone-100 font-mono text-xs font-bold text-stone-700">
                            {formatCurrency(item.amount)}
                          </span>
                        )}
                        <span className="font-mono text-xs font-semibold text-stone-500">
                          {item.dateFormatted || item.date}
                        </span>
                        {gvText && (
                          <a
                            href={gvText}
                            target="_blank"
                            rel="noreferrer"
                            title={`Text ${item.memberName} on Google Voice`}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {gvCall && (
                          <a
                            href={gvCall}
                            target="_blank"
                            rel="noreferrer"
                            title={`Call ${item.memberName} on Google Voice`}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-sky-50 text-stone-600 hover:text-sky-700 transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {item.email && (
                          <a
                            href={`mailto:${item.email}`}
                            title={`Email ${item.memberName}`}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-indigo-50 text-stone-600 hover:text-indigo-700 transition-colors"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* ─── Section 2: Changes in Funnel Stage ──────────────────────────── */}
          <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-cyan-50/80 to-indigo-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-cyan-200/70 text-cyan-600 flex items-center justify-center shadow-2xs shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                      Changes in Funnel Stage
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-cyan-200 text-cyan-800 font-mono text-[10px] font-bold">
                      {visibleFunnelChanges.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Tracks participant progression across Lead, Special Interests, Participant, Active, Leader, and Nope.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'all', label: 'All Targets' },
                    { key: 'Lead', label: '→ Lead' },
                    { key: 'Special Interests', label: '→ Special Interests' },
                    { key: 'Participant', label: '→ Participant' },
                    { key: 'Active', label: '→ Active' },
                    { key: 'Leader', label: '→ Leader' },
                    { key: 'Nope', label: '→ Nope' },
                  ] as Array<{ key: 'all' | FunnelStage; label: string }>
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setFunnelTargetFilter(pill.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      funnelTargetFilter === pill.key
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white hover:bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Current Funnel Breakdown Strip */}
            {breakdown && (
              <div className="px-4 sm:px-5 py-3 bg-stone-50/70 border-b border-stone-100 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mr-1">
                  Current Funnel:
                </span>
                {(
                  ['Lead', 'Special Interests', 'Participant', 'Active', 'Leader', 'Nope', 'Untagged'] as const
                ).map((stage) => (
                  <span
                    key={stage}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${funnelStagePillClasses(
                      stage
                    )}`}
                  >
                    <span>{stage}</span>
                    <span className="font-mono">{breakdown[stage].toLocaleString()}</span>
                  </span>
                ))}
              </div>
            )}

            {visibleFunnelChanges.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs sm:text-sm text-stone-500 italic">
                  No Funnel Stage changes recorded for this timeframe yet.
                </p>
                <div className="inline-flex items-start gap-2 max-w-xl mx-auto px-3.5 py-2.5 rounded-xl bg-sky-50/80 border border-sky-200/80 text-left text-[11px] text-sky-900">
                  <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <span>
                    Neon One does not keep a historical audit API for custom field edits. Starting now, every Funnel Stage
                    change made in the Social Medium App (single edit, bulk edit, or new participant intake) — as well as
                    changes detected during Neon One CRM sync — is permanently logged and displayed here.
                  </span>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {visibleFunnelChanges.map((item) => (
                  <li
                    key={item.id}
                    className="px-4 sm:px-5 py-3.5 hover:bg-stone-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            item.accountId &&
                            setInspectMember({
                              accountId: item.accountId,
                              name: item.memberName || `Member #${item.accountId}`,
                            })
                          }
                          className="text-sm font-bold text-stone-900 hover:text-[#344ea2] transition-colors cursor-pointer"
                        >
                          {item.memberName || `Member #${item.accountId}`}
                        </button>
                        {item.accountId && (
                          <span className="text-[11px] font-mono text-stone-400">#{item.accountId}</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${funnelStagePillClasses(
                            item.fromStage
                          )}`}
                        >
                          {item.fromLabel}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${funnelStagePillClasses(
                            item.toStage
                          )}`}
                        >
                          {item.toLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 shrink-0">
                      <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600 font-semibold text-[11px]">
                        {item.changedBy}
                      </span>
                      <span className="text-[11px] text-stone-400">{item.source}</span>
                      <span className="font-mono text-xs font-semibold text-stone-600">
                        {item.dateFormatted || item.date}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ─── Section 3: Failed Transactions ──────────────────────────────── */}
          <section className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-gradient-to-r from-rose-50/80 to-amber-50/40 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-rose-200/70 text-rose-600 flex items-center justify-center shadow-2xs shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                      Failed Transactions
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-rose-200 text-rose-700 font-mono text-[10px] font-bold">
                      {visibleFailedTx.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Declined or failed Neon One payments (auto-renewals, store orders, events, donations) with follow-up status.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setUnresolvedOnly((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    unresolvedOnly
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {unresolvedOnly ? 'Showing Unresolved Only' : 'Unresolved Only'}
                </button>

                {(
                  [
                    { key: 'all', label: 'All Types' },
                    { key: 'membership', label: 'Memberships' },
                    { key: 'store', label: 'Store' },
                    { key: 'other', label: 'Events & Donations' },
                  ] as Array<{ key: FailedCategoryFilter; label: string }>
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setFailedCatFilter(pill.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      failedCatFilter === pill.key
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white hover:bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {visibleFailedTx.length === 0 ? (
              <div className="p-8 text-center text-xs sm:text-sm text-stone-400 italic">
                No failed transactions match the selected timeframe and filters.
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {visibleFailedTx.map((tx) => {
                  const catBadge = failedCategoryBadge(tx.category);
                  const gvText = getGoogleVoiceTextUrl(tx.phone, {
                    name: tx.memberName,
                    accountIndex: gvAccountIndex,
                  });
                  const gvCall = getGoogleVoiceCallUrl(tx.phone, gvAccountIndex);

                  return (
                    <li
                      key={tx.id}
                      className="px-4 sm:px-5 py-3.5 hover:bg-stone-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold shrink-0 ${
                            tx.resolved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {tx.resolved ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Resolved {tx.resolvedDateFormatted}</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                              <span>Unresolved</span>
                            </>
                          )}
                        </span>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                tx.accountId &&
                                setInspectMember({
                                  accountId: tx.accountId,
                                  name: tx.memberName,
                                  membershipStatus: tx.accountMembershipStatus,
                                })
                              }
                              className="text-sm font-bold text-stone-900 hover:text-[#344ea2] transition-colors cursor-pointer text-left"
                            >
                              {tx.memberName}
                            </button>
                            {tx.accountId && (
                              <span className="text-[11px] font-mono text-stone-400">#{tx.accountId}</span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${catBadge.classes}`}
                            >
                              {catBadge.label}
                            </span>
                          </div>

                          <div className="text-xs font-medium text-stone-700">
                            {tx.membershipLevel ? `${tx.membershipLevel} — ` : ''}
                            {tx.itemDescription}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                            {tx.originDetail && <span>{tx.originDetail}</span>}
                            {tx.cardType && (
                              <>
                                <span>•</span>
                                <span>
                                  {tx.cardType}
                                  {tx.cardLast4 ? ` ••${tx.cardLast4}` : ''}
                                  {tx.cardExpiration ? ` (Exp ${tx.cardExpiration})` : ''}
                                </span>
                              </>
                            )}
                            {tx.paymentNote && (
                              <>
                                <span>•</span>
                                <span className="text-rose-700 font-medium">{tx.paymentNote}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 md:justify-end shrink-0">
                        <span className="px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 font-mono text-xs sm:text-sm font-extrabold text-rose-800">
                          {formatCurrency(tx.amount)}
                        </span>
                        <span className="font-mono text-xs font-semibold text-stone-500">
                          {tx.dateFormatted || tx.date}
                        </span>
                        {gvText && (
                          <a
                            href={gvText}
                            target="_blank"
                            rel="noreferrer"
                            title={`Text ${tx.memberName} on Google Voice`}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {gvCall && (
                          <a
                            href={gvCall}
                            target="_blank"
                            rel="noreferrer"
                            title={`Call ${tx.memberName} on Google Voice`}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-sky-50 text-stone-600 hover:text-sky-700 transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {tx.email && (
                          <a
                            href={`mailto:${tx.email}`}
                            title={`Email ${tx.memberName}`}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-indigo-50 text-stone-600 hover:text-indigo-700 transition-colors"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {/* Member SM Stats Inspection Modal */}
      {inspectMember && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectMember(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-stone-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 px-5 py-3.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900 truncate">
                    {inspectMember.name}
                  </h3>
                  <p className="text-[11px] font-mono text-stone-500">
                    Neon Account #{inspectMember.accountId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectMember(null)}
                aria-label="Close member stats modal"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5">
              <MemberStatsCard
                accountId={inspectMember.accountId}
                variant="staff"
                knownMembershipStatus={inspectMember.membershipStatus}
              />
            </div>
          </div>
        </div>
      )}

      <GoogleVoiceHelperModal
        isOpen={isGvHelperModalOpen}
        onClose={() => setIsGvHelperModalOpen(false)}
      />
    </div>
  );
}
