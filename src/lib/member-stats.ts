import {
  ClubCheckInStat,
  MemberMembershipTenure,
  MemberStatsBreakdown,
  MemberStatsPeriodMetrics,
  MemberStatsRankings,
  OutreachEventOption,
  StaffStatsLeaderboard,
  StatRankingBadge,
} from './types';
import {
  NEON_PROXY_URL,
  VOLUNTEER_HOURS_FIELD_ID,
  fetchOutreachEvents,
  getMemberVolunteerSessions,
  isStoreCampaignDonation,
} from './neon';
import { getSandboxMemberStats, getSandboxStaffLeaderboard, isSandboxAccount, isSandboxSession } from './sandbox';

const DEFAULT_TIMEZONE = 'America/Los_Angeles';
const DAYS_PER_MONTH = 30.4375;
const STATS_CACHE_TTL_MS = 5 * 60 * 1000;
const EVENTS_CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;

const DAY_NAMES = [
  { dayName: 'Sundays', shortLabel: 'Sun' },
  { dayName: 'Mondays', shortLabel: 'Mon' },
  { dayName: 'Tuesdays', shortLabel: 'Tue' },
  { dayName: 'Wednesdays', shortLabel: 'Wed' },
  { dayName: 'Thursdays', shortLabel: 'Thu' },
  { dayName: 'Fridays', shortLabel: 'Fri' },
  { dayName: 'Saturdays', shortLabel: 'Sat' },
];

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// ==========================================
// PURE DATE & CLASSIFICATION HELPERS
// ==========================================

function isValidYMD(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in the makerspace's local timezone (America/Los_Angeles).
 */
export function getLocalTodayISO(date: Date = new Date(), timeZone: string = DEFAULT_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {}
  return date.toISOString().slice(0, 10);
}

/**
 * Parses YYYY-MM-DD, MM/DD/YYYY, MM-DD-YY, or ISO timestamps into canonical YYYY-MM-DD.
 */
export function parseFlexibleDateToISO(raw: unknown): string | null {
  if (!raw) return null;
  const str = String(raw).trim();
  if (!str) return null;

  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    if (isValidYMD(Number(y), Number(m), Number(d))) {
      return `${y}-${m}-${d}`;
    }
  }

  const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const m = slashMatch[1].padStart(2, '0');
    const d = slashMatch[2].padStart(2, '0');
    const y = slashMatch[3];
    if (isValidYMD(Number(y), Number(m), Number(d))) {
      return `${y}-${m}-${d}`;
    }
  }

  const shortMatch = str.match(/^(\d{1,2})-(\d{1,2})-(\d{2})$/);
  if (shortMatch) {
    const m = shortMatch[1].padStart(2, '0');
    const d = shortMatch[2].padStart(2, '0');
    const y = Number(shortMatch[3]) >= 70 ? `19${shortMatch[3]}` : `20${shortMatch[3]}`;
    if (isValidYMD(Number(y), Number(m), Number(d))) {
      return `${y}-${m}-${d}`;
    }
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return getLocalTodayISO(parsed);
  }

  return null;
}

export function formatISOToMMDDYY(isoDate: string | null | undefined): string {
  const clean = parseFlexibleDateToISO(isoDate);
  if (!clean) return '';
  const [y, m, d] = clean.split('-');
  return `${m}-${d}-${y.slice(-2)}`;
}

export function formatISOToMonthYear(isoDate: string | null | undefined): string {
  const clean = parseFlexibleDateToISO(isoDate);
  if (!clean) return '';
  const [y, m] = clean.split('-');
  const monthIdx = parseInt(m, 10) - 1;
  const monthName = MONTH_SHORT_NAMES[monthIdx] || m;
  return `${monthName} ${y}`;
}

/**
 * Exact integer calendar days from olderISO to newerISO (newerISO - olderISO).
 */
export function diffDaysISO(olderISO: string | null | undefined, newerISO: string | null | undefined): number | null {
  const a = parseFlexibleDateToISO(olderISO);
  const b = parseFlexibleDateToISO(newerISO);
  if (!a || !b) return null;
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.round((msB - msA) / 86400000);
}

/**
 * Normalizes a club check-in subject or membership name to a canonical club key + display label.
 * Mirrors external_repos/neon_kiosk/index.js normalizeClubInfo().
 */
export function normalizeClubInfo(rawName: unknown): { key: string; displayName: string } | null {
  let cleaned = String(rawName || '').trim();
  if (!cleaned) return null;

  cleaned = cleaned.replace(/\s+check[\s-]*in$/i, '').trim();
  cleaned = cleaned.replace(/\s+membership$/i, '').trim();
  const withoutSponsored = cleaned.replace(/^sponsored\s+/i, '').trim();

  let key = withoutSponsored
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!key || key === 'club' || key === 'check in' || key === 'checkin') return null;

  if (key === 'creative teens club' || key === 'creative teen club' || key === 'teens club') {
    key = 'teen club';
  }

  let displayName = withoutSponsored;
  if (key === 'teen club') {
    displayName = 'Creative Teens Club';
  } else if (key === 'drawing and storytelling club') {
    displayName = 'Drawing & Storytelling Club';
  }

  return { key, displayName };
}

export interface NeonActivityRow {
  'Activity ID'?: string | number;
  'Activity Subject'?: string;
  'Activity Start Date'?: string;
  'Activity Solicitation Method'?: string;
  'Activity Type'?: string;
  id?: string | number;
  subject?: string;
  activityType?: string;
  date?: string;
  activityDates?: { startDate?: string };
}

export interface NeonDonationRow {
  status?: string;
  amount?: number | string;
  date?: string;
  campaign?: { id?: string | number; name?: string };
  origin?: { originCategory?: string; originDetail?: string };
  acknowledgee?: { name?: string };
}

