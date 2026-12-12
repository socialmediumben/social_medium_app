'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Trophy,
  RefreshCw,
  Heart,
  CalendarCheck,
  MapPin,
  Users,
  Award,
  Shield,
  AlertCircle,
  X,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import { useDevMode } from '@/context/DevModeContext';
import {
  StaffLeaderboardCategory,
  StaffLeaderboardEntry,
  StaffStatsLeaderboard,
  StatsTimeframe,
} from '@/lib/types';
import { fetchStaffStatsLeaderboard } from '@/lib/member-stats';
import { MemberStatsCard } from '@/components/MemberStatsCard';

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

function RankNumberBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-yellow-300 border border-amber-500 text-stone-950 font-mono font-black text-xs flex items-center justify-center shadow-2xs shrink-0">
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-slate-200 to-stone-300 border border-stone-400 text-stone-900 font-mono font-black text-xs flex items-center justify-center shrink-0">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-200 to-amber-300 border border-amber-500/70 text-amber-950 font-mono font-black text-xs flex items-center justify-center shrink-0">
        #3
      </span>
    );
  }
  return (
    <span className="w-7 h-7 rounded-lg bg-stone-100 border border-stone-200 text-stone-600 font-mono font-bold text-xs flex items-center justify-center shrink-0">
      #{rank}
    </span>
  );
}

interface LeaderboardPanelProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accentHeaderClass: string;
  barGradientClass: string;
  category: StaffLeaderboardCategory;
  formatValue: (val: number) => string;
  onSelectMember: (entry: StaffLeaderboardEntry) => void;
}

