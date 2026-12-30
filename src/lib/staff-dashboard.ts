import { NEON_PROXY_URL } from './neon';

export type ToggleSeriesState = 'full' | 'avg_only' | 'ignored';

export type KeywordFilterState = 'neutral' | 'include' | 'exclude';

export type KeywordIncludeMatchMode = 'any' | 'all';

export interface LedgerKeywordFilter {
  keyword: string;
  state: KeywordFilterState;
  isCustom?: boolean;
}

export const DEFAULT_LEDGER_KEYWORD_FILTERS: LedgerKeywordFilter[] = [
  { keyword: 'Check-In', state: 'exclude' },
  { keyword: 'Texted', state: 'neutral' },
  { keyword: 'Buddy Bucks', state: 'neutral' },
  { keyword: 'Club Check-In', state: 'neutral' },
  { keyword: 'Volunteer', state: 'neutral' },
  { keyword: 'Certification', state: 'neutral' },
  { keyword: 'Retention Outreach', state: 'neutral' },
];

export type DatePresetKey =
  | 'custom'
  | 'today'
  | 'yesterday'
  | 'tomorrow'
  | 'this_week'
  | 'last_week'
  | 'next_week'
  | 'this_month'
  | 'this_month_to_date'
  | 'last_month'
  | 'next_month'
  | 'this_quarter'
  | 'last_quarter'
  | 'next_quarter'
  | 'this_year'
  | 'this_year_to_date'
  | 'last_year'
  | 'next_year';

export interface DateRangeFilter {
  preset: DatePresetKey;
  after: string;
  before: string;
}

export const EMPTY_DATE_FILTER: DateRangeFilter = {
  preset: 'custom',
  after: '',
  before: '',
};

export const DATE_PRESET_OPTIONS: Array<{ value: DatePresetKey; label: string }> = [
  { value: 'custom', label: 'Custom Range' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'next_week', label: 'Next Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'this_month_to_date', label: 'This Month (To Date)' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'next_month', label: 'Next Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'last_quarter', label: 'Last Quarter' },
  { value: 'next_quarter', label: 'Next Quarter' },
  { value: 'this_year', label: 'This Year' },
  { value: 'this_year_to_date', label: 'This Year (To Date)' },
  { value: 'last_year', label: 'Last Year' },
  { value: 'next_year', label: 'Next Year' },
];

export interface DashboardActivity {
  'Activity ID'?: string;
  'Activity Date'?: string;
  'Activity Subject'?: string;
  'Activity Type'?: string;
  'Account ID'?: string | number;
  'Client ID'?: string | number;
  'Client Name'?: string;
  'Created By'?: string;
  Status?: string;
  Priority?: string;
  'Activity Note'?: string;
  [key: string]: string | number | undefined;
}

export interface DashboardEvent {
  'Event Name': string;
  'Event Date': string;
  Registrants: number;
  Category?: string;
}

export interface DashboardServerConfig {
  neonOrgId?: string;
  neonApiUrl?: string;
  smtpHost?: string;
  smtpPort?: number | string;
  smtpSecure?: boolean;
  smtpUser?: string;
  emailFrom?: string;
  emailRecipient?: string;
  emailSchedule?: string;
  emailEnabled?: boolean;
  emailReportType?: string;
}

export interface DashboardStatusResponse {
  neonConfigured: boolean;
  apiConnectionValid: boolean;
  apiErrorMessage?: string;
  config: DashboardServerConfig;
}

export interface DashboardPresetConfig {
  version?: string;
  savedAt?: string;
  presetName?: string;
  globalDate?: DateRangeFilter;
  charts?: {
    events?: DateRangeFilter;
    checkins?: DateRangeFilter;
    staff?: DateRangeFilter;
    clubCheckins?: DateRangeFilter;
    ledger?: DateRangeFilter;
  };
  dowStateMap?: Record<string, ToggleSeriesState>;
  staffStateMap?: Record<string, ToggleSeriesState>;
  clubStateMap?: Record<string, ToggleSeriesState>;
  tableFilters?: {
    search?: string;
    exclude?: string;
    keywordFilters?: LedgerKeywordFilter[];
    includeMatchMode?: KeywordIncludeMatchMode;
    status?: string;
    priority?: string;
    type?: string;
    memberId?: string;
    assignedTo?: string;
  };
}