export interface NeonMembershipRow {
  status?: string;
  isActive?: boolean;
  termStartDate?: string;
  termEndDate?: string;
  startDate?: string;
  endDate?: string;
  enrollmentDate?: string;
  membershipName?: string;
  membershipLevel?: { id?: string | number; name?: string };
}

export interface NeonEventRegistrationRow {
  eventId?: string | number;
  eventName?: string;
  eventStartDate?: string;
  registrationDateTime?: string;
  status?: string;
  registrationStatus?: string;
  tickets?: Array<{
    attendees?: Array<{
      registrationStatus?: string;
      markedAttended?: boolean;
    }>;
  }>;
}

interface NeonCustomFieldRow {
  id?: string | number;
  name?: string;
  value?: unknown;
  optionValues?: Array<{ name?: string; value?: string } | string>;
}

/**
 * Classifies a Neon One activity row into space check-in, club check-in, or non-check-in.
 * Mirrors external_repos/neon_kiosk/retentionLogic.js classifyCheckInActivity().
 */
export function classifyMemberCheckInActivity(activity: NeonActivityRow | null | undefined): {
  isCheckIn: boolean;
  kind: 'space' | 'club' | null;
  label: string;
} {
  const subjectRaw = String(activity?.['Activity Subject'] || activity?.subject || '').trim();
  const methodRaw = String(
    activity?.['Activity Solicitation Method'] ||
      activity?.['Activity Type'] ||
      activity?.activityType ||
      ''
  ).trim();

  const subjLower = subjectRaw.toLowerCase();
  const methodLower = methodRaw.toLowerCase();

  if (!subjLower && !methodLower) {
    return { isCheckIn: false, kind: null, label: '' };
  }

  if (
    subjLower.includes('store self-checkout') ||
    subjLower.startsWith('retention outreach') ||
    subjLower.startsWith('app feedback') ||
    subjLower.startsWith('volunteer service:') ||
    subjLower.startsWith('tool certification') ||
    subjLower.startsWith('certification request:') ||
    subjLower.startsWith('buddy bubble')
  ) {
    return { isCheckIn: false, kind: null, label: '' };
  }

  if (subjLower === 'check-in') {
    return { isCheckIn: true, kind: 'space', label: 'Space Check-In' };
  }

  if (subjLower.includes('club check-in') || methodLower.includes('club check-in')) {
    return { isCheckIn: true, kind: 'club', label: subjectRaw || 'Club Check-In' };
  }

  if (subjLower.includes('check-in') || methodLower === 'check-in') {
    const isClub = subjLower.includes('club');
    return {
      isCheckIn: true,
      kind: isClub ? 'club' : 'space',
      label: subjectRaw || (isClub ? 'Club Check-In' : 'Space Check-In'),
    };
  }

  return { isCheckIn: false, kind: null, label: '' };
}

export function isCanceledOrInvalidStatus(status: unknown): boolean {
  const upper = String(status || '').trim().toUpperCase();
  if (!upper) return false;
  return (
    upper.includes('CANCEL') ||
    upper.includes('REFUND') ||
    upper.includes('DECLIN') ||
    upper.includes('VOID') ||
    upper.includes('FAIL') ||
    upper === 'PENDING' ||
    upper === 'DEFERRED'
  );
}

export function isClubEventRecord(name?: string, category?: string | string[]): boolean {
  const hasClubCat = Array.isArray(category)
    ? category.some((c) => String(c).toLowerCase().includes('club'))
    : typeof category === 'string' && category.toLowerCase().includes('club');
  const hasClubName = Boolean(name && name.toLowerCase().includes('club'));
  return hasClubCat || hasClubName;
}

// ==========================================
// MEMBERSHIP TENURE CALCULATOR (INTERVAL MERGING)
// ==========================================

