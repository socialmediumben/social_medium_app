'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart3,
  Lock,
  RefreshCw,
  Heart,
  CalendarCheck,
  MapPin,
  Users,
  Clock,
  Award,
  Wrench,
  Sparkles,
  Calendar,
  AlertCircle,
  Flame,
  TrendingUp,
  Trophy,
  Star,
} from 'lucide-react';
import {
  MemberStatsBreakdown,
  MemberStatsRankings,
  StatRankingBadge,
  StatsTimeframe,
} from '@/lib/types';
import { fetchMemberStatsBreakdown, fetchMemberStatsRankings } from '@/lib/member-stats';

// Single Source of Truth for tool certification deduplication
import SMCertifications from '../../public/shared/sm-certifications.js';

export interface MemberStatsCardProps {
  accountId: string;
  variant: 'profile' | 'staff';
  knownCertifications?: string[];
  knownVolunteerHours?: number;
  knownMembershipStatus?: string;
}

function formatCurrency(amount: number): string {
  const safe = Number(amount) || 0;
  const hasCents = Math.abs(safe - Math.round(safe)) > 0.004;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

function formatRelativeDays(days: number | null): string {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days}d ago`;
  if (days < 60) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

const CLUB_BAR_COLORS = [
  'from-[#344ea2] to-[#3bc0cd]',
  'from-[#f16622] to-amber-500',
  'from-violet-600 to-fuchsia-500',
  'from-emerald-600 to-teal-400',
  'from-sky-600 to-cyan-400',
  'from-rose-600 to-orange-400',
];

function RankBadgePill({
  badge,
  compact = false,
}: {
  badge: StatRankingBadge | null | undefined;
  compact?: boolean;
}) {
  if (!badge) return null;

  const styles =
    badge.tier === 'top1'
      ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 border-amber-500 shadow-2xs'
      : badge.tier === 'top3'
      ? 'bg-amber-100 text-amber-950 border-amber-300'
      : badge.tier === 'top10'
      ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
      : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  const tooltip = `Ranked #${badge.rank} of ${badge.totalParticipants} (Top ${badge.percentile}%)`;

  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-0.5 rounded-full border font-extrabold whitespace-nowrap shrink-0 ${
        compact ? 'px-1.5 py-0.2 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      } ${styles}`}
    >
      {(badge.tier === 'top1' || badge.tier === 'top3') && (
        <Trophy className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      )}
      {badge.tier === 'top10' && (
        <Star className={compact ? 'w-2.5 h-2.5 fill-indigo-500 text-indigo-600' : 'w-3 h-3 fill-indigo-500 text-indigo-600'} />
      )}
      <span>{badge.label}</span>
    </span>
  );
}

