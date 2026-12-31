'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Flame,
  Calendar,
  CalendarRange,
  History,
  Snowflake,
  RefreshCw,
  Search,
  Phone,
  MessageSquare,
  Copy,
  Check,
  CheckCircle2,
  X,
  ExternalLink,
  Camera,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Sparkles,
  Clock,
  Ban,
  RotateCcw,
  Mail,
  Send,
  UserCheck,
  Link2,
  Pencil,
  Users,
  FileText,
  StickyNote,
  Activity,
  Plus,
  Trash2,
  SlidersHorizontal,
  Save,
  Pin,
  ChevronLeft,
  ChevronRight,
  Contact,
  ShieldAlert,
  Star,
  Megaphone,
  Target,
  Eye,
  EyeOff,
  Tag,
  Ticket,
  Layers,
  Award,
  CreditCard,
  UserPlus,
  Coins,
  Puzzle,
} from 'lucide-react';
import {
  MemberProfile,
  VerifiedStatus,
  MinorStatus,
  FunnelStage,
  RetentionParticipant,
  RetentionReportsSummary,
  RetentionUpdateInput,
  RetentionMessageTemplate,
  SpecialInterestOption,
  SecretBubbleConnection,
  OutreachEventOption,
  OutreachEventRegistrationsBucket,
  OutreachClubBucket,
  OutreachClubGroupKey,
  OutreachClubAccountRecord,
} from '@/lib/types';
import { SecretBubbleModal } from './SecretBubbleModal';
import { BulkEditParticipantsModal, BulkEditTab } from './BulkEditParticipantsModal';
import { CreateParticipantModal } from './CreateParticipantModal';
import { RewardBuddyBucksModal } from './RewardBuddyBucksModal';
import { GoogleVoiceHelperModal } from './GoogleVoiceHelperModal';
import { MemberStatsCard } from '@/components/MemberStatsCard';
import { useStaffData } from '@/context/StaffDataContext';
import {
  toE164Phone,
  getGoogleVoiceTextUrl,
  getGoogleVoiceCallUrl,
  getGoogleVoiceInboxUrl,
  getGoogleVoiceHelperVersion,
  getGoogleVoiceAccountIndex,
} from '@/lib/google-voice';
import {
  fetchRetentionReports,
  updateRetentionParticipant,
  fetchStaffRetentionTemplates,
  saveStaffRetentionTemplates,
  resetStaffRetentionTemplates,
  addSpecialInterestOption,
  fetchOutreachEventRegistrations,
  NEON_INTEREST_OPTIONS,
} from '@/lib/neon';

type QueueTab = 'hot' | 'new' | 'lmbnt' | 'lqbnt' | 'atbnty';
type OutreachReportTab = 'interests' | 'clubs';
type InterestMatchMode = 'any' | 'all';
type VerifiedFilter = 'Known' | 'Unknown' | 'All';
type FunnelFilter = 'All' | 'Untagged' | 'Lead' | 'Special Interests' | 'Participant' | 'Active' | 'Leader' | 'Nope';
type ContactsStatusFilter = 'all' | 'hot' | 'new' | 'active_checked_in' | 'lmbnt' | 'lqbnt' | 'atbnty' | 'snoozed' | 'nope' | 'never_checked_in';
type MinorFilter = 'exclude_minors' | 'adults_only' | 'all' | 'minors_only' | 'minor_unknown';
type OutreachRecencyFilter = 'all' | 'hide_7d' | 'hide_14d' | 'hide_30d' | 'never' | 'contacted';
type ListSortKey =
  | 'default'
  | 'name'
  | 'outreach_oldest'
  | 'outreach_newest'
  | 'recent_checkin'
  | 'most_checkins'
  | 'club_recent'
  | 'club_most'
  | 'club_az'
  | 'interests_most'
  | 'interests_az'
  | 'point_of_contact';
type OutreachChannel = 'text' | 'call' | 'email' | 'in_person';

type PreviewFieldKey =
  | 'verified'
  | 'funnelStage'
  | 'minor'
  | 'pointOfContact'
  | 'interests'
  | 'specialInterests'
  | 'bubbles'
  | 'notes'
  | 'photoAlbum'
  | 'outreachActivity';

const DEFAULT_PREVIEW_FIELDS: Record<PreviewFieldKey, boolean> = {
  verified: true,
  funnelStage: true,
  minor: true,
  pointOfContact: true,
  interests: false,
  specialInterests: true,
  bubbles: true,
  notes: true,
  photoAlbum: true,
  outreachActivity: true,
};

const COMPACT_PREVIEW_FIELDS: Record<PreviewFieldKey, boolean> = {
  verified: true,
  funnelStage: true,
  minor: false,
  pointOfContact: true,
  interests: false,
  specialInterests: true,
  bubbles: true,
  notes: false,
  photoAlbum: false,
  outreachActivity: false,
};

const PREVIEW_FIELD_DEFS: Array<{
  key: PreviewFieldKey;
  label: string;
  hint: string;
}> = [
  { key: 'verified', label: 'Verified', hint: 'Known / Unknown inline toggle' },
  { key: 'funnelStage', label: 'Funnel Stage', hint: 'Funnel stage inline dropdown' },
  { key: 'minor', label: 'Minor', hint: 'Minor status inline dropdown' },
  { key: 'pointOfContact', label: 'Point of Contact', hint: 'Assigned staff member inline dropdown' },
  { key: 'interests', label: 'Interests', hint: 'Self-selected & Custom Interests preview' },
  { key: 'specialInterests', label: 'Special Interests', hint: 'Staff Special Interests pills & quick edit' },
  { key: 'bubbles', label: 'Bubbles', hint: 'Buddy Bubble friends & staff Secret Bubble links' },
  { key: 'notes', label: 'Staff Notes', hint: 'Notes snippet & quick button' },
  { key: 'photoAlbum', label: 'Photo Album', hint: 'Google Photos link & add button' },
  { key: 'outreachActivity', label: 'Reach Out & Activity', hint: 'Outreach attempts & activity pills' },
];

function getCombinedInterestsForParticipant(p: RetentionParticipant): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...(p.specialInterests || []), ...(p.interests || [])]) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * Returns the most recent reach-out date (YYYY-MM-DD) across both Retention Outreach
 * logs and general Neon Staff Activities (e.g. texts/calls logged by other staff).
 */
function getLastReachOutDate(p: RetentionParticipant): string | null {
  const a = p.lastOutreachDate || '';
  const b = p.lastActivityDate || '';
  if (!a && !b) return null;
  if (a && !b) return a;
  if (!a && b) return b;
  return a >= b ? a : b;
}

function getDaysSinceISO(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Math.max(0, Math.round((todayUtc - targetUtc) / 86400000));
}

const CONTACTS_PAGE_SIZE = 50;

const MINOR_OPTIONS: Array<{ value: MinorStatus; label: string }> = [
  { value: '', label: 'Minor: Untagged' },
  { value: 'No', label: 'Minor: No (Adult)' },
  { value: 'Yes', label: 'Minor: Yes' },
  { value: 'Unknown', label: 'Minor: Unknown' },
];

function minorBadgeClasses(minor: MinorStatus): string {
  switch (minor) {
    case 'Yes':
      return 'bg-rose-100 text-rose-800 border-rose-300';
    case 'No':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Unknown':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-stone-100 text-stone-500 border-stone-200';
  }
}

function pointOfContactBadgeClasses(poc?: string): string {
  if (poc && poc.trim()) {
    return 'bg-teal-50 text-teal-800 border-teal-200';
  }
  return 'bg-stone-100 text-stone-500 border-stone-200';
}

const DEFAULT_MESSAGE_TEMPLATES: RetentionMessageTemplate[] = [
  {
    id: 'outreach-club-invite',
    label: 'Club Check-In / Invite (Club Report)',
    buckets: ['club'],
    body: "Hey {FirstName}! It's {StaffName} from Social Medium Makerspace 👋 We'd love to see you at {Club} soon — let me know if you have any questions or want details on our next meetup!",
  },
  {
    id: 'outreach-event-invite',
    label: 'Event / Workshop Invite (Outreach)',
    buckets: ['outreach'],
    body: "Hey {FirstName}! It's {StaffName} from Social Medium Makerspace 👋 Since you're into {Interests}, I wanted to let you know about an upcoming workshop/event we're hosting that I think you'd love! Want me to send over the details?",
  },
  {
    id: 'new-welcome',
    label: 'Welcome New Maker (New)',
    buckets: ['new', 'hot'],
    body: "Hey {FirstName}! It's {StaffName} from Social Medium Makerspace 👋 So glad you stopped by for {LastCheckIn} on {LastDate}! How was your first visit? Let me know if you have any questions or want to check out any upcoming clubs!",
  },
  {
    id: 'lmbnt-checkin',
    label: 'Friendly Check-In (Month)',
    buckets: ['lmbnt', 'hot'],
    body: "Hey {FirstName}! It's {StaffName} from Social Medium Makerspace 👋 Saw you last came in for {LastCheckIn} on {LastDate} and wanted to check in — are you working on any fun projects lately? Would love to see you back in the space soon!",
  },
  {
    id: 'lqbnt-reconnect',
    label: 'Quarterly Reconnect (Quarter)',
    buckets: ['lqbnt', 'hot'],
    body: "Hi {FirstName}! This is {StaffName} over at Social Medium Makerspace. It's been a little while since we saw you at {LastCheckIn} ({LastDate})! We've got awesome clubs and workshops coming up — let me know if there's anything you'd love to check out!",
  },
  {
    id: 'atbnty-winback',
    label: 'Long-Time No See (Year)',
    buckets: ['atbnty'],
    body: "Hey {FirstName}! {StaffName} here from Social Medium Makerspace. We were thinking of you since it's been a while since your last visit ({LastDate})! So much new stuff has happened in the space — we'd love to welcome you back anytime you want to drop in!",
  },
  {
    id: 'hot-followup',
    label: 'Hot Lead Follow-Up',
    buckets: ['hot'],
    body: "Hey {FirstName}! {StaffName} here — just following up from our last chat at Social Medium Makerspace! Hope your week is going great. Let me know if you want to swing by for open hours or a club soon 🙌",
  },
  {
    id: 'hot-returned',
    label: 'Welcome Back! (Returned)',
    buckets: ['hot'],
    body: "Hey {FirstName}! It's {StaffName} — so awesome seeing you back at Social Medium for {LastCheckIn} on {LastDate} 🎉 Hope you had a great time! Let me know if you want to get plugged into any upcoming clubs or projects!",
  },
];

const MERGE_TAGS = [
  { tag: '{FirstName}', desc: "Member's preferred/first name" },
  { tag: '{StaffName}', desc: 'Your preferred/first name' },
  { tag: '{LastCheckIn}', desc: 'Last club or makerspace visit' },
  { tag: '{LastDate}', desc: 'Date of last check-in (MM-DD-YY)' },
  { tag: '{Interests}', desc: "Member's Neon interests" },
  { tag: '{Events}', desc: 'Matched Neon event(s) in Outreach Reports' },
  { tag: '{Club}', desc: 'Selected club(s) in Club Report' },
];

const CLUB_GROUP_DEFS: Array<{
  key: OutreachClubGroupKey;
  title: string;
  shortLabel: string;
  description: string;
  headerBg: string;
  headerBorder: string;
  badgeBg: string;
  accentText: string;
}> = [
  {
    key: 'checked_in_this_week',
    title: 'Checked In This Week (Last 7 Days)',
    shortLabel: 'Last 7 Days',
    description: 'Everyone who checked in for this club within the last 7 days.',
    headerBg: 'bg-emerald-50/90',
    headerBorder: 'border-emerald-300',
    badgeBg: 'bg-emerald-600 text-white',
    accentText: 'text-emerald-950',
  },
  {
    key: 'club_member',
    title: 'Club Members (Not Checked In This Week)',
    shortLabel: 'Club Members',
    description: 'Actively signed up for this club membership in Neon One, but has not checked in during the last 7 days.',
    headerBg: 'bg-cyan-50/90',
    headerBorder: 'border-cyan-300',
    badgeBg: 'bg-cyan-600 text-white',
    accentText: 'text-cyan-950',
  },
  {
    key: 'last_month',
    title: 'Checked In Last Month (8–30d)',
    shortLabel: 'Last 30 Days',
    description: 'Checked in to this club 8–30 days ago (not in the last 7 days).',
    headerBg: 'bg-amber-50/90',
    headerBorder: 'border-amber-300',
    badgeBg: 'bg-amber-600 text-white',
    accentText: 'text-amber-950',
  },
  {
    key: 'ever',
    title: 'Checked In Ever (31+d)',
    shortLabel: 'Earlier (31+d)',
    description: 'Checked in to this club previously (more than 30 days ago).',
    headerBg: 'bg-purple-50/80',
    headerBorder: 'border-purple-200',
    badgeBg: 'bg-purple-600 text-white',
    accentText: 'text-purple-950',
  },
];

const CLUB_GROUP_PRIORITY: Record<OutreachClubGroupKey, number> = {
  checked_in_this_week: 0,
  club_member: 1,
  last_month: 2,
  ever: 3,
};

function isClubRecordCheckedInThisWeek(rec: OutreachClubAccountRecord): boolean {
  if (typeof rec.checkedInThisWeek === 'boolean') return rec.checkedInThisWeek;
  if (rec.checkedInToday) return true;
  return rec.daysSinceLastClubCheckIn !== null && rec.daysSinceLastClubCheckIn >= 0 && rec.daysSinceLastClubCheckIn <= 7;
}

function resolveClubRecordGroup(rec: OutreachClubAccountRecord): OutreachClubGroupKey {
  if (isClubRecordCheckedInThisWeek(rec) || rec.group === 'checked_in_this_week' || rec.group === 'checked_in_today') {
    return 'checked_in_this_week';
  }
  if (rec.isActiveClubMember) {
    return 'club_member';
  }
  if (
    rec.daysSinceLastClubCheckIn !== null &&
    rec.daysSinceLastClubCheckIn > 7 &&
    rec.daysSinceLastClubCheckIn <= 30
  ) {
    return 'last_month';
  }
  return 'ever';
}

interface AggregatedAccountClubMatch {
  accountId: string;
  group: OutreachClubGroupKey;
  clubs: Array<OutreachClubAccountRecord & { clubId: string; clubName: string; checkedInThisWeek: boolean }>;
  totalClubCheckIns: number;
  lastClubCheckInDate: string | null;
  lastClubCheckInDateFormatted: string;
  daysSinceLastClubCheckIn: number | null;
  primaryClubName: string;
  isActiveClubMember: boolean;
  checkedInThisWeek: boolean;
}

const FUNNEL_STAGE_OPTIONS: Array<{ value: FunnelStage; label: string }> = [
  { value: '', label: 'Untagged' },
  { value: 'Lead', label: 'Lead' },
  { value: 'Special Interests', label: 'Special Interests' },
  { value: 'Participant', label: 'Participant' },
  { value: 'Active', label: 'Active' },
  { value: 'Leader', label: 'Leader' },
  { value: 'Nope', label: 'Nope (Exclude)' },
];

function fillTemplate(
  templateBody: string,
  p: RetentionParticipant,
  staffFirstName: string,
  matchedInterestsOverride?: string[],
  matchedEventsOverride?: string[],
  matchedClubsOverride?: string[]
): string {
  const firstName = (p.preferredName || p.firstName || p.name.split(' ')[0] || 'friend').trim();
  const lastCheckIn = p.lastCheckInSubject
    ? p.lastCheckInSubject.replace(/\s*check-in$/i, '').trim() || 'the makerspace'
    : 'the makerspace';
  const lastDate = p.lastCheckInDateFormatted || 'your last visit';
  const combinedInterests =
    matchedInterestsOverride && matchedInterestsOverride.length > 0
      ? matchedInterestsOverride
      : p.specialInterests && p.specialInterests.length > 0
      ? p.specialInterests
      : p.interests || [];
  const eventsLabel =
    matchedEventsOverride && matchedEventsOverride.length > 0
      ? matchedEventsOverride.slice(0, 2).join(' & ')
      : lastCheckIn;
  const clubsLabel =
    matchedClubsOverride && matchedClubsOverride.length > 0
      ? matchedClubsOverride.slice(0, 2).join(' & ')
      : lastCheckIn;
  const interests =
    combinedInterests.length > 0
      ? combinedInterests.slice(0, 3).join(', ')
      : matchedEventsOverride && matchedEventsOverride.length > 0
      ? matchedEventsOverride.slice(0, 2).join(' & ')
      : matchedClubsOverride && matchedClubsOverride.length > 0
      ? matchedClubsOverride.slice(0, 2).join(' & ')
      : 'making cool stuff';

  return templateBody
    .replace(/\{FirstName\}/g, firstName)
    .replace(/\{StaffName\}/g, staffFirstName || 'the team')
    .replace(/\{LastCheckIn\}/g, lastCheckIn)
    .replace(/\{LastDate\}/g, lastDate)
    .replace(/\{Interests\}/g, interests)
    .replace(/\{Events\}/g, eventsLabel)
    .replace(/\{Club\}/g, clubsLabel);
}

function getDefaultTemplateForParticipant(
  p: RetentionParticipant,
  templates: RetentionMessageTemplate[],
  isOutreachMode = false,
  isClubReport = false
): RetentionMessageTemplate {
  const list = templates.length > 0 ? templates : DEFAULT_MESSAGE_TEMPLATES;
  if (isOutreachMode && isClubReport) {
    return (
      list.find((t) => t.id === 'outreach-club-invite') ||
      list.find((t) => t.buckets?.includes('club')) ||
      list.find((t) => t.id === 'outreach-event-invite') ||
      list[0]
    );
  }
  if (isOutreachMode) {
    return (
      list.find((t) => t.id === 'outreach-event-invite') ||
      list.find((t) => t.buckets?.includes('outreach')) ||
      list[0]
    );
  }
  if (p.bucket === 'hot' && p.returnedSinceOutreach) {
    return list.find((t) => t.id === 'hot-returned') || list[0];
  }
  if (p.bucket === 'hot') {
    return list.find((t) => t.id === 'hot-followup') || list[0];
  }
  if (p.bucket === 'new') {
    return list.find((t) => t.id === 'new-welcome') || list.find((t) => t.buckets?.includes('new')) || list[0];
  }
  if (p.bucket === 'lqbnt') {
    return list.find((t) => t.id === 'lqbnt-reconnect') || list.find((t) => t.buckets?.includes('lqbnt')) || list[0];
  }
  if (p.bucket === 'atbnty') {
    return list.find((t) => t.id === 'atbnty-winback') || list.find((t) => t.buckets?.includes('atbnty')) || list[0];
  }
  return list.find((t) => t.id === 'lmbnt-checkin') || list.find((t) => t.buckets?.includes('lmbnt')) || list[0];
}