interface DateInterval {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

function mergeDateIntervals(intervals: DateInterval[]): DateInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start.localeCompare(b.start));
  const merged: DateInterval[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const prev = merged[merged.length - 1];
    const gap = diffDaysISO(prev.end, curr.start);
    // Merge overlapping or contiguous (gap <= 1 day) intervals
    if (gap !== null && gap <= 1) {
      if (curr.end > prev.end) {
        prev.end = curr.end;
      }
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function sumIntervalDays(intervals: DateInterval[], clampStart?: string, clampEnd?: string): number {
  let total = 0;
  for (const iv of intervals) {
    const start = clampStart && iv.start < clampStart ? clampStart : iv.start;
    const end = clampEnd && iv.end > clampEnd ? clampEnd : iv.end;
    if (end < start) continue;
    const diff = diffDaysISO(start, end);
    if (diff !== null && diff >= 0) {
      // Inclusive of both endpoints (+1 day) so a 1-month term Apr 1 -> Apr 30 = 30 days
      total += diff + 1;
    }
  }
  return total;
}

export function formatActiveMonthsLabel(totalDays: number): { months: number; label: string } {
  if (totalDays <= 0) {
    return { months: 0, label: '0 months' };
  }
  if (totalDays < 30) {
    return { months: Math.round((totalDays / DAYS_PER_MONTH) * 10) / 10, label: '< 1 month' };
  }
  const roundedWhole = Math.max(1, Math.round(totalDays / DAYS_PER_MONTH));
  return {
    months: roundedWhole,
    label: roundedWhole === 1 ? '1 month' : `${roundedWhole} months`,
  };
}

/**
 * Calculates total active membership tenure in months from Neon One membership term history.
 * - Filters out canceled/failed/pending/refunded terms
 * - Caps future termEndDates at todayISO so unelapsed months are never counted
 * - Merges overlapping/adjacent terms so renewals or add-ons are never double-counted
 */
export function calculateMembershipTenure(
  memberships: NeonMembershipRow[],
  todayISO: string,
  currentYear: number,
  fallbackMembershipStatus?: string
): MemberMembershipTenure {
  const validIntervals: DateInterval[] = [];
  let memberSinceDate: string | null = null;
  let isCurrentlyActive = false;
  let currentTierName: string | null = null;
  let latestActiveTermEnd = '';
  let validTermCount = 0;

  for (const m of Array.isArray(memberships) ? memberships : []) {
    if (!m || typeof m !== 'object') continue;
    if (isCanceledOrInvalidStatus(m.status)) continue;

    const rawStart = parseFlexibleDateToISO(m.termStartDate || m.startDate || m.enrollmentDate);
    if (!rawStart) continue;
    // Ignore terms that haven't started yet
    if (rawStart > todayISO) continue;

    validTermCount++;
    if (!memberSinceDate || rawStart < memberSinceDate) {
      memberSinceDate = rawStart;
    }

    const rawEnd = parseFlexibleDateToISO(m.termEndDate || m.endDate);
    const termActiveNow =
      m.isActive === true ||
      (rawStart <= todayISO && (!rawEnd || rawEnd >= todayISO));

    if (termActiveNow) {
      isCurrentlyActive = true;
      const tierName = String(m.membershipLevel?.name || m.membershipName || '').trim();
      const compareEnd = rawEnd || '9999-12-31';
      if (tierName && compareEnd >= latestActiveTermEnd) {
        latestActiveTermEnd = compareEnd;
        currentTierName = tierName;
      }
    }

    const clampedEnd = rawEnd && rawEnd < todayISO ? rawEnd : todayISO;
    if (clampedEnd >= rawStart) {
      validIntervals.push({ start: rawStart, end: clampedEnd });
    }
  }

  if (!isCurrentlyActive && fallbackMembershipStatus?.toLowerCase() === 'active') {
    isCurrentlyActive = true;
  }

  const merged = mergeDateIntervals(validIntervals);
  const totalActiveDaysAllTime = sumIntervalDays(merged);
  const totalActiveDaysThisYear = sumIntervalDays(merged, `${currentYear}-01-01`, todayISO);

  const allTimeFormatted = formatActiveMonthsLabel(totalActiveDaysAllTime);
  const thisYearFormatted = formatActiveMonthsLabel(totalActiveDaysThisYear);

  return {
    activeMonthsAllTime: allTimeFormatted.months,
    activeMonthsThisYear: thisYearFormatted.months,
    displayLabel: allTimeFormatted.label,
    totalActiveDaysAllTime,
    isCurrentlyActive,
    currentTierName,
    memberSinceDate,
    memberSinceFormatted: formatISOToMonthYear(memberSinceDate),
    termCount: validTermCount,
  };
}

// ==========================================
// PURE STATS AGGREGATOR (TESTABLE)
// ==========================================

export interface RawMemberStatsInput {
  accountId: string;
  todayISO: string;
  donations: NeonDonationRow[];
  activities: NeonActivityRow[];
  eventRegistrations: NeonEventRegistrationRow[];
  eventsById: Map<string, OutreachEventOption>;
  memberships: NeonMembershipRow[];
  certifications: string[];
  volunteerHours: number;
  volunteerSessions?: Array<{ date?: string; hours?: number }>;
  fallbackMembershipStatus?: string;
  partialWarnings?: string[];
}

function computeElapsedMonthsDenominator(startISO: string | null, endISO: string): number {
  if (!startISO) return 1;
  const days = diffDaysISO(startISO, endISO);
  if (days === null || days <= 0) return 1;
  return Math.max(1, Math.round((days / DAYS_PER_MONTH) * 10) / 10);
}

function buildPeriodMetrics(params: {
  timeframe: 'thisYear' | 'allTime';
  yearPrefix: string;
  yearStartISO: string;
  todayISO: string;
  firstVisitOverall: string | null;
  qualifyingDonations: Array<{ date: string | null; amount: number }>;
  pastAttendedEvents: Array<{ eventId: string; date: string | null }>;
  checkIns: Array<{ date: string; kind: 'space' | 'club'; subject: string }>;
}): MemberStatsPeriodMetrics {
  const {
    timeframe,
    yearPrefix,
    yearStartISO,
    todayISO,
    firstVisitOverall,
    qualifyingDonations,
    pastAttendedEvents,
    checkIns,
  } = params;

  const inPeriod = (dateStr: string | null): boolean => {
    if (timeframe === 'allTime') return true;
    return Boolean(dateStr && dateStr.startsWith(yearPrefix));
  };

  // 1. Donations
  let amountDonated = 0;
  let donationCount = 0;
  for (const d of qualifyingDonations) {
    if (!inPeriod(d.date)) continue;
    amountDonated += d.amount;
    donationCount++;
  }
  amountDonated = Math.round(amountDonated * 100) / 100;

  // 2. Events Attended (already deduplicated by eventId)
  let eventsAttended = 0;
  for (const ev of pastAttendedEvents) {
    if (inPeriod(ev.date)) {
      eventsAttended++;
    }
  }

  // 3. Space Visits (unique calendar dates across any check-in) & Club Check-Ins
  const visitDates = new Set<string>();
  const clubDateSeen = new Set<string>(); // `${clubKey}:${date}` dedupe for accidental double-tap
  const clubMap = new Map<
    string,
    { clubId: string; clubName: string; count: number; lastDate: string | null }
  >();

  for (const ci of checkIns) {
    if (!inPeriod(ci.date)) continue;
    visitDates.add(ci.date);

    if (ci.kind === 'club') {
      const info = normalizeClubInfo(ci.subject);
      if (!info) continue;
      const dedupeKey = `${info.key}:${ci.date}`;
      if (clubDateSeen.has(dedupeKey)) continue;
      clubDateSeen.add(dedupeKey);

      const existing = clubMap.get(info.key);
      if (existing) {
        existing.count += 1;
        if (!existing.lastDate || ci.date > existing.lastDate) {
          existing.lastDate = ci.date;
        }
      } else {
        clubMap.set(info.key, {
          clubId: info.key,
          clubName: info.displayName,
          count: 1,
          lastDate: ci.date,
        });
      }
    }
  }

  const spaceVisits = visitDates.size;

  const clubBreakdown: ClubCheckInStat[] = Array.from(clubMap.values())
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.clubName.localeCompare(b.clubName);
    })
    .map((c) => ({
      clubId: c.clubId,
      clubName: c.clubName,
      count: c.count,
      lastDate: c.lastDate,
      lastDateFormatted: formatISOToMMDDYY(c.lastDate),
    }));

  const clubCheckInsTotal = clubBreakdown.reduce((sum, c) => sum + c.count, 0);
  const favoriteClub =
    clubBreakdown.length > 0
      ? { clubName: clubBreakdown[0].clubName, count: clubBreakdown[0].count }
      : null;

  // 4. Most Active Day of Week (from unique visit dates)
  const dowCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const iso of visitDates) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dow = dt.getUTCDay();
    dowCounts[dow] += 1;
  }
  let topDowIdx = -1;
  let topDowCount = 0;
  for (let i = 0; i < 7; i++) {
    if (dowCounts[i] > topDowCount) {
      topDowCount = dowCounts[i];
      topDowIdx = i;
    }
  }
  const mostActiveDayOfWeek =
    topDowIdx >= 0 && topDowCount > 0
      ? {
          dayName: DAY_NAMES[topDowIdx].dayName,
          shortLabel: DAY_NAMES[topDowIdx].shortLabel,
          count: topDowCount,
        }
      : null;

  // 5. Average Visits / Month
  let avgStartISO: string | null = firstVisitOverall;
  if (timeframe === 'thisYear') {
    avgStartISO =
      firstVisitOverall && firstVisitOverall > yearStartISO
        ? firstVisitOverall
        : yearStartISO;
  }
  const monthsDenom = computeElapsedMonthsDenominator(avgStartISO, todayISO);
  const avgVisitsPerMonth =
    spaceVisits > 0 ? Math.round((spaceVisits / monthsDenom) * 10) / 10 : 0;

  return {
    amountDonated,
    donationCount,
    eventsAttended,
    spaceVisits,
    clubCheckInsTotal,
    clubBreakdown,
    favoriteClub,
    mostActiveDayOfWeek,
    avgVisitsPerMonth,
    monthsInAverageDenominator: Math.max(1, Math.round(monthsDenom)),
  };
}