export function MemberStatsCard({
  accountId,
  variant,
  knownCertifications,
  knownVolunteerHours,
  knownMembershipStatus,
}: MemberStatsCardProps) {
  const [timeframe, setTimeframe] = useState<StatsTimeframe>('thisYear');
  const [stats, setStats] = useState<MemberStatsBreakdown | null>(null);
  const [rankingsState, setRankingsState] = useState<{
    accountId: string;
    data: MemberStatsRankings;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<{ accountId: string; message: string } | null>(null);

  const error = errorState && errorState.accountId === accountId ? errorState.message : null;
  const activeStats = stats && stats.accountId === accountId ? stats : null;
  const activeRankings =
    (rankingsState && rankingsState.accountId === accountId ? rankingsState.data : null) ||
    activeStats?.rankings ||
    null;
  const isLoading = Boolean(accountId) && !activeStats && !error;

  const loadStats = useCallback(
    async (forceRefresh = false) => {
      if (!accountId) return;
      if (forceRefresh) {
        setIsRefreshing(true);
      }
      setErrorState(null);

      try {
        const result = await fetchMemberStatsBreakdown(accountId, {
          forceRefresh,
          knownCertifications,
          knownVolunteerHours,
          knownMembershipStatus,
        });
        setStats(result);
        fetchMemberStatsRankings(accountId, result, forceRefresh)
          .then((rankData) => {
            if (rankData) {
              setRankingsState({ accountId, data: rankData });
            }
          })
          .catch(() => {});
      } catch (err: unknown) {
        setErrorState({
          accountId,
          message: err instanceof Error ? err.message : 'Unable to load member statistics.',
        });
      } finally {
        setIsRefreshing(false);
      }
    },
    [accountId, knownCertifications, knownVolunteerHours, knownMembershipStatus]
  );

  useEffect(() => {
    if (!accountId) return;
    let active = true;

    fetchMemberStatsBreakdown(accountId, {
      forceRefresh: false,
      knownCertifications,
      knownVolunteerHours,
      knownMembershipStatus,
    })
      .then((res) => {
        if (!active) return;
        setStats(res);
        setErrorState(null);
        fetchMemberStatsRankings(accountId, res, false)
          .then((rankData) => {
            if (active && rankData) {
              setRankingsState({ accountId, data: rankData });
            }
          })
          .catch(() => {});
      })
      .catch((err: unknown) => {
        if (active) {
          setErrorState({
            accountId,
            message: err instanceof Error ? err.message : 'Unable to load member statistics.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [accountId, knownCertifications, knownVolunteerHours, knownMembershipStatus]);

  const dedupedCerts = useMemo(() => {
    const rawCerts = activeStats?.certifications || knownCertifications || [];
    try {
      return SMCertifications.dedupeAndGroup(rawCerts) as Array<{
        toolId: string;
        name: string;
        color: string;
        level: string;
        isAdvanced: boolean;
      }>;
    } catch {
      return rawCerts.map((name, idx) => ({
        toolId: `cert-${idx}`,
        name,
        color: '#344ea2',
        level: 'Certified',
        isAdvanced: name.toLowerCase().includes('advanced'),
      }));
    }
  }, [activeStats?.certifications, knownCertifications]);

  const isStaff = variant === 'staff';
  const period = activeStats ? (timeframe === 'thisYear' ? activeStats.thisYear : activeStats.allTime) : null;
  const periodRankings = activeRankings
    ? timeframe === 'thisYear'
      ? activeRankings.thisYear
      : activeRankings.allTime
    : null;
  const maxClubCount =
    period && period.clubBreakdown.length > 0 ? period.clubBreakdown[0].count : 1;
  const showVolunteerStat = Boolean(activeStats && activeStats.volunteerHours > 0);

  const displayedVolunteerHours = useMemo(() => {
    if (!activeStats || activeStats.volunteerHours <= 0) return null;
    if (
      timeframe === 'thisYear' &&
      activeStats.volunteerHoursThisYear !== null &&
      activeStats.volunteerHoursThisYear > 0
    ) {
      return {
        value: `${activeStats.volunteerHoursThisYear}h`,
        sub: `Logged in ${activeStats.year} (${activeStats.volunteerHours}h all-time)`,
      };
    }
    return {
      value: `${activeStats.volunteerHours}h`,
      sub: timeframe === 'thisYear' ? 'All-time logged' : 'Total service logged',
    };
  }, [activeStats, timeframe]);

  const containerClasses = isStaff
    ? 'p-3.5 rounded-xl bg-white border border-indigo-200/80 shadow-2xs space-y-3'
    : 'p-5 sm:p-7 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-5';

  return (
    <section className={containerClasses} aria-label="SM Stats">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <div
            className={`rounded-xl flex items-center justify-center shrink-0 ${
              isStaff
                ? 'w-8 h-8 bg-indigo-50 text-indigo-700 border border-indigo-200'
                : 'w-11 h-11 bg-gradient-to-br from-[#344ea2] to-[#3bc0cd] text-white shadow-xs'
            }`}
          >
            <BarChart3 className={isStaff ? 'w-4 h-4' : 'w-5 h-5'} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`font-fredoka font-bold text-stone-900 ${
                  isStaff ? 'text-sm' : 'text-lg sm:text-xl'
                }`}
              >
                {isStaff ? 'SM Stats Breakdown' : 'SM Stats'}
              </h3>
              {!isStaff && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-stone-600 text-[10px] font-bold">
                  <Lock className="w-2.5 h-2.5 text-stone-500" />
                  <span>Private · Only visible to you &amp; staff</span>
                </span>
              )}
            </div>
            {!isStaff && (
              <p className="text-xs text-stone-500 mt-0.5">
                Your personal snapshot of visits, clubs, events, giving, and membership tenure.
              </p>
            )}
          </div>
        </div>

        {/* Timeframe Toggle + Refresh */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 border border-stone-200"
            role="tablist"
            aria-label="Stats timeframe"
          >
            <button
              type="button"
              role="tab"
              aria-selected={timeframe === 'thisYear'}
              onClick={() => setTimeframe('thisYear')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                timeframe === 'thisYear'
                  ? 'bg-white text-[#344ea2] shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              This Year ({activeStats?.year || new Date().getFullYear()})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeframe === 'allTime'}
              onClick={() => setTimeframe('allTime')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                timeframe === 'allTime'
                  ? 'bg-white text-[#344ea2] shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              All Time
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadStats(true)}
            disabled={isLoading || isRefreshing}
            title="Refresh live stats from Neon One"
            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 hover:text-stone-900 border border-stone-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-12 rounded-xl bg-stone-100" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="h-20 rounded-xl bg-stone-100" />
            <div className="h-20 rounded-xl bg-stone-100" />
            <div className="h-20 rounded-xl bg-stone-100" />
            <div className="h-20 rounded-xl bg-stone-100" />
          </div>
          <div className="h-16 rounded-xl bg-stone-100" />
        </div>
      ) : error && !activeStats ? (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadStats(true)}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : activeStats && period ? (
        <>
          {/* Partial Warning Banner (non-blocking) */}
          {activeStats.partialWarnings && activeStats.partialWarnings.length > 0 && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Some sections could not be loaded ({activeStats.partialWarnings.join(', ')}). Showing available stats.
                </span>
              </div>
              <button
                type="button"
                onClick={() => loadStats(true)}
                className="font-bold underline hover:text-amber-950 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Active Membership Tenure Strip */}
          <div
            className={`rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              isStaff ? 'px-3 py-2.5' : 'px-4 py-3'
            } ${
              activeStats.membership.isCurrentlyActive
                ? 'bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-cyan-50/60 border-emerald-200/80'
                : 'bg-stone-50 border-stone-200/80'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`rounded-lg flex items-center justify-center shrink-0 ${
                  isStaff ? 'w-8 h-8' : 'w-9 h-9'
                } ${
                  activeStats.membership.isCurrentlyActive
                    ? 'bg-emerald-500/15 text-emerald-700'
                    : 'bg-stone-200/80 text-stone-600'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                    Active Membership
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                      activeStats.membership.isCurrentlyActive
                        ? 'bg-emerald-500/20 text-emerald-800 border border-emerald-300/70'
                        : activeStats.membership.totalActiveDaysAllTime > 0
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-stone-200/80 text-stone-600'
                    }`}
                  >
                    {activeStats.membership.isCurrentlyActive
                      ? 'Active Member'
                      : activeStats.membership.totalActiveDaysAllTime > 0
                      ? 'Past Member'
                      : 'Guest / Day Pass'}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
                  <span
                    className={`font-fredoka font-bold text-stone-900 ${
                      isStaff ? 'text-base' : 'text-lg sm:text-xl'
                    }`}
                  >
                    {activeStats.membership.displayLabel}
                  </span>
                  {activeStats.membership.memberSinceFormatted && (
                    <span className="text-xs text-stone-600">
                      Member since <strong>{activeStats.membership.memberSinceFormatted}</strong>
                    </span>
                  )}
                  {timeframe === 'thisYear' && activeStats.membership.activeMonthsThisYear > 0 && (
                    <span className="text-[11px] text-teal-800 font-semibold">
                      ({activeStats.membership.activeMonthsThisYear === 1
                        ? '1 mo'
                        : activeStats.membership.activeMonthsThisYear < 1
                        ? '< 1 mo'
                        : `${activeStats.membership.activeMonthsThisYear} mos`}{' '}
                      in {activeStats.year})
                    </span>
                  )}
                </div>
              </div>
            </div>

            {activeStats.membership.currentTierName && (
              <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-emerald-200/80 text-emerald-900 text-[11px] font-bold shrink-0">
                {activeStats.membership.currentTierName}
              </span>
            )}
          </div>

          {/* Primary KPI Grid (4 Tiles) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {/* 1. Total Donated */}
            <div
              className={`${
                isStaff ? 'p-3' : 'p-3.5 sm:p-4'
              } rounded-xl bg-rose-50/60 border border-rose-200/70 flex flex-col justify-between`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800">
                  Total Donated
                </span>
                <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <div
                  className={`font-fredoka font-bold text-stone-900 ${
                    isStaff ? 'text-xl' : 'text-2xl sm:text-3xl'
                  }`}
                >
                  {formatCurrency(period.amountDonated)}
                </div>
                <RankBadgePill badge={periodRankings?.amountDonated} compact={isStaff} />
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                {period.donationCount > 0
                  ? `${period.donationCount} ${period.donationCount === 1 ? 'gift' : 'gifts'} · excl. Store`
                  : 'Direct gifts · excl. Store'}
              </div>
            </div>

            {/* 2. Events Attended */}
            <div
              className={`${
                isStaff ? 'p-3' : 'p-3.5 sm:p-4'
              } rounded-xl bg-amber-50/70 border border-amber-200/70 flex flex-col justify-between`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                  Events Attended
                </span>
                <CalendarCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <div
                  className={`font-fredoka font-bold text-stone-900 ${
                    isStaff ? 'text-xl' : 'text-2xl sm:text-3xl'
                  }`}
                >
                  {period.eventsAttended}
                </div>
                <RankBadgePill badge={periodRankings?.eventsAttended} compact={isStaff} />
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                Workshops &amp; gatherings
                {activeStats.upcomingEventsCount > 0 && (
                  <span className="text-amber-800 font-semibold">
                    {' '}
                    · +{activeStats.upcomingEventsCount} upcoming
                  </span>
                )}
              </div>
            </div>

            {/* 3. Space Visits */}
            <div
              className={`${
                isStaff ? 'p-3' : 'p-3.5 sm:p-4'
              } rounded-xl bg-cyan-50/70 border border-cyan-200/80 flex flex-col justify-between`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-900">
                  Space Visits
                </span>
                <MapPin className="w-3.5 h-3.5 text-[#3bc0cd] shrink-0" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <div
                  className={`font-fredoka font-bold text-stone-900 ${
                    isStaff ? 'text-xl' : 'text-2xl sm:text-3xl'
                  }`}
                >
                  {period.spaceVisits}
                </div>
                <RankBadgePill badge={periodRankings?.spaceVisits} compact={isStaff} />
              </div>
              <div className="text-[11px] text-stone-500 mt-1 flex items-center gap-1 flex-wrap">
                <span className="inline-flex items-center gap-0.5 font-semibold text-cyan-800">
                  <TrendingUp className="w-3 h-3" />
                  Avg {period.avgVisitsPerMonth}/mo
                </span>
                <span>· unique days</span>
              </div>
            </div>

            {/* 4. Club Check-Ins */}
            <div
              className={`${
                isStaff ? 'p-3' : 'p-3.5 sm:p-4'
              } rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-col justify-between`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-900">
                  Club Check-Ins
                </span>
                <Users className="w-3.5 h-3.5 text-[#344ea2] shrink-0" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <div
                  className={`font-fredoka font-bold text-stone-900 ${
                    isStaff ? 'text-xl' : 'text-2xl sm:text-3xl'
                  }`}
                >
                  {period.clubCheckInsTotal}
                </div>
                <RankBadgePill badge={periodRankings?.clubCheckInsTotal} compact={isStaff} />
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                {period.clubBreakdown.length > 0
                  ? `Across ${period.clubBreakdown.length} ${period.clubBreakdown.length === 1 ? 'club' : 'clubs'}`
                  : 'No club check-ins yet'}
              </div>
            </div>
          </div>

          {/* Check-Ins by Club Breakdown */}
          <div className="p-3.5 rounded-xl bg-stone-50/90 border border-stone-200/80 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#344ea2]" />
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-stone-700">
                  Check-Ins by Club ({timeframe === 'thisYear' ? activeStats.year : 'All Time'})
                </h4>
              </div>
              {period.clubBreakdown.length > 0 && (
                <span className="text-[11px] text-stone-500 font-medium">
                  {period.clubCheckInsTotal} total across {period.clubBreakdown.length}{' '}
                  {period.clubBreakdown.length === 1 ? 'club' : 'clubs'}
                </span>
              )}
            </div>

            {period.clubBreakdown.length === 0 ? (
              <div className="py-2 text-xs text-stone-500 flex flex-wrap items-center justify-between gap-2">
                <span className="italic">
                  No club check-ins recorded{' '}
                  {timeframe === 'thisYear' ? `in ${activeStats.year}` : 'yet'}.
                </span>
                {timeframe === 'thisYear' && activeStats.allTime.clubCheckInsTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => setTimeframe('allTime')}
                    className="text-[11px] font-bold text-[#344ea2] hover:text-[#f16622] underline cursor-pointer"
                  >
                    View All Time ({activeStats.allTime.clubCheckInsTotal} club check-ins)
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {period.clubBreakdown.map((club, idx) => {
                  const pct = Math.max(8, Math.round((club.count / maxClubCount) * 100));
                  const barGradient = CLUB_BAR_COLORS[idx % CLUB_BAR_COLORS.length];
                  return (
                    <div key={club.clubId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-stone-800 truncate">
                            {club.clubName}
                          </span>
                          <RankBadgePill badge={periodRankings?.clubs?.[club.clubId]} compact />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {club.lastDateFormatted && (
                            <span className="text-[10px] text-stone-400 font-mono">
                              Last {club.lastDateFormatted}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200 font-mono font-bold text-[11px] text-stone-800 min-w-[2rem] text-center">
                            {club.count}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-stone-200/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${barGradient} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Additional Engagement Highlights Row */}
          <div
            className={`grid grid-cols-2 ${
              showVolunteerStat ? 'md:grid-cols-5' : 'md:grid-cols-4'
            } gap-2.5`}
          >
            {/* Favorite Club */}
            <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/70">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <Flame className="w-3 h-3 text-[#f16622] shrink-0" />
                <span>Favorite Club</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-stone-900 mt-1 truncate" title={period.favoriteClub?.clubName || 'None yet'}>
                {period.favoriteClub ? period.favoriteClub.clubName : '—'}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">
                {period.favoriteClub
                  ? `${period.favoriteClub.count} ${period.favoriteClub.count === 1 ? 'check-in' : 'check-ins'}`
                  : 'No club visits'}
              </div>
            </div>

            {/* Most Active Day */}
            <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/70">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <Calendar className="w-3 h-3 text-[#344ea2] shrink-0" />
                <span>Most Active Day</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-stone-900 mt-1 truncate">
                {period.mostActiveDayOfWeek ? period.mostActiveDayOfWeek.dayName : '—'}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">
                {period.mostActiveDayOfWeek
                  ? `${period.mostActiveDayOfWeek.count} ${period.mostActiveDayOfWeek.count === 1 ? 'visit' : 'visits'}`
                  : 'No visits yet'}
              </div>
            </div>

            {/* Last Visit */}
            <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/70">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <Clock className="w-3 h-3 text-teal-600 shrink-0" />
                <span>Last Visit</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-stone-900 mt-1 font-mono">
                {activeStats.lastVisitFormatted || '—'}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">
                {activeStats.lastVisitDate
                  ? formatRelativeDays(activeStats.daysSinceLastVisit)
                  : 'No check-ins on file'}
              </div>
            </div>

            {/* Tool Certifications */}
            <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/70">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <Wrench className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Tool Certs</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-stone-900 mt-1">
                {dedupedCerts.length}{' '}
                <span className="font-normal text-stone-500">
                  {dedupedCerts.length === 1 ? 'tool' : 'tools'}
                </span>
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">
                {dedupedCerts.length > 0
                  ? `${dedupedCerts.filter((c) => c.isAdvanced).length} advanced`
                  : 'None recorded yet'}
              </div>
            </div>

            {/* Volunteer Hours (Conditionally rendered ONLY when > 0) */}
            {showVolunteerStat && displayedVolunteerHours && (
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  <Award className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Volunteer Hours</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <div className="text-xs sm:text-sm font-bold text-stone-900">
                    {displayedVolunteerHours.value}
                  </div>
                  <RankBadgePill badge={activeRankings?.volunteerHours} compact />
                </div>
                <div className="text-[10px] text-emerald-800/80 mt-0.5 truncate" title={displayedVolunteerHours.sub}>
                  {displayedVolunteerHours.sub}
                </div>
              </div>
            )}
          </div>

          {/* Staff-Only Compact Certified Tool Pills */}
          {isStaff && dedupedCerts.length > 0 && (
            <div className="pt-1 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-0.5">
                Certified Tools:
              </span>
              {dedupedCerts.map((cert) => (
                <span
                  key={cert.toolId + cert.name}
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1"
                  style={{
                    backgroundColor: `${cert.color}12`,
                    borderColor: `${cert.color}40`,
                    color: cert.color,
                  }}
                >
                  <span>{cert.name}</span>
                  {cert.isAdvanced && <span className="font-black">+</span>}
                </span>
              ))}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