export type SectionHelpKey = 'events' | 'checkins' | 'staff' | 'clubCheckins' | 'ledger';

export interface SectionHelpDoc {
  title: string;
  summary: string;
  bullets: Array<{ label: string; text: string }>;
}

export const SECTION_DOCS: Record<SectionHelpKey, SectionHelpDoc> = {
  events: {
    title: 'Event Attendance Report',
    summary: "Queries Neon CRM's events/search endpoint via the Social Medium backend proxy (/api/events).",
    bullets: [
      { label: 'Included Data', text: 'All registered CRM events with start dates falling within the selected date range.' },
      { label: 'Metrics Shown', text: 'Event Name, Event Start Date, Category, and Total Registered Attendees.' },
      { label: 'Filtering', text: 'Filterable independently by custom dates, relative presets, or the Global Date Range bar.' },
    ],
  },
  checkins: {
    title: 'Check-Ins Over Time Report',
    summary: 'Tracks logged Neon CRM activities whose exact subject matches "Check-In" (case-insensitive), excluding Club Check-In and Store Self-Checkout records.',
    bullets: [
      { label: 'Daily Count Line', text: 'Shows the exact number of space check-in activities logged on each calendar date.' },
      { label: 'Dashed Daily Average Line', text: 'Displays the mean check-ins per day across all Chart + Avg and Avg Only days.' },
      { label: '3-State Day Cards', text: 'Click any Mon–Sun card to cycle between Chart + Avg, Avg Only, and Ignored.' },
    ],
  },
  staff: {
    title: 'Activities by Staff Member Report',
    summary: 'Multi-line cumulative progress chart tracking non-store activities attributed to staff members over time.',
    bullets: [
      { label: 'Multi-Staff Attribution', text: 'Activities with multiple staff in Created By (e.g. "Jane, John") are credited to each staff member individually.' },
      { label: 'Cumulative Running Total', text: 'Each line tracks cumulative logged activities across the continuous daily timeline.' },
      { label: 'Cumulative Overall Average', text: 'The dashed charcoal line averages the running cumulative totals across all Chart + Avg and Avg Only staff.' },
    ],
  },
  clubCheckins: {
    title: 'Club Check-Ins by Club Report',
    summary: 'Weekly multi-line trend graph focused on activities containing "Club Check-In" in the subject or type.',
    bullets: [
      { label: 'Weekly Buckets', text: 'Grouped into Monday-anchored weekly intervals (e.g. Week of M, 07-06-26).' },
      { label: 'Per-Club Lines & Averages', text: 'Each included club plots its weekly count along with a matching dashed weekly average line.' },
      { label: '3-State Club Cards', text: 'Cycle clubs between Chart + Avg, Avg Only (counts toward Overall Average without drawing its own line), and Ignored.' },
    ],
  },
  ledger: {
    title: 'Activity Ledger',
    summary: 'Granular searchable table of Neon CRM activity records (excluding Store Self-Checkout records).',
    bullets: [
      { label: 'Keyword Filter Chips (In / Out)', text: 'Click any preset or custom keyword chip (Check-In, Texted, Buddy Bucks, etc.) to cycle between Off, Filter In (only show matching), and Filter Out (hide matching). Defaults to filtering out "Check-In".' },
      { label: 'Search & Custom Keywords', text: 'Type in the search bar to filter live across subjects, types, member names, staff, and notes — or click "+ Filter In" / "− Filter Out" (Enter / Shift+Enter) to save any custom keyword as a reusable toggle chip.' },
      { label: 'Inline Column Filters & Sorting', text: 'Filter directly by Type, Member ID, Assigned Staff, Status, Priority, and Date Range, or click any column header to sort.' },
      { label: 'Details & CSV Export', text: 'Open any row to read full notes or export the currently filtered view to CSV.' },
    ],
  },
};