/**
 * Pure deduplication count for tool certification strings (mirrors SMCertifications.dedupeAndGroup).
 */
export function countDeduplicatedCertifications(certifications: string[]): number {
  if (!Array.isArray(certifications) || certifications.length === 0) return 0;
  const canonicalKeys = new Set<string>();
  for (const raw of certifications) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const base = clean
      .replace(/\s*\((?:advanced|beginner|basic|intro|pro|level\s*\d+)\)\s*/gi, ' ')
      .replace(/\s*\+\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (base) canonicalKeys.add(base);
  }
  return canonicalKeys.size;
}

/**
 * Pure aggregator that turns raw Neon One responses into a complete MemberStatsBreakdown.
 */
export function buildMemberStatsFromRawData(input: RawMemberStatsInput): MemberStatsBreakdown {
  const {
    accountId,
    todayISO,
    donations,
    activities,
    eventRegistrations,
    eventsById,
    memberships,
    certifications,
    volunteerHours,
    volunteerSessions,
    fallbackMembershipStatus,
    partialWarnings,
  } = input;

  const year = parseInt(todayISO.slice(0, 4), 10) || new Date().getFullYear();
  const yearPrefix = `${year}-`;
  const yearStartISO = `${year}-01-01`;

  // 1. Filter qualifying philanthropic donations (succeeded, excluding Store)
  const qualifyingDonations: Array<{ date: string | null; amount: number }> = [];
  for (const d of Array.isArray(donations) ? donations : []) {
    if (!d) continue;
    if (d.status && String(d.status).toLowerCase() !== 'succeeded') continue;
    if (isStoreCampaignDonation(d)) continue;
    const amt = Number(d.amount) || 0;
    if (amt <= 0) continue;
    qualifyingDonations.push({
      date: parseFlexibleDateToISO(d.date),
      amount: amt,
    });
  }

  // 2. Parse check-ins from activities
  const checkIns: Array<{ date: string; kind: 'space' | 'club'; subject: string }> = [];
  const seenActKeys = new Set<string>();
  let firstVisitDate: string | null = null;
  let lastVisitDate: string | null = null;

  for (const row of Array.isArray(activities) ? activities : []) {
    if (!row) continue;
    const classified = classifyMemberCheckInActivity(row);
    if (!classified.isCheckIn || !classified.kind) continue;

    const isoDate = parseFlexibleDateToISO(row['Activity Start Date'] || row.activityDates?.startDate || row.date);
    if (!isoDate) continue;

    const actId = String(row['Activity ID'] || row.id || '').trim();
    const subject = String(row['Activity Subject'] || row.subject || classified.label).trim();
    const dedupeKey = actId ? `id:${actId}` : `${isoDate}:${subject}`;
    if (seenActKeys.has(dedupeKey)) continue;
    seenActKeys.add(dedupeKey);

    checkIns.push({ date: isoDate, kind: classified.kind, subject });

    if (!firstVisitDate || isoDate < firstVisitDate) firstVisitDate = isoDate;
    if (!lastVisitDate || isoDate > lastVisitDate) lastVisitDate = isoDate;
  }

  // 3. Parse Event Registrations (non-canceled, non-club, deduplicated by eventId)
  const pastEventMap = new Map<string, string | null>();
  const upcomingEventIds = new Set<string>();

  for (const reg of Array.isArray(eventRegistrations) ? eventRegistrations : []) {
    if (!reg) continue;
    const eventId = String(reg.eventId || '').trim();
    if (!eventId) continue;

    // Check attendee statuses if tickets/attendees array is present
    const tickets = Array.isArray(reg.tickets) ? reg.tickets : [];
    let hasAttendeeRows = false;
    let hasValidAttendee = false;
    for (const ticket of tickets) {
      const attendees = Array.isArray(ticket?.attendees) ? ticket.attendees : [];
      for (const att of attendees) {
        hasAttendeeRows = true;
        if (!isCanceledOrInvalidStatus(att?.registrationStatus)) {
          hasValidAttendee = true;
        }
      }
    }
    if (hasAttendeeRows && !hasValidAttendee) continue;
    if (!hasAttendeeRows && isCanceledOrInvalidStatus(reg.status || reg.registrationStatus)) continue;

    const catalogEvent = eventsById.get(eventId);
    const eventName = catalogEvent?.name || String(reg.eventName || '');
    const eventCategory = catalogEvent?.category;
    if (isClubEventRecord(eventName, eventCategory)) continue;

    const eventDate =
      parseFlexibleDateToISO(catalogEvent?.startDate) ||
      parseFlexibleDateToISO(reg.eventStartDate) ||
      parseFlexibleDateToISO(reg.registrationDateTime);

    if (eventDate && eventDate > todayISO) {
      upcomingEventIds.add(eventId);
      continue;
    }

    if (!pastEventMap.has(eventId)) {
      pastEventMap.set(eventId, eventDate);
    }
  }

  const pastAttendedEvents = Array.from(pastEventMap.entries()).map(([eventId, date]) => ({
    eventId,
    date,
  }));

  // 4. Membership Tenure
  const membership = calculateMembershipTenure(
    memberships,
    todayISO,
    year,
    fallbackMembershipStatus
  );

  // 5. Build This Year & All Time Period Metrics
  const thisYear = buildPeriodMetrics({
    timeframe: 'thisYear',
    yearPrefix,
    yearStartISO,
    todayISO,
    firstVisitOverall: firstVisitDate,
    qualifyingDonations,
    pastAttendedEvents,
    checkIns,
  });

  const allTime = buildPeriodMetrics({
    timeframe: 'allTime',
    yearPrefix,
    yearStartISO,
    todayISO,
    firstVisitOverall: firstVisitDate,
    qualifyingDonations,
    pastAttendedEvents,
    checkIns,
  });

  // 6. Volunteer Hours (all-time from Neon Field 125 / local; optional This Year from dated sessions)
  let volunteerHoursThisYear: number | null = null;
  if (Array.isArray(volunteerSessions) && volunteerSessions.length > 0) {
    const cySum = volunteerSessions.reduce((sum, s) => {
      const iso = parseFlexibleDateToISO(s.date);
      if (iso && iso.startsWith(yearPrefix)) {
        return sum + (Number(s.hours) || 0);
      }
      return sum;
    }, 0);
    volunteerHoursThisYear = Math.round(cySum * 10) / 10;
  }

  const daysSinceLastVisit = lastVisitDate
    ? Math.max(0, diffDaysISO(lastVisitDate, todayISO) ?? 0)
    : null;

  return {
    accountId: String(accountId),
    year,
    fetchedAt: new Date().toISOString(),
    thisYear,
    allTime,
    membership,
    lastVisitDate,
    lastVisitFormatted: formatISOToMMDDYY(lastVisitDate),
    daysSinceLastVisit,
    firstVisitDate,
    upcomingEventsCount: upcomingEventIds.size,
    volunteerHours: Math.round((Number(volunteerHours) || 0) * 10) / 10,
    volunteerHoursThisYear,
    certifications: Array.isArray(certifications) ? certifications : [],
    certifiedToolCount: countDeduplicatedCertifications(certifications),
    partialWarnings: partialWarnings && partialWarnings.length > 0 ? partialWarnings : undefined,
  };
}