function funnelBadgeClasses(stage: FunnelStage): string {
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

interface StaffAttendanceReportsTabProps {
  staffMember: MemberProfile | null | undefined;
  viewMode?: 'retention' | 'outreach' | 'contacts';
}

export function StaffAttendanceReportsTab({
  staffMember,
  viewMode = 'retention',
}: StaffAttendanceReportsTabProps) {
  const isContactsMode = viewMode === 'contacts';
  const isOutreachMode = viewMode === 'outreach';
  const needsAllAccounts = isContactsMode || isOutreachMode;

  const {
    contacts: sharedContacts,
    outreach: sharedOutreach,
    activityMeta: sharedActivityMeta,
    statuses: syncStatuses,
    refreshModule,
    updateContactsSlice,
  } = useStaffData();

  const contactsSyncStatus = syncStatuses.contacts;
  const outreachSyncStatus = syncStatuses.outreach;

  const participants = useMemo<RetentionParticipant[]>(() => {
    const all = sharedContacts.participants || [];
    if (needsAllAccounts) return all;
    return all.filter(
      (p) => p.bucket !== 'active' && p.bucket !== 'snoozed' && p.bucket !== 'nope'
    );
  }, [sharedContacts.participants, needsAllAccounts]);

  const summary = sharedContacts.summary;
  const generatedAt = sharedContacts.generatedAt;
  const isCached = sharedContacts.cached;
  const missingFields = sharedContacts.missingFields;
  const loadError = contactsSyncStatus.error;
  const isLoading =
    (contactsSyncStatus.state === 'idle' || contactsSyncStatus.state === 'syncing') &&
    sharedContacts.participants.length === 0 &&
    !loadError;
  const isRefreshing =
    contactsSyncStatus.state === 'syncing' && sharedContacts.participants.length > 0;

  // Queue & Filter State
  const [activeQueue, setActiveQueue] = useState<QueueTab>('hot');
  const [activeOutreachReport, setActiveOutreachReport] = useState<OutreachReportTab>('interests');
  const [selectedOutreachInterests, setSelectedOutreachInterests] = useState<string[]>([]);
  const [interestMatchMode, setInterestMatchMode] = useState<InterestMatchMode>('any');
  const [excludeNopeInOutreach, setExcludeNopeInOutreach] = useState<boolean>(true);
  const [isInterestDropdownOpen, setIsInterestDropdownOpen] = useState<boolean>(false);
  const [interestDropdownSearch, setInterestDropdownSearch] = useState<string>('');
  // Unified Outreach Events Targeting State (hydrated from StaffDataContext)
  const outreachEvents = sharedOutreach.events;
  const isLoadingOutreachEvents =
    (outreachSyncStatus.state === 'idle' || outreachSyncStatus.state === 'syncing') &&
    outreachEvents.length === 0;
  const [selectedOutreachEventIds, setSelectedOutreachEventIds] = useState<string[]>([]);
  const [eventMatchMode, setEventMatchMode] = useState<InterestMatchMode>('any');
  const [eventAttendanceFilter, setEventAttendanceFilter] = useState<'all' | 'attended' | 'not_attended'>('all');
  const [outreachCombineMode, setOutreachCombineMode] = useState<'union' | 'intersection'>('union');
  const [isEventDropdownOpen, setIsEventDropdownOpen] = useState<boolean>(false);
  const [eventDropdownSearch, setEventDropdownSearch] = useState<string>('');
  const [eventRegistrationsById, setEventRegistrationsById] = useState<
    Record<string, OutreachEventRegistrationsBucket>
  >({});
  const [isLoadingEventRegistrations, setIsLoadingEventRegistrations] = useState<boolean>(false);
  // Club Report State (Outreach Reports -> Club Report, hydrated from StaffDataContext)
  const outreachClubs = sharedOutreach.clubs;
  const isLoadingOutreachClubs =
    (outreachSyncStatus.state === 'idle' || outreachSyncStatus.state === 'syncing') &&
    outreachClubs.length === 0;
  const outreachClubsError = sharedOutreach.clubsError;
  const [selectedOutreachClubIds, setSelectedOutreachClubIds] = useState<string[]>([]);
  const [isClubDropdownOpen, setIsClubDropdownOpen] = useState<boolean>(false);
  const [clubDropdownSearch, setClubDropdownSearch] = useState<string>('');
  const [collapsedClubGroups, setCollapsedClubGroups] = useState<
    Partial<Record<OutreachClubGroupKey, boolean>>
  >({});
  const isClubReportActive = isOutreachMode && activeOutreachReport === 'clubs';
  const [verifiedFilter, setVerifiedFilter] = useState<VerifiedFilter>(
    isContactsMode || isOutreachMode ? 'All' : 'Known'
  );
  const [minorFilter, setMinorFilter] = useState<MinorFilter>(
    isContactsMode ? 'all' : 'exclude_minors'
  );
  const [funnelFilter, setFunnelFilter] = useState<FunnelFilter>('All');
  const [pointOfContactFilter, setPointOfContactFilter] = useState<string>('All');
  const [specialInterestFilter, setSpecialInterestFilter] = useState<string>('All');
  const [interestFilterPresence, setInterestFilterPresence] = useState<'all' | 'has_any' | 'none'>('all');
  const [selectedFilterInterests, setSelectedFilterInterests] = useState<string[]>([]);
  const [filterInterestMatchMode, setFilterInterestMatchMode] = useState<InterestMatchMode>('any');
  const [isFilterInterestPopoverOpen, setIsFilterInterestPopoverOpen] = useState<boolean>(false);
  const [filterInterestSearch, setFilterInterestSearch] = useState<string>('');
  const [outreachRecencyFilter, setOutreachRecencyFilter] = useState<OutreachRecencyFilter>('all');
  const [contactsStatusFilter, setContactsStatusFilter] = useState<ContactsStatusFilter>('all');
  const [listSort, setListSort] = useState<ListSortKey>(
    isContactsMode ? 'name' : isOutreachMode ? 'outreach_oldest' : 'default'
  );
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [minorOutreachConfirmed, setMinorOutreachConfirmed] = useState<boolean>(false);

  // Per-staff toggle for which fields show in Row Preview / Inline Editing vs Expanded View Only
  const [previewFields, setPreviewFields] =
    useState<Record<PreviewFieldKey, boolean>>(DEFAULT_PREVIEW_FIELDS);
  const [isPreviewFieldsOpen, setIsPreviewFieldsOpen] = useState<boolean>(false);

  // Live Neon Interests (Field 81), Special Interests (Field 132), & Point of Contact options from StaffDataContext
  const pointOfContactOptions = useMemo<SpecialInterestOption[]>(() => {
    const base: SpecialInterestOption[] = Array.isArray(
      sharedContacts.fieldMeta?.pointOfContact?.options
    )
      ? sharedContacts.fieldMeta.pointOfContact.options
      : [];
    const seen = new Set(base.map((o) => o.name.toLowerCase()));
    const merged = [...base];
    for (const p of sharedContacts.participants || []) {
      const poc = (p.pointOfContact || '').trim();
      if (poc && !seen.has(poc.toLowerCase())) {
        seen.add(poc.toLowerCase());
        merged.push({ id: poc, name: poc });
      }
    }
    return merged;
  }, [sharedContacts.fieldMeta, sharedContacts.participants]);

  const selfInterestOptions = useMemo<SpecialInterestOption[]>(() => {
    const opts = sharedContacts.fieldMeta?.interests?.options;
    return Array.isArray(opts) && opts.length > 0 ? opts : NEON_INTEREST_OPTIONS;
  }, [sharedContacts.fieldMeta?.interests?.options]);
  const [extraSpecialInterestOptions, setExtraSpecialInterestOptions] = useState<SpecialInterestOption[]>([]);
  const specialInterestOptions = useMemo<SpecialInterestOption[]>(() => {
    const base: SpecialInterestOption[] = Array.isArray(
      sharedContacts.fieldMeta?.specialInterests?.options
    )
      ? sharedContacts.fieldMeta.specialInterests.options
      : [];
    if (extraSpecialInterestOptions.length === 0) return base;
    const seen = new Set(base.map((o) => o.name.toLowerCase()));
    const merged = [...base];
    for (const opt of extraSpecialInterestOptions) {
      if (!seen.has(opt.name.toLowerCase())) {
        seen.add(opt.name.toLowerCase());
        merged.push(opt);
      }
    }
    return merged;
  }, [sharedContacts.fieldMeta?.specialInterests?.options, extraSpecialInterestOptions]);
  const setSpecialInterestOptions = useCallback(
    (updater: SpecialInterestOption[] | ((prev: SpecialInterestOption[]) => SpecialInterestOption[])) => {
      setExtraSpecialInterestOptions((prev) =>
        typeof updater === 'function' ? updater(prev) : updater
      );
    },
    []
  );
  const [specialInterestsModal, setSpecialInterestsModal] = useState<{
    participant: RetentionParticipant;
    settingFunnelStage: boolean;
  } | null>(null);
  const [selectedSpecialInterests, setSelectedSpecialInterests] = useState<string[]>([]);
  const [newSpecialInterestInput, setNewSpecialInterestInput] = useState<string>('');
  const [isAddingSpecialInterest, setIsAddingSpecialInterest] = useState<boolean>(false);
  const [isSavingSpecialInterests, setIsSavingSpecialInterests] = useState<boolean>(false);

  // Row Interaction State
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [savingAccountIds, setSavingAccountIds] = useState<Record<string, boolean>>({});
  const [photoModalTarget, setPhotoModalTarget] = useState<RetentionParticipant | null>(null);
  const [photoUrlDraft, setPhotoUrlDraft] = useState<string>('');

  // Quick Staff Notes Modal (for row icon click)
  const [notesModalTarget, setNotesModalTarget] = useState<RetentionParticipant | null>(null);
  const [notesModalDraft, setNotesModalDraft] = useState<string>('');

  // Staff-only Secret Bubble Manager Modal & auxiliary directory lookup for cross-jumping to Active friends
  const [secretBubbleTargetId, setSecretBubbleTargetId] = useState<string | null>(null);
  const [extraContactsById, setExtraContactsById] = useState<Record<string, RetentionParticipant>>({});

  // Multi-row Bulk Selection & Bulk Edit Modal state
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  // Google Voice Helper Extension detection & settings modal
  const [gvHelperVersion, setGvHelperVersion] = useState<string | null>(() => getGoogleVoiceHelperVersion());
  const [gvAccountIndex, setGvAccountIndex] = useState<string>(() => getGoogleVoiceAccountIndex());
  const [isGvHelperModalOpen, setIsGvHelperModalOpen] = useState<boolean>(false);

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
  const [lastSelectedAccountId, setLastSelectedAccountId] = useState<string | null>(null);
  const [bulkEditModalTab, setBulkEditModalTab] = useState<BulkEditTab | null>(null);

  // Per-Staff Personal Templates State
  const [templates, setTemplates] = useState<RetentionMessageTemplate[]>(DEFAULT_MESSAGE_TEMPLATES);
  const [hasCustomTemplates, setHasCustomTemplates] = useState<boolean>(false);
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState<boolean>(false);
  const [templateEditorDrafts, setTemplateEditorDrafts] = useState<RetentionMessageTemplate[]>([]);
  const [isSavingTemplates, setIsSavingTemplates] = useState<boolean>(false);

  // Google Voice Outreach Drawer State
  const [drawerParticipantId, setDrawerParticipantId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(DEFAULT_MESSAGE_TEMPLATES[0].id);
  const [messageDraft, setMessageDraft] = useState<string>('');
  const [drawerStaffNotesDraft, setDrawerStaffNotesDraft] = useState<string>('');
  const [isSavingDrawerNotes, setIsSavingDrawerNotes] = useState<boolean>(false);
  const [outreachChannel, setOutreachChannel] = useState<OutreachChannel>('text');
  const [outreachNote, setOutreachNote] = useState<string>('');
  const [customCooldownDays, setCustomCooldownDays] = useState<number>(30);
  const [copiedState, setCopiedState] = useState<'message' | 'phone' | null>(null);
  const [isSubmittingDrawer, setIsSubmittingDrawer] = useState<boolean>(false);

  // Staff System User ID resolution (hydrated from StaffDataContext activityMeta)
  const neonSystemUsers = sharedActivityMeta.systemUsers;
  const staffSystemUserId = useMemo<string | undefined>(() => {
    if (!staffMember || neonSystemUsers.length === 0) return undefined;
    const last = (staffMember.lastName || '').trim().toLowerCase();
    const first = (staffMember.firstName || '').trim().toLowerCase();
    const pref = (staffMember.preferredName || '').trim().toLowerCase();
    const matched = neonSystemUsers.find(
      (u) =>
        u.lastName.toLowerCase() === last &&
        (u.firstName.toLowerCase() === first || (pref && u.firstName.toLowerCase() === pref))
    );
    return matched?.id;
  }, [staffMember, neonSystemUsers]);

  // Create New Participant Account Modal & Reward Buddy Bucks Modal state
  const [isCreateAccountModalOpen, setIsCreateAccountModalOpen] = useState<boolean>(false);
  const [createAccountPrefill, setCreateAccountPrefill] = useState<string>('');
  const [rewardBucksTargetId, setRewardBucksTargetId] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  // Preferred-name-first staff display names
  const staffFirstName = useMemo(() => {
    if (!staffMember) return 'the team';
    return (
      staffMember.preferredName?.trim() ||
      staffMember.firstName?.trim() ||
      staffMember.name?.trim().split(' ')[0] ||
      'the team'
    );
  }, [staffMember]);

  const staffDisplayName = useMemo(() => {
    if (!staffMember) return 'Staff';
    if (staffMember.preferredName && staffMember.lastName) {
      return `${staffMember.preferredName} ${staffMember.lastName}`;
    }
    return staffMember.name || staffMember.preferredName || 'Staff';
  }, [staffMember]);

  const staffStorageId = useMemo(() => {
    return staffMember?.accountId || staffMember?.email || staffMember?.name || 'default-staff';
  }, [staffMember]);

  // Load saved Preview/Inline vs Expanded field visibility preferences per staff member
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`sm_report_preview_fields_v1_${staffStorageId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setPreviewFields({ ...DEFAULT_PREVIEW_FIELDS, ...parsed });
        }
      }
    } catch (_) {}
  }, [staffStorageId]);

  const updatePreviewFields = useCallback(
    (updater: (prev: Record<PreviewFieldKey, boolean>) => Record<PreviewFieldKey, boolean>) => {
      setPreviewFields((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(`sm_report_preview_fields_v1_${staffStorageId}`, JSON.stringify(next));
        } catch (_) {}
        return next;
      });
    },
    [staffStorageId]
  );

  const togglePreviewField = useCallback(
    (key: PreviewFieldKey) => {
      updatePreviewFields((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    [updatePreviewFields]
  );

  const inlineFieldCount = useMemo(
    () => PREVIEW_FIELD_DEFS.filter((d) => previewFields[d.key]).length,
    [previewFields]
  );

  // Load this staff member's personal mail-merge templates
  useEffect(() => {
    let active = true;
    fetchStaffRetentionTemplates(staffStorageId).then((saved) => {
      if (!active) return;
      if (saved && saved.length > 0) {
        setTemplates(saved);
        setHasCustomTemplates(true);
      } else {
        setTemplates(DEFAULT_MESSAGE_TEMPLATES);
        setHasCustomTemplates(false);
      }
    });
    return () => {
      active = false;
    };
  }, [staffStorageId]);

  // Ensure shared slices are hydrated if user landed directly on this tab before Master Sync ran
  const loadReports = useCallback(
    async (forceRefresh = false) => {
      await refreshModule('contacts', forceRefresh);
      if (forceRefresh) {
        showToast(
          'success',
          isContactsMode
            ? 'Contacts refreshed live from Neon One.'
            : isOutreachMode
            ? 'Outreach reports refreshed live from Neon One.'
            : 'Retention reports refreshed live from Neon One.'
        );
      }
    },
    [refreshModule, showToast, isContactsMode, isOutreachMode]
  );

  useEffect(() => {
    if (contactsSyncStatus.state === 'idle' && sharedContacts.participants.length === 0) {
      refreshModule('contacts', false);
    }
    if (syncStatuses.activityMeta.state === 'idle' && neonSystemUsers.length === 0) {
      refreshModule('activityMeta', false);
    }
  }, [
    contactsSyncStatus.state,
    sharedContacts.participants.length,
    syncStatuses.activityMeta.state,
    neonSystemUsers.length,
    refreshModule,
  ]);

  // On initial load in Retention mode, if Hot Leads has 0 people, default smoothly to New or Month
  const hasAutoSelectedQueueRef = useRef(false);
  useEffect(() => {
    if (needsAllAccounts || hasAutoSelectedQueueRef.current || !summary) return;
    hasAutoSelectedQueueRef.current = true;
    if (summary.counts.hot === 0) {
      const nextQueue: QueueTab | null =
        (summary.counts.new || 0) > 0 ? 'new' : summary.counts.lmbnt > 0 ? 'lmbnt' : null;
      if (nextQueue) {
        const timer = window.setTimeout(() => {
          setActiveQueue((prev) => (prev === 'hot' ? nextQueue : prev));
        }, 0);
        return () => window.clearTimeout(timer);
      }
    }
  }, [needsAllAccounts, summary]);

  // Refresh Outreach Events / Clubs via shared StaffDataContext
  const loadOutreachEventsList = useCallback(
    async (forceRefresh = false) => {
      if (!isOutreachMode) return;
      await refreshModule('outreach', forceRefresh);
    },
    [isOutreachMode, refreshModule]
  );

  const loadOutreachClubsList = useCallback(
    async (forceRefresh = false) => {
      if (!isOutreachMode) return;
      await refreshModule('outreach', forceRefresh);
    },
    [isOutreachMode, refreshModule]
  );

  useEffect(() => {
    if (isOutreachMode && outreachSyncStatus.state === 'idle' && outreachEvents.length === 0) {
      refreshModule('outreach', false);
    }
  }, [isOutreachMode, outreachSyncStatus.state, outreachEvents.length, refreshModule]);

  // Lazily fetch registrations for any newly-selected Neon event IDs
  useEffect(() => {
    if (!isOutreachMode || selectedOutreachEventIds.length === 0) return;
    const missing = selectedOutreachEventIds.filter((id) => !eventRegistrationsById[id]);
    if (missing.length === 0) return;

    let active = true;
    setIsLoadingEventRegistrations(true);
    fetchOutreachEventRegistrations(missing, false)
      .then((res) => {
        if (!active) return;
        if (res.success && res.events) {
          setEventRegistrationsById((prev) => ({ ...prev, ...res.events }));
        } else if (res.error) {
          showToast('error', res.error);
        }
      })
      .finally(() => {
        if (active) setIsLoadingEventRegistrations(false);
      });

    return () => {
      active = false;
    };
  }, [isOutreachMode, selectedOutreachEventIds, eventRegistrationsById, showToast]);

  const outreachEventsById = useMemo(() => {
    const map = new Map<string, OutreachEventOption>();
    for (const ev of outreachEvents) {
      map.set(ev.id, ev);
    }
    return map;
  }, [outreachEvents]);

  const filteredDropdownEvents = useMemo(() => {
    const q = eventDropdownSearch.trim().toLowerCase();
    if (!q) return outreachEvents;
    return outreachEvents.filter((ev) =>
      `${ev.name} ${ev.startDateFormatted} ${ev.category || ''} ${ev.id}`.toLowerCase().includes(q)
    );
  }, [outreachEvents, eventDropdownSearch]);

  const getMatchedEventsForAccount = useCallback(
    (accountId: string): Array<{ eventId: string; eventName: string; attended: boolean }> => {
      if (selectedOutreachEventIds.length === 0) return [];
      const matches: Array<{ eventId: string; eventName: string; attended: boolean }> = [];
      for (const evId of selectedOutreachEventIds) {
        const bucket = eventRegistrationsById[evId];
        if (!bucket) continue;
        const reg = bucket.registrants.find((r) => r.accountId === accountId);
        if (!reg) continue;
        if (eventAttendanceFilter === 'attended' && !reg.attended) continue;
        if (eventAttendanceFilter === 'not_attended' && reg.attended) continue;
        matches.push({
          eventId: evId,
          eventName: outreachEventsById.get(evId)?.name || `Event #${evId}`,
          attended: reg.attended,
        });
      }
      return matches;
    },
    [selectedOutreachEventIds, eventRegistrationsById, eventAttendanceFilter, outreachEventsById]
  );

  const outreachClubsById = useMemo(() => {
    const map = new Map<string, OutreachClubBucket>();
    for (const club of outreachClubs) {
      map.set(club.id, club);
    }
    return map;
  }, [outreachClubs]);

  const filteredDropdownClubs = useMemo(() => {
    const q = clubDropdownSearch.trim().toLowerCase();
    if (!q) return outreachClubs;
    return outreachClubs.filter((club) =>
      `${club.name} ${club.checkInSubjects.join(' ')} ${club.membershipLevels.map((m) => m.name).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [outreachClubs, clubDropdownSearch]);

  // Aggregate per-account club matches across selected club(s) (deduplicated into highest-priority group)
  const clubMatchesByAccountId = useMemo(() => {
    const map = new Map<string, AggregatedAccountClubMatch>();
    if (!isClubReportActive || selectedOutreachClubIds.length === 0) return map;

    for (const clubId of selectedOutreachClubIds) {
      const club = outreachClubsById.get(clubId);
      if (!club) continue;

      for (const rec of club.records) {
        const existing = map.get(rec.accountId);
        const recCheckedInThisWeek = isClubRecordCheckedInThisWeek(rec);
        const recGroup = resolveClubRecordGroup(rec);
        const item = { ...rec, group: recGroup, checkedInThisWeek: recCheckedInThisWeek, clubId: club.id, clubName: club.name };
        if (!existing) {
          map.set(rec.accountId, {
            accountId: rec.accountId,
            group: recGroup,
            clubs: [item],
            totalClubCheckIns: rec.clubCheckInCount,
            lastClubCheckInDate: rec.lastClubCheckInDate,
            lastClubCheckInDateFormatted: rec.lastClubCheckInDateFormatted,
            daysSinceLastClubCheckIn: rec.daysSinceLastClubCheckIn,
            primaryClubName: club.name,
            isActiveClubMember: rec.isActiveClubMember,
            checkedInThisWeek: recCheckedInThisWeek,
          });
        } else {
          existing.clubs.push(item);
          existing.totalClubCheckIns += rec.clubCheckInCount;
          existing.isActiveClubMember = existing.isActiveClubMember || rec.isActiveClubMember;
          existing.checkedInThisWeek = existing.checkedInThisWeek || recCheckedInThisWeek;
          if (CLUB_GROUP_PRIORITY[recGroup] < CLUB_GROUP_PRIORITY[existing.group]) {
            existing.group = recGroup;
          }
          if (
            rec.lastClubCheckInDate &&
            (!existing.lastClubCheckInDate || rec.lastClubCheckInDate > existing.lastClubCheckInDate)
          ) {
            existing.lastClubCheckInDate = rec.lastClubCheckInDate;
            existing.lastClubCheckInDateFormatted = rec.lastClubCheckInDateFormatted;
            existing.daysSinceLastClubCheckIn = rec.daysSinceLastClubCheckIn;
          }
          if (club.name.localeCompare(existing.primaryClubName) < 0) {
            existing.primaryClubName = club.name;
          }
        }
      }
    }

    return map;
  }, [isClubReportActive, selectedOutreachClubIds, outreachClubsById]);

  // Reset pagination whenever filters/search/sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    verifiedFilter,
    minorFilter,
    funnelFilter,
    pointOfContactFilter,
    specialInterestFilter,
    interestFilterPresence,
    selectedFilterInterests,
    filterInterestMatchMode,
    outreachRecencyFilter,
    contactsStatusFilter,
    activeOutreachReport,
    selectedOutreachInterests,
    interestMatchMode,
    selectedOutreachEventIds,
    selectedOutreachClubIds,
    eventMatchMode,
    eventAttendanceFilter,
    outreachCombineMode,
    excludeNopeInOutreach,
    listSort,
    searchQuery,
    activeQueue,
  ]);

  // Helper to apply an updated participant from server response into local state
  const applyServerUpdate = useCallback(
    (
      accountId: string,
      updatedParticipant: RetentionParticipant | null | undefined,
      updatedSummary: RetentionReportsSummary | null | undefined
    ) => {
      updateContactsSlice((prev) => {
        let nextParticipants = prev.participants;
        if (updatedParticipant) {
          const exists = prev.participants.some((p) => p.accountId === accountId);
          nextParticipants = exists
            ? prev.participants.map((p) => (p.accountId === accountId ? updatedParticipant : p))
            : [updatedParticipant, ...prev.participants];
        }
        return {
          ...prev,
          participants: nextParticipants,
          summary: updatedSummary || prev.summary,
        };
      });
    },
    [updateContactsSlice]
  );

  // Generic quick inline update handler
  const handleQuickUpdate = async (
    participant: RetentionParticipant,
    patch: Omit<RetentionUpdateInput, 'accountId' | 'staffName' | 'staffSystemUserId'>,
    successMessage: string
  ) => {
    const id = participant.accountId;
    setSavingAccountIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await updateRetentionParticipant({
        accountId: id,
        staffName: staffDisplayName,
        staffSystemUserId,
        reportSource: participant.bucket,
        ...patch,
      });

      if (!res.success) {
        showToast('error', res.error || 'Failed to update Neon One.');
        return false;
      }

      applyServerUpdate(id, res.participant, res.summary);
      showToast('success', successMessage);
      return true;
    } finally {
      setSavingAccountIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  // Enforces mandatory Special Interest selection whenever setting Funnel Stage = "Special Interests"
  const handleFunnelStageSelect = (participant: RetentionParticipant, nextStage: FunnelStage) => {
    if (nextStage === 'Special Interests') {
      setSpecialInterestsModal({ participant, settingFunnelStage: true });
      setSelectedSpecialInterests([...(participant.specialInterests || [])]);
      setNewSpecialInterestInput('');
      return;
    }
    const isMarkingNope = nextStage === 'Nope';
    handleQuickUpdate(
      participant,
      {
        funnelStage: nextStage,
        logOutreach: isMarkingNope,
        outcomeLabel: isMarkingNope ? 'Marked Nope' : undefined,
        outreachChannel: isMarkingNope ? 'other' : undefined,
      },
      isMarkingNope
        ? `🚫 Marked ${participant.name} as Nope & logged activity in Neon One.`
        : nextStage
        ? `${participant.name} moved to Funnel Stage "${nextStage}".`
        : `Cleared Funnel Stage for ${participant.name}.`
    );
  };

  const openSpecialInterestsEditor = (participant: RetentionParticipant, settingFunnelStage = false) => {
    setSpecialInterestsModal({ participant, settingFunnelStage });
    setSelectedSpecialInterests([...(participant.specialInterests || [])]);
    setNewSpecialInterestInput('');
  };

  const handleAddNewSpecialInterestOption = async () => {
    const clean = newSpecialInterestInput.trim();
    if (!clean) return;
    setIsAddingSpecialInterest(true);
    try {
      const res = await addSpecialInterestOption(clean);
      if (!res.success) {
        showToast('error', res.error || 'Could not add new Special Interest in Neon One.');
        return;
      }
      if (res.options && res.options.length > 0) {
        setSpecialInterestOptions(res.options);
      } else if (res.option?.name) {
        setSpecialInterestOptions((prev) =>
          prev.some((o) => o.name.toLowerCase() === res.option!.name.toLowerCase())
            ? prev
            : [...prev, res.option!]
        );
      }
      const addedName = res.option?.name || clean;
      setSelectedSpecialInterests((prev) =>
        prev.some((s) => s.toLowerCase() === addedName.toLowerCase()) ? prev : [...prev, addedName]
      );
      setNewSpecialInterestInput('');
      showToast(
        'success',
        res.alreadyExists
          ? `"${addedName}" is already in Neon One — selected it for you.`
          : `Added "${addedName}" to Neon One Special Interests & selected it!`
      );
    } finally {
      setIsAddingSpecialInterest(false);
    }
  };

  const handleSaveSpecialInterestsModal = async () => {
    if (!specialInterestsModal) return;
    const { participant, settingFunnelStage } = specialInterestsModal;
    const requireAtLeastOne = settingFunnelStage || participant.funnelStage === 'Special Interests';

    if (requireAtLeastOne && selectedSpecialInterests.length === 0) {
      showToast('error', 'Please pick at least one Special Interest before saving.');
      return;
    }

    setIsSavingSpecialInterests(true);
    try {
      const ok = await handleQuickUpdate(
        participant,
        {
          ...(settingFunnelStage ? { funnelStage: 'Special Interests' as FunnelStage } : {}),
          specialInterests: selectedSpecialInterests,
        },
        settingFunnelStage
          ? `⭐ Moved ${participant.name} to Special Interests (${selectedSpecialInterests.join(', ')}).`
          : `⭐ Updated Special Interests for ${participant.name}.`
      );
      if (ok) {
        setSpecialInterestsModal(null);
      }
    } finally {
      setIsSavingSpecialInterests(false);
    }
  };

  // Open Outreach Drawer for a participant
  const openDrawer = (participant: RetentionParticipant) => {
    const defaultTpl = getDefaultTemplateForParticipant(
      participant,
      templates,
      isOutreachMode,
      isClubReportActive
    );
    const matchedInterests =
      isOutreachMode && !isClubReportActive && selectedOutreachInterests.length > 0
        ? [
            ...(participant.specialInterests || []),
            ...(participant.interests || []),
          ].filter((item, idx, arr) => {
            const lower = item.toLowerCase();
            return (
              selectedOutreachInterests.some((sel) => sel.toLowerCase() === lower) &&
              arr.findIndex((x) => x.toLowerCase() === lower) === idx
            );
          })
        : undefined;
    const matchedEvents =
      isOutreachMode && !isClubReportActive && selectedOutreachEventIds.length > 0
        ? getMatchedEventsForAccount(participant.accountId).map((m) => m.eventName)
        : undefined;
    const matchedClubs =
      isClubReportActive && selectedOutreachClubIds.length > 0
        ? clubMatchesByAccountId.get(participant.accountId)?.clubs.map((c) => c.clubName) ||
          selectedOutreachClubIds
            .map((id) => outreachClubsById.get(id)?.name)
            .filter((n): n is string => Boolean(n))
        : undefined;
    setDrawerParticipantId(participant.accountId);
    setSelectedTemplateId(defaultTpl.id);
    setMessageDraft(
      fillTemplate(
        defaultTpl.body,
        participant,
        staffFirstName,
        matchedInterests,
        matchedEvents,
        matchedClubs
      )
    );
    setDrawerStaffNotesDraft(participant.staffNotes || '');
    setOutreachChannel(participant.phone ? 'text' : 'email');
    setOutreachNote('');
    setCustomCooldownDays(participant.recommendedCooldownDays || 30);
    setCopiedState(null);
    setMinorOutreachConfirmed(false);
  };

  const participantsById = useMemo(() => {
    const map = new Map<string, RetentionParticipant>();
    for (const extra of Object.values(extraContactsById)) {
      map.set(extra.accountId, extra);
    }
    for (const p of participants) {
      map.set(p.accountId, p);
    }
    return map;
  }, [participants, extraContactsById]);

  const drawerParticipant = useMemo(
    () => (drawerParticipantId ? participantsById.get(drawerParticipantId) || null : null),
    [participantsById, drawerParticipantId]
  );

  const secretBubbleTarget = useMemo(
    () => (secretBubbleTargetId ? participantsById.get(secretBubbleTargetId) || null : null),
    [participantsById, secretBubbleTargetId]
  );

  const rewardBucksTarget = useMemo(
    () => (rewardBucksTargetId ? participantsById.get(rewardBucksTargetId) || null : null),
    [participantsById, rewardBucksTargetId]
  );

  // Jump straight to any connected Buddy or Secret Bubble contact's Outreach drawer (loads from cached directory if not in current queue)
  const handleJumpToContact = useCallback(
    async (targetAccountId: string) => {
      const existing =
        participantsById.get(targetAccountId) ||
        sharedContacts.participants.find((c) => c.accountId === targetAccountId);
      if (existing) {
        if (!participantsById.has(targetAccountId)) {
          setExtraContactsById((prev) => ({ ...prev, [existing.accountId]: existing }));
        }
        openDrawer(existing);
        return;
      }
      try {
        const res = await fetchRetentionReports(false, true);
        if (res.success && Array.isArray(res.participants)) {
          const found = res.participants.find((c) => c.accountId === targetAccountId);
          if (found) {
            setExtraContactsById((prev) => ({ ...prev, [found.accountId]: found }));
            openDrawer(found);
            return;
          }
        }
        showToast('error', `Could not find Neon account #${targetAccountId}.`);
      } catch (_) {
        showToast('error', `Failed to load contact #${targetAccountId}.`);
      }
    },
    [participantsById, sharedContacts.participants, showToast]
  );

  const handleSecretBubbleUpdated = useCallback(
    (
      updates: Array<{
        accountId: string;
        participant?: RetentionParticipant | null;
        secretBubble?: SecretBubbleConnection[];
      }>
    ) => {
      updateContactsSlice((prev) => ({
        ...prev,
        participants: prev.participants.map((p) => {
          const match = updates.find((u) => u.accountId === p.accountId);
          if (!match) return p;
          if (match.participant) return match.participant;
          if (match.secretBubble) return { ...p, secretBubble: match.secretBubble };
          return p;
        }),
      }));
      setExtraContactsById((prev) => {
        const next = { ...prev };
        for (const u of updates) {
          if (u.participant && next[u.accountId]) {
            next[u.accountId] = u.participant;
          } else if (u.secretBubble && next[u.accountId]) {
            next[u.accountId] = { ...next[u.accountId], secretBubble: u.secretBubble };
          }
        }
        return next;
      });
    },
    [updateContactsSlice]
  );

  // Clear row selection when switching retention queues or outreach report tabs
  useEffect(() => {
    setSelectedAccountIds([]);
    setLastSelectedAccountId(null);
  }, [activeQueue, activeOutreachReport]);

  const selectedIdSet = useMemo(() => new Set(selectedAccountIds), [selectedAccountIds]);

  const selectedParticipantsList = useMemo(
    () =>
      selectedAccountIds
        .map((id) => participantsById.get(id))
        .filter((p): p is RetentionParticipant => Boolean(p)),
    [selectedAccountIds, participantsById]
  );

  const handleBulkUpdated = useCallback(
    (
      updatedList: RetentionParticipant[],
      updatedSummary: RetentionReportsSummary | null | undefined
    ) => {
      updateContactsSlice((prev) => {
        let nextParticipants = prev.participants;
        if (updatedList.length > 0) {
          const byId = new Map<string, RetentionParticipant>();
          for (const item of updatedList) {
            byId.set(item.accountId, item);
          }
          nextParticipants = prev.participants.map((p) => byId.get(p.accountId) || p);
        }
        return {
          ...prev,
          participants: nextParticipants,
          summary: updatedSummary || prev.summary,
        };
      });
      if (updatedList.length > 0) {
        setExtraContactsById((prev) => {
          const next = { ...prev };
          for (const item of updatedList) {
            if (next[item.accountId]) {
              next[item.accountId] = item;
            }
          }
          return next;
        });
      }
      setSelectedAccountIds([]);
      setLastSelectedAccountId(null);
    },
    [updateContactsSlice]
  );

  // Open Personal Template Manager Modal
  const openTemplateManager = () => {
    setTemplateEditorDrafts(templates.map((t) => ({ ...t })));
    setIsTemplateManagerOpen(true);
  };

  const handleSaveTemplateManager = async () => {
    const cleaned = templateEditorDrafts
      .map((t, idx) => ({
        ...t,
        id: t.id || `tpl_${Date.now()}_${idx}`,
        label: t.label.trim(),
        body: t.body.trim(),
      }))
      .filter((t) => t.label && t.body);

    if (cleaned.length === 0) {
      showToast('error', 'Please keep at least one template with a title and message body.');
      return;
    }

    setIsSavingTemplates(true);
    try {
      const res = await saveStaffRetentionTemplates(staffStorageId, cleaned, staffDisplayName);
      setTemplates(res.templates);
      setHasCustomTemplates(true);
      setIsTemplateManagerOpen(false);

      // Refresh active drawer preview if open
      if (drawerParticipant) {
        const match = res.templates.find((t) => t.id === selectedTemplateId) || res.templates[0];
        if (match) {
          setSelectedTemplateId(match.id);
          setMessageDraft(fillTemplate(match.body, drawerParticipant, staffFirstName));
        }
      }

      if (res.success) {
        showToast('success', `Saved ${staffFirstName}'s personal message templates!`);
      } else {
        showToast('error', res.error || 'Saved locally, but cloud sync had an issue.');
      }
    } finally {
      setIsSavingTemplates(false);
    }
  };

  const handleResetTemplatesToDefault = async () => {
    setIsSavingTemplates(true);
    try {
      await resetStaffRetentionTemplates(staffStorageId);
      setTemplates(DEFAULT_MESSAGE_TEMPLATES);
      setTemplateEditorDrafts(DEFAULT_MESSAGE_TEMPLATES.map((t) => ({ ...t })));
      setHasCustomTemplates(false);
      if (drawerParticipant) {
        const def = getDefaultTemplateForParticipant(drawerParticipant, DEFAULT_MESSAGE_TEMPLATES);
        setSelectedTemplateId(def.id);
        setMessageDraft(fillTemplate(def.body, drawerParticipant, staffFirstName));
      }
      showToast('success', 'Reset your personal templates back to default starter templates.');
    } finally {
      setIsSavingTemplates(false);
    }
  };

  const handleSaveDrawerStaffNotes = async () => {
    if (!drawerParticipant) return;
    setIsSavingDrawerNotes(true);
    try {
      await handleQuickUpdate(
        drawerParticipant,
        { staffNotes: drawerStaffNotesDraft.trim() },
        `Saved Staff Notes for ${drawerParticipant.name} in Neon One.`
      );
    } finally {
      setIsSavingDrawerNotes(false);
    }
  };

  const handleCopyText = async (text: string, type: 'message' | 'phone') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(type);
      setTimeout(() => setCopiedState(null), 2200);
    } catch (_) {
      showToast('error', 'Clipboard copy blocked by browser — please copy manually.');
    }
  };

  const handleOpenGoogleVoiceText = async (participant: RetentionParticipant) => {
    const draft = messageDraft.trim();
    const gvUrl = getGoogleVoiceTextUrl(participant.phone, {
      name: participant.name,
      message: draft,
      accountIndex: gvAccountIndex,
    });
    if (!gvUrl) {
      showToast('error', 'No valid 10-digit phone number on file for Google Voice.');
      return;
    }
    if (draft) {
      try {
        await navigator.clipboard.writeText(draft);
        setCopiedState('message');
        setTimeout(() => setCopiedState(null), 3000);
      } catch (_) {}
    }
    setOutreachChannel('text');
    window.open(gvUrl, '_blank', 'noopener,noreferrer');
    const helperVer = getGoogleVoiceHelperVersion();
    showToast(
      'success',
      helperVer
        ? 'Opening Google Voice — GV Helper will start the message & fill your draft!'
        : 'Message copied to clipboard! Paste & send in Google Voice (or install GV Helper for 1-click compose).'
    );
  };

  const handleDrawerOutcome = async (
    outcome: 'hot' | 'cold' | 'nope' | 'log_only' | 'clear_hot'
  ) => {
    if (!drawerParticipant) return;
    setIsSubmittingDrawer(true);

    try {
      const notesChanged = drawerStaffNotesDraft.trim() !== (drawerParticipant.staffNotes || '').trim();
      const payload: RetentionUpdateInput = {
        accountId: drawerParticipant.accountId,
        logOutreach: true,
        outreachChannel,
        outreachNote: outreachNote.trim() || undefined,
        staffNotes: notesChanged ? drawerStaffNotesDraft.trim() : undefined,
        staffName: staffDisplayName,
        staffSystemUserId,
        reportSource: isOutreachMode
          ? isClubReportActive
            ? 'outreach_clubs'
            : selectedOutreachEventIds.length > 0 && selectedOutreachInterests.length > 0
            ? 'outreach_combined'
            : selectedOutreachEventIds.length > 0
            ? 'outreach_events'
            : 'outreach_interests'
          : drawerParticipant.bucket,
      };

      let toastMsg = '';
      if (outcome === 'hot') {
        payload.leadStatus = 'Hot';
        payload.clearCooldown = true;
        payload.outcomeLabel = 'Marked Hot';
        toastMsg = `🔥 Marked ${drawerParticipant.name} as Hot Lead & logged activity in Neon One.`;
      } else if (outcome === 'cold') {
        payload.leadStatus = 'Cold';
        payload.cooldownDays = customCooldownDays;
        payload.outcomeLabel = `Marked Cold (${customCooldownDays}d)`;
        toastMsg = `❄️ Marked ${drawerParticipant.name} as Cold (${customCooldownDays}d cooldown) & logged activity.`;
      } else if (outcome === 'nope') {
        payload.funnelStage = 'Nope';
        payload.outcomeLabel = 'Marked Nope';
        toastMsg = `🚫 Marked ${drawerParticipant.name} as Nope (excluded) & logged activity.`;
      } else if (outcome === 'clear_hot') {
        payload.leadStatus = '';
        payload.clearCooldown = true;
        payload.outcomeLabel = drawerParticipant.returnedSinceOutreach
          ? 'Graduated Returned Hot Lead'
          : 'Hot Lead Cleared';
        toastMsg = `✅ Cleared Hot Lead status for ${drawerParticipant.name} & logged activity.`;
      } else {
        payload.outcomeLabel = 'Attempt Logged';
        toastMsg = `📝 Logged outreach attempt for ${drawerParticipant.name} in Neon One.`;
      }

      const res = await updateRetentionParticipant(payload);
      if (!res.success) {
        showToast('error', res.error || 'Failed to save outcome to Neon One.');
        return;
      }

      applyServerUpdate(drawerParticipant.accountId, res.participant, res.summary);
      showToast('success', toastMsg);

      // Close drawer if the participant moved out of the current queue (in Retention mode)
      if (
        !needsAllAccounts &&
        (outcome === 'cold' ||
          outcome === 'nope' ||
          outcome === 'clear_hot' ||
          (outcome === 'hot' && activeQueue !== 'hot'))
      ) {
        setDrawerParticipantId(null);
      } else {
        setOutreachNote('');
      }
    } finally {
      setIsSubmittingDrawer(false);
    }
  };

  // Apply Minor safety filter across all queues/directory
  const ageFilteredParticipants = useMemo(() => {
    return participants.filter((p) => {
      if (minorFilter === 'exclude_minors') return !p.isMinor;
      if (minorFilter === 'adults_only') return p.minor === 'No';
      if (minorFilter === 'minors_only') return p.isMinor;
      if (minorFilter === 'minor_unknown') return p.minor === '' || p.minor === 'Unknown';
      return true;
    });
  }, [participants, minorFilter]);

  const hiddenMinorsCount = useMemo(() => {
    return participants.filter((p) => p.isMinor).length;
  }, [participants]);

  // Queue-level counts (respecting Minor filter so tab badges always match visible leads)
  const queueCounts = useMemo(() => {
    const counts = {
      hot: 0,
      new: 0,
      returnedHot: 0,
      needsFollowUpHot: 0,
      lmbnt: 0,
      lqbnt: 0,
      atbnty: 0,
    };
    for (const p of ageFilteredParticipants) {
      if (p.bucket === 'hot') {
        counts.hot++;
        if (p.returnedSinceOutreach) counts.returnedHot++;
        if (p.needsFollowUp) counts.needsFollowUpHot++;
      } else if (p.bucket === 'new') counts.new++;
      else if (p.bucket === 'lmbnt') counts.lmbnt++;
      else if (p.bucket === 'lqbnt') counts.lqbnt++;
      else if (p.bucket === 'atbnty') counts.atbnty++;
    }
    return counts;
  }, [ageFilteredParticipants]);

  // Deduplicated combined Interests (Field 81 Self-Selected + Field 132 Staff-Selected Special Interests)
  const combinedInterestOptions = useMemo(() => {
    const map = new Map<
      string,
      { name: string; inSelf: boolean; inSpecial: boolean; count: number }
    >();

    const upsert = (rawName: string, source: 'self' | 'special') => {
      const clean = rawName.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        if (source === 'self') existing.inSelf = true;
        if (source === 'special') existing.inSpecial = true;
      } else {
        map.set(key, {
          name: clean,
          inSelf: source === 'self',
          inSpecial: source === 'special',
          count: 0,
        });
      }
    };

    for (const opt of selfInterestOptions) upsert(opt.name, 'self');
    for (const opt of specialInterestOptions) upsert(opt.name, 'special');

    // Count matching accounts (respecting current Minor filter & Exclude Nope toggle)
    for (const p of ageFilteredParticipants) {
      if (excludeNopeInOutreach && p.funnelStage === 'Nope') continue;
      const seenForPerson = new Set<string>();
      for (const s of p.interests || []) {
        const clean = s.trim();
        if (!clean) continue;
        upsert(clean, 'self');
        seenForPerson.add(clean.toLowerCase());
      }
      for (const s of p.specialInterests || []) {
        const clean = s.trim();
        if (!clean) continue;
        upsert(clean, 'special');
        seenForPerson.add(clean.toLowerCase());
      }
      for (const k of seenForPerson) {
        const entry = map.get(k);
        if (entry) entry.count++;
      }
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [selfInterestOptions, specialInterestOptions, ageFilteredParticipants, excludeNopeInOutreach]);

  const filteredDropdownInterestOptions = useMemo(() => {
    const q = interestDropdownSearch.trim().toLowerCase();
    if (!q) return combinedInterestOptions;
    return combinedInterestOptions.filter((opt) => opt.name.toLowerCase().includes(q));
  }, [combinedInterestOptions, interestDropdownSearch]);

  // Compute live per-club counts excluding Nope (and respecting active Minor filter) for the Club picker & quick-pick cards
  const clubOptionStatsById = useMemo(() => {
    const allowedIds = new Set(
      ageFilteredParticipants
        .filter((p) => p.funnelStage !== 'Nope')
        .map((p) => p.accountId)
    );
    const map = new Map<
      string,
      {
        thisWeekCount: number;
        memberNotThisWeekCount: number;
        lastMonthCount: number;
        everCount: number;
        total: number;
      }
    >();
    for (const club of outreachClubs) {
      let thisWeekCount = 0;
      let memberNotThisWeekCount = 0;
      let lastMonthCount = 0;
      let everCount = 0;
      for (const rec of club.records) {
        if (!allowedIds.has(rec.accountId)) continue;
        const resolvedGroup = resolveClubRecordGroup(rec);
        if (resolvedGroup === 'checked_in_this_week') thisWeekCount++;
        else if (resolvedGroup === 'club_member') memberNotThisWeekCount++;
        else if (resolvedGroup === 'last_month') lastMonthCount++;
        else everCount++;
      }
      map.set(club.id, {
        thisWeekCount,
        memberNotThisWeekCount,
        lastMonthCount,
        everCount,
        total: thisWeekCount + memberNotThisWeekCount + lastMonthCount + everCount,
      });
    }
    return map;
  }, [outreachClubs, ageFilteredParticipants]);

  // Count how many non-Nope Minors belong to the selected club(s) when currently hidden by Minor filter
  const hiddenClubMinorsCount = useMemo(() => {
    if (!isClubReportActive || selectedOutreachClubIds.length === 0) return 0;
    if (minorFilter !== 'exclude_minors' && minorFilter !== 'adults_only') return 0;
    let count = 0;
    for (const p of participants) {
      if (p.funnelStage === 'Nope') continue;
      if (!p.isMinor) continue;
      if (clubMatchesByAccountId.has(p.accountId)) count++;
    }
    return count;
  }, [isClubReportActive, selectedOutreachClubIds, minorFilter, participants, clubMatchesByAccountId]);

  // Participants in the currently selected queue (or unified Outreach Events & Interests / Club Report, or full Contacts directory)
  const queueParticipants = useMemo(() => {
    if (isOutreachMode) {
      if (activeOutreachReport === 'clubs') {
        if (selectedOutreachClubIds.length === 0) return [];
        return ageFilteredParticipants.filter((p) => {
          // Always exclude Nope accounts from Club Report
          if (p.funnelStage === 'Nope') return false;
          return clubMatchesByAccountId.has(p.accountId);
        });
      }

      const hasInterests = selectedOutreachInterests.length > 0;
      const hasEvents = selectedOutreachEventIds.length > 0;
      if (!hasInterests && !hasEvents) return [];

      const selectedLower = selectedOutreachInterests.map((s) => s.toLowerCase());
      return ageFilteredParticipants.filter((p) => {
        if (excludeNopeInOutreach && p.funnelStage === 'Nope') return false;

        let matchesInterests = false;
        if (hasInterests) {
          const personInterests = new Set<string>([
            ...(p.interests || []).map((s) => s.trim().toLowerCase()),
            ...(p.specialInterests || []).map((s) => s.trim().toLowerCase()),
          ]);
          matchesInterests =
            interestMatchMode === 'all'
              ? selectedLower.every((sel) => personInterests.has(sel))
              : selectedLower.some((sel) => personInterests.has(sel));
        }

        let matchesEvents = false;
        if (hasEvents) {
          const matchedEvs = getMatchedEventsForAccount(p.accountId);
          matchesEvents =
            eventMatchMode === 'all'
              ? matchedEvs.length === selectedOutreachEventIds.length
              : matchedEvs.length > 0;
        }

        if (hasInterests && hasEvents) {
          return outreachCombineMode === 'intersection'
            ? matchesInterests && matchesEvents
            : matchesInterests || matchesEvents;
        }
        return hasEvents ? matchesEvents : matchesInterests;
      });
    }
    if (isContactsMode) {
      if (contactsStatusFilter === 'all') return ageFilteredParticipants;
      return ageFilteredParticipants.filter((p) => {
        if (contactsStatusFilter === 'active_checked_in') {
          return p.bucket === 'active' && p.totalCheckIns > 0;
        }
        if (contactsStatusFilter === 'never_checked_in') {
          return p.totalCheckIns === 0;
        }
        return p.bucket === contactsStatusFilter;
      });
    }
    return ageFilteredParticipants.filter((p) => p.bucket === activeQueue);
  }, [
    ageFilteredParticipants,
    isOutreachMode,
    activeOutreachReport,
    selectedOutreachClubIds,
    clubMatchesByAccountId,
    selectedOutreachInterests,
    interestMatchMode,
    selectedOutreachEventIds,
    eventMatchMode,
    outreachCombineMode,
    getMatchedEventsForAccount,
    excludeNopeInOutreach,
    isContactsMode,
    contactsStatusFilter,
    activeQueue,
  ]);

  const queueVerifiedCounts = useMemo(() => {
    let known = 0;
    let unknown = 0;
    for (const p of queueParticipants) {
      if (p.verified === 'Known') known++;
      else unknown++;
    }
    return { known, unknown, all: queueParticipants.length };
  }, [queueParticipants]);

  // Combined deduplicated Interests options with counts scoped to current queue/view (for Filter Bar popover)
  const filterBarInterestOptions = useMemo(() => {
    const map = new Map<
      string,
      { name: string; inSelf: boolean; inSpecial: boolean; count: number }
    >();

    const upsert = (rawName: string, source: 'self' | 'special') => {
      const clean = rawName.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        if (source === 'self') existing.inSelf = true;
        if (source === 'special') existing.inSpecial = true;
      } else {
        map.set(key, {
          name: clean,
          inSelf: source === 'self',
          inSpecial: source === 'special',
          count: 0,
        });
      }
    };

    for (const opt of selfInterestOptions) upsert(opt.name, 'self');
    for (const opt of specialInterestOptions) upsert(opt.name, 'special');

    for (const p of queueParticipants) {
      const seenForPerson = new Set<string>();
      for (const s of p.interests || []) {
        const clean = s.trim();
        if (!clean) continue;
        upsert(clean, 'self');
        seenForPerson.add(clean.toLowerCase());
      }
      for (const s of p.specialInterests || []) {
        const clean = s.trim();
        if (!clean) continue;
        upsert(clean, 'special');
        seenForPerson.add(clean.toLowerCase());
      }
      for (const k of seenForPerson) {
        const entry = map.get(k);
        if (entry) entry.count++;
      }
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [selfInterestOptions, specialInterestOptions, queueParticipants]);

  const filteredPopoverInterestOptions = useMemo(() => {
    const q = filterInterestSearch.trim().toLowerCase();
    if (!q) return filterBarInterestOptions;
    return filterBarInterestOptions.filter((opt) => opt.name.toLowerCase().includes(q));
  }, [filterBarInterestOptions, filterInterestSearch]);

  const pointOfContactCounts = useMemo(() => {
    const byStaff: Record<string, number> = {};
    let unassigned = 0;
    for (const p of queueParticipants) {
      const poc = (p.pointOfContact || '').trim();
      if (!poc) {
        unassigned++;
      } else {
        const key = poc.toLowerCase();
        byStaff[key] = (byStaff[key] || 0) + 1;
      }
    }
    return { byStaff, unassigned };
  }, [queueParticipants]);

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selectedFilterLower = selectedFilterInterests.map((s) => s.toLowerCase());
    const filtered = queueParticipants.filter((p) => {
      if (verifiedFilter !== 'All' && p.verified !== verifiedFilter) {
        return false;
      }
      if (funnelFilter !== 'All') {
        if (funnelFilter === 'Untagged' && p.funnelStage !== '') return false;
        if (funnelFilter !== 'Untagged' && p.funnelStage !== funnelFilter) return false;
      }
      if (pointOfContactFilter !== 'All') {
        const poc = (p.pointOfContact || '').trim();
        if (pointOfContactFilter === 'Unassigned') {
          if (poc !== '') return false;
        } else if (poc.toLowerCase() !== pointOfContactFilter.toLowerCase()) {
          return false;
        }
      }
      if (funnelFilter === 'Special Interests' && specialInterestFilter !== 'All') {
        if (specialInterestFilter === 'None') {
          if ((p.specialInterests || []).length > 0) return false;
        } else if (
          !(p.specialInterests || []).some(
            (s) => s.toLowerCase() === specialInterestFilter.toLowerCase()
          )
        ) {
          return false;
        }
      }
      if (!isOutreachMode && (interestFilterPresence !== 'all' || selectedFilterLower.length > 0)) {
        const combined = getCombinedInterestsForParticipant(p);
        const hasAny = combined.length > 0 || Boolean(p.customInterests?.trim());
        if (interestFilterPresence === 'has_any' && !hasAny) return false;
        if (interestFilterPresence === 'none' && hasAny) return false;
        if (selectedFilterLower.length > 0) {
          const personInterestSet = new Set(combined.map((s) => s.toLowerCase()));
          const matches =
            filterInterestMatchMode === 'all'
              ? selectedFilterLower.every((sel) => personInterestSet.has(sel))
              : selectedFilterLower.some((sel) => personInterestSet.has(sel));
          if (!matches) return false;
        }
      }
      if (outreachRecencyFilter !== 'all') {
        const lastReachOut = getLastReachOutDate(p);
        const daysSince = getDaysSinceISO(lastReachOut);
        if (outreachRecencyFilter === 'never' && lastReachOut !== null) return false;
        if (outreachRecencyFilter === 'contacted' && lastReachOut === null) return false;
        if (outreachRecencyFilter === 'hide_7d' && daysSince !== null && daysSince <= 7) return false;
        if (outreachRecencyFilter === 'hide_14d' && daysSince !== null && daysSince <= 14) return false;
        if (outreachRecencyFilter === 'hide_30d' && daysSince !== null && daysSince <= 30) return false;
      }
      if (q) {
        const haystack = [
          p.name,
          p.firstName,
          p.lastName,
          p.preferredName,
          p.email,
          p.phone,
          p.lastCheckInSubject,
          p.lastActivitySubject,
          p.staffNotes,
          p.pinnedNote,
          p.funnelStage,
          p.pointOfContact || '',
          p.accountId,
          p.tapCard || '',
          p.customInterests || '',
          ...(p.specialInterests || []),
          ...(p.interests || []),
          ...(p.buddyBubble?.buddies || []).map((b) => b.name),
          ...(p.buddyBubble?.customBubbles || []).map((g) => g.name),
          ...(p.secretBubble || []).flatMap((c) => [c.name, c.label, c.note || '']),
          ...(clubMatchesByAccountId.get(p.accountId)?.clubs || []).flatMap((c) => [
            c.clubName,
            c.membershipLevelName || '',
          ]),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (listSort === 'default') return filtered;

    return [...filtered].sort((a, b) => {
      if (listSort === 'outreach_oldest') {
        // Never reached out first, then oldest last reach-out date ascending
        const ad = getLastReachOutDate(a);
        const bd = getLastReachOutDate(b);
        if (!ad && bd) return -1;
        if (ad && !bd) return 1;
        if (ad && bd && ad !== bd) return ad.localeCompare(bd);
      } else if (listSort === 'outreach_newest') {
        // Most recent reach-out date first, never reached out at bottom
        const ad = getLastReachOutDate(a);
        const bd = getLastReachOutDate(b);
        if (ad && !bd) return -1;
        if (!ad && bd) return 1;
        if (ad && bd && ad !== bd) return bd.localeCompare(ad);
      } else if (listSort === 'club_recent') {
        const ad = clubMatchesByAccountId.get(a.accountId)?.lastClubCheckInDate || '';
        const bd = clubMatchesByAccountId.get(b.accountId)?.lastClubCheckInDate || '';
        if (ad !== bd) return bd.localeCompare(ad);
      } else if (listSort === 'club_most') {
        const ac = clubMatchesByAccountId.get(a.accountId)?.totalClubCheckIns || 0;
        const bc = clubMatchesByAccountId.get(b.accountId)?.totalClubCheckIns || 0;
        if (ac !== bc) return bc - ac;
      } else if (listSort === 'club_az') {
        const ac = clubMatchesByAccountId.get(a.accountId)?.primaryClubName || '';
        const bc = clubMatchesByAccountId.get(b.accountId)?.primaryClubName || '';
        if (ac && !bc) return -1;
        if (!ac && bc) return 1;
        if (ac && bc) {
          const cmp = ac.localeCompare(bc);
          if (cmp !== 0) return cmp;
        }
      } else if (listSort === 'recent_checkin') {
        const ad = a.lastCheckInDate || '';
        const bd = b.lastCheckInDate || '';
        if (ad !== bd) return bd.localeCompare(ad);
      } else if (listSort === 'most_checkins') {
        if (a.totalCheckIns !== b.totalCheckIns) return b.totalCheckIns - a.totalCheckIns;
      } else if (listSort === 'interests_most') {
        const aCount =
          getCombinedInterestsForParticipant(a).length + (a.customInterests?.trim() ? 1 : 0);
        const bCount =
          getCombinedInterestsForParticipant(b).length + (b.customInterests?.trim() ? 1 : 0);
        if (aCount !== bCount) return bCount - aCount;
      } else if (listSort === 'interests_az') {
        const aList = getCombinedInterestsForParticipant(a).sort((x, y) => x.localeCompare(y));
        const bList = getCombinedInterestsForParticipant(b).sort((x, y) => x.localeCompare(y));
        const aKey = aList[0] || a.customInterests?.trim() || '';
        const bKey = bList[0] || b.customInterests?.trim() || '';
        if (aKey && !bKey) return -1;
        if (!aKey && bKey) return 1;
        if (aKey && bKey) {
          const cmp = aKey.localeCompare(bKey);
          if (cmp !== 0) return cmp;
        }
      } else if (listSort === 'point_of_contact') {
        const aPoc = (a.pointOfContact || '').trim();
        const bPoc = (b.pointOfContact || '').trim();
        if (aPoc && !bPoc) return -1;
        if (!aPoc && bPoc) return 1;
        if (aPoc && bPoc) {
          const cmp = aPoc.localeCompare(bPoc);
          if (cmp !== 0) return cmp;
        }
      }
      return a.name.localeCompare(b.name);
    });
  }, [
    queueParticipants,
    verifiedFilter,
    funnelFilter,
    pointOfContactFilter,
    specialInterestFilter,
    isOutreachMode,
    interestFilterPresence,
    selectedFilterInterests,
    filterInterestMatchMode,
    outreachRecencyFilter,
    searchQuery,
    listSort,
    clubMatchesByAccountId,
  ]);

  // 4-group bucketing for Club Report (preserves listSort within each group)
  const groupedClubParticipants = useMemo(() => {
    const buckets: Record<OutreachClubGroupKey, RetentionParticipant[]> = {
      checked_in_this_week: [],
      club_member: [],
      last_month: [],
      ever: [],
    };
    if (!isClubReportActive) return buckets;
    for (const p of filteredParticipants) {
      const match = clubMatchesByAccountId.get(p.accountId);
      if (!match) continue;
      buckets[match.group].push(p);
    }
    return buckets;
  }, [isClubReportActive, filteredParticipants, clubMatchesByAccountId]);

  const orderedClubParticipants = useMemo(() => {
    if (!isClubReportActive) return [];
    return [
      ...groupedClubParticipants.checked_in_this_week,
      ...groupedClubParticipants.club_member,
      ...groupedClubParticipants.last_month,
      ...groupedClubParticipants.ever,
    ];
  }, [isClubReportActive, groupedClubParticipants]);

  const totalPages =
    needsAllAccounts && !isClubReportActive
      ? Math.max(1, Math.ceil(filteredParticipants.length / CONTACTS_PAGE_SIZE))
      : 1;
  const safePage = Math.min(currentPage, totalPages);
  const displayedParticipants = useMemo(() => {
    if (isClubReportActive) return orderedClubParticipants;
    if (!needsAllAccounts) return filteredParticipants;
    const start = (safePage - 1) * CONTACTS_PAGE_SIZE;
    return filteredParticipants.slice(start, start + CONTACTS_PAGE_SIZE);
  }, [isClubReportActive, orderedClubParticipants, filteredParticipants, needsAllAccounts, safePage]);

  const queueMeta: Record<
    QueueTab,
    { label: string; shortDesc: string; cooldownHint: string }
  > = {
    hot: {
      label: 'Hot Leads',
      shortDesc: 'Priority 0 — Engaged conversations & members who returned after outreach.',
      cooldownHint: 'Highlights 🎉 Returned! & 14+ day stale follow-ups',
    },
    new: {
      label: 'New (First Visit ≤30d)',
      shortDesc: 'Brand new participants who checked in to the makerspace for the very first time in the last 30 days.',
      cooldownHint: 'Great for welcome texts · Marking Cold sets a 30-day cooldown',
    },
    lmbnt: {
      label: 'Month (31–60d)',
      shortDesc: 'Visited last month, not this month — 0 check-ins in 0–30d, ≥1 check-in in 31–60d.',
      cooldownHint: 'Marking Cold sets a 30-day cooldown',
    },
    lqbnt: {
      label: 'Quarter (91–180d)',
      shortDesc: 'Visited last quarter, not this quarter — 0 check-ins in 0–90d, ≥1 check-in in 91–180d.',
      cooldownHint: 'Marking Cold sets a 90-day cooldown',
    },
    atbnty: {
      label: 'Year (366+d)',
      shortDesc: 'Visited previously, not in the past year — 0 check-ins in 0–365d, ≥1 check-in 366+d ago.',
      cooldownHint: 'Marking Cold sets a 365-day cooldown (or mark Nope)',
    },
  };

  return (
    <div className="space-y-5">
      {/* Top Hero Banner */}
      <div
        className={`p-5 rounded-2xl text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          isContactsMode
            ? 'bg-gradient-to-r from-stone-900 via-stone-900 to-teal-950'
            : isOutreachMode
            ? 'bg-gradient-to-r from-stone-900 via-stone-900 to-violet-950'
            : 'bg-gradient-to-r from-stone-900 via-stone-900 to-indigo-950'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                isContactsMode
                  ? 'bg-teal-500/20 text-teal-300 border-teal-400/30'
                  : isOutreachMode
                  ? 'bg-violet-500/20 text-violet-300 border-violet-400/30'
                  : 'bg-rose-500/20 text-rose-300 border-rose-400/30'
              }`}
            >
              {isContactsMode ? (
                <Contact className="w-4 h-4" />
              ) : isOutreachMode ? (
                <Megaphone className="w-4 h-4" />
              ) : (
                <Flame className="w-4 h-4" />
              )}
            </span>
            <h2 className="font-fredoka text-xl sm:text-2xl font-bold tracking-tight">
              {isContactsMode
                ? 'Contacts'
                : isOutreachMode
                ? 'Outreach Reports'
                : 'Retention Reports'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-mono text-[10px] font-bold uppercase tracking-wider">
              {isContactsMode
                ? 'All Neon Accounts'
                : isOutreachMode
                ? isClubReportActive
                  ? 'Club Outreach'
                  : 'Event & Topic Outreach'
                : 'Check-Ins Funnel'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-300 max-w-2xl">
            {isContactsMode ? (
              <>
                Complete searchable directory of all <strong>Neon One Individual Accounts</strong> — view check-ins, recent staff activities, notes, funnel stages, and reach out via <strong>Google Voice</strong>.
              </>
            ) : isOutreachMode ? (
              isClubReportActive ? (
                <>
                  Filter by <strong>Club</strong> to view grouped lists of who <strong>checked in this week (last 7 days)</strong>, active <strong>club members</strong> not yet checked in this week, <strong>last month&apos;s attendees</strong>, and <strong>past club visitors</strong> (excluding Nope).
                </>
              ) : (
                <>
                  Build deduplicated outreach lists for upcoming workshops and events by combining <strong>Neon Event Sign-Ups</strong>, self-selected <strong>Interests</strong>, and staff-selected <strong>Special Interests</strong> — or switch to the <strong>Club Report</strong>.
                </>
              )
            ) : (
              <>
                Work through rolling check-in retention queues (<strong>Hot Leads → New → Month → Quarter → Year</strong>), view recent staff activities &amp; notes, and reach out via <strong>Google Voice</strong>.
              </>
            )}
          </p>
          {summary && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-stone-400 font-mono">
              {isContactsMode ? (
                <>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-teal-300" />
                    {summary.totalAccounts ?? participants.length} Total Neon Accounts
                  </span>
                  <span>•</span>
                  <span>{summary.counts.active} Active Makers</span>
                  <span>•</span>
                  <span>{summary.actionableTotal} In Retention Queues</span>
                </>
              ) : isOutreachMode ? (
                <>
                  <span className="flex items-center gap-1">
                    <Ticket className="w-3.5 h-3.5 text-emerald-300" />
                    {outreachEvents.length} Neon Events
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Target className="w-3.5 h-3.5 text-violet-300" />
                    {combinedInterestOptions.length} Combined Interests
                  </span>
                  <span>•</span>
                  <span>{summary.totalAccounts ?? participants.length} Searchable Accounts</span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-indigo-300" />
                    {summary.counts.active} Active (0–30d / breathing room)
                  </span>
                  <span>•</span>
                  <span>{summary.actionableTotal} Actionable in Queues</span>
                </>
              )}
              {generatedAt && (
                <>
                  <span>•</span>
                  <span>
                    Synced {new Date(generatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{' '}
                    {isCached ? '(5m cache)' : '(live)'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          {isContactsMode && (
            <button
              type="button"
              onClick={() => {
                setCreateAccountPrefill(searchQuery.trim());
                setIsCreateAccountModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-teal-400 hover:bg-teal-300 text-stone-950 shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Participant</span>
            </button>
          )}

          <button
            type="button"
            onClick={openTemplateManager}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-500/25 hover:bg-indigo-500/40 text-indigo-100 border border-indigo-400/30 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>My Templates{hasCustomTemplates ? ' ✓' : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              loadReports(true);
              if (isOutreachMode) {
                loadOutreachEventsList(true);
                if (activeOutreachReport === 'clubs' || outreachClubs.length > 0) {
                  loadOutreachClubsList(true);
                }
                if (selectedOutreachEventIds.length > 0) {
                  setIsLoadingEventRegistrations(true);
                  fetchOutreachEventRegistrations(selectedOutreachEventIds, true)
                    .then((res) => {
                      if (res.success && res.events) {
                        setEventRegistrationsById((prev) => ({ ...prev, ...res.events }));
                      }
                    })
                    .finally(() => setIsLoadingEventRegistrations(false));
                }
              }
            }}
            disabled={isRefreshing || isLoading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing Neon...' : 'Refresh from Neon'}</span>
          </button>
        </div>
      </div>

      {/* Missing Neon Custom Fields Warning */}
      {missingFields.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Some Neon One Custom Fields were not discovered:</p>
            <p className="text-amber-800 mt-0.5">
              Missing: <strong>{missingFields.join(', ')}</strong>. Check that their exact names exist under Account Custom Fields in Neon One, then click Refresh.
            </p>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-xs ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Priority Queue Tabs (Retention Reports mode only) */}
      {!needsAllAccounts && (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveQueue('hot')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeQueue === 'hot'
              ? 'bg-rose-600 text-white border-rose-600 shadow-md ring-2 ring-rose-200'
              : 'bg-white hover:bg-rose-50/60 text-stone-800 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Flame className={`w-4 h-4 ${activeQueue === 'hot' ? 'text-amber-300' : 'text-rose-500'}`} />
              Hot Leads
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-black font-mono ${
                activeQueue === 'hot' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {queueCounts.hot}
            </span>
          </div>
          <div className={`mt-1.5 text-[11px] flex flex-wrap gap-1.5 ${activeQueue === 'hot' ? 'text-rose-100' : 'text-stone-500'}`}>
            {queueCounts.returnedHot > 0 && (
              <span className="font-semibold">🎉 {queueCounts.returnedHot} returned</span>
            )}
            {queueCounts.needsFollowUpHot > 0 && (
              <span className="font-semibold">⏰ {queueCounts.needsFollowUpHot} 14d+</span>
            )}
            {queueCounts.returnedHot === 0 && queueCounts.needsFollowUpHot === 0 && (
              <span>Priority 0 queue</span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveQueue('new')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeQueue === 'new'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-200'
              : 'bg-white hover:bg-emerald-50/50 text-stone-800 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Sparkles className={`w-4 h-4 ${activeQueue === 'new' ? 'text-emerald-100' : 'text-emerald-600'}`} />
              New
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-black font-mono ${
                activeQueue === 'new' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {queueCounts.new}
            </span>
          </div>
          <p className={`mt-1.5 text-[11px] ${activeQueue === 'new' ? 'text-emerald-100' : 'text-stone-500'}`}>
            First visit in last 30d
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveQueue('lmbnt')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeQueue === 'lmbnt'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-200'
              : 'bg-white hover:bg-indigo-50/50 text-stone-800 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Calendar className={`w-4 h-4 ${activeQueue === 'lmbnt' ? 'text-indigo-200' : 'text-indigo-600'}`} />
              Month
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-black font-mono ${
                activeQueue === 'lmbnt' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              {queueCounts.lmbnt}
            </span>
          </div>
          <p className={`mt-1.5 text-[11px] ${activeQueue === 'lmbnt' ? 'text-indigo-100' : 'text-stone-500'}`}>
            31–60d · 30d Cold snooze
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveQueue('lqbnt')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeQueue === 'lqbnt'
              ? 'bg-amber-600 text-white border-amber-600 shadow-md ring-2 ring-amber-200'
              : 'bg-white hover:bg-amber-50/50 text-stone-800 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <CalendarRange className={`w-4 h-4 ${activeQueue === 'lqbnt' ? 'text-amber-200' : 'text-amber-600'}`} />
              Quarter
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-black font-mono ${
                activeQueue === 'lqbnt' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {queueCounts.lqbnt}
            </span>
          </div>
          <p className={`mt-1.5 text-[11px] ${activeQueue === 'lqbnt' ? 'text-amber-100' : 'text-stone-500'}`}>
            91–180d · 90d Cold snooze
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveQueue('atbnty')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer col-span-2 sm:col-span-1 ${
            activeQueue === 'atbnty'
              ? 'bg-purple-700 text-white border-purple-700 shadow-md ring-2 ring-purple-200'
              : 'bg-white hover:bg-purple-50/50 text-stone-800 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <History className={`w-4 h-4 ${activeQueue === 'atbnty' ? 'text-purple-200' : 'text-purple-600'}`} />
              Year
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-black font-mono ${
                activeQueue === 'atbnty' ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-700'
              }`}
            >
              {queueCounts.atbnty}
            </span>
          </div>
          <p className={`mt-1.5 text-[11px] ${activeQueue === 'atbnty' ? 'text-purple-100' : 'text-stone-500'}`}>
            366+d · 365d Cold snooze
          </p>
        </button>
      </div>
      )}

      {/* Outreach Reports Selector & Unified Events + Interests Builder (Outreach mode only) */}
      {isOutreachMode && (
        <div className="space-y-4">
          {/* Extensible Report Type Switcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveOutreachReport('interests');
                setIsClubDropdownOpen(false);
              }}
              className={`px-4 py-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                activeOutreachReport === 'interests'
                  ? 'bg-violet-600 text-white border-violet-600 shadow-md ring-2 ring-violet-200'
                  : 'bg-white hover:bg-violet-50/50 text-stone-800 border-stone-200'
              }`}
            >
              <Target
                className={`w-5 h-5 ${
                  activeOutreachReport === 'interests' ? 'text-violet-200' : 'text-violet-600'
                }`}
              />
              <div>
                <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
                  <span>Interests &amp; Events Report</span>
                  {activeOutreachReport === 'interests' &&
                    (selectedOutreachInterests.length > 0 || selectedOutreachEventIds.length > 0) && (
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-mono font-black">
                        {filteredParticipants.length} matches
                      </span>
                    )}
                </div>
                <p
                  className={`text-[11px] ${
                    activeOutreachReport === 'interests' ? 'text-violet-100' : 'text-stone-500'
                  }`}
                >
                  Combine Neon Event sign-ups, self-selected Interests &amp; staff Special Interests
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveOutreachReport('clubs');
                setIsEventDropdownOpen(false);
                setIsInterestDropdownOpen(false);
              }}
              className={`px-4 py-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                activeOutreachReport === 'clubs'
                  ? 'bg-cyan-600 text-white border-cyan-600 shadow-md ring-2 ring-cyan-200'
                  : 'bg-white hover:bg-cyan-50/50 text-stone-800 border-stone-200'
              }`}
            >
              <Award
                className={`w-5 h-5 ${
                  activeOutreachReport === 'clubs' ? 'text-cyan-100' : 'text-cyan-600'
                }`}
              />
              <div>
                <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
                  <span>Club Report</span>
                  {activeOutreachReport === 'clubs' && selectedOutreachClubIds.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-mono font-black">
                      {filteredParticipants.length} matches
                    </span>
                  )}
                </div>
                <p
                  className={`text-[11px] ${
                    activeOutreachReport === 'clubs' ? 'text-cyan-100' : 'text-stone-500'
                  }`}
                >
                  Filter by Club · Grouped by Today, Club Members, Last Month &amp; Ever
                </p>
              </div>
            </button>
          </div>

          {/* Unified Multi-Select Events + Interests Audience Builder */}
          {activeOutreachReport === 'interests' && (
            <div className="p-4 rounded-2xl bg-white border border-violet-200 shadow-2xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                <div>
                  <h3 className="font-fredoka font-bold text-base text-stone-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    <span>Build Your Outreach Audience (Events &amp;/or Interests)</span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    Pick Neon <strong>Events</strong> people signed up for, <strong>Interests / Special Interests</strong>, or <strong>both</strong> — automatically deduplicated so nobody gets texted twice.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Combine Mode Toggle (only shown when BOTH Events and Interests are selected) */}
                  {selectedOutreachEventIds.length > 0 && selectedOutreachInterests.length > 0 && (
                    <div className="inline-flex items-center p-1 rounded-xl bg-indigo-50 border border-indigo-200">
                      <button
                        type="button"
                        onClick={() => setOutreachCombineMode('union')}
                        title="Include anyone who signed up for selected events OR has selected interests"
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                          outreachCombineMode === 'union'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-indigo-800 hover:bg-indigo-100'
                        }`}
                      >
                        Event OR Interest
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutreachCombineMode('intersection')}
                        title="Only include people who match BOTH selected events AND selected interests"
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                          outreachCombineMode === 'intersection'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-indigo-800 hover:bg-indigo-100'
                        }`}
                      >
                        Event AND Interest
                      </button>
                    </div>
                  )}

                  {/* Exclude Nope Checkbox Pill */}
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={excludeNopeInOutreach}
                      onChange={(e) => setExcludeNopeInOutreach(e.target.checked)}
                      className="rounded border-stone-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                    <span>Exclude Nope</span>
                  </label>

                  {(selectedOutreachEventIds.length > 0 || selectedOutreachInterests.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOutreachEventIds([]);
                        setSelectedOutreachInterests([]);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>

              {/* Side-by-Side Pickers: Neon Events + Combined Interests */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* LEFT: Neon Event Sign-Ups Picker */}
                <div className="space-y-2.5 p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Neon Event Sign-Ups</span>
                      {isLoadingEventRegistrations && (
                        <RefreshCw className="w-3 h-3 text-emerald-600 animate-spin" />
                      )}
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedOutreachEventIds.length > 1 && (
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-emerald-200 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setEventMatchMode('any')}
                            className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                              eventMatchMode === 'any'
                                ? 'bg-emerald-600 text-white'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            Any (OR)
                          </button>
                          <button
                            type="button"
                            onClick={() => setEventMatchMode('all')}
                            className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                              eventMatchMode === 'all'
                                ? 'bg-emerald-600 text-white'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            All (AND)
                          </button>
                        </div>
                      )}

                      {selectedOutreachEventIds.length > 0 && (
                        <select
                          aria-label="Filter by Event Attendance"
                          value={eventAttendanceFilter}
                          onChange={(e) =>
                            setEventAttendanceFilter(
                              e.target.value as 'all' | 'attended' | 'not_attended'
                            )
                          }
                          className="px-2 py-1 rounded-lg border border-emerald-200 bg-white text-[11px] font-bold text-emerald-900 cursor-pointer"
                        >
                          <option value="all">All Sign-Ups</option>
                          <option value="attended">Attended Only</option>
                          <option value="not_attended">Not Marked Attended</option>
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Selected Event Chips + Dropdown Trigger */}
                  <div className="relative">
                    <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-emerald-300/80 bg-white focus-within:ring-2 focus-within:ring-emerald-500/30">
                      {selectedOutreachEventIds.map((evId) => {
                        const ev = outreachEventsById.get(evId);
                        const regBucket = eventRegistrationsById[evId];
                        return (
                          <span
                            key={evId}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shadow-2xs"
                          >
                            <span className="truncate max-w-[200px]">{ev?.name || `Event #${evId}`}</span>
                            {regBucket && (
                              <span className="px-1.5 py-0.2 rounded bg-white/20 text-[10px] font-mono">
                                {regBucket.totalRegistrants}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOutreachEventIds((prev) => prev.filter((id) => id !== evId))
                              }
                              className="hover:bg-white/20 rounded p-0.5 cursor-pointer"
                              aria-label={`Remove ${ev?.name || evId}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          setIsEventDropdownOpen((o) => !o);
                          setIsInterestDropdownOpen(false);
                        }}
                        className="flex-1 min-w-[170px] text-left px-2 py-1 text-xs text-stone-500 hover:text-stone-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>
                          {isLoadingOutreachEvents && outreachEvents.length === 0
                            ? 'Loading Neon events...'
                            : selectedOutreachEventIds.length === 0
                            ? 'Pick Neon events (e.g. Maker Melee, Electronics Club)...'
                            : 'Add more events...'}
                        </span>
                        {isEventDropdownOpen ? (
                          <ChevronUp className="w-4 h-4 text-stone-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                        )}
                      </button>
                    </div>

                    {/* Events Dropdown Panel */}
                    {isEventDropdownOpen && (
                      <div className="mt-2 rounded-2xl bg-white border border-stone-200 shadow-xl p-3 space-y-2.5 z-30">
                        <div className="flex items-center justify-between gap-2">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={eventDropdownSearch}
                              onChange={(e) => setEventDropdownSearch(e.target.value)}
                              placeholder="Search Neon events by name or date..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsEventDropdownOpen(false)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>

                        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                          {filteredDropdownEvents.length === 0 ? (
                            <p className="text-xs text-stone-400 italic py-4 text-center">
                              No matching Neon events found.
                            </p>
                          ) : (
                            filteredDropdownEvents.map((ev) => {
                              const isChecked = selectedOutreachEventIds.includes(ev.id);
                              const cachedBucket = eventRegistrationsById[ev.id];
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedOutreachEventIds((prev) =>
                                      isChecked
                                        ? prev.filter((id) => id !== ev.id)
                                        : [...prev, ev.id]
                                    );
                                  }}
                                  className={`w-full px-2.5 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                    isChecked
                                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold ring-1 ring-emerald-200'
                                      : 'bg-stone-50/70 hover:bg-stone-100 border-stone-200 text-stone-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                        isChecked
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'bg-white border-stone-300'
                                      }`}
                                    >
                                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                    </span>
                                    <span className="truncate">{ev.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {ev.startDateFormatted && (
                                      <span className="font-mono text-[10px] text-stone-500">
                                        {ev.startDateFormatted}
                                      </span>
                                    )}
                                    {ev.archived && (
                                      <span className="px-1.5 py-0.2 rounded bg-stone-200 text-stone-600 text-[9px] font-bold uppercase">
                                        Archived
                                      </span>
                                    )}
                                    {cachedBucket && (
                                      <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                                        {cachedBucket.totalRegistrants}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT: Combined Deduplicated Interests Picker */}
                <div className="space-y-2.5 p-3.5 rounded-xl bg-violet-50/40 border border-violet-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-violet-950 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-violet-600" />
                      <span>Interests &amp; Special Interests</span>
                    </label>

                    {selectedOutreachInterests.length > 1 && (
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-violet-200 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setInterestMatchMode('any')}
                          className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                            interestMatchMode === 'any'
                              ? 'bg-violet-600 text-white'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          Any (OR)
                        </button>
                        <button
                          type="button"
                          onClick={() => setInterestMatchMode('all')}
                          className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                            interestMatchMode === 'all'
                              ? 'bg-violet-600 text-white'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          All (AND)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Selected Interest Chips + Dropdown Trigger */}
                  <div className="relative">
                    <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-violet-300/80 bg-white focus-within:ring-2 focus-within:ring-violet-500/30">
                      {selectedOutreachInterests.map((sel) => (
                        <span
                          key={sel}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-600 text-white text-xs font-bold shadow-2xs"
                        >
                          <span>{sel}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedOutreachInterests((prev) =>
                                prev.filter((item) => item.toLowerCase() !== sel.toLowerCase())
                              )
                            }
                            className="hover:bg-white/20 rounded p-0.5 cursor-pointer"
                            aria-label={`Remove ${sel}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          setIsInterestDropdownOpen((o) => !o);
                          setIsEventDropdownOpen(false);
                        }}
                        className="flex-1 min-w-[170px] text-left px-2 py-1 text-xs text-stone-500 hover:text-stone-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>
                          {selectedOutreachInterests.length === 0
                            ? 'Pick interests (e.g. Electronics, Puppets, Cosplay)...'
                            : 'Add more interests...'}
                        </span>
                        {isInterestDropdownOpen ? (
                          <ChevronUp className="w-4 h-4 text-stone-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                        )}
                      </button>
                    </div>

                    {/* Interests Dropdown Panel */}
                    {isInterestDropdownOpen && (
                      <div className="mt-2 rounded-2xl bg-white border border-stone-200 shadow-xl p-3 space-y-2.5 z-30">
                        <div className="flex items-center justify-between gap-2">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={interestDropdownSearch}
                              onChange={(e) => setInterestDropdownSearch(e.target.value)}
                              placeholder="Filter interests..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsInterestDropdownOpen(false)}
                            className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
                          {filteredDropdownInterestOptions.map((opt) => {
                            const isChecked = selectedOutreachInterests.some(
                              (s) => s.toLowerCase() === opt.name.toLowerCase()
                            );
                            const sourceLabel =
                              opt.inSelf && opt.inSpecial
                                ? 'Both'
                                : opt.inSpecial
                                ? 'Staff ⭐'
                                : 'Self';

                            return (
                              <button
                                key={opt.name}
                                type="button"
                                onClick={() => {
                                  setSelectedOutreachInterests((prev) =>
                                    isChecked
                                      ? prev.filter((s) => s.toLowerCase() !== opt.name.toLowerCase())
                                      : [...prev, opt.name]
                                  );
                                }}
                                className={`px-2.5 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                  isChecked
                                    ? 'bg-violet-50 border-violet-400 text-violet-950 font-bold ring-1 ring-violet-200'
                                    : 'bg-stone-50/70 hover:bg-stone-100 border-stone-200 text-stone-700'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                      isChecked
                                        ? 'bg-violet-600 border-violet-600 text-white'
                                        : 'bg-white border-stone-300'
                                    }`}
                                  >
                                    {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                  </span>
                                  <span className="truncate">{opt.name}</span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                                      opt.inSelf && opt.inSpecial
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : opt.inSpecial
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-stone-200/80 text-stone-600'
                                    }`}
                                  >
                                    {sourceLabel}
                                  </span>
                                  <span className="font-mono text-[10px] text-stone-500 min-w-[20px] text-right">
                                    {opt.count}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Club Report Picker Card */}
          {activeOutreachReport === 'clubs' && (
            <div className="p-4 rounded-2xl bg-white border border-cyan-200 shadow-2xs space-y-3.5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                <div>
                  <h3 className="font-fredoka font-bold text-base text-stone-900 flex items-center gap-2">
                    <Award className="w-4 h-4 text-cyan-600" />
                    <span>Club Report — Filter &amp; Group by Club</span>
                    {isLoadingOutreachClubs && (
                      <RefreshCw className="w-3.5 h-3.5 text-cyan-600 animate-spin" />
                    )}
                  </h3>
                  <p className="text-xs text-stone-500">
                    Select a <strong>Club</strong> (or multiple clubs) to view attendees grouped by{' '}
                    <strong>Checked In This Week (Last 7 Days)</strong>, <strong>Club Members (not here this week)</strong>,{' '}
                    <strong>Checked In Last Month (8–30d)</strong>, and <strong>Checked In Ever</strong>.{' '}
                    <span className="text-stone-600 font-semibold">Nope accounts are always excluded.</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-[11px] font-bold text-stone-600">
                    <Ban className="w-3 h-3 text-stone-500" />
                    <span>Nope Always Excluded</span>
                  </span>

                  {selectedOutreachClubIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedOutreachClubIds([])}
                      className="px-2.5 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                    >
                      Clear Club
                    </button>
                  )}
                </div>
              </div>

              {/* Club Multi-Select Chips + Dropdown */}
              <div className="relative">
                <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-cyan-300/80 bg-cyan-50/20 focus-within:ring-2 focus-within:ring-cyan-500/30">
                  {selectedOutreachClubIds.map((clubId) => {
                    const club = outreachClubsById.get(clubId);
                    const stats = clubOptionStatsById.get(clubId);
                    return (
                      <span
                        key={clubId}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-600 text-white text-xs font-bold shadow-2xs"
                      >
                        <Award className="w-3 h-3 text-cyan-100" />
                        <span>{club?.name || clubId}</span>
                        {stats && (
                          <span className="px-1.5 py-0.2 rounded bg-white/20 text-[10px] font-mono">
                            {stats.total}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedOutreachClubIds((prev) => prev.filter((id) => id !== clubId))
                          }
                          className="hover:bg-white/20 rounded p-0.5 cursor-pointer"
                          aria-label={`Remove ${club?.name || clubId}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setIsClubDropdownOpen((o) => !o)}
                    className="flex-1 min-w-[200px] text-left px-2 py-1 text-xs text-stone-500 hover:text-stone-800 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>
                      {isLoadingOutreachClubs && outreachClubs.length === 0
                        ? 'Loading clubs & active club memberships from Neon One...'
                        : selectedOutreachClubIds.length === 0
                        ? 'Select a club (e.g. Cosplay Club, Creative Teens Club, Electronics Club)...'
                        : 'Add or switch clubs...'}
                    </span>
                    {isClubDropdownOpen ? (
                      <ChevronUp className="w-4 h-4 text-stone-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                    )}
                  </button>
                </div>

                {/* Clubs Dropdown Panel */}
                {isClubDropdownOpen && (
                  <div className="mt-2 rounded-2xl bg-white border border-stone-200 shadow-xl p-3 space-y-2.5 z-30">
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={clubDropdownSearch}
                          onChange={(e) => setClubDropdownSearch(e.target.value)}
                          placeholder="Search clubs..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsClubDropdownOpen(false)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
                      {filteredDropdownClubs.length === 0 ? (
                        <p className="text-xs text-stone-400 italic py-4 text-center col-span-2">
                          No matching clubs found.
                        </p>
                      ) : (
                        filteredDropdownClubs.map((club) => {
                          const isChecked = selectedOutreachClubIds.includes(club.id);
                          const stats = clubOptionStatsById.get(club.id);
                          return (
                            <button
                              key={club.id}
                              type="button"
                              onClick={() => {
                                setSelectedOutreachClubIds((prev) =>
                                  isChecked
                                    ? prev.filter((id) => id !== club.id)
                                    : [...prev, club.id]
                                );
                              }}
                              className={`px-3 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                isChecked
                                  ? 'bg-cyan-50 border-cyan-400 text-cyan-950 font-bold ring-1 ring-cyan-200'
                                  : 'bg-stone-50/70 hover:bg-stone-100 border-stone-200 text-stone-700'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                    isChecked
                                      ? 'bg-cyan-600 border-cyan-600 text-white'
                                      : 'bg-white border-stone-300'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                </span>
                                <span className="truncate">{club.name}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                                {(stats?.thisWeekCount ?? 0) > 0 && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">
                                    {stats?.thisWeekCount} last 7d
                                  </span>
                                )}
                                <span
                                  className="px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-900 font-bold"
                                  title="Active Club Members (not checked in this week)"
                                >
                                  {club.activeMemberCount} mbr
                                </span>
                                <span className="px-1.5 py-0.2 rounded bg-stone-200/80 text-stone-700 font-bold">
                                  {stats?.total ?? club.totalUniqueAccounts}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Helpful Banner if Minors in the selected Club are currently hidden by Minor filter (e.g. Creative Teens Club) */}
              {hiddenClubMinorsCount > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>{hiddenClubMinorsCount}</strong>{' '}
                      {hiddenClubMinorsCount === 1 ? 'minor in this club is' : 'minors in this club are'}{' '}
                      currently hidden by the <strong>Minor</strong> safety filter.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMinorFilter('all')}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Show All Ages (Include Minors)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Queue Context Strip + Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs space-y-3.5">
        {!needsAllAccounts && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
            <div>
              <h3 className="font-fredoka font-bold text-base text-stone-900">
                {queueMeta[activeQueue].label}
              </h3>
              <p className="text-xs text-stone-500">{queueMeta[activeQueue].shortDesc}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-100 text-stone-600 text-[11px] font-medium self-start sm:self-auto">
              <Clock className="w-3.5 h-3.5 text-stone-500" />
              {queueMeta[activeQueue].cooldownHint}
            </span>
          </div>
        )}

        {/* Filters Row */}
        {/* Search Bar (Dedicated Full-Width Row so it is never squeezed/truncated by filters) */}
        <div className="space-y-3">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, phone, email, tap card, notes, interests, bubbles..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200">
              {(needsAllAccounts
                ? ([
                    { id: 'All', label: 'All', count: queueVerifiedCounts.all },
                    { id: 'Known', label: 'Known', count: queueVerifiedCounts.known },
                    { id: 'Unknown', label: 'Unknown', count: queueVerifiedCounts.unknown },
                  ] as const)
                : ([
                    { id: 'Known', label: 'Known Only', count: queueVerifiedCounts.known },
                    { id: 'Unknown', label: 'Unknown Only', count: queueVerifiedCounts.unknown },
                    { id: 'All', label: 'All', count: queueVerifiedCounts.all },
                  ] as const)
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVerifiedFilter(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    verifiedFilter === opt.id
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      verifiedFilter === opt.id
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-stone-200/80 text-stone-600'
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by Minor Status"
              value={minorFilter}
              onChange={(e) => setMinorFilter(e.target.value as MinorFilter)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 cursor-pointer ${
                minorFilter === 'exclude_minors' || minorFilter === 'adults_only'
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 focus:ring-emerald-500/30'
                  : minorFilter === 'minors_only'
                  ? 'border-rose-300 bg-rose-50 text-rose-900 focus:ring-rose-500/30'
                  : 'border-stone-200 bg-white text-stone-700 focus:ring-indigo-500/30'
              }`}
            >
              <option value="exclude_minors">
                🛡️ Hide Minors ({hiddenMinorsCount} hidden)
              </option>
              <option value="adults_only">Adults Only (Minor = No)</option>
              <option value="all">All Ages (Include Minors)</option>
              <option value="minors_only">Minors Only (Minor = Yes)</option>
              <option value="minor_unknown">Minor: Unknown / Blank</option>
            </select>

            <select
              aria-label="Filter by Funnel Stage"
              value={funnelFilter}
              onChange={(e) => {
                const next = e.target.value as FunnelFilter;
                setFunnelFilter(next);
                if (next !== 'Special Interests') {
                  setSpecialInterestFilter('All');
                }
              }}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              <option value="All">Funnel: All Stages</option>
              <option value="Untagged">Funnel: Untagged</option>
              <option value="Lead">Funnel: Lead</option>
              <option value="Special Interests">Funnel: Special Interests</option>
              <option value="Participant">Funnel: Participant</option>
              <option value="Active">Funnel: Active</option>
              <option value="Leader">Funnel: Leader</option>
              {isContactsMode && <option value="Nope">Funnel: Nope</option>}
            </select>

            <select
              aria-label="Filter by Point of Contact"
              value={pointOfContactFilter}
              onChange={(e) => setPointOfContactFilter(e.target.value)}
              className={`px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 cursor-pointer ${
                pointOfContactFilter !== 'All'
                  ? 'border-teal-300 bg-teal-50 text-teal-900 font-bold focus:ring-teal-500/30'
                  : 'border-stone-200 bg-white font-semibold text-stone-700 focus:ring-indigo-500/30'
              }`}
            >
              <option value="All">Point of Contact: All</option>
              {pointOfContactOptions.map((opt) => (
                <option key={opt.id || opt.name} value={opt.name}>
                  👤 {opt.name} ({pointOfContactCounts.byStaff[opt.name.toLowerCase()] || 0})
                </option>
              ))}
              <option value="Unassigned">
                Unassigned ({pointOfContactCounts.unassigned})
              </option>
            </select>

            {funnelFilter === 'Special Interests' && (
              <select
                aria-label="Filter by Special Interest"
                value={specialInterestFilter}
                onChange={(e) => setSpecialInterestFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 cursor-pointer"
              >
                <option value="All">⭐ Any Special Interest</option>
                {specialInterestOptions.map((opt) => (
                  <option key={opt.id || opt.name} value={opt.name}>
                    ⭐ {opt.name}
                  </option>
                ))}
                <option value="None">Missing Interest</option>
              </select>
            )}

            {/* Combined Interests Filter (Interests + Special Interests) in Retention & Contacts modes */}
            {!isOutreachMode && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsFilterInterestPopoverOpen((o) => !o)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    selectedFilterInterests.length > 0 || interestFilterPresence !== 'all'
                      ? 'border-violet-300 bg-violet-50 text-violet-900 font-bold ring-1 ring-violet-200'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <Target className="w-3.5 h-3.5 text-violet-600" />
                  <span>
                    {selectedFilterInterests.length === 1
                      ? `Interest: ${selectedFilterInterests[0]}`
                      : selectedFilterInterests.length > 1
                      ? `Interests (${selectedFilterInterests.length})`
                      : interestFilterPresence === 'has_any'
                      ? 'Interests: Has Any'
                      : interestFilterPresence === 'none'
                      ? 'Interests: None'
                      : 'Interests: All'}
                  </span>
                  {isFilterInterestPopoverOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 opacity-70" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                  )}
                </button>

                {isFilterInterestPopoverOpen && (
                  <div className="absolute left-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-stone-200 shadow-xl p-3 space-y-2.5 z-40">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-stone-800 flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-violet-600" />
                        Combined Interests Filter
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsFilterInterestPopoverOpen(false)}
                        className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>

                    {/* Presence quick pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'has_any', label: 'Has Any Interest' },
                          { id: 'none', label: 'No Interests' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setInterestFilterPresence(opt.id);
                            if (opt.id === 'none') {
                              setSelectedFilterInterests([]);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                            interestFilterPresence === opt.id
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}

                      {(selectedFilterInterests.length > 0 || interestFilterPresence !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setInterestFilterPresence('all');
                            setSelectedFilterInterests([]);
                          }}
                          className="ml-auto px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {/* Selected chips + Any/All toggle */}
                    {selectedFilterInterests.length > 0 && (
                      <div className="space-y-1.5 pt-1 border-t border-stone-100">
                        {selectedFilterInterests.length > 1 && (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-stone-500 font-semibold">Match Mode:</span>
                            <div className="inline-flex p-0.5 rounded-lg bg-stone-100 border border-stone-200">
                              <button
                                type="button"
                                onClick={() => setFilterInterestMatchMode('any')}
                                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                                  filterInterestMatchMode === 'any'
                                    ? 'bg-white text-violet-800 shadow-2xs'
                                    : 'text-stone-600'
                                }`}
                              >
                                Any (OR)
                              </button>
                              <button
                                type="button"
                                onClick={() => setFilterInterestMatchMode('all')}
                                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                                  filterInterestMatchMode === 'all'
                                    ? 'bg-white text-violet-800 shadow-2xs'
                                    : 'text-stone-600'
                                }`}
                              >
                                All (AND)
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1">
                          {selectedFilterInterests.map((sel) => (
                            <span
                              key={sel}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600 text-white text-[11px] font-bold"
                            >
                              <span>{sel}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedFilterInterests((prev) =>
                                    prev.filter((item) => item.toLowerCase() !== sel.toLowerCase())
                                  )
                                }
                                className="hover:bg-white/20 rounded cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Search combined interests */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={filterInterestSearch}
                        onChange={(e) => setFilterInterestSearch(e.target.value)}
                        placeholder="Search Interests & Special Interests..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                      />
                    </div>

                    {/* Checkable combined options */}
                    <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                      {filteredPopoverInterestOptions.map((opt) => {
                        const isChecked = selectedFilterInterests.some(
                          (s) => s.toLowerCase() === opt.name.toLowerCase()
                        );
                        const sourceLabel =
                          opt.inSelf && opt.inSpecial
                            ? 'Both'
                            : opt.inSpecial
                            ? 'Staff ⭐'
                            : 'Self';
                        return (
                          <button
                            key={opt.name}
                            type="button"
                            onClick={() => {
                              if (interestFilterPresence === 'none') {
                                setInterestFilterPresence('all');
                              }
                              setSelectedFilterInterests((prev) =>
                                isChecked
                                  ? prev.filter((s) => s.toLowerCase() !== opt.name.toLowerCase())
                                  : [...prev, opt.name]
                              );
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-violet-50 border-violet-300 text-violet-950 font-bold'
                                : 'bg-stone-50/70 hover:bg-stone-100 border-stone-200 text-stone-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                  isChecked
                                    ? 'bg-violet-600 border-violet-600 text-white'
                                    : 'bg-white border-stone-300'
                                }`}
                              >
                                {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              </span>
                              <span className="truncate">{opt.name}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                                  opt.inSelf && opt.inSpecial
                                    ? 'bg-indigo-100 text-indigo-700'
                                    : opt.inSpecial
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-stone-200/80 text-stone-600'
                                }`}
                              >
                                {sourceLabel}
                              </span>
                              <span className="font-mono text-[10px] text-stone-500 min-w-[20px] text-right">
                                {opt.count}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <select
              aria-label="Filter by Recent Reach Out"
              value={outreachRecencyFilter}
              onChange={(e) => setOutreachRecencyFilter(e.target.value as OutreachRecencyFilter)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 cursor-pointer ${
                outreachRecencyFilter !== 'all'
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-900 font-bold focus:ring-indigo-500/30'
                  : 'border-stone-200 bg-white text-stone-700 focus:ring-indigo-500/30'
              }`}
            >
              <option value="all">Reach Out: Anyone</option>
              <option value="hide_7d">Hide Contacted ≤7d</option>
              <option value="hide_14d">Hide Contacted ≤14d</option>
              <option value="hide_30d">Hide Contacted ≤30d</option>
              <option value="never">Never Reached Out</option>
              <option value="contacted">Already Reached Out</option>
            </select>

            {isContactsMode && (
              <select
                aria-label="Filter by Retention Status"
                value={contactsStatusFilter}
                onChange={(e) => setContactsStatusFilter(e.target.value as ContactsStatusFilter)}
                className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30 cursor-pointer"
              >
                <option value="all">Status: All Accounts</option>
                <option value="hot">🔥 Hot Leads</option>
                <option value="new">✨ New (First Visit ≤30d)</option>
                <option value="active_checked_in">✅ Active (Returning)</option>
                <option value="lmbnt">📅 Month (31–60d)</option>
                <option value="lqbnt">📆 Quarter (91–180d)</option>
                <option value="atbnty">🕰️ Year (366+d)</option>
                <option value="snoozed">❄️ Cold / Snoozed</option>
                <option value="nope">🚫 Nope</option>
                <option value="never_checked_in">Never Checked In</option>
              </select>
            )}

            <select
              aria-label="Sort List"
              value={listSort}
              onChange={(e) => setListSort(e.target.value as ListSortKey)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {!needsAllAccounts && <option value="default">Sort: Queue Default</option>}
              {isClubReportActive && (
                <>
                  <option value="club_recent">Sort: Recent Club Check-In</option>
                  <option value="club_most">Sort: Most Club Check-Ins</option>
                  <option value="club_az">Sort: Club (A–Z)</option>
                </>
              )}
              <option value="outreach_oldest">Sort: Never / Oldest Reach Out</option>
              <option value="outreach_newest">Sort: Most Recent Reach Out</option>
              <option value="recent_checkin">Sort: Recent Check-In</option>
              {needsAllAccounts && <option value="most_checkins">Sort: Most Check-Ins</option>}
              <option value="interests_most">Sort: Most Interests First</option>
              <option value="interests_az">Sort: Interests (A–Z)</option>
              <option value="point_of_contact">Sort: Point of Contact (A–Z)</option>
              <option value="name">Sort: Name (A–Z)</option>
            </select>

            <button
              type="button"
              onClick={() => setIsPreviewFieldsOpen((o) => !o)}
              title="Choose which fields appear inline on each row preview vs. only in the expanded view"
              className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isPreviewFieldsOpen
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                Row Fields ({inlineFieldCount}/{PREVIEW_FIELD_DEFS.length})
              </span>
              {isPreviewFieldsOpen ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-70" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              )}
            </button>
          </div>
        </div>

        {/* Toggle Which Fields Show in Row Preview / Inline Editing vs Expanded View Only */}
        {isPreviewFieldsOpen && (
          <div className="pt-3 border-t border-stone-100 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-stone-600">
                <strong className="text-stone-900">Row Preview / Inline vs. Expanded View:</strong>{' '}
                Click any field to toggle whether it appears directly on the card preview or only when expanded.
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    updatePreviewFields(() => ({
                      verified: true,
                      funnelStage: true,
                      minor: true,
                      pointOfContact: true,
                      interests: true,
                      specialInterests: true,
                      bubbles: true,
                      notes: true,
                      photoAlbum: true,
                      outreachActivity: true,
                    }))
                  }
                  className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                >
                  All Inline
                </button>
                <button
                  type="button"
                  onClick={() => updatePreviewFields(() => ({ ...COMPACT_PREVIEW_FIELDS }))}
                  className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                >
                  Compact
                </button>
                <button
                  type="button"
                  onClick={() => updatePreviewFields(() => ({ ...DEFAULT_PREVIEW_FIELDS }))}
                  className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PREVIEW_FIELD_DEFS.map((field) => {
                const isInline = previewFields[field.key];
                return (
                  <button
                    key={field.key}
                    type="button"
                    title={field.hint}
                    onClick={() => togglePreviewField(field.key)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                      isInline
                        ? 'bg-indigo-50 text-indigo-900 border-indigo-300 shadow-2xs hover:bg-indigo-100'
                        : 'bg-stone-50 text-stone-500 border-dashed border-stone-300 hover:bg-stone-100 hover:text-stone-700'
                    }`}
                  >
                    {isInline ? (
                      <Eye className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                    )}
                    <span>{field.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase ${
                        isInline
                          ? 'bg-indigo-600 text-white'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {isInline ? 'Inline' : 'Expanded'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Queue List / Loading / Error / Empty States */}
      {isLoading ? (
        <div className="p-12 rounded-2xl bg-white border border-stone-200 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
          <p className="font-fredoka font-bold text-stone-800 text-lg">
            {isContactsMode
              ? 'Loading All Neon One Contacts...'
              : isOutreachMode
              ? 'Loading Neon One Interests & Contacts...'
              : 'Building Retention Reports from Neon One...'}
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Analyzing Space &amp; Club Check-Ins, Recent Staff Activities, Outreach Logs, and Member Custom Fields. First load takes ~6–10 seconds and is cached for 5 minutes.
          </p>
        </div>
      ) : loadError ? (
        <div className="p-8 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
          <h3 className="font-fredoka font-bold text-rose-900 text-lg">
            {isContactsMode
              ? 'Could Not Load Contacts'
              : isOutreachMode
              ? 'Could Not Load Outreach Reports'
              : 'Could Not Load Retention Reports'}
          </h3>
          <p className="text-xs sm:text-sm text-rose-800 max-w-lg mx-auto">{loadError}</p>
          <button
            type="button"
            onClick={() => loadReports(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      ) : isClubReportActive && isLoadingOutreachClubs && outreachClubs.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-cyan-200 text-center space-y-2.5">
          <RefreshCw className="w-7 h-7 text-cyan-600 animate-spin mx-auto" />
          <h3 className="font-fredoka font-bold text-stone-800 text-base">
            Loading Clubs &amp; Active Club Memberships from Neon One...
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Scanning Club Check-In history and verifying active Neon One Club Memberships. Cached for 5 minutes after first load.
          </p>
        </div>
      ) : isClubReportActive && outreachClubsError && outreachClubs.length === 0 ? (
        <div className="p-8 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
          <h3 className="font-fredoka font-bold text-rose-900 text-lg">
            Could Not Load Club Report
          </h3>
          <p className="text-xs sm:text-sm text-rose-800 max-w-lg mx-auto">{outreachClubsError}</p>
          <button
            type="button"
            onClick={() => loadOutreachClubsList(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      ) : isClubReportActive && selectedOutreachClubIds.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-cyan-200 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-cyan-100 text-cyan-700 flex items-center justify-center mx-auto">
            <Award className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-fredoka font-bold text-stone-900 text-lg">
              Choose a Club to View Grouped Attendance &amp; Members
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 max-w-xl mx-auto">
              Pick any club below to see everyone grouped into{' '}
              <strong>Checked In This Week (Last 7 Days)</strong>, <strong>Active Club Members (not this week)</strong>,{' '}
              <strong>Checked In Last Month (8–30d)</strong>, and <strong>Checked In Ever</strong> — always excluding Nope.
            </p>
          </div>

          {outreachClubs.length === 0 ? (
            <p className="text-xs text-stone-400 italic">
              No clubs with check-ins or club memberships were found in Neon One yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-4xl mx-auto text-left">
              {outreachClubs.map((club) => {
                const stats = clubOptionStatsById.get(club.id);
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setSelectedOutreachClubIds([club.id])}
                    className="p-4 rounded-2xl bg-stone-50/70 hover:bg-cyan-50/70 border border-stone-200 hover:border-cyan-300 transition-all cursor-pointer space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-fredoka font-bold text-sm text-stone-900 flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-cyan-600 shrink-0" />
                        <span>{club.name}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200 text-[11px] font-mono font-bold text-stone-700 shrink-0">
                        {stats?.total ?? club.totalUniqueAccounts}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-full border ${
                          (stats?.thisWeekCount ?? 0) > 0
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : 'bg-stone-100 text-stone-500 border-stone-200'
                        }`}
                      >
                        Last 7d: {stats?.thisWeekCount ?? 0}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-900 border border-cyan-200">
                        Members: {stats?.memberNotThisWeekCount ?? 0}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                        Last 30d: {stats?.lastMonthCount ?? 0}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-200">
                        Earlier: {stats?.everCount ?? 0}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : isOutreachMode &&
        !isClubReportActive &&
        selectedOutreachInterests.length === 0 &&
        selectedOutreachEventIds.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-violet-200 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-fredoka font-bold text-stone-900 text-lg">
              Choose Neon Events and/or Interests to Build Your Outreach List
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 max-w-xl mx-auto">
              Click any recent <strong>Neon Event</strong> or <strong>Interest</strong> below (or combine both in the pickers above) to build a single deduplicated outreach audience.
            </p>
          </div>

          {outreachEvents.length > 0 && (
            <div className="space-y-2 max-w-3xl mx-auto">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center justify-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-emerald-600" />
                <span>Quick-Pick Recent Neon Events</span>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {outreachEvents
                  .filter((ev) => !ev.archived)
                  .slice(0, 10)
                  .map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedOutreachEventIds((prev) => [...prev, ev.id])}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200 hover:border-emerald-300 text-xs font-bold text-emerald-950 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Ticket className="w-3 h-3 text-emerald-600" />
                      <span className="truncate max-w-[220px]">{ev.name}</span>
                      {ev.startDateFormatted && (
                        <span className="font-mono text-[10px] text-emerald-700">
                          {ev.startDateFormatted}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="space-y-2 max-w-3xl mx-auto pt-1">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-800 flex items-center justify-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-violet-600" />
              <span>Quick-Pick Interests &amp; Special Interests</span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {combinedInterestOptions.map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => setSelectedOutreachInterests((prev) => [...prev, opt.name])}
                  className="px-3 py-1.5 rounded-xl bg-stone-50 hover:bg-violet-50 border border-stone-200 hover:border-violet-300 text-xs font-bold text-stone-700 hover:text-violet-900 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {opt.inSpecial && !opt.inSelf && (
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                  )}
                  <span>{opt.name}</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-white border border-stone-200 text-[10px] font-mono text-stone-500">
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : isOutreachMode &&
        !isClubReportActive &&
        isLoadingEventRegistrations &&
        filteredParticipants.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-emerald-200 text-center space-y-2.5">
          <RefreshCw className="w-7 h-7 text-emerald-600 animate-spin mx-auto" />
          <h3 className="font-fredoka font-bold text-stone-800 text-base">
            Loading Neon Event Registrations...
          </h3>
          <p className="text-xs text-stone-500">
            Pulling sign-ups and attendance records for your selected event(s).
          </p>
        </div>
      ) : filteredParticipants.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-stone-200 text-center space-y-2.5">
          <Sparkles className="w-8 h-8 text-stone-400 mx-auto" />
          <h3 className="font-fredoka font-bold text-stone-800 text-lg">
            {isContactsMode
              ? 'No matching contacts found'
              : isClubReportActive
              ? 'No contacts match that club & filters'
              : isOutreachMode
              ? 'No contacts match those interests & filters'
              : `No matching participants in ${queueMeta[activeQueue].label}`}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {!needsAllAccounts && verifiedFilter === 'Known' && queueVerifiedCounts.unknown > 0 ? (
              <>
                You are currently viewing <strong>Known Only</strong>, and there are{' '}
                <strong>{queueVerifiedCounts.unknown} Unknown</strong> participants in this queue waiting to be triaged.
              </>
            ) : isClubReportActive && hiddenClubMinorsCount > 0 ? (
              <>
                There {hiddenClubMinorsCount === 1 ? 'is' : 'are'}{' '}
                <strong>{hiddenClubMinorsCount} minor(s)</strong> in this club currently hidden by the Minor filter.
              </>
            ) : (
              'Try adjusting your search query or filters.'
            )}
          </p>
          {isClubReportActive && hiddenClubMinorsCount > 0 && (
            <button
              type="button"
              onClick={() => setMinorFilter('all')}
              className="mt-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              Show All Ages ({hiddenClubMinorsCount} Minor{hiddenClubMinorsCount === 1 ? '' : 's'})
            </button>
          )}
          {isContactsMode && (
            <button
              type="button"
              onClick={() => {
                setCreateAccountPrefill(searchQuery.trim());
                setIsCreateAccountModalOpen(true);
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>
                {searchQuery.trim()
                  ? `Create New Account for "${searchQuery.trim()}"`
                  : 'Create New Participant Account'}
              </span>
            </button>
          )}
          {!needsAllAccounts && verifiedFilter === 'Known' && queueVerifiedCounts.unknown > 0 && (
            <button
              type="button"
              onClick={() => setVerifiedFilter('Unknown')}
              className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              View {queueVerifiedCounts.unknown} Unknown Visitors
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Sticky Bulk Actions Bar (shown whenever 1+ rows are checked) */}
          {selectedAccountIds.length > 0 && (
            <div className="sticky top-3 z-30 p-3 rounded-2xl bg-stone-900 text-white shadow-xl border border-indigo-400/40 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-xl bg-indigo-500 text-white text-xs font-black font-mono inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>{selectedAccountIds.length} selected</span>
                </span>
                <span className="text-xs text-stone-300 hidden sm:inline">
                  Bulk edit in Neon One:
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBulkEditModalTab('specialInterests')}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Star className="w-3.5 h-3.5 fill-stone-950" />
                  <span>Special Interests</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkEditModalTab('pointOfContact')}
                  className="px-2.5 py-1.5 rounded-xl bg-teal-500/25 hover:bg-teal-500/40 text-teal-100 border border-teal-400/40 text-xs font-bold cursor-pointer transition-colors"
                >
                  Point of Contact
                </button>
                <button
                  type="button"
                  onClick={() => setBulkEditModalTab('funnelStage')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold cursor-pointer transition-colors"
                >
                  Funnel Stage
                </button>
                <button
                  type="button"
                  onClick={() => setBulkEditModalTab('verified')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold cursor-pointer transition-colors"
                >
                  Verified
                </button>
                <button
                  type="button"
                  onClick={() => setBulkEditModalTab('minor')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold cursor-pointer transition-colors"
                >
                  Minor
                </button>
                <button
                  type="button"
                  onClick={() => setBulkEditModalTab('leadStatus')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold cursor-pointer transition-colors"
                >
                  More Fields...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAccountIds([]);
                    setLastSelectedAccountId(null);
                  }}
                  title="Clear selection"
                  className="px-2 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/30 text-stone-300 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-500">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Select All Shown checkbox */}
              {(() => {
                const allDisplayedSelected =
                  displayedParticipants.length > 0 &&
                  displayedParticipants.every((item) => selectedIdSet.has(item.accountId));
                return (
                  <label className="inline-flex items-center gap-1.5 font-bold text-stone-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allDisplayedSelected}
                      onChange={() => {
                        const pageIds = displayedParticipants.map((item) => item.accountId);
                        if (allDisplayedSelected) {
                          const pageSet = new Set(pageIds);
                          setSelectedAccountIds((prev) => prev.filter((id) => !pageSet.has(id)));
                        } else {
                          setSelectedAccountIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                        }
                      }}
                      className="w-4 h-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>
                      {needsAllAccounts && totalPages > 1
                        ? `Select Page (${displayedParticipants.length})`
                        : `Select All (${displayedParticipants.length})`}
                    </span>
                  </label>
                );
              })()}

              {needsAllAccounts &&
                filteredParticipants.length > displayedParticipants.length &&
                selectedAccountIds.length < Math.min(200, filteredParticipants.length) && (
                  <button
                    type="button"
                    onClick={() => {
                      const capIds = filteredParticipants.slice(0, 200).map((item) => item.accountId);
                      setSelectedAccountIds(capIds);
                      if (filteredParticipants.length > 200) {
                        showToast('success', 'Selected the first 200 matching contacts (bulk update cap per batch).');
                      }
                    }}
                    className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer"
                  >
                    Select all {Math.min(200, filteredParticipants.length)} matching
                  </button>
                )}

              <span className="text-stone-300">|</span>

              <span>
                {needsAllAccounts ? (
                  <>
                    Showing{' '}
                    <strong className="text-stone-800">
                      {(safePage - 1) * CONTACTS_PAGE_SIZE + 1}–
                      {Math.min(safePage * CONTACTS_PAGE_SIZE, filteredParticipants.length)}
                    </strong>{' '}
                    of <strong className="text-stone-800">{filteredParticipants.length}</strong>{' '}
                    {filteredParticipants.length === 1 ? 'contact' : 'contacts'}
                  </>
                ) : (
                  <>
                    Showing <strong className="text-stone-800">{filteredParticipants.length}</strong>{' '}
                    {filteredParticipants.length === 1 ? 'participant' : 'participants'}
                  </>
                )}
              </span>
            </div>

            {needsAllAccounts && totalPages > 1 ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="font-mono text-[11px] px-2 text-stone-600">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span className="hidden sm:inline">
                Tip: Shift+Click checkboxes to select a range · Click check-in pill to expand
              </span>
            )}
          </div>

          {(() => {
            const renderParticipantCard = (p: RetentionParticipant, rowIdx: number) => {
              const isSaving = Boolean(savingAccountIds[p.accountId]);
              const isExpanded = Boolean(expandedRows[p.accountId]);
              const isSelected = selectedIdSet.has(p.accountId);
              const hasPhone = Boolean(toE164Phone(p.phone));
              const hasNotes = Boolean(p.staffNotes || p.pinnedNote);
              const clubMatch = isClubReportActive ? clubMatchesByAccountId.get(p.accountId) : undefined;

            const handleToggleRowCheckbox = (e: React.MouseEvent<HTMLInputElement>) => {
              const targetId = p.accountId;
              if (e.shiftKey && lastSelectedAccountId) {
                const prevIdx = displayedParticipants.findIndex(
                  (item) => item.accountId === lastSelectedAccountId
                );
                if (prevIdx >= 0) {
                  const start = Math.min(prevIdx, rowIdx);
                  const end = Math.max(prevIdx, rowIdx);
                  const rangeIds = displayedParticipants
                    .slice(start, end + 1)
                    .map((item) => item.accountId);
                  setSelectedAccountIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
                  setLastSelectedAccountId(targetId);
                  return;
                }
              }
              setSelectedAccountIds((prev) =>
                prev.includes(targetId)
                  ? prev.filter((id) => id !== targetId)
                  : [...prev, targetId]
              );
              setLastSelectedAccountId(targetId);
            };

            return (
              <div
                key={p.accountId}
                className={`rounded-2xl border transition-all shadow-2xs ${
                  isSelected
                    ? 'border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-200'
                    : p.isMinor
                    ? 'bg-rose-50/25 border-rose-300 ring-1 ring-rose-100'
                    : p.bucket === 'hot' && p.returnedSinceOutreach
                    ? 'bg-white border-emerald-300 ring-1 ring-emerald-100'
                    : p.bucket === 'hot' && p.needsFollowUp
                    ? 'bg-white border-amber-300 ring-1 ring-amber-100'
                    : 'bg-white border-stone-200 hover:border-stone-300'
                }`}
              >
                {/* Main Row */}
                <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                  {/* Left: Checkbox + Participant Identity + Status Badges */}
                  <div className="min-w-[240px] flex-1 basis-[260px] space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.name} for bulk edit`}
                        checked={isSelected}
                        onClick={handleToggleRowCheckbox}
                        onChange={() => {}}
                        title="Select for bulk edit (Shift+Click for range)"
                        className="w-4 h-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                      />
                      <span className="font-fredoka font-bold text-base text-stone-900 break-words">
                        {p.name}
                      </span>

                      {p.isMinor && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 shadow-2xs">
                          <ShieldAlert className="w-3 h-3" />
                          MINOR
                        </span>
                      )}

                      {p.membershipStatus && (
                        <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold uppercase tracking-wider">
                          {p.membershipStatus}
                        </span>
                      )}

                      {/* Queue Status Pill in full Contacts & Outreach directory modes */}
                      {needsAllAccounts && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            p.bucket === 'hot'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : p.bucket === 'new'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : p.bucket === 'lmbnt'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : p.bucket === 'lqbnt'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : p.bucket === 'atbnty'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : p.bucket === 'snoozed'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : p.bucket === 'nope'
                              ? 'bg-stone-200 text-stone-700 border-stone-300'
                              : p.totalCheckIns > 0
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-stone-50 text-stone-500 border-stone-200'
                          }`}
                        >
                          {p.bucket === 'hot'
                            ? '🔥 Hot Lead'
                            : p.bucket === 'new'
                            ? '✨ New'
                            : p.bucket === 'lmbnt'
                            ? '📅 Month'
                            : p.bucket === 'lqbnt'
                            ? '📆 Quarter'
                            : p.bucket === 'atbnty'
                            ? '🕰️ Year'
                            : p.bucket === 'snoozed'
                            ? '❄️ Snoozed'
                            : p.bucket === 'nope'
                            ? '🚫 Nope'
                            : p.totalCheckIns > 0
                            ? '✅ Active'
                            : 'No Check-Ins'}
                        </span>
                      )}

                      {/* New Participant First Visit Callout */}
                      {!isContactsMode && p.bucket === 'new' && p.firstCheckInDateFormatted && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1">
                          ✨ First visit: {p.firstCheckInDateFormatted}
                          {p.daysSinceFirstCheckIn !== null && p.daysSinceFirstCheckIn !== undefined
                            ? p.daysSinceFirstCheckIn === 0
                              ? ' (Today)'
                              : ` (${p.daysSinceFirstCheckIn}d ago)`
                            : ''}
                        </span>
                      )}

                      {p.bucket === 'hot' && p.returnedSinceOutreach && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1">
                          🎉 Returned!
                        </span>
                      )}
                      {p.bucket === 'hot' && p.needsFollowUp && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold inline-flex items-center gap-1">
                          ⏰ Follow-up ({p.daysSinceLastOutreach}d)
                        </span>
                      )}
                      {p.cooldownExpired && p.bucket !== 'snoozed' && p.bucket !== 'nope' && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-bold">
                          🔄 Cooldown Expired
                        </span>
                      )}
                      {p.bucket === 'snoozed' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold">
                          ❄️ Snoozed{p.outreachCooldownFormatted ? ` until ${p.outreachCooldownFormatted}` : ' (No date)'}
                        </span>
                      )}
                      {p.bucket === 'nope' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[11px] font-bold">
                          🚫 Nope (Excluded)
                        </span>
                      )}
                    </div>

                    {/* Contact + Attempts + Recent Activity Badges */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500">
                      {p.phone ? (
                        <span className="inline-flex items-center gap-1 text-stone-700 font-medium">
                          <Phone className="w-3 h-3 text-stone-400" />
                          {p.phone}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-stone-400 italic">
                          <Phone className="w-3 h-3" />
                          No phone
                        </span>
                      )}
                      {p.email && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                          <Mail className="w-3 h-3 text-stone-400 shrink-0" />
                          <span className="truncate">{p.email}</span>
                        </span>
                      )}
                      {previewFields.outreachActivity && (
                        <>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              p.outreachAttemptsCount > 0
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                                : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            <MessageSquare className="w-3 h-3" />
                            {p.outreachAttemptsCount > 0
                              ? `${p.outreachAttemptsCount} ${p.outreachAttemptsCount === 1 ? 'attempt' : 'attempts'} · ${p.lastOutreachDateFormatted}`
                              : 'No outreach'}
                          </span>

                          {p.totalActivitiesCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedRows((prev) => ({ ...prev, [p.accountId]: !prev[p.accountId] }))
                              }
                              title={`Recent staff activity: ${p.lastActivitySubject} (${p.lastActivityDateFormatted})`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              <Activity className="w-3 h-3" />
                              <span>
                                {p.totalActivitiesCount} {p.totalActivitiesCount === 1 ? 'activity' : 'activities'} · {p.lastActivityDateFormatted}
                              </span>
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {/* Matched Club Context Row in Club Report mode */}
                    {isClubReportActive && clubMatch && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {clubMatch.clubs.map((c) => (
                          <span
                            key={`club-match-${c.clubId}`}
                            className="px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-950 border border-cyan-300 text-[10px] font-extrabold inline-flex items-center gap-1"
                            title={
                              c.isActiveClubMember
                                ? `Active ${c.membershipLevelName || c.clubName} membership${
                                    c.membershipTermEndFormatted
                                      ? ` (thru ${c.membershipTermEndFormatted})`
                                      : ''
                                  }`
                                : `${c.clubName} check-in history`
                            }
                          >
                            <Award className="w-2.5 h-2.5 text-cyan-700" />
                            <span>{c.clubName}</span>
                            {c.checkedInThisWeek && (
                              <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[9px] font-black">
                                Checked In This Week
                              </span>
                            )}
                            {c.isActiveClubMember && (
                              <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[9px] font-black">
                                Club Member
                              </span>
                            )}
                            {c.clubCheckInCount > 0 ? (
                              <span className="text-[9px] font-mono text-cyan-800">
                                · {c.clubCheckInCount} {c.clubCheckInCount === 1 ? 'visit' : 'visits'}
                                {c.lastClubCheckInDateFormatted
                                  ? ` (Last: ${c.lastClubCheckInDateFormatted}${
                                      c.daysSinceLastClubCheckIn === 0
                                        ? ', Today'
                                        : c.daysSinceLastClubCheckIn !== null
                                        ? `, ${c.daysSinceLastClubCheckIn}d ago`
                                        : ''
                                    })`
                                  : ''}
                              </span>
                            ) : (
                              <span className="text-[9px] font-semibold text-cyan-700">
                                · No club check-ins yet
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Matched Events & Interests Highlight Row in Outreach Reports mode */}
                    {isOutreachMode &&
                      !isClubReportActive &&
                      (selectedOutreachEventIds.length > 0 || selectedOutreachInterests.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {getMatchedEventsForAccount(p.accountId).map((evMatch) => (
                            <span
                              key={`ev-${evMatch.eventId}`}
                              className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300 text-[10px] font-extrabold inline-flex items-center gap-1"
                              title={
                                evMatch.attended
                                  ? `Registered & marked attended for ${evMatch.eventName}`
                                  : `Registered for ${evMatch.eventName}`
                              }
                            >
                              <Ticket className="w-2.5 h-2.5 text-emerald-700" />
                              <span className="truncate max-w-[180px]">{evMatch.eventName}</span>
                              <span className="text-[9px] font-semibold text-emerald-700">
                                {evMatch.attended ? '(Attended)' : '(Signed Up)'}
                              </span>
                            </span>
                          ))}

                          {selectedOutreachInterests
                            .filter((sel) => {
                              const lower = sel.toLowerCase();
                              return (
                                (p.interests || []).some((x) => x.toLowerCase() === lower) ||
                                (p.specialInterests || []).some((x) => x.toLowerCase() === lower)
                              );
                            })
                            .map((matched) => {
                              const lower = matched.toLowerCase();
                              const inSelf = (p.interests || []).some((x) => x.toLowerCase() === lower);
                              const inSpec = (p.specialInterests || []).some((x) => x.toLowerCase() === lower);
                              return (
                                <span
                                  key={matched}
                                  className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-900 border border-violet-300 text-[10px] font-extrabold inline-flex items-center gap-1"
                                  title={
                                    inSelf && inSpec
                                      ? 'In both Interests & Special Interests'
                                      : inSpec
                                      ? 'Staff-selected Special Interest'
                                      : 'Self-selected Interest'
                                  }
                                >
                                  <Target className="w-2.5 h-2.5 text-violet-600" />
                                  <span>{matched}</span>
                                  <span className="text-[9px] font-semibold text-violet-600">
                                    {inSelf && inSpec ? '(Both)' : inSpec ? '(Staff)' : '(Self)'}
                                  </span>
                                </span>
                              );
                            })}
                        </div>
                      )}

                    {/* Inline Self-Selected Interests & Custom Interests Preview (when toggled ON) */}
                    {previewFields.interests &&
                      ((p.interests && p.interests.length > 0) || Boolean(p.customInterests)) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {(p.interests || []).map((int) => (
                            <span
                              key={int}
                              className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-semibold inline-flex items-center gap-1"
                            >
                              <Tag className="w-2.5 h-2.5 text-stone-400" />
                              {int}
                            </span>
                          ))}
                          {p.customInterests && (
                            <span
                              className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-semibold inline-flex items-center gap-1"
                              title="Custom Interests (Write-in)"
                            >
                              <span>Custom: {p.customInterests}</span>
                            </span>
                          )}
                        </div>
                      )}

                    {/* Special Interests Pills + Always-Available Inline Edit (when toggled ON in Preview) */}
                    {previewFields.specialInterests && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {p.specialInterests && p.specialInterests.length > 0 ? (
                          <>
                            {p.specialInterests.map((si) => (
                              <span
                                key={si}
                                className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-bold inline-flex items-center gap-1"
                              >
                                <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                                {si}
                              </span>
                            ))}
                            <button
                              type="button"
                              onClick={() => openSpecialInterestsEditor(p, false)}
                              title="Edit Special Interests"
                              className="px-1.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                          </>
                        ) : p.funnelStage === 'Special Interests' ? (
                          <button
                            type="button"
                            onClick={() => openSpecialInterestsEditor(p, true)}
                            className="px-2 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-dashed border-amber-400 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Star className="w-2.5 h-2.5 text-amber-600" />
                            <span>Pick Special Interest (Required)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openSpecialInterestsEditor(p, false)}
                            title="Tag Special Interests without changing Funnel Stage"
                            className="px-2 py-0.5 rounded-full bg-stone-50 hover:bg-amber-50 text-stone-500 hover:text-amber-800 border border-dashed border-stone-300 hover:border-amber-300 text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>Special Interest</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Inline Buddy Bubble & Secret Bubble Chips (when toggled ON in Preview) */}
                    {previewFields.bubbles && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {(p.buddyBubble?.buddies || []).map((buddy) => (
                          <button
                            key={`bb-${buddy.accountId}`}
                            type="button"
                            onClick={() => handleJumpToContact(buddy.accountId)}
                            title={`Member Buddy Bubble friend: ${buddy.name} · Click to open`}
                            className="px-2 py-0.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <span>🫧 {buddy.name}</span>
                          </button>
                        ))}
                        {(p.buddyBubble?.customBubbles || []).map((grp) => (
                          <span
                            key={`cbg-${grp.id}`}
                            title={`Member Custom Bubble: ${grp.name}`}
                            className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-900 border border-cyan-200 text-[10px] font-semibold inline-flex items-center gap-1"
                          >
                            <span>{grp.icon}</span>
                            <span>{grp.name}</span>
                          </span>
                        ))}
                        {(p.secretBubble || []).map((conn) => (
                          <button
                            key={`sb-${conn.accountId}`}
                            type="button"
                            onClick={() => handleJumpToContact(conn.accountId)}
                            title={
                              conn.note
                                ? `Staff Secret Bubble (${conn.label}): ${conn.note} · Click to open`
                                : `Staff Secret Bubble (${conn.label}) · Click to open`
                            }
                            className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <span>🕵️ {conn.name}</span>
                            <span className="text-[9px] text-slate-300 font-semibold">
                              ({conn.label})
                            </span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setSecretBubbleTargetId(p.accountId)}
                          title="Manage staff-only Secret Bubble connections"
                          className="px-2 py-0.5 rounded-full bg-stone-50 hover:bg-slate-100 text-stone-500 hover:text-slate-800 border border-dashed border-stone-300 hover:border-slate-400 text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          {(p.secretBubble || []).length > 0 ? (
                            <>
                              <Pencil className="w-2.5 h-2.5" />
                              <span>Secret Bubble</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-2.5 h-2.5" />
                              <span>Secret Bubble</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Inline Staff Note Snippet if present */}
                    {previewFields.notes && (p.staffNotes || p.pinnedNote) && (
                      <p className="text-[11px] text-stone-600 line-clamp-1 flex items-center gap-1.5 pt-0.5">
                        <StickyNote className="w-3 h-3 text-amber-500 shrink-0" />
                        <span className="truncate">
                          {p.staffNotes || p.pinnedNote}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Middle: Last Check-In (Expandable) */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRows((prev) => ({ ...prev, [p.accountId]: !prev[p.accountId] }))
                    }
                    className="flex items-center justify-between sm:justify-start gap-2.5 px-3 py-2 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200/80 text-left transition-colors cursor-pointer shrink-0 sm:min-w-[210px]"
                    title="Click to expand last 5 check-ins, staff activities & notes"
                  >
                    <div className="min-w-0">
                      {p.lastCheckInDateFormatted ? (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs text-stone-900">
                              {p.lastCheckInDateFormatted}
                            </span>
                            <span className="text-[11px] font-semibold text-stone-500">
                              ({p.daysSinceLastCheckIn === 0 ? 'Today' : `${p.daysSinceLastCheckIn}d ago`})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                                p.lastCheckInType === 'club'
                                  ? 'bg-purple-100 text-purple-700'
                                  : 'bg-teal-100 text-teal-700'
                              }`}
                            >
                              {p.lastCheckInType === 'club' ? 'Club' : 'Space'}
                            </span>
                            <span className="text-[11px] text-stone-600 truncate max-w-[130px]">
                              {p.lastCheckInSubject || 'Check-In'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-stone-400 italic">No check-ins logged</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-stone-400 shrink-0">
                      <span className="text-[10px] font-mono bg-white px-1.5 py-0.5 rounded border border-stone-200 text-stone-600">
                        {p.totalCheckIns}×
                      </span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {/* Right: Inline Controls (respecting Row Preview toggles) */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* 1-Click Verified Toggle */}
                    {previewFields.verified && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          const nextVal: VerifiedStatus = p.verified === 'Known' ? 'Unknown' : 'Known';
                          handleQuickUpdate(
                            p,
                            { verified: nextVal },
                            `${p.name} marked as ${nextVal} in Neon One.`
                          );
                        }}
                        title="Click to toggle Known / Unknown"
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 ${
                          p.verified === 'Known'
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-600 border-stone-200'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{p.verified}</span>
                      </button>
                    )}

                    {/* Inline Funnel Stage Dropdown (Special Interests requires picking an interest; Nope logs Activity!) */}
                    {previewFields.funnelStage && (
                      <select
                        aria-label={`Funnel Stage for ${p.name}`}
                        disabled={isSaving}
                        value={p.funnelStage}
                        onChange={(e) => handleFunnelStageSelect(p, e.target.value as FunnelStage)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50 ${funnelBadgeClasses(
                          p.funnelStage
                        )}`}
                      >
                        {FUNNEL_STAGE_OPTIONS.map((opt) => (
                          <option key={opt.value || 'untagged'} value={opt.value} className="bg-white text-stone-800">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* Inline Minor Field Selector (Neon Field 85) */}
                    {previewFields.minor && (
                      <select
                        aria-label={`Minor status for ${p.name}`}
                        disabled={isSaving}
                        value={p.minor || ''}
                        onChange={(e) => {
                          const nextMinor = e.target.value as MinorStatus;
                          handleQuickUpdate(
                            p,
                            { minor: nextMinor },
                            nextMinor
                              ? `Updated Minor status for ${p.name} to "${nextMinor}" in Neon One.`
                              : `Cleared Minor status for ${p.name}.`
                          );
                        }}
                        className={`px-2 py-1.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50 ${minorBadgeClasses(
                          p.minor || ''
                        )}`}
                      >
                        {MINOR_OPTIONS.map((opt) => (
                          <option key={opt.value || 'untagged'} value={opt.value} className="bg-white text-stone-800">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* Inline Point of Contact Selector */}
                    {previewFields.pointOfContact && (
                      <select
                        aria-label={`Point of Contact for ${p.name}`}
                        disabled={isSaving}
                        value={p.pointOfContact || ''}
                        onChange={(e) => {
                          const nextPoc = e.target.value;
                          handleQuickUpdate(
                            p,
                            { pointOfContact: nextPoc },
                            nextPoc
                              ? `Assigned Point of Contact "${nextPoc}" to ${p.name} in Neon One.`
                              : `Cleared Point of Contact for ${p.name}.`
                          );
                        }}
                        title={
                          p.pointOfContact
                            ? `Point of Contact: ${p.pointOfContact}`
                            : 'Assign a staff member as Point of Contact'
                        }
                        className={`px-2 py-1.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/30 disabled:opacity-50 max-w-[165px] ${pointOfContactBadgeClasses(
                          p.pointOfContact
                        )}`}
                      >
                        <option value="" className="bg-white text-stone-800">
                          POC: Unassigned
                        </option>
                        {pointOfContactOptions.map((opt) => (
                          <option
                            key={opt.id || opt.name}
                            value={opt.name}
                            className="bg-white text-stone-800"
                          >
                            POC: {opt.name}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* Quick Staff Notes Button */}
                    {previewFields.notes && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotesModalTarget(p);
                          setNotesModalDraft(p.staffNotes || '');
                        }}
                        title={p.staffNotes ? `Staff Notes: ${p.staffNotes}` : 'Add Staff Notes'}
                        className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                          hasNotes
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                            : 'border-dashed border-stone-300 text-stone-400 hover:text-amber-700 hover:border-amber-300 hover:bg-amber-50/40'
                        }`}
                      >
                        <StickyNote className="w-4 h-4" />
                      </button>
                    )}

                    {/* Photo Album Icon / Link */}
                    {previewFields.photoAlbum &&
                      (p.photoAlbumUrl ? (
                        <div className="inline-flex items-center rounded-xl border border-indigo-200 bg-indigo-50 overflow-hidden">
                          <a
                            href={p.photoAlbumUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open member's Google Photos Album"
                            className="px-2 py-1.5 text-indigo-700 hover:bg-indigo-100 transition-colors inline-flex items-center gap-1 text-xs font-bold"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setPhotoModalTarget(p);
                              setPhotoUrlDraft(p.photoAlbumUrl || '');
                            }}
                            title="Edit Photo Album URL"
                            className="px-1.5 py-1.5 text-indigo-500 hover:bg-indigo-100 hover:text-indigo-800 border-l border-indigo-200 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoModalTarget(p);
                            setPhotoUrlDraft('');
                          }}
                          title="Add Google Photos Album URL"
                          className="p-1.5 rounded-xl border border-dashed border-stone-300 text-stone-400 hover:text-indigo-600 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                      ))}

                    {/* Quick Un-snooze / Restore (also logs a Neon Activity!) */}
                    {p.bucket === 'snoozed' && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          handleQuickUpdate(
                            p,
                            {
                              leadStatus: '',
                              clearCooldown: true,
                              logOutreach: true,
                              outcomeLabel: 'Un-snoozed',
                              outreachChannel: 'other',
                            },
                            `Un-snoozed ${p.name} & logged activity in Neon One.`
                          )
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Un-snooze</span>
                      </button>
                    )}
                    {p.bucket === 'nope' && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          handleQuickUpdate(
                            p,
                            {
                              funnelStage: '',
                              logOutreach: true,
                              outcomeLabel: 'Restored from Nope',
                              outreachChannel: 'other',
                            },
                            `Restored ${p.name} from Nope & logged activity in Neon One.`
                          )
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-stone-700 hover:bg-stone-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </button>
                    )}

                    {/* Reward Buddy Bucks Quick Action */}
                    <button
                      type="button"
                      onClick={() => setRewardBucksTargetId(p.accountId)}
                      title={`Reward Buddy Bucks to ${p.name} (logs Neon One activity)`}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5 text-amber-600" />
                      <span className="hidden sm:inline">Reward BB</span>
                    </button>

                    {/* Primary Google Voice Outreach Drawer CTA */}
                    <button
                      type="button"
                      onClick={() => openDrawer(p)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                        hasPhone
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          : 'bg-stone-800 hover:bg-stone-900 text-white'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Reach Out</span>
                    </button>
                  </div>
                </div>

                {/* Expandable Detail Strip (Account & Tap Card, Expanded-Only Controls, Full Interests & Special Interests, Check-Ins, Staff Activities, Notes, Outreach) */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-stone-100 bg-stone-50/70 rounded-b-2xl space-y-4 text-xs">
                    {/* Account ID & Tap Card Number Strip */}
                    <div className="px-3 py-2 rounded-xl bg-white border border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 text-stone-600">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Neon Account ID:
                          </span>
                          <span className="font-mono font-bold text-stone-800">#{p.accountId}</span>
                        </span>
                        <span className="text-stone-300">•</span>
                        <span className="inline-flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Tap Card:
                          </span>
                          {p.tapCard ? (
                            <>
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 font-mono font-bold text-indigo-900">
                                {p.tapCard}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard
                                    ?.writeText(p.tapCard || '')
                                    .then(() => showToast('success', `Copied Tap Card ${p.tapCard}`))
                                    .catch(() => {});
                                }}
                                title="Copy Tap Card number"
                                className="p-1 rounded-md text-stone-400 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </>
                          ) : (
                            <span className="text-stone-400 italic">No Tap Card assigned</span>
                          )}
                        </span>
                        <span className="text-stone-300">•</span>
                        <span className="inline-flex items-center gap-1.5">
                          <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Buddy Bucks:
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 font-mono font-bold text-amber-900">
                            {p.buddyBucks !== undefined && p.buddyBucks !== null
                              ? `${p.buddyBucks} BB`
                              : '50 BB (starter)'}
                          </span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setRewardBucksTargetId(p.accountId)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer shrink-0"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Reward Buddy Bucks</span>
                      </button>
                    </div>

                    {/* Expanded-Only Quick-Edit Controls Bar (automatically holds any inline controls toggled off from Preview) */}
                    {(!previewFields.verified ||
                      !previewFields.funnelStage ||
                      !previewFields.minor ||
                      !previewFields.pointOfContact ||
                      !previewFields.photoAlbum ||
                      !previewFields.outreachActivity) && (
                      <div className="p-3 rounded-xl bg-white border border-indigo-200/70 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 mr-1">
                            Expanded Controls:
                          </span>

                          {!previewFields.verified && (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => {
                                const nextVal: VerifiedStatus =
                                  p.verified === 'Known' ? 'Unknown' : 'Known';
                                handleQuickUpdate(
                                  p,
                                  { verified: nextVal },
                                  `${p.name} marked as ${nextVal} in Neon One.`
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 ${
                                p.verified === 'Known'
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                  : 'bg-stone-100 hover:bg-stone-200 text-stone-600 border-stone-200'
                              }`}
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{p.verified}</span>
                            </button>
                          )}

                          {!previewFields.funnelStage && (
                            <select
                              aria-label={`Funnel Stage for ${p.name} (expanded)`}
                              disabled={isSaving}
                              value={p.funnelStage}
                              onChange={(e) => handleFunnelStageSelect(p, e.target.value as FunnelStage)}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50 ${funnelBadgeClasses(
                                p.funnelStage
                              )}`}
                            >
                              {FUNNEL_STAGE_OPTIONS.map((opt) => (
                                <option key={opt.value || 'untagged'} value={opt.value} className="bg-white text-stone-800">
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          )}

                          {!previewFields.minor && (
                            <select
                              aria-label={`Minor status for ${p.name} (expanded)`}
                              disabled={isSaving}
                              value={p.minor || ''}
                              onChange={(e) => {
                                const nextMinor = e.target.value as MinorStatus;
                                handleQuickUpdate(
                                  p,
                                  { minor: nextMinor },
                                  nextMinor
                                    ? `Updated Minor status for ${p.name} to "${nextMinor}" in Neon One.`
                                    : `Cleared Minor status for ${p.name}.`
                                );
                              }}
                              className={`px-2 py-1.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50 ${minorBadgeClasses(
                                p.minor || ''
                              )}`}
                            >
                              {MINOR_OPTIONS.map((opt) => (
                                <option key={opt.value || 'untagged'} value={opt.value} className="bg-white text-stone-800">
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          )}

                          {!previewFields.pointOfContact && (
                            <select
                              aria-label={`Point of Contact for ${p.name} (expanded)`}
                              disabled={isSaving}
                              value={p.pointOfContact || ''}
                              onChange={(e) => {
                                const nextPoc = e.target.value;
                                handleQuickUpdate(
                                  p,
                                  { pointOfContact: nextPoc },
                                  nextPoc
                                    ? `Assigned Point of Contact "${nextPoc}" to ${p.name} in Neon One.`
                                    : `Cleared Point of Contact for ${p.name}.`
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50 ${pointOfContactBadgeClasses(
                                p.pointOfContact
                              )}`}
                            >
                              <option value="" className="bg-white text-stone-800">
                                POC: Unassigned
                              </option>
                              {pointOfContactOptions.map((opt) => (
                                <option
                                  key={opt.id || opt.name}
                                  value={opt.name}
                                  className="bg-white text-stone-800"
                                >
                                  POC: {opt.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {!previewFields.photoAlbum &&
                            (p.photoAlbumUrl ? (
                              <div className="inline-flex items-center rounded-xl border border-indigo-200 bg-indigo-50 overflow-hidden">
                                <a
                                  href={p.photoAlbumUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 text-indigo-700 hover:bg-indigo-100 inline-flex items-center gap-1 text-xs font-bold"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Photo Album</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPhotoModalTarget(p);
                                    setPhotoUrlDraft(p.photoAlbumUrl || '');
                                  }}
                                  title="Edit Photo Album URL"
                                  className="px-2 py-1.5 text-indigo-600 hover:bg-indigo-100 border-l border-indigo-200 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setPhotoModalTarget(p);
                                  setPhotoUrlDraft('');
                                }}
                                className="px-2.5 py-1.5 rounded-xl border border-dashed border-stone-300 text-stone-600 hover:text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>Add Photo Album</span>
                              </button>
                            ))}

                          {!previewFields.outreachActivity && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-semibold">
                              <MessageSquare className="w-3 h-3" />
                              {p.outreachAttemptsCount > 0
                                ? `${p.outreachAttemptsCount} outreach · ${p.lastOutreachDateFormatted}`
                                : 'No outreach'}
                              {p.totalActivitiesCount > 0
                                ? ` · ${p.totalActivitiesCount} activities`
                                : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Private Member Stats Breakdown (Expanded View Only · Lazy-Loaded on Expand) */}
                    <MemberStatsCard
                      variant="staff"
                      accountId={p.accountId}
                      knownMembershipStatus={p.membershipStatus}
                    />

                    {/* Full Interests, Custom Interests & Always-Editable Special Interests Card */}
                    <div className="p-3 rounded-xl bg-white border border-stone-200/80 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold text-stone-700 uppercase tracking-wider text-[10px]">
                          <Target className="w-3.5 h-3.5 text-violet-600" />
                          <span>Interests &amp; Special Interests (Neon One)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openSpecialInterestsEditor(p, false)}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                          <span>
                            {p.specialInterests && p.specialInterests.length > 0
                              ? 'Edit Special Interests'
                              : 'Add Special Interests'}
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-0.5">
                        {/* Self-Selected Interests */}
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                            Interests (Self-Selected)
                          </p>
                          {p.interests && p.interests.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {p.interests.map((int) => (
                                <span
                                  key={int}
                                  className="px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-stone-700 text-[11px] font-medium"
                                >
                                  {int}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-stone-400 italic">None selected</p>
                          )}
                        </div>

                        {/* Custom Interests (Write-In Field 83) */}
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                            Custom Interests (Write-In)
                          </p>
                          {p.customInterests ? (
                            <p className="px-2.5 py-1 rounded-lg bg-teal-50/70 border border-teal-200/80 text-teal-950 font-medium whitespace-pre-wrap">
                              {p.customInterests}
                            </p>
                          ) : (
                            <p className="text-stone-400 italic">None</p>
                          )}
                        </div>

                        {/* Staff-Selected Special Interests */}
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                            Special Interests (Staff-Selected)
                          </p>
                          {p.specialInterests && p.specialInterests.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {p.specialInterests.map((si) => (
                                <span
                                  key={si}
                                  className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-bold inline-flex items-center gap-1"
                                >
                                  <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                                  {si}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-stone-400 italic">
                              {p.funnelStage === 'Special Interests'
                                ? 'None yet (required for Special Interests stage)'
                                : 'None tagged yet'}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bubbles & Friends Card (Member Buddy Bubble + Staff-Only Secret Bubble) */}
                    <div className="p-3 rounded-xl bg-white border border-stone-200/80 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold text-stone-700 uppercase tracking-wider text-[10px]">
                          <Users className="w-3.5 h-3.5 text-sky-600" />
                          <span>Bubbles &amp; Connections (Neon One)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSecretBubbleTargetId(p.accountId)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <EyeOff className="w-3 h-3 text-sky-300" />
                          <span>Manage Secret Bubble</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
                        {/* Member-Generated Buddy Bubble (Read-Only) */}
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
                            🫧 Buddy Bubble (Member-Generated · Read-Only)
                          </p>
                          {(p.buddyBubble?.buddies || []).length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {(p.buddyBubble?.buddies || []).map((b) => {
                                const friend = participantsById.get(b.accountId);
                                return (
                                  <button
                                    key={b.accountId}
                                    type="button"
                                    onClick={() => handleJumpToContact(b.accountId)}
                                    className="px-2 py-0.5 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>🫧 {b.name}</span>
                                    {friend?.lastCheckInDateFormatted && (
                                      <span className="text-[10px] font-mono text-sky-700">
                                        ({friend.daysSinceLastCheckIn === 0 ? 'Today' : `${friend.daysSinceLastCheckIn}d`})
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-stone-400 italic">No Buddy Bubble friends yet.</p>
                          )}
                          {(p.buddyBubble?.customBubbles || []).length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="text-[10px] text-stone-500 font-semibold">Circles:</span>
                              {(p.buddyBubble?.customBubbles || []).map((g) => (
                                <span
                                  key={g.id}
                                  className="px-2 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-900 text-[10px] font-semibold"
                                >
                                  {g.icon} {g.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Staff-Only Secret Bubble */}
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                            🕵️ Secret Bubble (Staff-Only Private)
                          </p>
                          {(p.secretBubble || []).length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {(p.secretBubble || []).map((conn) => {
                                const linked = participantsById.get(conn.accountId);
                                return (
                                  <button
                                    key={conn.accountId}
                                    type="button"
                                    onClick={() => handleJumpToContact(conn.accountId)}
                                    title={conn.note || `Click to view ${conn.name}`}
                                    className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>🕵️ {conn.name}</span>
                                    <span className="text-[10px] text-slate-300">({conn.label})</span>
                                    {linked?.lastCheckInDateFormatted && (
                                      <span className="text-[9px] font-mono text-sky-300">
                                        · {linked.daysSinceLastCheckIn === 0 ? 'Today' : `${linked.daysSinceLastCheckIn}d`}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-stone-400 italic">No staff-only Secret Bubble connections yet.</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Staff Notes + Native Pinned Note Bar */}
                    <div className="p-3 rounded-xl bg-white border border-stone-200/80 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-1.5 font-bold text-stone-700 uppercase tracking-wider text-[10px]">
                          <StickyNote className="w-3.5 h-3.5 text-amber-500" />
                          <span>Staff Notes (Neon One)</span>
                        </div>
                        {p.staffNotes ? (
                          <p className="text-stone-800 whitespace-pre-wrap">{p.staffNotes}</p>
                        ) : (
                          <p className="text-stone-400 italic">No staff notes yet.</p>
                        )}
                        {p.pinnedNote && (
                          <div className="mt-1.5 p-2 rounded-lg bg-amber-50/70 border border-amber-200/70 text-amber-950 flex items-start gap-1.5">
                            <Pin className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              <strong>Neon Pinned Note:</strong> {p.pinnedNote}
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNotesModalTarget(p);
                          setNotesModalDraft(p.staffNotes || '');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-[11px] inline-flex items-center gap-1 self-start shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{p.staffNotes ? 'Edit Notes' : 'Add Note'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Column 1: Recent Check-Ins */}
                      <div className="space-y-1.5">
                        <p className="font-bold text-stone-700 uppercase tracking-wider text-[10px]">
                          Last {p.recentCheckIns.length} Check-Ins ({p.totalCheckIns} total)
                        </p>
                        {p.recentCheckIns.length === 0 ? (
                          <p className="text-stone-400 italic">No Space or Club Check-Ins on record.</p>
                        ) : (
                          <ul className="space-y-1">
                            {p.recentCheckIns.map((ci, idx) => (
                              <li
                                key={`${ci.activityId || idx}-${ci.date}`}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200/70"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                                      ci.type === 'club'
                                        ? 'bg-purple-100 text-purple-700'
                                        : 'bg-teal-100 text-teal-700'
                                    }`}
                                  >
                                    {ci.type}
                                  </span>
                                  <span className="text-stone-800 font-medium truncate">
                                    {ci.subject}
                                  </span>
                                </div>
                                <span className="font-mono text-stone-500 shrink-0">
                                  {ci.dateFormatted}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Column 2: Recent Staff Activities (Non-Check-In, Non-App) */}
                      <div className="space-y-1.5">
                        <p className="font-bold text-stone-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                          <Activity className="w-3 h-3 text-amber-600" />
                          <span>Recent Staff Activities ({p.totalActivitiesCount || 0})</span>
                        </p>
                        {!p.recentActivities || p.recentActivities.length === 0 ? (
                          <p className="text-stone-400 italic">No other staff activities logged.</p>
                        ) : (
                          <ul className="space-y-1">
                            {p.recentActivities.map((act, idx) => (
                              <li
                                key={`${act.activityId || idx}-${act.date}`}
                                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200/70 space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-stone-800 truncate">
                                    {act.subject}
                                  </span>
                                  <span className="font-mono text-stone-500 shrink-0">
                                    {act.dateFormatted}
                                  </span>
                                </div>
                                {(act.method || act.staffName) && (
                                  <div className="text-[10px] text-amber-800 font-medium">
                                    {[act.method, act.staffName].filter(Boolean).join(' · ')}
                                  </div>
                                )}
                                {act.note && (
                                  <p className="text-[11px] text-stone-500 line-clamp-2">{act.note}</p>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Column 3: Retention Outreach History */}
                      <div className="space-y-2.5">
                        <div>
                          <p className="font-bold text-stone-700 uppercase tracking-wider text-[10px] mb-1">
                            Retention Outreach Logs ({p.outreachAttemptsCount})
                          </p>
                          {p.recentOutreach.length === 0 ? (
                            <p className="text-stone-400 italic">No retention outreach logged yet.</p>
                          ) : (
                            <ul className="space-y-1">
                              {p.recentOutreach.map((out, idx) => (
                                <li
                                  key={`${out.activityId || idx}-${out.date}`}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-200/70 space-y-0.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-stone-800 truncate">
                                      {out.subject}
                                    </span>
                                    <span className="font-mono text-stone-500 shrink-0">
                                      {out.dateFormatted}
                                    </span>
                                  </div>
                                  {out.note && (
                                    <p className="text-[11px] text-stone-500 line-clamp-2">{out.note}</p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
            };

            if (isClubReportActive) {
              let runningIdx = 0;
              return (
                <div className="space-y-4">
                  {/* 4-Group Summary Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {CLUB_GROUP_DEFS.map((grp) => {
                      const items = groupedClubParticipants[grp.key];
                      const isCollapsed = Boolean(collapsedClubGroups[grp.key]);
                      return (
                        <button
                          key={`summary-${grp.key}`}
                          type="button"
                          onClick={() =>
                            setCollapsedClubGroups((prev) => ({
                              ...prev,
                              [grp.key]: !prev[grp.key],
                            }))
                          }
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${grp.headerBg} ${grp.headerBorder} ${
                            isCollapsed ? 'opacity-70' : 'shadow-2xs'
                          }`}
                        >
                          <span className={`text-xs font-extrabold truncate ${grp.accentText}`}>
                            {grp.shortLabel}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black shrink-0 ${grp.badgeBg}`}>
                            {items.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Grouped Sections in Priority Order 1 -> 2 -> 3 -> 4 */}
                  {CLUB_GROUP_DEFS.map((grp, groupIndex) => {
                    const items = groupedClubParticipants[grp.key];
                    const isCollapsed = Boolean(collapsedClubGroups[grp.key]);
                    const startIdx = runningIdx;
                    runningIdx += items.length;
                    const allGroupSelected =
                      items.length > 0 && items.every((item) => selectedIdSet.has(item.accountId));

                    return (
                      <section
                        key={grp.key}
                        className={`rounded-2xl border overflow-hidden ${grp.headerBorder} bg-stone-50/40`}
                      >
                        <div
                          className={`px-4 py-3 ${grp.headerBg} border-b ${
                            !isCollapsed && items.length > 0 ? grp.headerBorder : 'border-transparent'
                          } flex flex-wrap items-center justify-between gap-2.5`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedClubGroups((prev) => ({
                                ...prev,
                                [grp.key]: !prev[grp.key],
                              }))
                            }
                            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0 flex-1"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg text-xs font-black font-mono flex items-center justify-center shrink-0 ${grp.badgeBg}`}
                            >
                              {groupIndex + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className={`font-fredoka font-bold text-sm sm:text-base ${grp.accentText}`}>
                                  {grp.title}
                                </h4>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${grp.badgeBg}`}
                                >
                                  {items.length}
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-600">{grp.description}</p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            {items.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const ids = items.map((item) => item.accountId);
                                  if (allGroupSelected) {
                                    const idSet = new Set(ids);
                                    setSelectedAccountIds((prev) =>
                                      prev.filter((id) => !idSet.has(id))
                                    );
                                  } else {
                                    setSelectedAccountIds((prev) =>
                                      Array.from(new Set([...prev, ...ids]))
                                    );
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer"
                              >
                                {allGroupSelected
                                  ? `Unselect Group (${items.length})`
                                  : `Select Group (${items.length})`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedClubGroups((prev) => ({
                                  ...prev,
                                  [grp.key]: !prev[grp.key],
                                }))
                              }
                              aria-label={isCollapsed ? `Expand ${grp.title}` : `Collapse ${grp.title}`}
                              className="p-1.5 rounded-lg bg-white/70 hover:bg-white border border-stone-200 text-stone-600 cursor-pointer"
                            >
                              {isCollapsed ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronUp className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {!isCollapsed && (
                          <div className="p-2.5 space-y-2.5">
                            {items.length === 0 ? (
                              <p className="text-xs text-stone-400 italic px-2 py-2 text-center">
                                No one in this group for the current filters.
                              </p>
                            ) : (
                              items.map((p, idx) => renderParticipantCard(p, startIdx + idx))
                            )}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              );
            }

            return displayedParticipants.map((p, rowIdx) => renderParticipantCard(p, rowIdx));
          })()}

          {needsAllAccounts && totalPages > 1 && (
            <div className="pt-2 flex items-center justify-between gap-2 px-1 text-xs text-stone-600">
              <span>
                Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({filteredParticipants.length} contacts)
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mandatory Special Interests Picker Modal (with live Add-to-Neon option!) */}
      {specialInterestsModal && (
        <div className="fixed inset-0 z-[60] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-stone-900 text-white flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-300/30 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-fredoka font-bold text-lg">
                    Select Special Interests
                  </h3>
                  <p className="text-xs text-stone-300">
                    {specialInterestsModal.participant.name}
                    {specialInterestsModal.settingFunnelStage
                      ? ' · Required when setting Funnel Stage to Special Interests'
                      : ' · Synced with Neon One Field "Special Interests"'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSpecialInterestsModal(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Selectable Checkboxes from live Neon One options */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-stone-700">
                    {specialInterestsModal.settingFunnelStage ||
                    specialInterestsModal.participant.funnelStage === 'Special Interests'
                      ? 'Choose 1 or more Special Interests (Required)'
                      : 'Choose Special Interests (Keeps current Funnel Stage)'}
                  </label>
                  <span className="text-[11px] font-mono text-stone-500">
                    {selectedSpecialInterests.length} selected
                  </span>
                </div>

                {specialInterestOptions.length === 0 ? (
                  <p className="text-xs text-stone-500 italic p-3 rounded-xl bg-stone-50 border border-stone-200">
                    No options loaded yet — add a new Special Interest below or click Refresh from Neon.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {specialInterestOptions.map((opt) => {
                      const isChecked = selectedSpecialInterests.some(
                        (s) => s.toLowerCase() === opt.name.toLowerCase()
                      );
                      return (
                        <button
                          key={opt.id || opt.name}
                          type="button"
                          onClick={() => {
                            setSelectedSpecialInterests((prev) =>
                              isChecked
                                ? prev.filter((s) => s.toLowerCase() !== opt.name.toLowerCase())
                                : [...prev, opt.name]
                            );
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                            isChecked
                              ? 'bg-amber-500 text-stone-950 border-amber-600 shadow-xs'
                              : 'bg-stone-50 hover:bg-amber-50 text-stone-700 border-stone-200 hover:border-amber-300'
                          }`}
                        >
                          {isChecked ? (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          ) : (
                            <Plus className="w-3.5 h-3.5 text-stone-400" />
                          )}
                          <span>{opt.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add New Special Interest directly to Neon One */}
              <div className="pt-3 border-t border-stone-200 space-y-2">
                <label className="text-xs font-bold text-stone-700 block">
                  Don&apos;t see it? Add a new Special Interest directly to Neon One:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSpecialInterestInput}
                    onChange={(e) => setNewSpecialInterestInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNewSpecialInterestOption();
                      }
                    }}
                    placeholder="e.g. 3D Printing, Woodworking, Puppetry..."
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  <button
                    type="button"
                    disabled={isAddingSpecialInterest || !newSpecialInterestInput.trim()}
                    onClick={handleAddNewSpecialInterestOption}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAddingSpecialInterest ? 'Adding...' : 'Add to Neon'}</span>
                  </button>
                </div>
              </div>

              {(specialInterestsModal.settingFunnelStage ||
                specialInterestsModal.participant.funnelStage === 'Special Interests') &&
                selectedSpecialInterests.length === 0 && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Required: select at least 1 Special Interest to save.</span>
                  </div>
                )}
            </div>

            <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSpecialInterestsModal(null)}
                className="px-3.5 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  isSavingSpecialInterests ||
                  ((specialInterestsModal.settingFunnelStage ||
                    specialInterestsModal.participant.funnelStage === 'Special Interests') &&
                    selectedSpecialInterests.length === 0)
                }
                onClick={handleSaveSpecialInterestsModal}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSavingSpecialInterests
                    ? 'Saving...'
                    : specialInterestsModal.settingFunnelStage
                    ? 'Save Stage & Special Interests'
                    : 'Save Special Interests'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Staff Notes Modal */}
      {notesModalTarget && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <StickyNote className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-fredoka font-bold text-base text-stone-900">
                    Staff Notes
                  </h3>
                  <p className="text-xs text-stone-500">{notesModalTarget.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotesModalTarget(null)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {notesModalTarget.pinnedNote && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <Pin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Neon One Pinned Note (Read-Only):</p>
                  <p className="mt-0.5 whitespace-pre-wrap">{notesModalTarget.pinnedNote}</p>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700 block">
                Persistent Staff Notes (Neon One Custom Field &quot;Staff Notes&quot;)
              </label>
              <textarea
                rows={5}
                value={notesModalDraft}
                onChange={(e) => setNotesModalDraft(e.target.value)}
                placeholder="Add helpful context for the team (projects they're excited about, preferred times, communication preferences)..."
                className="w-full p-3 rounded-xl border border-stone-300 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNotesModalTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(savingAccountIds[notesModalTarget.accountId])}
                onClick={async () => {
                  const ok = await handleQuickUpdate(
                    notesModalTarget,
                    { staffNotes: notesModalDraft.trim() },
                    `Saved Staff Notes for ${notesModalTarget.name} in Neon One.`
                  );
                  if (ok) setNotesModalTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save to Neon One</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Album URL Quick Modal */}
      {photoModalTarget && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-stone-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-fredoka font-bold text-base text-stone-900">
                    Photo Album URL
                  </h3>
                  <p className="text-xs text-stone-500">{photoModalTarget.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPhotoModalTarget(null)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700 block">
                Google Photos Shared Album Link
              </label>
              <input
                type="url"
                value={photoUrlDraft}
                onChange={(e) => setPhotoUrlDraft(e.target.value)}
                placeholder="https://photos.app.goo.gl/..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <p className="text-[11px] text-stone-500">
                Saves directly to Neon One&apos;s <strong>Photo Album URL</strong> custom field. Leave blank to clear.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPhotoModalTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(savingAccountIds[photoModalTarget.accountId])}
                onClick={async () => {
                  const ok = await handleQuickUpdate(
                    photoModalTarget,
                    { photoAlbumUrl: photoUrlDraft.trim() },
                    photoUrlDraft.trim()
                      ? `Saved Photo Album URL for ${photoModalTarget.name}.`
                      : `Cleared Photo Album URL for ${photoModalTarget.name}.`
                  );
                  if (ok) setPhotoModalTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Save to Neon One
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Personal Mail-Merge Templates Manager Modal */}
      {isTemplateManagerOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white border border-stone-200 shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-5 bg-stone-900 text-white flex items-start justify-between gap-3 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-300" />
                  <h3 className="font-fredoka font-bold text-lg">
                    {staffFirstName}&apos;s Personal Message Templates
                  </h3>
                </div>
                <p className="text-xs text-stone-300 mt-1">
                  Your templates are private to your staff account (other staff keep their own) and sync across your devices.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTemplateManagerOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Merge Tags Legend */}
            <div className="px-5 py-3 bg-indigo-50/70 border-b border-indigo-100 text-xs">
              <p className="font-bold text-indigo-950 mb-1.5">Available Mail-Merge Tags:</p>
              <div className="flex flex-wrap gap-1.5">
                {MERGE_TAGS.map((m) => (
                  <span
                    key={m.tag}
                    title={m.desc}
                    className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 font-mono text-[11px]"
                  >
                    <strong>{m.tag}</strong>{' '}
                    <span className="font-sans text-stone-500">({m.desc})</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Editable Template List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {templateEditorDrafts.map((tpl, idx) => (
                <div
                  key={tpl.id}
                  className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={tpl.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTemplateEditorDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: val } : item))
                        );
                      }}
                      placeholder="Template Name (e.g. Friendly Check-In)"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />
                    {templateEditorDrafts.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTemplateEditorDrafts((prev) => prev.filter((_, i) => i !== idx))
                        }
                        title="Delete template"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={3}
                    value={tpl.body}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTemplateEditorDrafts((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, body: val } : item))
                      );
                    }}
                    placeholder="Write your mail-merge message using {FirstName}, {StaffName}, {LastCheckIn}, {LastDate}..."
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-stone-400 mr-1">Insert:</span>
                    {MERGE_TAGS.map((m) => (
                      <button
                        key={m.tag}
                        type="button"
                        onClick={() =>
                          setTemplateEditorDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, body: `${item.body}${item.body.endsWith(' ') || !item.body ? '' : ' '}${m.tag}` } : item
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded bg-white hover:bg-indigo-50 border border-stone-200 hover:border-indigo-300 text-[11px] font-mono text-indigo-700 cursor-pointer"
                      >
                        +{m.tag}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setTemplateEditorDrafts((prev) => [
                    ...prev,
                    {
                      id: `custom_${Date.now()}`,
                      label: 'New Custom Template',
                      body: 'Hey {FirstName}! {StaffName} here from Social Medium Makerspace — ',
                      buckets: ['hot', 'lmbnt', 'lqbnt', 'atbnty', 'snoozed_nope'],
                    },
                  ])
                }
                className="w-full py-2.5 rounded-xl border-2 border-dashed border-stone-300 hover:border-indigo-400 hover:bg-indigo-50/40 text-stone-600 hover:text-indigo-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Template</span>
              </button>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                disabled={isSavingTemplates}
                onClick={handleResetTemplatesToDefault}
                className="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Defaults</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsTemplateManagerOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingTemplates}
                  onClick={handleSaveTemplateManager}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingTemplates ? 'Saving...' : 'Save My Templates'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Google Voice Outreach Slide-Over Drawer */}
      {drawerParticipant && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-stone-200 flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="p-5 bg-stone-900 text-white flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-fredoka font-bold text-xl truncate">
                    {drawerParticipant.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-stone-200 font-mono text-[10px] font-bold">
                    ID #{drawerParticipant.accountId}
                  </span>
                  {drawerParticipant.tapCard && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(drawerParticipant.tapCard || '')
                          .then(() => showToast('success', `Copied Tap Card ${drawerParticipant.tapCard}`))
                          .catch(() => {});
                      }}
                      title="Click to copy Tap Card number"
                      className="px-2 py-0.5 rounded-full bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/40 text-indigo-100 font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <CreditCard className="w-3 h-3" />
                      <span>{drawerParticipant.tapCard}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRewardBucksTargetId(drawerParticipant.accountId)}
                    title="Reward Buddy Bucks & log Neon One activity"
                    className="px-2.5 py-0.5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Coins className="w-3 h-3" />
                    <span>
                      {drawerParticipant.buddyBucks !== undefined &&
                      drawerParticipant.buddyBucks !== null
                        ? `${drawerParticipant.buddyBucks} BB · Reward`
                        : 'Reward Buddy Bucks'}
                    </span>
                  </button>
                  {drawerParticipant.isMinor && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      MINOR
                    </span>
                  )}
                  {drawerParticipant.returnedSinceOutreach && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
                      🎉 Returned!
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-300">
                  <span>{drawerParticipant.phone || 'No phone on file'}</span>
                  {drawerParticipant.email && <span>• {drawerParticipant.email}</span>}
                </div>
                {drawerParticipant.lastCheckInDateFormatted && (
                  <p className="text-[11px] text-stone-400">
                    Last check-in: <strong className="text-stone-200">{drawerParticipant.lastCheckInDateFormatted}</strong> ({drawerParticipant.daysSinceLastCheckIn}d ago · {drawerParticipant.lastCheckInSubject})
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setDrawerParticipantId(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Minor Safety Guardrail Banner */}
              {drawerParticipant.isMinor ? (
                <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-extrabold text-rose-800 uppercase tracking-wide">
                        Minor Account — Do Not Contact Directly
                      </p>
                      <p className="mt-0.5 text-rose-900">
                        This account is marked <strong>Minor: Yes</strong> in Neon One. Google Voice outreach buttons are locked to prevent accidental direct contact with a minor.
                      </p>
                    </div>
                  </div>
                  {/* Quick Parent/Guardian Shortcut if linked in Secret Bubble */}
                  {(() => {
                    const guardians = (drawerParticipant.secretBubble || []).filter((c) =>
                      ['parent', 'guardian', 'caregiver'].includes(c.label.toLowerCase())
                    );
                    if (guardians.length === 0) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {guardians.map((g) => (
                          <button
                            key={g.accountId}
                            type="button"
                            onClick={() => handleJumpToContact(g.accountId)}
                            className="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              Reach Out to {g.label}: {g.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                  <label className="flex items-center gap-2 pt-1 text-xs font-bold text-rose-900 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={minorOutreachConfirmed}
                      onChange={(e) => setMinorOutreachConfirmed(e.target.checked)}
                      className="rounded border-rose-400 text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                    <span>I confirm this phone belongs to a parent/guardian (unlock outreach)</span>
                  </label>
                </div>
              ) : (drawerParticipant.minor === 'Unknown' || !drawerParticipant.minor) ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Minor status is {drawerParticipant.minor || 'Untagged'}</strong> — double-check age before texting or calling directly.
                  </span>
                </div>
              ) : null}

              {/* Quick Profile Metadata Bar */}
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextVal: VerifiedStatus =
                        drawerParticipant.verified === 'Known' ? 'Unknown' : 'Known';
                      handleQuickUpdate(
                        drawerParticipant,
                        { verified: nextVal },
                        `${drawerParticipant.name} marked ${nextVal}.`
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1 ${
                      drawerParticipant.verified === 'Known'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-white text-stone-600 border-stone-200'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {drawerParticipant.verified}
                  </button>

                  <select
                    aria-label="Participant Funnel Stage"
                    value={drawerParticipant.funnelStage}
                    onChange={(e) =>
                      handleFunnelStageSelect(drawerParticipant, e.target.value as FunnelStage)
                    }
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${funnelBadgeClasses(
                      drawerParticipant.funnelStage
                    )}`}
                  >
                    {FUNNEL_STAGE_OPTIONS.map((opt) => (
                      <option key={opt.value || 'untagged'} value={opt.value} className="bg-white text-stone-800">
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Participant Minor Status"
                    value={drawerParticipant.minor || ''}
                    onChange={(e) => {
                      const nextMinor = e.target.value as MinorStatus;
                      setMinorOutreachConfirmed(false);
                      handleQuickUpdate(
                        drawerParticipant,
                        { minor: nextMinor },
                        nextMinor
                          ? `Updated Minor status to "${nextMinor}".`
                          : 'Cleared Minor status.'
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${minorBadgeClasses(
                      drawerParticipant.minor || ''
                    )}`}
                  >
                    {MINOR_OPTIONS.map((opt) => (
                      <option key={opt.value || 'untagged'} value={opt.value} className="bg-white text-stone-800">
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Participant Point of Contact"
                    value={drawerParticipant.pointOfContact || ''}
                    onChange={(e) => {
                      const nextPoc = e.target.value;
                      handleQuickUpdate(
                        drawerParticipant,
                        { pointOfContact: nextPoc },
                        nextPoc
                          ? `Assigned Point of Contact "${nextPoc}".`
                          : 'Cleared Point of Contact.'
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${pointOfContactBadgeClasses(
                      drawerParticipant.pointOfContact
                    )}`}
                  >
                    <option value="" className="bg-white text-stone-800">
                      POC: Unassigned
                    </option>
                    {pointOfContactOptions.map((opt) => (
                      <option
                        key={opt.id || opt.name}
                        value={opt.name}
                        className="bg-white text-stone-800"
                      >
                        POC: {opt.name}
                      </option>
                    ))}
                  </select>
                </div>

                {drawerParticipant.photoAlbumUrl ? (
                  <a
                    href={drawerParticipant.photoAlbumUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Photo Album</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoModalTarget(drawerParticipant);
                      setPhotoUrlDraft('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-100 text-stone-600 border border-dashed border-stone-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Add Photo Album</span>
                  </button>
                )}
              </div>

              {/* Full Interests, Custom Interests & Always-Editable Special Interests Card inside Drawer */}
              <div className="p-3.5 rounded-2xl bg-violet-50/40 border border-violet-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-violet-950 inline-flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-violet-600" />
                    <span>Interests &amp; Special Interests</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openSpecialInterestsEditor(drawerParticipant, false)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                  >
                    <Star className="w-3 h-3 fill-stone-950" />
                    <span>
                      {drawerParticipant.specialInterests && drawerParticipant.specialInterests.length > 0
                        ? 'Edit Special Interests'
                        : 'Add Special Interests'}
                    </span>
                  </button>
                </div>

                {/* Staff-Selected Special Interests */}
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                    Special Interests (Staff-Selected)
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {drawerParticipant.specialInterests && drawerParticipant.specialInterests.length > 0 ? (
                      drawerParticipant.specialInterests.map((si) => (
                        <span
                          key={si}
                          className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                          {si}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-stone-500 italic">
                        {drawerParticipant.funnelStage === 'Special Interests'
                          ? 'None selected yet (required for Special Interests stage)'
                          : 'None tagged yet — click Add Special Interests anytime'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Self-Selected Interests */}
                <div className="space-y-1 pt-1.5 border-t border-violet-200/60">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-600">
                    Interests (Self-Selected)
                  </p>
                  {drawerParticipant.interests && drawerParticipant.interests.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {drawerParticipant.interests.map((int) => (
                        <span
                          key={int}
                          className="px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-700 text-xs font-medium"
                        >
                          {int}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-stone-400 italic">None selected</span>
                  )}
                </div>

                {/* Custom Interests (Write-In Field 83) */}
                <div className="space-y-1 pt-1.5 border-t border-violet-200/60">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
                    Custom Interests (Write-In)
                  </p>
                  {drawerParticipant.customInterests ? (
                    <p className="px-2.5 py-1.5 rounded-xl bg-white border border-teal-200 text-xs text-teal-950 font-medium whitespace-pre-wrap">
                      {drawerParticipant.customInterests}
                    </p>
                  ) : (
                    <span className="text-xs text-stone-400 italic">None</span>
                  )}
                </div>
              </div>

              {/* Staff Notes Card inside Drawer */}
              <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5 text-amber-600" />
                    <span>Staff Notes (Neon One)</span>
                  </label>
                  <button
                    type="button"
                    disabled={
                      isSavingDrawerNotes ||
                      drawerStaffNotesDraft.trim() === (drawerParticipant.staffNotes || '').trim()
                    }
                    onClick={handleSaveDrawerStaffNotes}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Save className="w-3 h-3" />
                    <span>{isSavingDrawerNotes ? 'Saving...' : 'Save Notes'}</span>
                  </button>
                </div>

                {drawerParticipant.pinnedNote && (
                  <div className="p-2 rounded-lg bg-white/90 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-1.5">
                    <Pin className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Pinned Note:</strong> {drawerParticipant.pinnedNote}
                    </span>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={drawerStaffNotesDraft}
                  onChange={(e) => setDrawerStaffNotesDraft(e.target.value)}
                  placeholder="Persistent notes about this member (saved to Neon One 'Staff Notes')..."
                  className="w-full p-2.5 rounded-xl border border-amber-200 bg-white text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              {/* Recent Non-Check-In Staff Activities Callout (if any exist) */}
              {drawerParticipant.recentActivities && drawerParticipant.recentActivities.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Recent Staff Activities ({drawerParticipant.totalActivitiesCount})</span>
                  </p>
                  <div className="space-y-1.5">
                    {drawerParticipant.recentActivities.slice(0, 3).map((act, idx) => (
                      <div
                        key={`${act.activityId || idx}-${act.date}`}
                        className="p-2.5 rounded-xl bg-white border border-indigo-100 text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-stone-800">{act.subject}</span>
                          <span className="font-mono text-stone-500 shrink-0">{act.dateFormatted}</span>
                        </div>
                        {(act.method || act.staffName) && (
                          <p className="text-[10px] font-semibold text-indigo-700">
                            {[act.method, act.staffName].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {act.note && <p className="text-[11px] text-stone-600 line-clamp-2">{act.note}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Friends & Bubbles Context Card inside Drawer (so staff see friendships while messaging!) */}
              <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200/90 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-950 inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-600" />
                    <span>🫧 Friends &amp; Bubbles</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSecretBubbleTargetId(drawerParticipant.accountId)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <EyeOff className="w-3 h-3 text-sky-300" />
                    <span>
                      {(drawerParticipant.secretBubble || []).length > 0
                        ? 'Edit Secret Bubble'
                        : '+ Secret Bubble'}
                    </span>
                  </button>
                </div>

                {/* Member Buddy Bubble (Read-Only) */}
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
                    🫧 Buddy Bubble (Member-Generated)
                  </p>
                  {(drawerParticipant.buddyBubble?.buddies || []).length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {(drawerParticipant.buddyBubble?.buddies || []).map((b) => {
                        const friend = participantsById.get(b.accountId);
                        return (
                          <button
                            key={b.accountId}
                            type="button"
                            onClick={() => handleJumpToContact(b.accountId)}
                            title={
                              friend?.lastCheckInDateFormatted
                                ? `Last visited ${friend.lastCheckInDateFormatted} (${friend.lastCheckInSubject}) · Click to open`
                                : 'Click to open contact'
                            }
                            className="px-2.5 py-1 rounded-full bg-white hover:bg-sky-100 border border-sky-300 text-sky-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <span>🫧 {b.name}</span>
                            {friend?.lastCheckInDateFormatted && (
                              <span className="text-[10px] font-mono text-sky-700">
                                ({friend.daysSinceLastCheckIn === 0 ? 'visited today' : `${friend.daysSinceLastCheckIn}d ago`})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500 italic">No Buddy Bubble friends paired yet.</p>
                  )}

                  {(drawerParticipant.buddyBubble?.customBubbles || []).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-bold text-cyan-800 uppercase">Circles:</span>
                      {(drawerParticipant.buddyBubble?.customBubbles || []).map((g) => (
                        <span
                          key={g.id}
                          className="px-2 py-0.5 rounded-lg bg-white border border-cyan-200 text-cyan-950 text-[11px] font-semibold"
                        >
                          {g.icon} {g.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Staff-Only Secret Bubble */}
                <div className="space-y-1 pt-1.5 border-t border-sky-200/70">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    🕵️ Secret Bubble (Staff-Only Private)
                  </p>
                  {(drawerParticipant.secretBubble || []).length > 0 ? (
                    <div className="space-y-1.5">
                      {(drawerParticipant.secretBubble || []).map((conn) => {
                        const linked = participantsById.get(conn.accountId);
                        return (
                          <div
                            key={conn.accountId}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleJumpToContact(conn.accountId)}
                                  className="font-bold text-slate-900 hover:text-indigo-700 cursor-pointer"
                                >
                                  {conn.name}
                                </button>
                                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-white text-[10px] font-bold">
                                  {conn.label}
                                </span>
                                {linked?.lastCheckInDateFormatted && (
                                  <span className="text-[10px] font-mono text-stone-500">
                                    ({linked.daysSinceLastCheckIn === 0 ? 'visited today' : `${linked.daysSinceLastCheckIn}d ago`})
                                  </span>
                                )}
                              </div>
                              {conn.note && (
                                <p className="text-[11px] text-stone-500 truncate">{conn.note}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleJumpToContact(conn.accountId)}
                              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 shrink-0 cursor-pointer"
                            >
                              Open →
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500 italic">
                      No staff-only links yet — click + Secret Bubble to connect friends/family privately.
                    </p>
                  )}
                </div>
              </div>

              {/* Section 1: Personalized Text Message + Google Voice Launchers */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-indigo-600" />
                    <span>1. Message &amp; Google Voice Outreach</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={openTemplateManager}
                      className="text-xs font-semibold text-stone-500 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Edit My Templates</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyText(messageDraft, 'message')}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedState === 'message' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Personal Template Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedTemplateId(tpl.id);
                        const matchedInts =
                          isOutreachMode && selectedOutreachInterests.length > 0
                            ? [
                                ...(drawerParticipant.specialInterests || []),
                                ...(drawerParticipant.interests || []),
                              ].filter((item, idx, arr) => {
                                const lower = item.toLowerCase();
                                return (
                                  selectedOutreachInterests.some((sel) => sel.toLowerCase() === lower) &&
                                  arr.findIndex((x) => x.toLowerCase() === lower) === idx
                                );
                              })
                            : undefined;
                        const matchedEvs =
                          isOutreachMode && !isClubReportActive && selectedOutreachEventIds.length > 0
                            ? getMatchedEventsForAccount(drawerParticipant.accountId).map((m) => m.eventName)
                            : undefined;
                        const matchedClubs =
                          isClubReportActive && selectedOutreachClubIds.length > 0
                            ? clubMatchesByAccountId
                                .get(drawerParticipant.accountId)
                                ?.clubs.map((c) => c.clubName) ||
                              selectedOutreachClubIds
                                .map((id) => outreachClubsById.get(id)?.name)
                                .filter((n): n is string => Boolean(n))
                            : undefined;
                        setMessageDraft(
                          fillTemplate(
                            tpl.body,
                            drawerParticipant,
                            staffFirstName,
                            matchedInts,
                            matchedEvs,
                            matchedClubs
                          )
                        );
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        selectedTemplateId === tpl.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-stone-50 hover:bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={4}
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  className="w-full p-3 rounded-xl border border-stone-300 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  placeholder="Write your personalized message..."
                />

                {/* Google Voice Primary Action Buttons */}
                {drawerParticipant.isMinor && !minorOutreachConfirmed ? (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold text-center">
                    🛡️ Outreach locked for Minor account. Check the parent/guardian confirmation box above if you need to contact a parent/guardian.
                  </div>
                ) : toE164Phone(drawerParticipant.phone) ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenGoogleVoiceText(drawerParticipant)}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>Text in Google Voice</span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                      </button>

                      <a
                        href={getGoogleVoiceCallUrl(drawerParticipant.phone, gvAccountIndex) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOutreachChannel('call')}
                        className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Call in Google Voice</span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                      </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleCopyText(drawerParticipant.phone, 'phone')}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedState === 'phone' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedState === 'phone' ? 'Phone Copied!' : `Copy ${drawerParticipant.phone}`}</span>
                      </button>

                      <a
                        href={getGoogleVoiceInboxUrl(gvAccountIndex)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <span>GV Inbox (/u/{gvAccountIndex})</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>

                      <button
                        type="button"
                        onClick={() => setIsGvHelperModalOpen(true)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          gvHelperVersion
                            ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
                        }`}
                      >
                        <Puzzle className="w-3.5 h-3.5" />
                        <span>{gvHelperVersion ? 'GV Helper Active' : 'Install GV Helper'}</span>
                      </button>

                      <a
                        href={`sms:${toE164Phone(drawerParticipant.phone)}?&body=${encodeURIComponent(messageDraft)}`}
                        onClick={() => setOutreachChannel('text')}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold inline-flex items-center gap-1 sm:hidden"
                      >
                        <span>Mobile SMS</span>
                      </a>

                      <a
                        href={`tel:${toE164Phone(drawerParticipant.phone)}`}
                        onClick={() => setOutreachChannel('call')}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold inline-flex items-center gap-1 sm:hidden"
                      >
                        <span>Mobile Call</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                    <span>No 10-digit phone number found in Neon One for this participant.</span>
                    {drawerParticipant.email && (
                      <a
                        href={`mailto:${drawerParticipant.email}?subject=${encodeURIComponent('Checking in from Social Medium Makerspace!')}&body=${encodeURIComponent(messageDraft)}`}
                        onClick={() => setOutreachChannel('email')}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold shrink-0 inline-flex items-center gap-1"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Section 2: Log Outcome & Update Neon One */}
              <div className="pt-4 border-t border-stone-200 space-y-3">
                <label className="text-xs font-extrabold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>2. Log Outreach &amp; Set Lead Outcome</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-stone-500 font-semibold mr-1">Channel:</span>
                  {(
                    [
                      { id: 'text', label: '💬 Text' },
                      { id: 'call', label: '📞 Call' },
                      { id: 'email', label: '✉️ Email' },
                      { id: 'in_person', label: '🤝 In Person' },
                    ] as const
                  ).map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setOutreachChannel(ch.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        outreachChannel === ch.id
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  value={outreachNote}
                  onChange={(e) => setOutreachNote(e.target.value)}
                  placeholder="Optional activity note for this attempt (logged to Neon One Activity)..."
                  className="w-full p-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-sky-50/70 border border-sky-200/80">
                  <span className="text-xs font-semibold text-sky-900">
                    ❄️ Cold Cooldown Length:
                  </span>
                  <div className="flex items-center gap-1">
                    {[30, 90, 365].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setCustomCooldownDays(days)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          customCooldownDays === days
                            ? 'bg-sky-600 text-white shadow-2xs'
                            : 'bg-white text-sky-800 border border-sky-200 hover:bg-sky-100'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isSubmittingDrawer}
                    onClick={() => handleDrawerOutcome('hot')}
                    className="px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Flame className="w-4 h-4 text-amber-300" />
                    <span>Mark Hot</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmittingDrawer}
                    onClick={() => handleDrawerOutcome('cold')}
                    className="px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Snowflake className="w-4 h-4" />
                    <span>Mark Cold ({customCooldownDays}d)</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmittingDrawer}
                    onClick={() => handleDrawerOutcome('nope')}
                    className="px-3.5 py-2.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Ban className="w-4 h-4 text-stone-600" />
                    <span>Mark Nope</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmittingDrawer}
                    onClick={() => handleDrawerOutcome('log_only')}
                    className="px-3.5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Log Attempt Only</span>
                  </button>
                </div>

                {drawerParticipant.leadStatus === 'Hot' && (
                  <button
                    type="button"
                    disabled={isSubmittingDrawer}
                    onClick={() => handleDrawerOutcome('clear_hot')}
                    className="w-full px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {drawerParticipant.returnedSinceOutreach
                        ? '🎉 Graduate Returned Hot Lead (Clear Hot Status)'
                        : 'Clear Hot Lead Status & Log Activity'}
                    </span>
                  </button>
                )}

                <p className="text-[11px] text-stone-500 text-center">
                  Every button above updates Neon One custom fields and logs a completed <strong>Retention Outreach</strong> Activity.
                </p>
              </div>

              {/* Section 3: Past Outreach Logs */}
              {drawerParticipant.recentOutreach.length > 0 && (
                <div className="pt-4 border-t border-stone-200 space-y-3 text-xs">
                  <div>
                    <p className="font-bold text-stone-500 uppercase tracking-wider text-[10px] mb-1.5">
                      Past Retention Outreach Logs ({drawerParticipant.outreachAttemptsCount})
                    </p>
                    <div className="space-y-1.5">
                      {drawerParticipant.recentOutreach.map((log, i) => (
                        <div
                          key={`${log.activityId || i}-${log.date}`}
                          className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-stone-800">{log.subject}</span>
                            <span className="font-mono text-stone-500">{log.dateFormatted}</span>
                          </div>
                          {log.note && <p className="text-stone-600">{log.note}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Staff-Only Secret Bubble Connections Modal */}
      {secretBubbleTarget && (
        <SecretBubbleModal
          participant={secretBubbleTarget}
          knownParticipants={participants}
          staffDisplayName={staffDisplayName}
          onClose={() => setSecretBubbleTargetId(null)}
          onParticipantsUpdated={handleSecretBubbleUpdated}
          onOpenContact={handleJumpToContact}
          onToast={showToast}
        />
      )}

      {/* Multi-Row Bulk Edit Modal */}
      {bulkEditModalTab && selectedParticipantsList.length > 0 && (
        <BulkEditParticipantsModal
          selectedParticipants={selectedParticipantsList}
          initialTab={bulkEditModalTab}
          specialInterestOptions={specialInterestOptions}
          pointOfContactOptions={pointOfContactOptions}
          staffDisplayName={staffDisplayName}
          staffSystemUserId={staffSystemUserId}
          onSpecialInterestOptionsUpdated={setSpecialInterestOptions}
          onBulkUpdated={handleBulkUpdated}
          onClose={() => setBulkEditModalTab(null)}
          onToast={showToast}
        />
      )}

      {/* Create New Participant Account Modal (Tours & Walk-In Intake) */}
      <CreateParticipantModal
        isOpen={isCreateAccountModalOpen}
        onClose={() => setIsCreateAccountModalOpen(false)}
        initialSearchText={createAccountPrefill}
        existingParticipants={participants}
        selfInterestOptions={selfInterestOptions}
        specialInterestOptions={specialInterestOptions}
        pointOfContactOptions={pointOfContactOptions}
        staffDisplayName={staffDisplayName}
        defaultStaffSystemUserId={staffSystemUserId}
        systemUsers={neonSystemUsers}
        onAccountCreated={(created, updatedSummary) => {
          applyServerUpdate(created.accountId, created, updatedSummary);
          showToast(
            'success',
            `Created Neon One account #${created.accountId} for ${created.name}!`
          );
        }}
        onOpenRewardBucks={(p) => setRewardBucksTargetId(p.accountId)}
        onOpenContactDrawer={(p) => openDrawer(p)}
      />

      {/* Reward Buddy Bucks Modal (Patches Neon Field 121 + Logs Attributed Staff Activity) */}
      <RewardBuddyBucksModal
        participant={rewardBucksTarget}
        onClose={() => setRewardBucksTargetId(null)}
        staffDisplayName={staffDisplayName}
        defaultStaffSystemUserId={staffSystemUserId}
        systemUsers={neonSystemUsers}
        onRewarded={(res) => {
          if (res.participant) {
            applyServerUpdate(res.accountId, res.participant, res.summary);
          } else {
            updateContactsSlice((prev) => ({
              ...prev,
              participants: prev.participants.map((item) =>
                item.accountId === res.accountId
                  ? { ...item, buddyBucks: res.newBalance }
                  : item
              ),
            }));
          }
          showToast(
            'success',
            `🪙 Awarded +${res.amountAwarded} Buddy Bucks to ${
              rewardBucksTarget?.name || `#${res.accountId}`
            } (Balance: ${res.newBalance} BB)${
              res.activityLogged ? ' & logged Neon One activity!' : '!'
            }`
          );
        }}
      />

      {/* Google Voice Helper Chrome Extension Setup & Multi-Account Picker Modal */}
      <GoogleVoiceHelperModal
        isOpen={isGvHelperModalOpen}
        onClose={() => setIsGvHelperModalOpen(false)}
      />
    </div>
  );
}