export const DOW_ABBR = ['Su', 'M', 'Tu', 'W', 'Th', 'F', 'Sa'] as const;
export const DOW_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DOW_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DOW_LABELS: Record<string, string> = {
  Mon: 'Mondays',
  Tue: 'Tuesdays',
  Wed: 'Wednesdays',
  Thu: 'Thursdays',
  Fri: 'Fridays',
  Sat: 'Saturdays',
  Sun: 'Sundays',
};

export const DEFAULT_DOW_STATES: Record<string, ToggleSeriesState> = {
  Mon: 'full',
  Tue: 'full',
  Wed: 'full',
  Thu: 'full',
  Fri: 'full',
  Sat: 'full',
  Sun: 'full',
};

// Cohesive light-mode chart palettes matching Social Medium brand & Tailwind accents
export const STAFF_CHART_PALETTE = [
  '#344ea2', // Brand Dark Blue
  '#0891b2', // Cyan-600
  '#e11d48', // Rose-600
  '#7c3aed', // Violet-600
  '#059669', // Emerald-600
  '#f16622', // Brand Orange
  '#d97706', // Amber-600
  '#4f46e5', // Indigo-600
];

export const CLUB_CHART_PALETTE = [
  '#059669', // Emerald-600
  '#0284c7', // Sky-600
  '#e11d48', // Rose-600
  '#7c3aed', // Violet-600
  '#f16622', // Brand Orange
  '#344ea2', // Brand Dark Blue
  '#d97706', // Amber-600
  '#0d9488', // Teal-600
];

export function cycleSeriesState(current?: ToggleSeriesState): ToggleSeriesState {
  if (!current || current === 'full') return 'avg_only';
  if (current === 'avg_only') return 'ignored';
  return 'full';
}

export function cycleKeywordFilterState(current?: KeywordFilterState): KeywordFilterState {
  if (!current || current === 'neutral') return 'include';
  if (current === 'include') return 'exclude';
  return 'neutral';
}

export function matchesLedgerKeyword(
  activity: DashboardActivity,
  keyword: string
): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return false;

  const subjectLower = (activity['Activity Subject'] || '').toLowerCase();
  const typeLower = (activity['Activity Type'] || '').toLowerCase();

  // Check-In / Club Check-In match Subject + Type so notes mentioning "last check-in"
  // on unrelated outreach logs aren't accidentally excluded.
  if (kw === 'check-in' || kw === 'club check-in') {
    return subjectLower.includes(kw) || typeLower.includes(kw);
  }

  const notesLower = (activity['Activity Note'] || '').toLowerCase();
  const clientLower = (activity['Client Name'] || '').toLowerCase();
  const staffLower = (activity['Created By'] || '').toLowerCase();
  const accountIdLower = String(activity['Account ID'] || activity['Client ID'] || '').toLowerCase();

  return (
    subjectLower.includes(kw) ||
    typeLower.includes(kw) ||
    notesLower.includes(kw) ||
    clientLower.includes(kw) ||
    staffLower.includes(kw) ||
    accountIdLower.includes(kw)
  );
}

export function evaluateLedgerKeywordFilters(
  activity: DashboardActivity,
  keywordFilters: LedgerKeywordFilter[],
  includeMatchMode: KeywordIncludeMatchMode = 'any'
): boolean {
  const includeFilters = keywordFilters.filter((f) => f.state === 'include' && f.keyword.trim());
  const excludeFilters = keywordFilters.filter((f) => f.state === 'exclude' && f.keyword.trim());

  const matchedIncludes: string[] = [];
  if (includeFilters.length > 0) {
    for (const f of includeFilters) {
      if (matchesLedgerKeyword(activity, f.keyword)) {
        matchedIncludes.push(f.keyword.trim().toLowerCase());
      }
    }
    if (includeMatchMode === 'all') {
      if (matchedIncludes.length !== includeFilters.length) return false;
    } else if (matchedIncludes.length === 0) {
      return false;
    }
  }

  if (excludeFilters.length > 0) {
    for (const f of excludeFilters) {
      const exKw = f.keyword.trim().toLowerCase();
      // If a more-specific Include filter explicitly contains this excluded keyword
      // (e.g. "Club Check-In" included while "Check-In" is excluded), let the specific include win.
      const overriddenByInclude = matchedIncludes.some(
        (incKw) => incKw !== exKw && incKw.includes(exKw)
      );
      if (overriddenByInclude) continue;
      if (matchesLedgerKeyword(activity, f.keyword)) {
        return false;
      }
    }
  }

  return true;
}