// ==========================================
// LIVE NEON ONE AGGREGATOR & CLIENT CACHE
// ==========================================

const statsCache = new Map<string, { fetchedAtMs: number; stats: MemberStatsBreakdown }>();
const statsInFlight = new Map<string, Promise<MemberStatsBreakdown>>();

let eventsCatalogCache: { fetchedAtMs: number; byId: Map<string, OutreachEventOption> } | null = null;
let eventsCatalogInFlight: Promise<Map<string, OutreachEventOption>> | null = null;

async function getCachedEventsCatalog(forceRefresh = false): Promise<Map<string, OutreachEventOption>> {
  const now = Date.now();
  if (
    !forceRefresh &&
    eventsCatalogCache &&
    now - eventsCatalogCache.fetchedAtMs < EVENTS_CATALOG_CACHE_TTL_MS
  ) {
    return eventsCatalogCache.byId;
  }

  if (!forceRefresh && eventsCatalogInFlight) {
    return eventsCatalogInFlight;
  }

  eventsCatalogInFlight = (async () => {
    const byId = new Map<string, OutreachEventOption>();
    try {
      const res = await fetchOutreachEvents(forceRefresh);
      if (res.success && Array.isArray(res.events)) {
        for (const ev of res.events) {
          if (ev.id) byId.set(String(ev.id), ev);
        }
      }
    } catch {}

    // Fallback to /api/v2/events if /api/outreach/events returned empty
    if (byId.size === 0) {
      try {
        const res = await fetch(`${NEON_PROXY_URL}/api/v2/events?currentPage=0&pageSize=200`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data.events) ? data.events : [];
          for (const ev of list) {
            const id = String(ev.id || '').trim();
            if (!id) continue;
            const startIso = parseFlexibleDateToISO(ev.startDate || ev.eventDates?.startDate);
            byId.set(id, {
              id,
              name: String(ev.name || `Event #${id}`).trim(),
              startDate: startIso,
              startDateFormatted: formatISOToMMDDYY(startIso),
              endDate: parseFlexibleDateToISO(ev.endDate || ev.eventDates?.endDate),
              archived: Boolean(ev.archived),
              publishEvent: ev.publishEvent !== false,
              category: String(ev.category?.name || ev.category || '').trim(),
            });
          }
        }
      } catch {}
    }

    eventsCatalogCache = { fetchedAtMs: Date.now(), byId };
    return byId;
  })().finally(() => {
    eventsCatalogInFlight = null;
  });

  return eventsCatalogInFlight;
}