function LeaderboardPanel({
  title,
  subtitle,
  icon,
  accentHeaderClass,
  barGradientClass,
  category,
  formatValue,
  onSelectMember,
}: LeaderboardPanelProps) {
  const entries = category?.entries || [];
  const maxVal = entries.length > 0 ? Math.max(entries[0].value, 1) : 1;

  return (
    <div className="rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden flex flex-col">
      <div className={`px-4 py-3 border-b border-stone-100 flex items-center justify-between gap-2 ${accentHeaderClass}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/80 border border-black/5 flex items-center justify-center shrink-0 shadow-2xs">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="font-fredoka font-bold text-sm sm:text-base text-stone-900 truncate">
              {title}
            </h3>
            <p className="text-[11px] text-stone-600 truncate">{subtitle}</p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-white/80 border border-black/10 text-[10px] font-mono font-bold text-stone-700 shrink-0">
          {category.totalParticipants} {category.totalParticipants === 1 ? 'account' : 'accounts'}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="p-6 text-center text-xs text-stone-400 italic">
          No recorded activity in this category for the selected timeframe.
        </div>
      ) : (
        <ul className="divide-y divide-stone-100">
          {entries.map((entry) => {
            const pct = Math.max(6, Math.round((entry.value / maxVal) * 100));
            return (
              <li key={`${entry.accountId}-${entry.rank}`}>
                <button
                  type="button"
                  onClick={() => onSelectMember(entry)}
                  title={`Click to view ${entry.name}'s full SM Stats`}
                  className="w-full px-3.5 py-2.5 hover:bg-stone-50/90 transition-colors text-left flex items-center gap-3 cursor-pointer group"
                >
                  <RankNumberBadge rank={entry.rank} />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-stone-900 group-hover:text-[#344ea2] truncate transition-colors">
                          {entry.name}
                        </span>
                        {entry.membershipStatus?.toLowerCase() === 'active' && (
                          <span
                            className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                            title="Active Member"
                          />
                        )}
                      </div>
                      <span className="font-mono font-extrabold text-xs sm:text-sm text-stone-900 shrink-0">
                        {formatValue(entry.value)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barGradientClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function StaffLeaderboardTab() {
  const { isStaffMode } = useDevMode();
  const [timeframe, setTimeframe] = useState<StatsTimeframe>('thisYear');
  const [selectedClubId, setSelectedClubId] = useState<string>('all');
  const [leaderboard, setLeaderboard] = useState<StaffStatsLeaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [inspectMember, setInspectMember] = useState<StaffLeaderboardEntry | null>(null);

  const isLoading = !leaderboard && !error;

  const loadLeaderboard = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setIsRefreshing(true);
    setError(null);
    const res = await fetchStaffStatsLeaderboard(forceRefresh);
    if (res.success && res.data) {
      setLeaderboard(res.data);
    } else {
      setError(res.error || 'Failed to load staff leaderboard.');
    }
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    if (!isStaffMode) return;
    let active = true;
    fetchStaffStatsLeaderboard(false).then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setLeaderboard(res.data);
        setError(null);
      } else {
        setError(res.error || 'Failed to load staff leaderboard.');
      }
    });
    return () => {
      active = false;
    };
  }, [isStaffMode]);

  if (!isStaffMode) {
    return null;
  }

  const period = leaderboard
    ? timeframe === 'thisYear'
      ? leaderboard.thisYear
      : leaderboard.allTime
    : null;

  const visibleClubs =
    period && selectedClubId !== 'all'
      ? period.clubs.filter((c) => c.clubId === selectedClubId)
      : period?.clubs || [];

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-fredoka text-xl font-bold text-stone-900">
                SM Stats Leaderboard
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold uppercase tracking-wider">
                <Shield className="w-2.5 h-2.5" />
                <span>Staff Only</span>
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Top 10 accounts across every SM Stats category. Click any member row to open their full SM Stats breakdown.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 border border-stone-200"
            role="tablist"
            aria-label="Leaderboard timeframe"
          >
            <button
              type="button"
              role="tab"
              aria-selected={timeframe === 'thisYear'}
              onClick={() => {
                setTimeframe('thisYear');
                setSelectedClubId('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                timeframe === 'thisYear'
                  ? 'bg-white text-[#344ea2] shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              This Year ({leaderboard?.year || new Date().getFullYear()})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeframe === 'allTime'}
              onClick={() => {
                setTimeframe('allTime');
                setSelectedClubId('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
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
            onClick={() => loadLeaderboard(true)}
            disabled={isLoading || isRefreshing}
            title="Refresh live leaderboard from Neon One"
            className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
          <div className="h-80 rounded-2xl bg-stone-100 border border-stone-200" />
          <div className="h-80 rounded-2xl bg-stone-100 border border-stone-200" />
          <div className="h-80 rounded-2xl bg-stone-100 border border-stone-200" />
          <div className="h-80 rounded-2xl bg-stone-100 border border-stone-200" />
        </div>
      ) : error && !leaderboard ? (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadLeaderboard(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : leaderboard && period ? (
        <>
          {/* Primary 4 Categories (2x2 Grid) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <LeaderboardPanel
              title="Top 10 Donors"
              subtitle={`Direct philanthropic gifts (excl. Store) · ${timeframe === 'thisYear' ? leaderboard.year : 'All Time'}`}
              icon={<Heart className="w-4 h-4 text-rose-500" />}
              accentHeaderClass="bg-rose-50/70"
              barGradientClass="from-rose-500 to-pink-400"
              category={period.amountDonated}
              formatValue={formatCurrency}
              onSelectMember={setInspectMember}
            />

            <LeaderboardPanel
              title="Top 10 Event Attendees"
              subtitle={`Event & workshop registrations · ${timeframe === 'thisYear' ? leaderboard.year : 'All Time'}`}
              icon={<CalendarCheck className="w-4 h-4 text-amber-600" />}
              accentHeaderClass="bg-amber-50/80"
              barGradientClass="from-amber-500 to-orange-400"
              category={period.eventsAttended}
              formatValue={(v) => `${v} ${v === 1 ? 'event' : 'events'}`}
              onSelectMember={setInspectMember}
            />

            <LeaderboardPanel
              title="Top 10 Space Visitors"
              subtitle={`Unique days checked in · ${timeframe === 'thisYear' ? leaderboard.year : 'All Time'}`}
              icon={<MapPin className="w-4 h-4 text-[#3bc0cd]" />}
              accentHeaderClass="bg-cyan-50/80"
              barGradientClass="from-[#344ea2] to-[#3bc0cd]"
              category={period.spaceVisits}
              formatValue={(v) => `${v} ${v === 1 ? 'visit' : 'visits'}`}
              onSelectMember={setInspectMember}
            />

            <LeaderboardPanel
              title="Top 10 Club Check-Ins (Overall)"
              subtitle={`Total check-ins across all clubs · ${timeframe === 'thisYear' ? leaderboard.year : 'All Time'}`}
              icon={<Users className="w-4 h-4 text-[#344ea2]" />}
              accentHeaderClass="bg-indigo-50/80"
              barGradientClass="from-indigo-600 to-violet-500"
              category={period.clubCheckInsTotal}
              formatValue={(v) => `${v} ${v === 1 ? 'check-in' : 'check-ins'}`}
              onSelectMember={setInspectMember}
            />
          </div>

          {/* Per-Club Leaderboards Section */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#344ea2]" />
                <h3 className="font-fredoka text-lg font-bold text-stone-900">
                  Top 10 by Club ({timeframe === 'thisYear' ? leaderboard.year : 'All Time'})
                </h3>
              </div>

              {period.clubs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedClubId('all')}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      selectedClubId === 'all'
                        ? 'bg-[#344ea2] text-white border-[#344ea2]'
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    All Clubs ({period.clubs.length})
                  </button>
                  {period.clubs.map((club) => (
                    <button
                      key={club.clubId}
                      type="button"
                      onClick={() => setSelectedClubId(club.clubId)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        selectedClubId === club.clubId
                          ? 'bg-[#3bc0cd] text-white border-[#3bc0cd]'
                          : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      {club.clubName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {visibleClubs.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-stone-200 text-center text-xs text-stone-400 italic">
                No club check-ins recorded for this timeframe yet.
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 ${
                  visibleClubs.length > 1 ? 'lg:grid-cols-2' : ''
                } gap-4`}
              >
                {visibleClubs.map((club) => (
                  <LeaderboardPanel
                    key={club.clubId}
                    title={club.clubName}
                    subtitle={`Top 10 club check-ins · ${timeframe === 'thisYear' ? leaderboard.year : 'All Time'}`}
                    icon={<Users className="w-4 h-4 text-violet-600" />}
                    accentHeaderClass="bg-violet-50/70"
                    barGradientClass="from-violet-600 to-fuchsia-500"
                    category={club}
                    formatValue={(v) => `${v} ${v === 1 ? 'check-in' : 'check-ins'}`}
                    onSelectMember={setInspectMember}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Volunteer Hours Top 10 (All Time) */}
          {leaderboard.volunteerHours.entries.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <LeaderboardPanel
                title="Top 10 Volunteers"
                subtitle="All-time logged volunteer hours (Neon Field 125)"
                icon={<Award className="w-4 h-4 text-emerald-600" />}
                accentHeaderClass="bg-emerald-50/80"
                barGradientClass="from-emerald-600 to-teal-400"
                category={leaderboard.volunteerHours}
                formatValue={(v) => `${v}h`}
                onSelectMember={setInspectMember}
              />
            </div>
          )}

          {/* Footer Timestamp */}
          <div className="text-[11px] text-stone-400 flex flex-wrap items-center justify-between gap-2 px-1">
            <span>
              Green dot indicates Active Member · Ties share the same rank.
            </span>
            <span className="font-mono">
              Updated {new Date(leaderboard.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </>
      ) : null}

      {/* Member SM Stats Quick-Inspect Modal */}
      {inspectMember && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectMember(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] rounded-3xl bg-stone-50 border border-stone-200 shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-stone-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-fredoka font-bold text-lg text-white truncate">
                      {inspectMember.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-white/15 font-mono text-[10px] font-bold text-stone-200">
                      ID #{inspectMember.accountId}
                    </span>
                  </div>
                  <p className="text-xs text-stone-300">
                    Full private SM Stats breakdown (Staff View)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectMember(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close member stats modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <MemberStatsCard
                variant="staff"
                accountId={inspectMember.accountId}
                knownMembershipStatus={inspectMember.membershipStatus}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