export function normalizeLedgerKeywordFilters(
  saved?: LedgerKeywordFilter[] | null
): LedgerKeywordFilter[] {
  const defaultMap = new Map(
    DEFAULT_LEDGER_KEYWORD_FILTERS.map((f) => [f.keyword.toLowerCase(), f])
  );
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_LEDGER_KEYWORD_FILTERS.map((f) => ({ ...f }));
  }

  const validStates = new Set<KeywordFilterState>(['neutral', 'include', 'exclude']);
  const savedByLower = new Map<string, LedgerKeywordFilter>();
  const customList: LedgerKeywordFilter[] = [];

  for (const item of saved) {
    if (!item || typeof item.keyword !== 'string') continue;
    const clean = item.keyword.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    const state: KeywordFilterState = validStates.has(item.state) ? item.state : 'neutral';
    if (savedByLower.has(lower)) continue;

    if (defaultMap.has(lower)) {
      savedByLower.set(lower, {
        keyword: defaultMap.get(lower)!.keyword,
        state,
        isCustom: false,
      });
    } else {
      const entry: LedgerKeywordFilter = { keyword: clean, state, isCustom: true };
      savedByLower.set(lower, entry);
      customList.push(entry);
    }
  }

  const mergedDefaults = DEFAULT_LEDGER_KEYWORD_FILTERS.map((def) => {
    const existing = savedByLower.get(def.keyword.toLowerCase());
    return existing ? { ...existing, isCustom: false } : { ...def };
  });

  return [...mergedDefaults, ...customList];
}

export function buildKeywordFiltersFromLegacyExclude(excludeStr?: string): LedgerKeywordFilter[] {
  const clean = (excludeStr || '').trim();
  const base = DEFAULT_LEDGER_KEYWORD_FILTERS.map((f) => ({
    ...f,
    state: 'neutral' as KeywordFilterState,
  }));
  if (!clean) return base;

  const lower = clean.toLowerCase();
  const existing = base.find((f) => f.keyword.toLowerCase() === lower);
  if (existing) {
    existing.state = 'exclude';
    return base;
  }
  return [...base, { keyword: clean, state: 'exclude', isCustom: true }];
}

export function formatChartDateWithDOW(dateStr?: string): string {
  if (!dateStr || typeof dateStr !== 'string') return dateStr || '';
  const clean = dateStr.trim();
  for (const d of DOW_ABBR) {
    if (clean.startsWith(`${d}, `) || clean.startsWith(`${d} `)) return clean;
  }

  let parsed: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    parsed = new Date(`${clean}T00:00:00`);
  } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(clean)) {
    const [m, day, y] = clean.split('/');
    parsed = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(day, 10));
  } else {
    parsed = new Date(clean);
  }

  if (Number.isNaN(parsed.getTime())) return dateStr;
  const dow = DOW_ABBR[parsed.getDay()];
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  const yy = String(parsed.getFullYear()).slice(-2);
  return `${dow}, ${mm}-${dd}-${yy}`;
}