async function fetchAllAccountDonations(accountId: string): Promise<NeonDonationRow[]> {
  const all: NeonDonationRow[] = [];
  let currentPage = 0;
  let totalPages = 1;

  while (currentPage < totalPages && currentPage < 10) {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/v2/accounts/${encodeURIComponent(accountId)}/donations?pageSize=100&currentPage=${currentPage}`,
      { cache: 'no-store' }
    );
    if (!res.ok) {
      throw new Error(`Donations HTTP ${res.status}`);
    }
    const data = await res.json();
    const list = Array.isArray(data?.donations) ? data.donations : [];
    all.push(...list);
    if (data?.pagination?.totalPages) {
      totalPages = data.pagination.totalPages;
    }
    currentPage++;
  }
  return all;
}

async function fetchAllAccountActivities(accountId: string): Promise<NeonActivityRow[]> {
  const all: NeonActivityRow[] = [];
  let currentPage = 0;
  let totalPages = 1;

  while (currentPage < totalPages && currentPage < 15) {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/activities/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        searchFields: [
          {
            field: 'Activity Account ID',
            operator: 'EQUAL',
            value: String(accountId),
          },
        ],
        outputFields: [
          'Activity ID',
          'Activity Subject',
          'Activity Start Date',
          'Activity Solicitation Method',
        ],
        pagination: {
          currentPage,
          pageSize: 200,
          sortColumn: 'Activity Start Date',
          sortDirection: 'DESC',
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Activities HTTP ${res.status}`);
    }
    const data = await res.json();
    const rows = Array.isArray(data?.searchResults) ? data.searchResults : [];
    all.push(...rows);
    if (data?.pagination?.totalPages !== undefined) {
      totalPages = data.pagination.totalPages;
    }
    currentPage++;
  }
  return all;
}

async function fetchAllAccountEventRegistrations(accountId: string): Promise<NeonEventRegistrationRow[]> {
  const all: NeonEventRegistrationRow[] = [];
  let currentPage = 0;
  let totalPages = 1;

  while (currentPage < totalPages && currentPage < 10) {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/v2/accounts/${encodeURIComponent(accountId)}/eventRegistrations?pageSize=100&currentPage=${currentPage}`,
      { cache: 'no-store' }
    );
    if (!res.ok) {
      throw new Error(`Event Registrations HTTP ${res.status}`);
    }
    const data = await res.json();
    const list = Array.isArray(data?.eventRegistrations) ? data.eventRegistrations : [];
    all.push(...list);
    if (data?.pagination?.totalPages) {
      totalPages = data.pagination.totalPages;
    }
    currentPage++;
  }
  return all;
}

async function fetchAllAccountMemberships(accountId: string): Promise<NeonMembershipRow[]> {
  const all: NeonMembershipRow[] = [];
  let currentPage = 0;
  let totalPages = 1;

  while (currentPage < totalPages && currentPage < 10) {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/v2/accounts/${encodeURIComponent(accountId)}/memberships?pageSize=50&currentPage=${currentPage}`,
      { cache: 'no-store' }
    );
    if (!res.ok) {
      throw new Error(`Memberships HTTP ${res.status}`);
    }
    const data = await res.json();
    const list = Array.isArray(data?.memberships) ? data.memberships : [];
    all.push(...list);
    if (data?.pagination?.totalPages) {
      totalPages = data.pagination.totalPages;
    }
    currentPage++;
  }
  return all;
}

