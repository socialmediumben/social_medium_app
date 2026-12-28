'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useDevMode } from '@/context/DevModeContext';
import {
  CertificationRequest,
  InvoiceMembershipTierOption,
  InvoicePaymentConfig,
  NeonPropertyItem,
  NeonSystemUser,
  OutreachClubBucket,
  OutreachEventOption,
  RetentionParticipant,
  RetentionReportsResponse,
  RetentionReportsSummary,
  StaffHighlightsData,
  StaffInvoiceRecord,
  StaffInvoicesSummary,
  StaffStatsLeaderboard,
} from '@/lib/types';
import {
  DashboardActivity,
  DashboardEvent,
  DashboardStatusResponse,
  fetchDashboardActivities,
  fetchDashboardEvents,
  fetchDashboardStatus,
} from '@/lib/staff-dashboard';
import {
  fetchActivityStatuses,
  fetchActivityTypes,
  fetchNeonSystemUsers,
  fetchOutreachClubs,
  fetchOutreachEvents,
  fetchRetentionReports,
  fetchStaffHighlights,
} from '@/lib/neon';
import { fetchInvoiceCatalog, fetchStaffInvoices } from '@/lib/invoices';
import { fetchStaffStatsLeaderboard } from '@/lib/member-stats';
import {
  loadCertificationRequests,
  refreshCertificationRequests,
} from '@/lib/certifications';

export type StaffSyncModuleKey =
  | 'contacts'
  | 'activityMeta'
  | 'certRequests'
  | 'dashboard'
  | 'invoices'
  | 'outreach'
  | 'highlights'
  | 'leaderboard';

export type SyncState = 'idle' | 'syncing' | 'ready' | 'error';

export interface ModuleSyncStatus {
  state: SyncState;
  updatedAt: number | null;
  error: string | null;
}

export interface StaffSyncModuleMeta {
  key: StaffSyncModuleKey;
  label: string;
  wave: 1 | 2 | 3;
}

export const STAFF_SYNC_MODULES: StaffSyncModuleMeta[] = [
  { key: 'contacts', label: 'Contacts & Retention', wave: 1 },
  { key: 'activityMeta', label: 'Staff & Activity Lists', wave: 1 },
  { key: 'certRequests', label: 'Cert Requests', wave: 1 },
  { key: 'dashboard', label: 'Dashboard & Ledger', wave: 2 },
  { key: 'invoices', label: 'Invoices & Tiers', wave: 2 },
  { key: 'outreach', label: 'Outreach Events & Clubs', wave: 2 },
  { key: 'highlights', label: 'Staff Highlights', wave: 3 },
  { key: 'leaderboard', label: 'SM Stats Leaderboard', wave: 3 },
];

export interface ContactsSlice {
  participants: RetentionParticipant[];
  summary: RetentionReportsSummary | null;
  fieldMeta: RetentionReportsResponse['fieldMeta'] | null;
  missingFields: string[];
  generatedAt: string | null;
  cached: boolean;
}

export interface ActivityMetaSlice {
  types: NeonPropertyItem[];
  statuses: NeonPropertyItem[];
  systemUsers: NeonSystemUser[];
}

export interface DashboardSlice {
  statusState: 'loading' | 'connected' | 'error' | 'unconfigured' | 'offline';
  statusData: DashboardStatusResponse | null;
  activities: DashboardActivity[];
  activitiesError: string | null;
  events: DashboardEvent[];
  eventsError: string | null;
  lastSyncedAt: number | null;
}

export interface InvoicesSlice {
  tiers: InvoiceMembershipTierOption[];
  paymentConfig: InvoicePaymentConfig | null;
  invoices: StaffInvoiceRecord[];
  summary: StaffInvoicesSummary | null;
}

export interface OutreachSlice {
  events: OutreachEventOption[];
  clubs: OutreachClubBucket[];
  clubsError: string | null;
}

