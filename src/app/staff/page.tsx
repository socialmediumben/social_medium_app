'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useDevMode } from '@/context/DevModeContext';
import { useAuth } from '@/context/AuthContext';
import {
  Shield,
  BarChart3,
  ClipboardList,
  Home,
  Award,
  Flame,
  Contact,
  Megaphone,
  Trophy,
  Sparkles,
  Receipt,
} from 'lucide-react';
import Link from 'next/link';
import { StaffDashboardTab } from '@/components/staff/StaffDashboardTab';
import { StaffHighlightsTab } from '@/components/staff/StaffHighlightsTab';
import { StaffActivityTab } from '@/components/staff/StaffActivityTab';
import { StaffCertificationRequestsTab } from '@/components/staff/StaffCertificationRequestsTab';
import { StaffAttendanceReportsTab } from '@/components/staff/StaffAttendanceReportsTab';
import { StaffLeaderboardTab } from '@/components/staff/StaffLeaderboardTab';
import { StaffInvoicesTab } from '@/components/staff/StaffInvoicesTab';
import { MasterSyncBar } from '@/components/staff/MasterSyncBar';
import {
  StaffDataProvider,
  StaffSyncModuleKey,
  useStaffData,
} from '@/context/StaffDataContext';
import {
  getPendingCertificationRequestsCount,
  refreshCertificationRequests,
} from '@/lib/certifications';

type StaffTabKey = 'dashboard' | 'highlights' | 'invoices' | 'retention' | 'outreach' | 'leaderboard' | 'contacts' | 'activity' | 'cert-requests';

const TAB_SYNC_MODULE: Record<StaffTabKey, StaffSyncModuleKey> = {
  dashboard: 'dashboard',
  highlights: 'highlights',
  invoices: 'invoices',
  retention: 'contacts',
  outreach: 'outreach',
  leaderboard: 'leaderboard',
  contacts: 'contacts',
  activity: 'activityMeta',
  'cert-requests': 'certRequests',
};

function resolveTabParam(param: string | null): StaffTabKey {
  if (param === 'highlights') return 'highlights';
  if (param === 'invoices') return 'invoices';
  if (param === 'retention' || param === 'attendance') return 'retention';
  if (param === 'outreach') return 'outreach';
  if (param === 'leaderboard') return 'leaderboard';
  if (param === 'contacts') return 'contacts';
  if (param === 'activity') return 'activity';
  if (param === 'cert-requests') return 'cert-requests';
  return 'dashboard';
}

function StaffPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isStaffMode, canAccessStaff, setMode } = useDevMode();
  const { member, isSandboxMode } = useAuth();
  const { statuses } = useStaffData();

  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<StaffTabKey>(() => resolveTabParam(tabParam));

  const [pendingCertCount, setPendingCertCount] = useState<number>(0);

  const renderTabSyncDot = (tab: StaffTabKey, isActive: boolean) => {
    const st = statuses[TAB_SYNC_MODULE[tab]]?.state;
    if (st === 'syncing') {
      return (
        <span
          className={`w-1.5 h-1.5 rounded-full animate-pulse ${
            isActive ? 'bg-white/90' : 'bg-indigo-500'
          }`}
          title="Syncing..."
        />
      );
    }
    if (st === 'error') {
      return (
        <span
          className="w-1.5 h-1.5 rounded-full bg-rose-500"
          title="Sync error — open Master Sync to retry"
        />
      );
    }
    return null;
  };

  useEffect(() => {
    if (tabParam) {
      setActiveTab(resolveTabParam(tabParam));
    }
  }, [tabParam]);

  useEffect(() => {
    setPendingCertCount(getPendingCertificationRequestsCount());
    refreshCertificationRequests().then(() => {
      setPendingCertCount(getPendingCertificationRequestsCount());
    });
    const handleUpdate = () => {
      setPendingCertCount(getPendingCertificationRequestsCount());
    };
    window.addEventListener('sm_cert_requests_updated', handleUpdate);
    return () => {
      window.removeEventListener('sm_cert_requests_updated', handleUpdate);
    };
  }, [isSandboxMode, member?.accountId]);

  const handleTabChange = (newTab: StaffTabKey) => {
    setActiveTab(newTab);
    router.replace(`/staff?tab=${newTab}`, { scroll: false });
  };

  // If user is in "User" mode or not authorized, prompt appropriately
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
              The <strong>Staff Operations Hub</strong> is reserved for staff members and system administrators. Your account must have staff privileges or developer access.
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

  return (
    <div className="space-y-6">
      {/* Header & Sub-Module Pill Switcher */}
      <div className="space-y-4 border-b border-stone-200 pb-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-700 flex items-center justify-center font-bold">
                <Shield className="w-4 h-4" />
              </span>
              <h1 className="font-fredoka text-2xl sm:text-3xl font-bold text-stone-900">
                Staff Operations
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold uppercase tracking-wider">
                Staff Portal
              </span>
            </div>
            <p className="text-stone-600 text-xs sm:text-sm mt-1">
              {activeTab === 'dashboard'
                ? 'View live event attendance, check-in trends, and member activity ledger.'
                : activeTab === 'highlights'
                ? 'Track membership changes (new, Club ↔ Full upgrades/downgrades, cancellations), Funnel Stage transitions, and failed transactions.'
                : activeTab === 'invoices'
                ? 'Create multi-month membership invoices with payable links for parents, sponsors, or members—crediting the member directly in Neon CRM.'
                : activeTab === 'retention'
                ? 'Work through rolling check-in retention queues, track Hot/Cold leads, and reach out via Google Voice.'
                : activeTab === 'outreach'
                ? 'Find community members by Neon Event sign-ups, Interests & Special Interests, or run the grouped Club Report.'
                : activeTab === 'leaderboard'
                ? 'Staff-only Top 10 rankings across donations, events, space visits, clubs, and volunteer hours.'
                : activeTab === 'contacts'
                ? 'Browse every Neon One contact, create new participant accounts on tours, reward Buddy Bucks, and reach out via Google Voice.'
                : activeTab === 'activity'
                ? 'Log safety walkthroughs, tool certifications, incident reports, and member notes.'
                : 'Review, accept, or decline makerspace tool and machine certification requests.'}
            </p>
          </div>

          <div className="shrink-0 self-start lg:self-center">
            <MasterSyncBar />
          </div>
        </div>

        {/* Sub-Module Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-2xl border border-stone-200 self-start shadow-xs flex-wrap">
          <button
            type="button"
            onClick={() => handleTabChange('dashboard')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <span>Dashboard</span>
            {renderTabSyncDot('dashboard', activeTab === 'dashboard')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('highlights')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'highlights'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Sparkles className={`w-4 h-4 ${activeTab === 'highlights' ? 'text-sky-200' : 'text-sky-600'}`} />
            <span>Highlights</span>
            {renderTabSyncDot('highlights', activeTab === 'highlights')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('invoices')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'invoices'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Receipt className={`w-4 h-4 ${activeTab === 'invoices' ? 'text-emerald-100' : 'text-emerald-600'}`} />
            <span>Invoices</span>
            {renderTabSyncDot('invoices', activeTab === 'invoices')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('retention')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'retention'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Flame className={`w-4 h-4 ${activeTab === 'retention' ? 'text-amber-300' : 'text-rose-500'}`} />
            <span>Retention Reports</span>
            {renderTabSyncDot('retention', activeTab === 'retention')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('outreach')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'outreach'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Megaphone className={`w-4 h-4 ${activeTab === 'outreach' ? 'text-violet-200' : 'text-violet-600'}`} />
            <span>Outreach Reports</span>
            {renderTabSyncDot('outreach', activeTab === 'outreach')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('leaderboard')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'leaderboard'
                ? 'bg-amber-500 text-stone-950 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Trophy className={`w-4 h-4 ${activeTab === 'leaderboard' ? 'text-stone-950' : 'text-amber-600'}`} />
            <span>Leaderboard</span>
            {renderTabSyncDot('leaderboard', activeTab === 'leaderboard')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('contacts')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'contacts'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Contact className={`w-4 h-4 ${activeTab === 'contacts' ? 'text-teal-100' : 'text-teal-600'}`} />
            <span>Contacts</span>
            {renderTabSyncDot('contacts', activeTab === 'contacts')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('activity')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'activity'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Log Activity</span>
            {renderTabSyncDot('activity', activeTab === 'activity')}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('cert-requests')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'cert-requests'
                ? 'bg-amber-500 text-stone-950 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Award className="w-4 h-4 text-amber-800" />
            <span>Cert Requests</span>
            {pendingCertCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black border border-amber-300 shadow-2xs">
                {pendingCertCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'dashboard' ? (
        <StaffDashboardTab />
      ) : activeTab === 'highlights' ? (
        <StaffHighlightsTab />
      ) : activeTab === 'invoices' ? (
        <StaffInvoicesTab staffMember={member} />
      ) : activeTab === 'retention' ? (
        <StaffAttendanceReportsTab key="retention" staffMember={member} viewMode="retention" />
      ) : activeTab === 'outreach' ? (
        <StaffAttendanceReportsTab key="outreach" staffMember={member} viewMode="outreach" />
      ) : activeTab === 'leaderboard' ? (
        <StaffLeaderboardTab />
      ) : activeTab === 'contacts' ? (
        <StaffAttendanceReportsTab key="contacts" staffMember={member} viewMode="contacts" />
      ) : activeTab === 'activity' ? (
        <StaffActivityTab />
      ) : (
        <StaffCertificationRequestsTab staffMember={member} />
      )}
    </div>
  );
}

export default function StaffPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-stone-500 font-mono text-sm">Loading Staff Module...</div>}>
      <StaffDataProvider>
        <StaffPageContent />
      </StaffDataProvider>
    </Suspense>
  );
}