export function formatDateToMMDDYY(dateStr?: string): string {
  if (!dateStr || typeof dateStr !== 'string') return dateStr || '';
  const clean = dateStr.trim();
  if (/^\d{2}-\d{2}-\d{2}$/.test(clean)) return clean;

  let parsed: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    parsed = new Date(`${clean}T00:00:00`);
  } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(clean)) {
    const [m, day, y] = clean.split('/');
    parsed = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(day, 10));
  } else {
    parsed = new Date(clean);
  }

  if (Number.isNaN(parsed.getTime())) return dateStr;
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  const yy = String(parsed.getFullYear()).slice(-2);
  return `${mm}-${dd}-${yy}`;
}

export function getWeekStartDate(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(d.getFullYear(), d.getMonth(), diff);
  const y = mon.getFullYear();
  const m = String(mon.getMonth() + 1).padStart(2, '0');
  const dy = String(mon.getDate()).padStart(2, '0');
  return `${y}-${m}-${dy}`;
}

export function formatWeekLabel(weekStart: string): string {
  const d = new Date(`${weekStart}T00:00:00`);
  if (Number.isNaN(d.getTime())) return `Week of ${weekStart}`;
  const dow = DOW_ABBR[d.getDay()];
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `Week of ${dow}, ${mm}-${dd}-${yy}`;
}

export function extractStaffNames(createdByStr?: string): string[] {
  if (!createdByStr || !createdByStr.trim()) return ['Unassigned'];
  const parts = createdByStr
    .split(/[,;&]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : ['Unassigned'];
}

export function getRelativeDateRange(preset: DatePresetKey): { after: string; before: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const date = now.getDate();

  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  let startDate: Date;
  let endDate: Date;

  switch (preset) {
    case 'today':
      startDate = new Date(year, month, date);
      endDate = new Date(year, month, date);
      break;
    case 'yesterday':
      startDate = new Date(year, month, date - 1);
      endDate = new Date(year, month, date - 1);
      break;
    case 'tomorrow':
      startDate = new Date(year, month, date + 1);
      endDate = new Date(year, month, date + 1);
      break;
    case 'this_week': {
      const day = now.getDay();
      const diffToMon = date - day + (day === 0 ? -6 : 1);
      startDate = new Date(year, month, diffToMon);
      endDate = new Date(year, month, diffToMon + 6);
      break;
    }
    case 'last_week': {
      const day = now.getDay();
      const diffToMon = date - day + (day === 0 ? -6 : 1) - 7;
      startDate = new Date(year, month, diffToMon);
      endDate = new Date(year, month, diffToMon + 6);
      break;
    }
    case 'next_week': {
      const day = now.getDay();
      const diffToMon = date - day + (day === 0 ? -6 : 1) + 7;
      startDate = new Date(year, month, diffToMon);
      endDate = new Date(year, month, diffToMon + 6);
      break;
    }
    case 'this_month':
      startDate = new Date(year, month, 1);
      endDate = new Date(year, month + 1, 0);
      break;
    case 'this_month_to_date':
      startDate = new Date(year, month, 1);
      endDate = new Date(year, month, date);
      break;
    case 'last_month':
      startDate = new Date(year, month - 1, 1);
      endDate = new Date(year, month, 0);
      break;
    case 'next_month':
      startDate = new Date(year, month + 1, 1);
      endDate = new Date(year, month + 2, 0);
      break;
    case 'this_quarter': {
      const q = Math.floor(month / 3);
      startDate = new Date(year, q * 3, 1);
      endDate = new Date(year, q * 3 + 3, 0);
      break;
    }
    case 'last_quarter': {
      const q = Math.floor(month / 3);
      startDate = new Date(year, (q - 1) * 3, 1);
      endDate = new Date(year, (q - 1) * 3 + 3, 0);
      break;
    }
    case 'next_quarter': {
      const q = Math.floor(month / 3);
      startDate = new Date(year, (q + 1) * 3, 1);
      endDate = new Date(year, (q + 1) * 3 + 3, 0);
      break;
    }
    case 'this_year':
      startDate = new Date(year, 0, 1);
      endDate = new Date(year, 11, 31);
      break;
    case 'this_year_to_date':
      startDate = new Date(year, 0, 1);
      endDate = new Date(year, month, date);
      break;
    case 'last_year':
      startDate = new Date(year - 1, 0, 1);
      endDate = new Date(year - 1, 11, 31);
      break;
    case 'next_year':
      startDate = new Date(year + 1, 0, 1);
      endDate = new Date(year + 1, 11, 31);
      break;
    default:
      return { after: '', before: '' };
  }

  return {
    after: formatDate(startDate),
    before: formatDate(endDate),
  };
}

// ─── Browser Storage Helpers (Backwards-compatible with prior dashboard keys) ───

export function loadDowStateMap(): Record<string, ToggleSeriesState> {
  if (typeof window === 'undefined') return { ...DEFAULT_DOW_STATES };
  try {
    const saved = localStorage.getItem('neon_dow_states');
    if (!saved) return { ...DEFAULT_DOW_STATES };
    return { ...DEFAULT_DOW_STATES, ...JSON.parse(saved) };
  } catch {
    return { ...DEFAULT_DOW_STATES };
  }
}

export function saveDowStateMap(map: Record<string, ToggleSeriesState>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('neon_dow_states', JSON.stringify(map));
  } catch {}
}