export interface StaffDataStoreSnapshot {
  statuses: Record<StaffSyncModuleKey, ModuleSyncStatus>;
  contacts: ContactsSlice;
  activityMeta: ActivityMetaSlice;
  certRequests: CertificationRequest[];
  dashboard: DashboardSlice;
  invoices: InvoicesSlice;
  outreach: OutreachSlice;
  highlights: StaffHighlightsData | null;
  leaderboard: StaffStatsLeaderboard | null;
  lastMasterSyncAt: number | null;
  hasInitialSyncStarted: boolean;
}

function createInitialStatuses(): Record<StaffSyncModuleKey, ModuleSyncStatus> {
  return {
    contacts: { state: 'idle', updatedAt: null, error: null },
    activityMeta: { state: 'idle', updatedAt: null, error: null },
    certRequests: { state: 'idle', updatedAt: null, error: null },
    dashboard: { state: 'idle', updatedAt: null, error: null },
    invoices: { state: 'idle', updatedAt: null, error: null },
    outreach: { state: 'idle', updatedAt: null, error: null },
    highlights: { state: 'idle', updatedAt: null, error: null },
    leaderboard: { state: 'idle', updatedAt: null, error: null },
  };
}

function createInitialSnapshot(): StaffDataStoreSnapshot {
  return {
    statuses: createInitialStatuses(),
    contacts: {
      participants: [],
      summary: null,
      fieldMeta: null,
      missingFields: [],
      generatedAt: null,
      cached: false,
    },
    activityMeta: {
      types: [],
      statuses: [],
      systemUsers: [],
    },
    certRequests: typeof window !== 'undefined' ? loadCertificationRequests() : [],
    dashboard: {
      statusState: 'loading',
      statusData: null,
      activities: [],
      activitiesError: null,
      events: [],
      eventsError: null,
      lastSyncedAt: null,
    },
    invoices: {
      tiers: [],
      paymentConfig: null,
      invoices: [],
      summary: null,
    },
    outreach: {
      events: [],
      clubs: [],
      clubsError: null,
    },
    highlights: null,
    leaderboard: null,
    lastMasterSyncAt: null,
    hasInitialSyncStarted: false,
  };
}

// Module-level session store so leaving /staff and returning stays warm
let sessionSnapshot: StaffDataStoreSnapshot = createInitialSnapshot();
let activeMasterSyncPromise: Promise<void> | null = null;
const activeModulePromises = new Map<StaffSyncModuleKey, Promise<void>>();

export interface StaffDataContextValue {
  statuses: Record<StaffSyncModuleKey, ModuleSyncStatus>;
  contacts: ContactsSlice;
  activityMeta: ActivityMetaSlice;
  certRequests: CertificationRequest[];
  dashboard: DashboardSlice;
  invoices: InvoicesSlice;
  outreach: OutreachSlice;
  highlights: StaffHighlightsData | null;
  leaderboard: StaffStatsLeaderboard | null;
  lastMasterSyncAt: number | null;
  isMasterSyncing: boolean;
  activeWave: 0 | 1 | 2 | 3;
  syncedCount: number;
  errorCount: number;
  totalModules: number;
  runMasterSync: (forceRefresh?: boolean) => Promise<void>;
  refreshModule: (key: StaffSyncModuleKey, forceRefresh?: boolean) => Promise<void>;
  updateContactsSlice: (updater: (prev: ContactsSlice) => ContactsSlice) => void;
  updateInvoicesSlice: (updater: (prev: InvoicesSlice) => InvoicesSlice) => void;
  updateDashboardSlice: (updater: (prev: DashboardSlice) => DashboardSlice) => void;
}

const StaffDataContext = createContext<StaffDataContextValue | null>(null);