async function fetchAccountCertsAndVolunteerHours(accountId: string): Promise<{
  certifications: string[];
  volunteerHours: number;
  membershipStatus?: string;
}> {
  const res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${encodeURIComponent(accountId)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Account HTTP ${res.status}`);
  }
  const data = await res.json();
  const ind = data?.individualAccount || {};
  const customFields: NeonCustomFieldRow[] = Array.isArray(ind.accountCustomFields)
    ? ind.accountCustomFields
    : [];

  let certifications: string[] = [];
  let volunteerHours = 0;

  for (const field of customFields) {
    const fieldId = String(field.id || '');
    const fieldName = String(field.name || '').toLowerCase();

    if (fieldId === '116' || fieldName === 'certifications') {
      if (Array.isArray(field.optionValues)) {
        certifications = field.optionValues.map((opt) =>
          typeof opt === 'string' ? opt : opt.name || opt.value || ''
        ).filter(Boolean);
      } else if (field.value) {
        certifications = [String(field.value)];
      }
    }

    if (
      fieldId === '125' ||
      fieldId === VOLUNTEER_HOURS_FIELD_ID ||
      fieldName === 'volunteer hours' ||
      fieldName.includes('volunteer hour')
    ) {
      const rawVal = field.value !== undefined && field.value !== null ? String(field.value).trim() : '';
      if (rawVal !== '') {
        const parsed = parseFloat(rawVal.replace(/[^0-9.-]/g, ''));
        if (!isNaN(parsed) && parsed >= 0) {
          volunteerHours = parsed;
        }
      }
    }
  }

  return {
    certifications,
    volunteerHours,
    membershipStatus: ind.accountCurrentMembershipStatus || undefined,
  };
}

export interface FetchMemberStatsOptions {
  forceRefresh?: boolean;
  knownCertifications?: string[];
  knownVolunteerHours?: number;
  knownMembershipStatus?: string;
}

/**
 * Pure ranking badge calculation (mirrors neon_kiosk computeStatRankingBadge):
 * - Top 1-10 (when pool >= 4 and rank is in top 50%): "#1", "Top 2" .. "Top 10"
 * - Otherwise Top 25% or better (when pool >= 4): "Top X%"
 * - Below Top 25% or zero value: null
 */
export function computeStatRankingBadge(
  allPositiveValues: number[],
  myValue: number
): StatRankingBadge | null {
  if (!Number.isFinite(myValue) || myValue <= 0) return null;
  const pool = allPositiveValues.filter((v) => Number.isFinite(v) && v > 0);
  const totalParticipants = pool.length;
  if (totalParticipants < 4) return null;

  let strictlyGreater = 0;
  for (const v of pool) {
    if (v > myValue) strictlyGreater++;
  }

  const rank = 1 + strictlyGreater;
  const percentile = Math.max(1, Math.min(100, Math.ceil((rank / totalParticipants) * 100)));

  if (rank <= 10 && rank <= Math.ceil(totalParticipants * 0.5)) {
    const tier = rank === 1 ? 'top1' : rank <= 3 ? 'top3' : 'top10';
    return {
      rank,
      totalParticipants,
      percentile,
      tier,
      label: rank === 1 ? '#1' : `Top ${rank}`,
    };
  }

  if (percentile <= 25) {
    return {
      rank,
      totalParticipants,
      percentile,
      tier: 'top25pct',
      label: `Top ${percentile}%`,
    };
  }

  return null;
}

const rankingsCache = new Map<string, { fetchedAtMs: number; rankings: MemberStatsRankings }>();
const rankingsInFlight = new Map<string, Promise<MemberStatsRankings | null>>();

/**
 * Fetches anonymous community rankings ("#1", "Top 2".."Top 10", "Top X%" up to 25%)
 * for a single member from the cached neon_kiosk rankings endpoint.
 * Never downloads other members' data; fails silently (returns null) if unavailable.
 */
export async function fetchMemberStatsRankings(
  accountId: string,
  stats: MemberStatsBreakdown,
  forceRefresh = false
): Promise<MemberStatsRankings | null> {
  const cleanId = String(accountId || '').trim();
  if (!cleanId) return null;

  if (isSandboxAccount(cleanId)) {
    return getSandboxMemberStats().rankings || null;
  }

  const now = Date.now();
  const cached = rankingsCache.get(cleanId);
  if (!forceRefresh && cached && now - cached.fetchedAtMs < STATS_CACHE_TTL_MS) {
    return cached.rankings;
  }

  if (!forceRefresh && rankingsInFlight.has(cleanId)) {
    return rankingsInFlight.get(cleanId)!;
  }

  const toClubCounts = (clubs: ClubCheckInStat[]): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const c of clubs) {
      if (c.clubId && c.count > 0) out[c.clubId] = c.count;
    }
    return out;
  };

  const payload = {
    thisYear: {
      amountDonated: stats.thisYear.amountDonated,
      eventsAttended: stats.thisYear.eventsAttended,
      spaceVisits: stats.thisYear.spaceVisits,
      clubCheckInsTotal: stats.thisYear.clubCheckInsTotal,
      clubs: toClubCounts(stats.thisYear.clubBreakdown),
    },
    allTime: {
      amountDonated: stats.allTime.amountDonated,
      eventsAttended: stats.allTime.eventsAttended,
      spaceVisits: stats.allTime.spaceVisits,
      clubCheckInsTotal: stats.allTime.clubCheckInsTotal,
      clubs: toClubCounts(stats.allTime.clubBreakdown),
    },
    volunteerHours: stats.volunteerHours,
  };

  const promise = (async (): Promise<MemberStatsRankings | null> => {
    try {
      const url = `${NEON_PROXY_URL}/api/member-stats/rankings/${encodeURIComponent(cleanId)}${
        forceRefresh ? '?refresh=true' : ''
      }`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.success || !data.thisYear || !data.allTime) return null;

      const rankings: MemberStatsRankings = {
        thisYear: {
          amountDonated: data.thisYear.amountDonated || null,
          eventsAttended: data.thisYear.eventsAttended || null,
          spaceVisits: data.thisYear.spaceVisits || null,
          clubCheckInsTotal: data.thisYear.clubCheckInsTotal || null,
          clubs: data.thisYear.clubs || {},
        },
        allTime: {
          amountDonated: data.allTime.amountDonated || null,
          eventsAttended: data.allTime.eventsAttended || null,
          spaceVisits: data.allTime.spaceVisits || null,
          clubCheckInsTotal: data.allTime.clubCheckInsTotal || null,
          clubs: data.allTime.clubs || {},
        },
        volunteerHours: data.volunteerHours || null,
      };

      rankingsCache.set(cleanId, { fetchedAtMs: Date.now(), rankings });
      return rankings;
    } catch {
      return null;
    }
  })().finally(() => {
    rankingsInFlight.delete(cleanId);
  });

  rankingsInFlight.set(cleanId, promise);
  return promise;
}

let leaderboardCache: { fetchedAtMs: number; data: StaffStatsLeaderboard } | null = null;
let leaderboardInFlight: Promise<{ success: boolean; data?: StaffStatsLeaderboard; error?: string }> | null = null;

/**
 * Staff-Only: Fetches the Top 10 Leaderboard across all SM Stats categories
 * (Total Donated, Events Attended, Space Visits, Club Check-Ins, Per-Club, and Volunteer Hours).
 */
export async function fetchStaffStatsLeaderboard(
  forceRefresh = false
): Promise<{ success: boolean; data?: StaffStatsLeaderboard; error?: string }> {
  if (isSandboxSession()) {
    return { success: true, data: getSandboxStaffLeaderboard() };
  }

  const now = Date.now();
  if (!forceRefresh && leaderboardCache && now - leaderboardCache.fetchedAtMs < STATS_CACHE_TTL_MS) {
    return { success: true, data: leaderboardCache.data };
  }

  if (!forceRefresh && leaderboardInFlight) {
    return leaderboardInFlight;
  }

  leaderboardInFlight = (async () => {
    try {
      const url = `${NEON_PROXY_URL}/api/staff/member-stats/leaderboard${
        forceRefresh ? '?refresh=true' : ''
      }`;
      const res = await fetch(url, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        return {
          success: false,
          error:
            json?.error ||
            (res.status === 404
              ? 'Leaderboard API is still deploying on neon_kiosk. Try refreshing in a minute.'
              : `Failed to load staff leaderboard (HTTP ${res.status}).`),
        };
      }

      const data: StaffStatsLeaderboard = {
        generatedAt: json.generatedAt || new Date().toISOString(),
        year: Number(json.year) || new Date().getFullYear(),
        referenceDate: json.referenceDate || getLocalTodayISO(),
        thisYear: json.thisYear,
        allTime: json.allTime,
        volunteerHours: json.volunteerHours || { totalParticipants: 0, entries: [] },
      };

      leaderboardCache = { fetchedAtMs: Date.now(), data };
      return { success: true, data };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error fetching staff leaderboard.',
      };
    }
  })().finally(() => {
    leaderboardInFlight = null;
  });

  return leaderboardInFlight;
}

/**
 * Clears cached stats for a single account (or all accounts if omitted).
 */
export function invalidateMemberStatsCache(accountId?: string): void {
  if (accountId) {
    statsCache.delete(String(accountId));
    rankingsCache.delete(String(accountId));
  } else {
    statsCache.clear();
    rankingsCache.clear();
  }
}

/**
 * Fetches and aggregates a private MemberStatsBreakdown for a single Neon One account.
 * Cached client-side for 5 minutes with in-flight deduplication.
 */
export async function fetchMemberStatsBreakdown(
  accountId: string,
  options: FetchMemberStatsOptions = {}
): Promise<MemberStatsBreakdown> {
  const cleanId = String(accountId || '').trim();
  const {
    forceRefresh = false,
    knownCertifications,
    knownVolunteerHours,
    knownMembershipStatus,
  } = options;

  if (!cleanId) {
    return buildMemberStatsFromRawData({
      accountId: '',
      todayISO: getLocalTodayISO(),
      donations: [],
      activities: [],
      eventRegistrations: [],
      eventsById: new Map(),
      memberships: [],
      certifications: [],
      volunteerHours: 0,
    });
  }

  if (isSandboxAccount(cleanId)) {
    return getSandboxMemberStats();
  }

  const now = Date.now();
  const cached = statsCache.get(cleanId);
  if (!forceRefresh && cached && now - cached.fetchedAtMs < STATS_CACHE_TTL_MS) {
    return cached.stats;
  }

  if (!forceRefresh && statsInFlight.has(cleanId)) {
    return statsInFlight.get(cleanId)!;
  }

  const promise = (async (): Promise<MemberStatsBreakdown> => {
    const todayISO = getLocalTodayISO();
    const partialWarnings: string[] = [];

    const needsAccountFetch =
      knownCertifications === undefined || knownVolunteerHours === undefined;

    const [
      donationsRes,
      activitiesRes,
      eventRegsRes,
      eventsCatalogRes,
      membershipsRes,
      accountExtrasRes,
    ] = await Promise.allSettled([
      fetchAllAccountDonations(cleanId),
      fetchAllAccountActivities(cleanId),
      fetchAllAccountEventRegistrations(cleanId),
      getCachedEventsCatalog(forceRefresh),
      fetchAllAccountMemberships(cleanId),
      needsAccountFetch ? fetchAccountCertsAndVolunteerHours(cleanId) : Promise.resolve(null),
    ]);

    const donations = donationsRes.status === 'fulfilled' ? donationsRes.value : [];
    if (donationsRes.status === 'rejected') partialWarnings.push('donations');

    const activities = activitiesRes.status === 'fulfilled' ? activitiesRes.value : [];
    if (activitiesRes.status === 'rejected') partialWarnings.push('check-ins');

    const eventRegistrations = eventRegsRes.status === 'fulfilled' ? eventRegsRes.value : [];
    if (eventRegsRes.status === 'rejected') partialWarnings.push('events');

    const eventsById =
      eventsCatalogRes.status === 'fulfilled'
        ? eventsCatalogRes.value
        : new Map<string, OutreachEventOption>();

    const memberships = membershipsRes.status === 'fulfilled' ? membershipsRes.value : [];
    if (membershipsRes.status === 'rejected') partialWarnings.push('membership history');

    const extras =
      accountExtrasRes.status === 'fulfilled' ? accountExtrasRes.value : null;

    const localSessions = getMemberVolunteerSessions(cleanId);
    const localSessionHours = localSessions.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);

    const resolvedCertifications =
      knownCertifications !== undefined
        ? knownCertifications
        : extras?.certifications || [];

    const resolvedVolunteerHours =
      knownVolunteerHours !== undefined
        ? knownVolunteerHours
        : extras?.volunteerHours ?? localSessionHours;

    const finalVolunteerHours =
      resolvedVolunteerHours > 0 ? resolvedVolunteerHours : localSessionHours;

    const stats = buildMemberStatsFromRawData({
      accountId: cleanId,
      todayISO,
      donations,
      activities,
      eventRegistrations,
      eventsById,
      memberships,
      certifications: resolvedCertifications,
      volunteerHours: finalVolunteerHours,
      volunteerSessions: localSessions,
      fallbackMembershipStatus: knownMembershipStatus || extras?.membershipStatus,
      partialWarnings,
    });

    // Only cache cleanly if we didn't suffer a total failure
    if (partialWarnings.length < 3) {
      statsCache.set(cleanId, { fetchedAtMs: Date.now(), stats });
    }
    return stats;
  })().finally(() => {
    statsInFlight.delete(cleanId);
  });

  statsInFlight.set(cleanId, promise);
  return promise;
}