export function loadStaffStateMap(): Record<string, ToggleSeriesState> {
  if (typeof window === 'undefined') return {};
  try {
    const saved = localStorage.getItem('neon_staff_states');
    if (saved) return JSON.parse(saved);
    const legacy = localStorage.getItem('neon_disabled_staff');
    if (legacy) {
      const arr: string[] = JSON.parse(legacy);
      const map: Record<string, ToggleSeriesState> = {};
      arr.forEach((name) => {
        map[name] = 'ignored';
      });
      return map;
    }
  } catch {}
  return {};
}

export function saveStaffStateMap(map: Record<string, ToggleSeriesState>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('neon_staff_states', JSON.stringify(map));
  } catch {}
}

export function loadClubStateMap(): Record<string, ToggleSeriesState> {
  if (typeof window === 'undefined') return {};
  try {
    const saved = localStorage.getItem('neon_club_states');
    if (saved) return JSON.parse(saved);
    const legacy = localStorage.getItem('neon_disabled_clubs');
    if (legacy) {
      const arr: string[] = JSON.parse(legacy);
      const map: Record<string, ToggleSeriesState> = {};
      arr.forEach((name) => {
        map[name] = 'ignored';
      });
      return map;
    }
  } catch {}
  return {};
}

export function saveClubStateMap(map: Record<string, ToggleSeriesState>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('neon_club_states', JSON.stringify(map));
  } catch {}
}

export function loadLedgerKeywordFilters(): LedgerKeywordFilter[] {
  if (typeof window === 'undefined') {
    return DEFAULT_LEDGER_KEYWORD_FILTERS.map((f) => ({ ...f }));
  }
  try {
    const saved = localStorage.getItem('sm_ledger_keyword_filters');
    if (saved) {
      return normalizeLedgerKeywordFilters(JSON.parse(saved));
    }
  } catch {}
  return DEFAULT_LEDGER_KEYWORD_FILTERS.map((f) => ({ ...f }));
}

export function saveLedgerKeywordFilters(filters: LedgerKeywordFilter[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('sm_ledger_keyword_filters', JSON.stringify(filters));
  } catch {}
}

export function loadLedgerIncludeMatchMode(): KeywordIncludeMatchMode {
  if (typeof window === 'undefined') return 'any';
  try {
    const saved = localStorage.getItem('sm_ledger_include_match_mode');
    if (saved === 'all' || saved === 'any') return saved;
  } catch {}
  return 'any';
}

export function saveLedgerIncludeMatchMode(mode: KeywordIncludeMatchMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('sm_ledger_include_match_mode', mode);
  } catch {}
}