export function StaffDataProvider({ children }: { children: React.ReactNode }) {
  const { isStaffMode } = useDevMode();
  const [store, setStore] = useState<StaffDataStoreSnapshot>(() => sessionSnapshot);
  const [isMasterSyncing, setIsMasterSyncing] = useState<boolean>(Boolean(activeMasterSyncPromise));
  const [activeWave, setActiveWave] = useState<0 | 1 | 2 | 3>(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const commit = useCallback(
    (updater: (prev: StaffDataStoreSnapshot) => StaffDataStoreSnapshot) => {
      sessionSnapshot = updater(sessionSnapshot);
      if (mountedRef.current) {
        setStore(sessionSnapshot);
      }
    },
    []
  );

  const setModuleStatus = useCallback(
    (key: StaffSyncModuleKey, patch: Partial<ModuleSyncStatus>) => {
      commit((prev) => ({
        ...prev,
        statuses: {
          ...prev.statuses,
          [key]: {
            ...prev.statuses[key],
            ...patch,
          },
        },
      }));
    },
    [commit]
  );

  // ─── Individual Module Sync Functions ───────────────────────────────────────

  const syncContacts = useCallback(
    async (forceRefresh = false) => {
      setModuleStatus('contacts', { state: 'syncing', error: null });
      const res = await fetchRetentionReports(forceRefresh, true);
      if (!res.success) {
        setModuleStatus('contacts', {
          state: 'error',
          error: res.error || 'Failed to load Neon contacts & retention data.',
        });
        return;
      }
      commit((prev) => ({
        ...prev,
        contacts: {
          participants: res.participants || [],
          summary: res.summary || null,
          fieldMeta: res.fieldMeta || prev.contacts.fieldMeta,
          missingFields: res.missingFields || [],
          generatedAt: res.generatedAt || new Date().toISOString(),
          cached: Boolean(res.cached),
        },
        statuses: {
          ...prev.statuses,
          contacts: { state: 'ready', updatedAt: Date.now(), error: null },
        },
      }));
    },
    [commit, setModuleStatus]
  );

  const syncActivityMeta = useCallback(async () => {
    setModuleStatus('activityMeta', { state: 'syncing', error: null });
    try {
      const [types, statuses, systemUsers] = await Promise.all([
        fetchActivityTypes(),
        fetchActivityStatuses(),
        fetchNeonSystemUsers(),
      ]);
      commit((prev) => ({
        ...prev,
        activityMeta: {
          types: types || [],
          statuses: statuses || [],
          systemUsers: systemUsers || [],
        },
        statuses: {
          ...prev.statuses,
          activityMeta: { state: 'ready', updatedAt: Date.now(), error: null },
        },
      }));
    } catch (err: unknown) {
      setModuleStatus('activityMeta', {
        state: 'error',
        error: err instanceof Error ? err.message : 'Failed loading activity metadata.',
      });
    }
  }, [commit, setModuleStatus]);

  const syncCertRequests = useCallback(async () => {
    setModuleStatus('certRequests', { state: 'syncing', error: null });
    try {
      const list = await refreshCertificationRequests();
      commit((prev) => ({
        ...prev,
        certRequests: Array.isArray(list) ? list : [],
        statuses: {
          ...prev.statuses,
          certRequests: { state: 'ready', updatedAt: Date.now(), error: null },
        },
      }));
    } catch (err: unknown) {
      setModuleStatus('certRequests', {
        state: 'error',
        error: err instanceof Error ? err.message : 'Failed loading certification requests.',
      });
    }
  }, [commit, setModuleStatus]);

  const syncDashboardStatusOnly = useCallback(async () => {
    try {
      const status = await fetchDashboardStatus();
      const statusState: DashboardSlice['statusState'] = status.neonConfigured
        ? status.apiConnectionValid
          ? 'connected'
          : 'error'
        : 'unconfigured';
      commit((prev) => ({
        ...prev,
        dashboard: {
          ...prev.dashboard,
          statusState,
          statusData: status,
        },
      }));
    } catch {
      commit((prev) => ({
        ...prev,
        dashboard: {
          ...prev.dashboard,
          statusState: 'offline',
        },
      }));
    }
  }, [commit]);

  const syncDashboard = useCallback(
    async (forceRefresh = false) => {
      setModuleStatus('dashboard', { state: 'syncing', error: null });
      const [statusResult, activitiesResult, eventsResult] = await Promise.allSettled([
        fetchDashboardStatus(),
        fetchDashboardActivities(forceRefresh),
        fetchDashboardEvents(undefined, undefined, forceRefresh),
      ]);

      let nextStatusState: DashboardSlice['statusState'] = sessionSnapshot.dashboard.statusState;
      let nextStatusData = sessionSnapshot.dashboard.statusData;
      if (statusResult.status === 'fulfilled') {
        nextStatusData = statusResult.value;
        nextStatusState = statusResult.value.neonConfigured
          ? statusResult.value.apiConnectionValid
            ? 'connected'
            : 'error'
          : 'unconfigured';
      } else {
        nextStatusState = 'offline';
      }

      const nextActivities =
        activitiesResult.status === 'fulfilled'
          ? activitiesResult.value
          : sessionSnapshot.dashboard.activities;
      const activitiesError =
        activitiesResult.status === 'rejected'
          ? activitiesResult.reason instanceof Error
            ? activitiesResult.reason.message
            : 'Failed to load activities.'
          : null;

      const nextEvents =
        eventsResult.status === 'fulfilled' ? eventsResult.value : sessionSnapshot.dashboard.events;
      const eventsError =
        eventsResult.status === 'rejected'
          ? eventsResult.reason instanceof Error
            ? eventsResult.reason.message
            : 'Failed to load events.'
          : null;

      const combinedErr = activitiesError || eventsError;
      const now = Date.now();

      commit((prev) => ({
        ...prev,
        dashboard: {
          statusState: nextStatusState,
          statusData: nextStatusData,
          activities: nextActivities,
          activitiesError,
          events: nextEvents,
          eventsError,
          lastSyncedAt: activitiesResult.status === 'fulfilled' ? now : prev.dashboard.lastSyncedAt,
        },
        statuses: {
          ...prev.statuses,
          dashboard: combinedErr
            ? { state: 'error', updatedAt: prev.statuses.dashboard.updatedAt, error: combinedErr }
            : { state: 'ready', updatedAt: now, error: null },
        },
      }));
    },
    [commit, setModuleStatus]
  );

  const syncInvoices = useCallback(
    async (forceRefresh = false) => {
      setModuleStatus('invoices', { state: 'syncing', error: null });
      const [catRes, invRes] = await Promise.all([
        fetchInvoiceCatalog(forceRefresh),
        fetchStaffInvoices(forceRefresh),
      ]);

      if (!invRes.success && !catRes.success) {
        setModuleStatus('invoices', {
          state: 'error',
          error: invRes.error || catRes.error || 'Failed loading invoices.',
        });
        return;
      }

      commit((prev) => ({
        ...prev,
        invoices: {
          tiers: catRes.success ? catRes.tiers : prev.invoices.tiers,
          paymentConfig:
            invRes.paymentConfig || catRes.paymentConfig || prev.invoices.paymentConfig,
          invoices: invRes.success ? invRes.invoices : prev.invoices.invoices,
          summary: invRes.summary || prev.invoices.summary,
        },
        statuses: {
          ...prev.statuses,
          invoices: invRes.success
            ? { state: 'ready', updatedAt: Date.now(), error: null }
            : {
                state: 'error',
                updatedAt: prev.statuses.invoices.updatedAt,
                error: invRes.error || 'Failed loading invoices list.',
              },
        },
      }));
    },
    [commit, setModuleStatus]
  );

  const syncOutreach = useCallback(
    async (forceRefresh = false) => {
      setModuleStatus('outreach', { state: 'syncing', error: null });
      const [evRes, clubsRes] = await Promise.all([
        fetchOutreachEvents(forceRefresh),
        fetchOutreachClubs(forceRefresh),
      ]);

      const err =
        !evRes.success && !clubsRes.success
          ? evRes.error || clubsRes.error || 'Failed loading outreach data.'
          : !clubsRes.success
          ? clubsRes.error || 'Failed loading club report.'
          : null;

      commit((prev) => ({
        ...prev,
        outreach: {
          events: evRes.success ? evRes.events : prev.outreach.events,
          clubs: clubsRes.success ? clubsRes.clubs : prev.outreach.clubs,
          clubsError: clubsRes.success ? null : clubsRes.error || 'Failed loading club report.',
        },
        statuses: {
          ...prev.statuses,
          outreach: err
            ? { state: 'error', updatedAt: prev.statuses.outreach.updatedAt, error: err }
            : { state: 'ready', updatedAt: Date.now(), error: null },
        },
      }));
    },
    [commit, setModuleStatus]
  );

  const syncHighlights = useCallback(
    async (forceRefresh = false) => {
      setModuleStatus('highlights', { state: 'syncing', error: null });
      const res = await fetchStaffHighlights(forceRefresh);
      if (!res.success || !res.data) {
        setModuleStatus('highlights', {
          state: 'error',
          error: res.error || 'Failed to load Staff Highlights.',
        });
        return;
      }
      commit((prev) => ({
        ...prev,
        highlights: res.data!,
        statuses: {
          ...prev.statuses,
          highlights: { state: 'ready', updatedAt: Date.now(), error: null },
        },
      }));
    },
    [commit, setModuleStatus]
  );

  const syncLeaderboard = useCallback(
    async (forceRefresh = false) => {
      setModuleStatus('leaderboard', { state: 'syncing', error: null });
      const res = await fetchStaffStatsLeaderboard(forceRefresh);
      if (!res.success || !res.data) {
        setModuleStatus('leaderboard', {
          state: 'error',
          error: res.error || 'Failed to load staff leaderboard.',
        });
        return;
      }
      commit((prev) => ({
        ...prev,
        leaderboard: res.data!,
        statuses: {
          ...prev.statuses,
          leaderboard: { state: 'ready', updatedAt: Date.now(), error: null },
        },
      }));
    },
    [commit, setModuleStatus]
  );

  const refreshModule = useCallback(
    async (key: StaffSyncModuleKey, forceRefresh = true) => {
      const existing = activeModulePromises.get(key);
      if (existing) return existing;

      const runner = (async () => {
        switch (key) {
          case 'contacts':
            await syncContacts(forceRefresh);
            break;
          case 'activityMeta':
            await syncActivityMeta();
            break;
          case 'certRequests':
            await syncCertRequests();
            break;
          case 'dashboard':
            await syncDashboard(forceRefresh);
            break;
          case 'invoices':
            await syncInvoices(forceRefresh);
            break;
          case 'outreach':
            await syncOutreach(forceRefresh);
            break;
          case 'highlights':
            await syncHighlights(forceRefresh);
            break;
          case 'leaderboard':
            await syncLeaderboard(forceRefresh);
            break;
        }
      })().finally(() => {
        activeModulePromises.delete(key);
      });

      activeModulePromises.set(key, runner);
      return runner;
    },
    [
      syncActivityMeta,
      syncCertRequests,
      syncContacts,
      syncDashboard,
      syncHighlights,
      syncInvoices,
      syncLeaderboard,
      syncOutreach,
    ]
  );

  // ─── 3-Wave Rate-Limit-Safe Master Sync ─────────────────────────────────────

  const runMasterSync = useCallback(
    async (forceRefresh = false) => {
      if (activeMasterSyncPromise) {
        return activeMasterSyncPromise;
      }

      commit((prev) => ({ ...prev, hasInitialSyncStarted: true }));
      if (mountedRef.current) {
        setIsMasterSyncing(true);
        setActiveWave(1);
      }

      const promise = (async () => {
        try {
          // Wave 1: Foundation (warms backend retentionReportsCache + lightweight static metadata)
          await Promise.allSettled([
            refreshModule('contacts', forceRefresh),
            refreshModule('activityMeta', forceRefresh),
            refreshModule('certRequests', forceRefresh),
            syncDashboardStatusOnly(),
          ]);

          // Wave 2: Core Operational Modules (reuses warm retentionReportsCache)
          if (mountedRef.current) setActiveWave(2);
          await Promise.allSettled([
            refreshModule('invoices', forceRefresh),
            refreshModule('outreach', forceRefresh),
            refreshModule('dashboard', forceRefresh),
          ]);

          // Wave 3: Heavy Analytics Modules (reuses warm retentionReportsCache)
          if (mountedRef.current) setActiveWave(3);
          await Promise.allSettled([
            refreshModule('highlights', forceRefresh),
            refreshModule('leaderboard', forceRefresh),
          ]);

          commit((prev) => ({
            ...prev,
            lastMasterSyncAt: Date.now(),
          }));
        } finally {
          activeMasterSyncPromise = null;
          if (mountedRef.current) {
            setIsMasterSyncing(false);
            setActiveWave(0);
          }
        }
      })();

      activeMasterSyncPromise = promise;
      return promise;
    },
    [commit, refreshModule, syncDashboardStatusOnly]
  );

  // Auto-run Master Sync on first Staff Portal entry (uses fresh server caches)
  useEffect(() => {
    if (!isStaffMode) return;
    if (sessionSnapshot.hasInitialSyncStarted || activeMasterSyncPromise) return;
    const timer = window.setTimeout(() => {
      runMasterSync(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isStaffMode, runMasterSync]);

  // Keep certRequests slice synced when Cert Requests tab updates them
  useEffect(() => {
    const onCertsUpdated = () => {
      const latest = loadCertificationRequests();
      commit((prev) => ({
        ...prev,
        certRequests: latest,
      }));
    };
    window.addEventListener('sm_cert_requests_updated', onCertsUpdated);
    return () => window.removeEventListener('sm_cert_requests_updated', onCertsUpdated);
  }, [commit]);

  // ─── Cross-Tab Direct Mutators ──────────────────────────────────────────────

  const updateContactsSlice = useCallback(
    (updater: (prev: ContactsSlice) => ContactsSlice) => {
      commit((prev) => ({
        ...prev,
        contacts: updater(prev.contacts),
      }));
    },
    [commit]
  );

  const updateInvoicesSlice = useCallback(
    (updater: (prev: InvoicesSlice) => InvoicesSlice) => {
      commit((prev) => ({
        ...prev,
        invoices: updater(prev.invoices),
      }));
    },
    [commit]
  );

  const updateDashboardSlice = useCallback(
    (updater: (prev: DashboardSlice) => DashboardSlice) => {
      commit((prev) => ({
        ...prev,
        dashboard: updater(prev.dashboard),
      }));
    },
    [commit]
  );

  const syncedCount = STAFF_SYNC_MODULES.filter((m) => store.statuses[m.key].state === 'ready').length;
  const errorCount = STAFF_SYNC_MODULES.filter((m) => store.statuses[m.key].state === 'error').length;

  return (
    <StaffDataContext.Provider
      value={{
        statuses: store.statuses,
        contacts: store.contacts,
        activityMeta: store.activityMeta,
        certRequests: store.certRequests,
        dashboard: store.dashboard,
        invoices: store.invoices,
        outreach: store.outreach,
        highlights: store.highlights,
        leaderboard: store.leaderboard,
        lastMasterSyncAt: store.lastMasterSyncAt,
        isMasterSyncing,
        activeWave,
        syncedCount,
        errorCount,
        totalModules: STAFF_SYNC_MODULES.length,
        runMasterSync,
        refreshModule,
        updateContactsSlice,
        updateInvoicesSlice,
        updateDashboardSlice,
      }}
    >
      {children}
    </StaffDataContext.Provider>
  );
}

export function useStaffData(): StaffDataContextValue {
  const ctx = useContext(StaffDataContext);
  if (!ctx) {
    throw new Error('useStaffData must be used inside <StaffDataProvider>');
  }
  return ctx;
}