export function getSavedDashboardPresets(): Record<string, DashboardPresetConfig> {
  if (typeof window === 'undefined') return {};
  let presets: Record<string, DashboardPresetConfig> = {};
  try {
    const saved = localStorage.getItem('neon_app_presets');
    if (saved) presets = JSON.parse(saved);
  } catch {
    presets = {};
  }
  try {
    const legacy = localStorage.getItem('neon_app_config');
    if (legacy) {
      presets['Saved Config'] = JSON.parse(legacy);
      localStorage.setItem('neon_app_presets', JSON.stringify(presets));
      localStorage.removeItem('neon_app_config');
    }
  } catch {}
  return presets;
}

export function saveDashboardPreset(name: string, config: DashboardPresetConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const presets = getSavedDashboardPresets();
    presets[name] = config;
    localStorage.setItem('neon_app_presets', JSON.stringify(presets));
  } catch {}
}

export function deleteDashboardPreset(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const presets = getSavedDashboardPresets();
    delete presets[name];
    localStorage.setItem('neon_app_presets', JSON.stringify(presets));
  } catch {}
}

// ─── API Client Functions (Using shared NEON_PROXY_URL) ──────────────────────

async function parseJsonSafe(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let errMsg = `HTTP ${res.status} ${res.statusText}`;
    if (contentType.includes('application/json')) {
      try {
        const errData = await res.json();
        errMsg = errData.message || errData.error || errMsg;
      } catch {}
    }
    throw new Error(errMsg);
  }
  if (!contentType.includes('application/json')) {
    throw new Error(`Server returned non-JSON response (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchDashboardStatus(): Promise<DashboardStatusResponse> {
  const res = await fetch(`${NEON_PROXY_URL}/api/status`);
  return parseJsonSafe(res);
}

export async function fetchDashboardActivities(forceRefresh = false): Promise<DashboardActivity[]> {
  const url = `${NEON_PROXY_URL}/api/activities${forceRefresh ? '?refresh=true' : ''}`;
  const res = await fetch(url, { cache: 'no-store' });
  const data = await parseJsonSafe(res);
  const raw: DashboardActivity[] = Array.isArray(data.searchResults) ? data.searchResults : [];
  // Exclude Store Self-Checkout, automated Funnel Stage Change, and SM Invoice audit logs
  const cleaned = raw.filter((a) => {
    const subj = (a['Activity Subject'] || '').trim().toLowerCase();
    return (
      !subj.startsWith('store self-checkout') &&
      !subj.includes('store self-checkout') &&
      !subj.startsWith('funnel stage change') &&
      !subj.startsWith('sm invoice')
    );
  });
  cleaned.sort((a, b) => {
    const ta = new Date(a['Activity Date'] || 0).getTime();
    const tb = new Date(b['Activity Date'] || 0).getTime();
    return tb - ta;
  });
  return cleaned;
}

export async function fetchDashboardEvents(
  after?: string,
  before?: string,
  forceRefresh = false
): Promise<DashboardEvent[]> {
  const params = new URLSearchParams();
  if (after) params.set('after', after);
  if (before) params.set('before', before);
  if (forceRefresh) params.set('refresh', 'true');
  const qs = params.toString();
  const url = `${NEON_PROXY_URL}/api/events${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, { cache: 'no-store' });
  const data = await parseJsonSafe(res);
  const events: DashboardEvent[] = Array.isArray(data.events) ? data.events : [];
  events.sort((a, b) => {
    const ta = new Date(a['Event Date'] || 0).getTime();
    const tb = new Date(b['Event Date'] || 0).getTime();
    return ta - tb;
  });
  return events;
}

export async function updateDashboardServerConfig(
  payload: Record<string, string | number | boolean | undefined>
): Promise<void> {
  const res = await fetch(`${NEON_PROXY_URL}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let errMsg = 'Failed to update configuration on server.';
    try {
      const data = await res.json();
      errMsg = data.message || errMsg;
    } catch {}
    throw new Error(errMsg);
  }
}

export async function sendDashboardTestReport(): Promise<{ message: string }> {
  const res = await fetch(`${NEON_PROXY_URL}/api/send-report`, {
    method: 'POST',
  });
  const data = await parseJsonSafe(res);
  return { message: data.message || 'Test email dispatched.' };
}
