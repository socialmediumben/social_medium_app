'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Receipt,
  Search,
  User,
  UserCheck,
  Users,
  Calendar,
  DollarSign,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Sparkles,
  ShieldCheck,
  X,
  MessageSquare,
  Ban,
  CreditCard,
  Loader2,
  Plus,
  Printer,
} from 'lucide-react';
import {
  InvoiceMemberContext,
  InvoiceStatus,
  MemberProfile,
  StaffInvoiceRecord,
} from '@/lib/types';
import { useStaffData } from '@/context/StaffDataContext';
import { searchNeonAccounts } from '@/lib/neon';
import { PrintableInvoiceModal } from '@/components/staff/PrintableInvoiceModal';
import {
  activateStaffInvoice,
  buildInvoicePaymentUrl,
  buildInvoiceShareMessage,
  computeCoverageEndDate,
  computeInvoiceTotals,
  createStaffInvoice,
  fetchInvoiceMemberContext,
  formatCents,
  formatInvoiceDate,
  voidStaffInvoice,
} from '@/lib/invoices';

interface StaffInvoicesTabProps {
  staffMember: MemberProfile | null;
}

interface MemberSearchHit {
  accountId: string;
  name: string;
  email?: string;
  membershipStatus?: string;
  preferredName?: string;
}

const MONTH_PRESETS = [1, 2, 3, 4, 6, 12];

function getTodayLocalISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function statusBadgeConfig(status: InvoiceStatus): {
  label: string;
  classes: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
      };
    case 'void':
      return {
        label: 'Void',
        classes: 'bg-stone-100 text-stone-500 border-stone-200',
        icon: <Ban className="w-3.5 h-3.5 text-stone-400" />,
      };
    default:
      return {
        label: 'Unpaid',
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: <Clock className="w-3.5 h-3.5 text-amber-600" />,
      };
  }
}

export function StaffInvoicesTab({ staffMember }: StaffInvoicesTabProps) {
  const {
    invoices: sharedInvoices,
    contacts: sharedContacts,
    statuses: syncStatuses,
    refreshModule,
    updateInvoicesSlice,
  } = useStaffData();

  // Catalog & Ledger hydrated directly from StaffDataContext
  const tiers = sharedInvoices.tiers;
  const paymentConfig = sharedInvoices.paymentConfig;
  const invoices = sharedInvoices.invoices;
  const summary = sharedInvoices.summary;
  const invoicesSyncState = syncStatuses.invoices.state;
  const contactsSyncState = syncStatuses.contacts.state;
  const isLoadingData =
    (invoicesSyncState === 'idle' || invoicesSyncState === 'syncing') &&
    invoices.length === 0 &&
    tiers.length === 0;
  const isRefreshing = invoicesSyncState === 'syncing' && (invoices.length > 0 || tiers.length > 0);
  const loadError = syncStatuses.invoices.error;

  // Member Search directory hydrated directly from shared Contacts slice (zero duplicate fetch!)
  const directoryMembers = useMemo<MemberSearchHit[]>(
    () =>
      sharedContacts.participants.map((p) => ({
        accountId: String(p.accountId),
        name: p.name || `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Account #${p.accountId}`,
        preferredName: p.preferredName || '',
        email: p.email || '',
        membershipStatus: p.membershipStatus || '',
      })),
    [sharedContacts.participants]
  );
  const isLoadingMembers =
    (contactsSyncState === 'idle' || contactsSyncState === 'syncing') &&
    directoryMembers.length === 0;

  const [memberQuery, setMemberQuery] = useState('');
  const [isSearchingMembers, setIsSearchingMembers] = useState(false);
  const [liveSearchResults, setLiveSearchResults] = useState<MemberSearchHit[]>([]);
  const [hasSearchedLive, setHasSearchedLive] = useState(false);
  const [selectedMember, setSelectedMember] = useState<MemberSearchHit | null>(null);
  const [memberContext, setMemberContext] = useState<InvoiceMemberContext | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(false);

  // Builder Form State
  const [selectedTierKey, setSelectedTierKey] = useState(() => sharedInvoices.tiers[0]?.key || '');
  const [months, setMonths] = useState<number>(4);
  const [coverageStartDate, setCoverageStartDate] = useState<string>(() => getTodayLocalISO());
  const [monthlyRateDollars, setMonthlyRateDollars] = useState<string>(() =>
    sharedInvoices.tiers[0]
      ? (sharedInvoices.tiers[0].defaultMonthlyPriceCents / 100).toFixed(2)
      : '75.00'
  );
  const [discountDollars, setDiscountDollars] = useState<string>('0.00');
  const [payerIsMember, setPayerIsMember] = useState<boolean>(false);
  const [payerName, setPayerName] = useState<string>('');
  const [payerEmail, setPayerEmail] = useState<string>('');
  const [payerPhone, setPayerPhone] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [payerMemo, setPayerMemo] = useState<string>('');
  const [staffNotes, setStaffNotes] = useState<string>('');
  const [showBuilder, setShowBuilder] = useState<boolean>(true);

  // Submission & Feedback
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Ledger Filter & Search
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  // Modals
  const [shareInvoice, setShareInvoice] = useState<StaffInvoiceRecord | null>(null);
  const [shareMessageDraft, setShareMessageDraft] = useState('');
  const [printInvoiceTarget, setPrintInvoiceTarget] = useState<StaffInvoiceRecord | null>(null);
  const [activateTarget, setActivateTarget] = useState<StaffInvoiceRecord | null>(null);
  const [activateTender, setActivateTender] = useState<number>(2);
  const [activateRef, setActivateRef] = useState('');
  const [activatePayerName, setActivatePayerName] = useState('');
  const [isActivating, setIsActivating] = useState(false);
  const [activateError, setActivateError] = useState<string | null>(null);
  const [voidingId, setVoidingId] = useState<string | null>(null);

  const loadAll = useCallback(
    async (forceRefresh = true) => {
      await Promise.all([
        refreshModule('invoices', forceRefresh),
        refreshModule('contacts', forceRefresh),
      ]);
    },
    [refreshModule]
  );

  // Ensure slices load if user landed directly on /staff?tab=invoices before Master Sync ran
  useEffect(() => {
    if (invoicesSyncState === 'idle' && tiers.length === 0) {
      refreshModule('invoices', false);
    }
    if (contactsSyncState === 'idle' && directoryMembers.length === 0) {
      refreshModule('contacts', false);
    }
  }, [invoicesSyncState, contactsSyncState, tiers.length, directoryMembers.length, refreshModule]);

  // Once tiers arrive from Master Sync, initialize default tier selection if still blank
  useEffect(() => {
    if (!selectedTierKey && tiers.length > 0) {
      const defaultTier = tiers[0];
      const timer = window.setTimeout(() => {
        setSelectedTierKey((prev) => prev || defaultTier.key);
        setMonthlyRateDollars((defaultTier.defaultMonthlyPriceCents / 100).toFixed(2));
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [selectedTierKey, tiers]);

  const selectedTier = useMemo(
    () => tiers.find((t) => t.key === selectedTierKey) || tiers[0] || null,
    [tiers, selectedTierKey]
  );

  // Live money & coverage calculations
  const unitPriceCents = useMemo(() => {
    const parsed = parseFloat(monthlyRateDollars);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : 0;
  }, [monthlyRateDollars]);

  const discountCents = useMemo(() => {
    const parsed = parseFloat(discountDollars);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : 0;
  }, [discountDollars]);

  const totals = useMemo(
    () => computeInvoiceTotals(unitPriceCents, months, discountCents),
    [unitPriceCents, months, discountCents]
  );

  const coverageEndDate = useMemo(
    () => computeCoverageEndDate(coverageStartDate, totals.months),
    [coverageStartDate, totals.months]
  );

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    }
  };

  // Instant local filtering across preloaded Neon directory + merged live search results
  const displayedMemberResults = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return [];

    const byId = new Map<string, MemberSearchHit>();
    const tokens = q.split(/\s+/).filter(Boolean);

    for (const m of directoryMembers) {
      const haystack = `${m.name} ${m.preferredName || ''} ${m.email || ''} ${m.accountId}`.toLowerCase();
      if (tokens.every((t) => haystack.includes(t))) {
        byId.set(m.accountId, m);
        if (byId.size >= 12) break;
      }
    }

    for (const live of liveSearchResults) {
      if (!byId.has(live.accountId)) {
        byId.set(live.accountId, live);
      }
    }

    return Array.from(byId.values()).slice(0, 12);
  }, [memberQuery, directoryMembers, liveSearchResults]);

  // Live Neon API fallback search (for brand-new accounts not yet in cached directory)
  const handleSearchMembers = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = memberQuery.trim();
    if (!q || isLoadingMembers) return;
    setIsSearchingMembers(true);
    setHasSearchedLive(false);
    try {
      const hits = await searchNeonAccounts(q);
      setLiveSearchResults(hits);
      setHasSearchedLive(true);
    } catch {
      setLiveSearchResults([]);
      setHasSearchedLive(true);
    } finally {
      setIsSearchingMembers(false);
    }
  };

  const handleSelectMember = async (hit: MemberSearchHit) => {
    setSelectedMember(hit);
    setLiveSearchResults([]);
    setHasSearchedLive(false);
    setMemberQuery('');
    setMemberContext(null);
    setCreateError(null);

    if (payerIsMember) {
      setPayerName(hit.name);
      setPayerEmail(hit.email || '');
    }

    setIsLoadingContext(true);
    const ctxRes = await fetchInvoiceMemberContext(hit.accountId);
    setIsLoadingContext(false);
    if (ctxRes.success && ctxRes.member) {
      const ctx = ctxRes.member;
      setMemberContext(ctx);
      if (ctx.recommendedStartDate) {
        setCoverageStartDate(ctx.recommendedStartDate);
      }
      // If member already has an active tier matching one in our catalog, auto-select it
      if (ctx.activeLevelId) {
        const matchTier = tiers.find((t) => t.levelId === ctx.activeLevelId);
        if (matchTier) {
          setSelectedTierKey(matchTier.key);
          setMonthlyRateDollars((matchTier.defaultMonthlyPriceCents / 100).toFixed(2));
        }
      }
      if (payerIsMember) {
        setPayerName(ctx.fullName);
        setPayerEmail(ctx.email || hit.email || '');
      }
    }
  };

  const handleTierChange = (newKey: string) => {
    setSelectedTierKey(newKey);
    const tier = tiers.find((t) => t.key === newKey);
    if (tier) {
      setMonthlyRateDollars((tier.defaultMonthlyPriceCents / 100).toFixed(2));
    }
  };

  const handlePayerModeChange = (isMemberPaying: boolean) => {
    setPayerIsMember(isMemberPaying);
    if (isMemberPaying && selectedMember) {
      setPayerName(memberContext?.fullName || selectedMember.name);
      setPayerEmail(memberContext?.email || selectedMember.email || '');
    } else if (!isMemberPaying) {
      if (
        selectedMember &&
        (payerName === selectedMember.name || payerName === memberContext?.fullName)
      ) {
        setPayerName('');
        setPayerEmail('');
      }
    }
  };

  const openShareModal = (inv: StaffInvoiceRecord) => {
    setShareInvoice(inv);
    setShareMessageDraft(buildInvoiceShareMessage(inv));
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!selectedMember) {
      setCreateError('Please search and select the member whose membership is being paid for.');
      return;
    }
    if (!selectedTier) {
      setCreateError('Please select a membership tier.');
      return;
    }
    const cleanPayerName = (payerIsMember ? memberContext?.fullName || selectedMember.name : payerName).trim();
    if (!cleanPayerName) {
      setCreateError('Please enter who is paying this invoice (e.g., parent, grandparent, or member name).');
      return;
    }
    if (totals.totalCents <= 0) {
      setCreateError('Total amount due must be greater than $0.00.');
      return;
    }

    const enrollType = memberContext?.recommendedEnrollType || 'JOIN';
    const membershipTermId =
      enrollType === 'RENEW' ? selectedTier.renewTermId : selectedTier.joinTermId;

    setIsCreating(true);
    const res = await createStaffInvoice({
      memberAccountId: selectedMember.accountId,
      memberName: memberContext?.fullName || selectedMember.name,
      memberEmail: memberContext?.email || selectedMember.email || '',
      payerIsMember,
      payerName: cleanPayerName,
      payerEmail: (payerIsMember ? memberContext?.email || selectedMember.email || '' : payerEmail).trim(),
      payerPhone: payerPhone.trim(),
      membershipLevelId: selectedTier.levelId,
      membershipLevelName: selectedTier.displayName,
      membershipTermId,
      enrollType,
      months: totals.months,
      unitPriceCents: totals.unitPriceCents,
      discountCents: totals.discountCents,
      coverageStartDate,
      dueDate: dueDate || undefined,
      payerMemo: payerMemo.trim() || undefined,
      staffNotes: staffNotes.trim() || undefined,
      createdByName: staffMember?.name || 'Staff',
      createdByAccountId: staffMember?.accountId || '',
    });
    setIsCreating(false);

    if (!res.success || !res.invoice) {
      setCreateError(res.error || 'Could not create invoice.');
      return;
    }

    const created = res.invoice;
    updateInvoicesSlice((prev) => ({
      ...prev,
      invoices: [created, ...prev.invoices.filter((i) => i.id !== created.id)],
      summary: prev.summary
        ? {
            ...prev.summary,
            totalCount: prev.summary.totalCount + 1,
            unpaidCount: prev.summary.unpaidCount + 1,
            unpaidTotalCents: prev.summary.unpaidTotalCents + created.totalCents,
          }
        : prev.summary,
    }));

    // Immediately show the Share Link & Pre-Written Message modal
    openShareModal(created);

    // Reset form fields for next invoice
    setSelectedMember(null);
    setMemberContext(null);
    setPayerName('');
    setPayerEmail('');
    setPayerPhone('');
    setDiscountDollars('0.00');
    setDueDate('');
    setPayerMemo('');
    setStaffNotes('');
  };

  const handleVoidInvoice = async (inv: StaffInvoiceRecord) => {
    const confirmed = window.confirm(
      `Void invoice #${inv.invoiceNumber} for ${inv.memberName} (${formatCents(inv.totalCents)})? The payment link will stop accepting payments.`
    );
    if (!confirmed) return;

    setVoidingId(inv.id);
    const res = await voidStaffInvoice(inv.id, `Voided by ${staffMember?.name || 'Staff'}`);
    setVoidingId(null);
    if (res.success && res.invoice) {
      updateInvoicesSlice((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) => (i.id === inv.id ? res.invoice! : i)),
        summary: null,
      }));
      refreshModule('invoices', true);
    } else {
      window.alert(res.error || 'Failed to void invoice.');
    }
  };

  const openActivateModal = (inv: StaffInvoiceRecord) => {
    setActivateTarget(inv);
    setActivateTender(2);
    setActivateRef('');
    setActivatePayerName(inv.payerName);
    setActivateError(null);
  };

  const handleConfirmActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activateTarget) return;
    setIsActivating(true);
    setActivateError(null);
    const res = await activateStaffInvoice(activateTarget.id, {
      tenderType: activateTender,
      referenceNumber: activateRef.trim() || undefined,
      paidByName: activatePayerName.trim() || activateTarget.payerName,
      staffName: staffMember?.name || 'Staff',
    });
    setIsActivating(false);
    if (!res.success || !res.invoice) {
      setActivateError(res.error || 'Failed to activate membership in Neon CRM.');
      return;
    }
    updateInvoicesSlice((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === activateTarget.id ? res.invoice! : i)),
      summary: null,
    }));
    setActivateTarget(null);
    refreshModule('invoices', true);
  };

  const filteredInvoices = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.memberName.toLowerCase().includes(q) ||
        inv.payerName.toLowerCase().includes(q) ||
        inv.membershipLevelName.toLowerCase().includes(q) ||
        inv.memberAccountId.includes(q)
      );
    });
  }, [invoices, statusFilter, ledgerSearch]);

  const computedSummary = useMemo(() => {
    if (summary) return summary;
    let unpaidCount = 0;
    let unpaidTotalCents = 0;
    let paidCount = 0;
    let paidTotalCents = 0;
    let voidCount = 0;
    for (const inv of invoices) {
      if (inv.status === 'paid') {
        paidCount++;
        paidTotalCents += inv.totalCents;
      } else if (inv.status === 'void') {
        voidCount++;
      } else {
        unpaidCount++;
        unpaidTotalCents += inv.totalCents;
      }
    }
    return { totalCount: invoices.length, unpaidCount, unpaidTotalCents, paidCount, paidTotalCents, voidCount };
  }, [summary, invoices]);

  return (
    <div className="space-y-6">
      {/* KPI Header Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Unpaid Invoices
            </p>
            <p className="font-fredoka text-2xl font-bold text-stone-900 mt-0.5">
              {formatCents(computedSummary.unpaidTotalCents)}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {computedSummary.unpaidCount} awaiting payment
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Paid &amp; Activated
            </p>
            <p className="font-fredoka text-2xl font-bold text-stone-900 mt-0.5">
              {formatCents(computedSummary.paidTotalCents)}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {computedSummary.paidCount} completed invoice{computedSummary.paidCount === 1 ? '' : 's'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Payment Processor
            </p>
            <p className="font-fredoka text-lg font-bold text-stone-900 mt-1 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#344ea2]" />
              <span>
                {paymentConfig?.checkoutMode === 'hosted_fallback'
                  ? 'Neon Hosted Form'
                  : 'Neon Pay (Direct)'}
              </span>
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {paymentConfig?.merchantId
                ? `Merchant #${paymentConfig.merchantId} · QBO Sync Ready`
                : 'Connected via Neon CRM'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadAll(true)}
            disabled={isRefreshing}
            className="p-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh Invoices & Membership Tiers"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Create Multi-Month Membership Invoice Card */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBuilder((v) => !v)}
          className="w-full px-5 sm:px-6 py-4 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white border-b border-stone-200 flex items-center justify-between gap-3 cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-fredoka text-lg sm:text-xl font-bold text-stone-900">
                Create Membership Invoice &amp; Payment Link
              </h2>
              <p className="text-xs text-stone-600">
                Bill a parent, grandparent, sponsor, or member for multiple months — activates strictly on the member&apos;s Neon account.
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 shrink-0">
            {showBuilder ? 'Hide Builder' : '+ New Invoice'}
          </span>
        </button>

        {showBuilder && (
          <form onSubmit={handleCreateInvoice} className="p-5 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Form Inputs */}
              <div className="lg:col-span-7 space-y-5">
                {/* 1. Beneficiary Member Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      <span>1. Member Receiving Membership (Beneficiary)</span>
                    </label>
                    {isLoadingMembers ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Loading Neon member directory...</span>
                      </span>
                    ) : directoryMembers.length > 0 ? (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {directoryMembers.length.toLocaleString()} Neon contacts ready
                      </span>
                    ) : null}
                  </div>

                  {selectedMember ? (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">
                            {memberContext?.fullName || selectedMember.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[11px] font-mono text-stone-600">
                            Neon #{selectedMember.accountId}
                          </span>
                          {isLoadingContext ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                              <Loader2 className="w-3 h-3 animate-spin" /> Checking status...
                            </span>
                          ) : memberContext ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                memberContext.currentStatus.toLowerCase() === 'active'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-stone-100 text-stone-600 border-stone-200'
                              }`}
                            >
                              {memberContext.activeTermEnd
                                ? `Active (${memberContext.activeLevelName || 'Member'}) through ${formatInvoiceDate(
                                    memberContext.activeTermEnd
                                  )}`
                                : `Status: ${memberContext.currentStatus}`}
                            </span>
                          ) : null}
                        </div>
                        {(memberContext?.email || selectedMember.email) && (
                          <p className="text-xs text-stone-600">
                            {memberContext?.email || selectedMember.email}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMember(null);
                          setMemberContext(null);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-xs font-bold text-stone-600 flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Change
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          {isLoadingMembers ? (
                            <Loader2 className="w-4 h-4 text-stone-400 animate-spin absolute left-3.5 top-1/2 -translate-y-1/2" />
                          ) : (
                            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          )}
                          <input
                            type="text"
                            disabled={isLoadingMembers}
                            value={memberQuery}
                            onChange={(e) => {
                              setMemberQuery(e.target.value);
                              setLiveSearchResults([]);
                              setHasSearchedLive(false);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSearchMembers();
                              }
                            }}
                            placeholder={
                              isLoadingMembers
                                ? 'Loading Neon members — please wait...'
                                : 'Type member name, email, or Account ID (e.g. Steve)...'
                            }
                            className={`w-full pl-10 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-colors ${
                              isLoadingMembers
                                ? 'bg-stone-100 border-stone-200 text-stone-400 placeholder:text-stone-400 cursor-not-allowed'
                                : 'bg-white border-stone-300 text-stone-900 focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500'
                            }`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSearchMembers()}
                          disabled={isLoadingMembers || isSearchingMembers || !memberQuery.trim()}
                          className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-colors cursor-pointer disabled:bg-stone-200 disabled:text-stone-400 disabled:cursor-not-allowed shrink-0"
                        >
                          {isLoadingMembers
                            ? 'Loading...'
                            : isSearchingMembers
                            ? 'Searching...'
                            : 'Search Live'}
                        </button>
                      </div>

                      {!isLoadingMembers && memberQuery.trim().length > 0 && (
                        displayedMemberResults.length > 0 ? (
                          <div className="rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100 max-h-60 overflow-y-auto shadow-sm">
                            {displayedMemberResults.map((hit) => (
                              <button
                                key={hit.accountId}
                                type="button"
                                onClick={() => handleSelectMember(hit)}
                                className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-stone-900 truncate">
                                    {hit.name}
                                  </p>
                                  {hit.email && (
                                    <p className="text-xs text-stone-500 truncate">{hit.email}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {hit.membershipStatus && (
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                        hit.membershipStatus.toLowerCase() === 'active'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-stone-100 text-stone-500 border-stone-200'
                                      }`}
                                    >
                                      {hit.membershipStatus}
                                    </span>
                                  )}
                                  <span className="text-[11px] font-mono text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md">
                                    #{hit.accountId}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-600 flex items-center justify-between gap-2">
                            <span>
                              {isSearchingMembers
                                ? 'Searching Neon CRM directly...'
                                : hasSearchedLive
                                ? `No Neon member found matching "${memberQuery.trim()}".`
                                : `No cached match for "${memberQuery.trim()}" — click Search Live to query Neon directly.`}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Membership Tier, Months & Coverage Dates */}
                <div className="space-y-3 pt-2 border-t border-stone-100">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#344ea2]" />
                    <span>2. Membership Tier &amp; Multi-Month Duration</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Membership Tier (from Neon CRM)
                      </label>
                      <select
                        value={selectedTier?.key || ''}
                        onChange={(e) => handleTierChange(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                      >
                        {tiers.length === 0 ? (
                          <option value="">Loading tiers...</option>
                        ) : (
                          tiers.map((tier) => (
                            <option key={tier.key} value={tier.key}>
                              {tier.displayName} ({formatCents(tier.defaultMonthlyPriceCents)}/mo)
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Number of Months
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={36}
                          value={months}
                          onChange={(e) =>
                            setMonths(Math.max(1, Math.min(36, parseInt(e.target.value, 10) || 1)))
                          }
                          className="w-20 px-3 py-2 rounded-xl border border-stone-300 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                        />
                        <div className="flex flex-wrap gap-1">
                          {MONTH_PRESETS.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMonths(m)}
                              className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                months === m
                                  ? 'bg-[#344ea2] text-white shadow-xs'
                                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                              }`}
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Coverage Start Date
                      </label>
                      <input
                        type="date"
                        value={coverageStartDate}
                        onChange={(e) => setCoverageStartDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Monthly Rate ($)
                      </label>
                      <div className="relative">
                        <DollarSign className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={monthlyRateDollars}
                          onChange={(e) => setMonthlyRateDollars(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Flat Discount ($)
                      </label>
                      <div className="relative">
                        <DollarSign className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={discountDollars}
                          onChange={(e) => setDiscountDollars(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  {coverageStartDate && coverageEndDate && (
                    <div className="px-3.5 py-2 rounded-xl bg-indigo-50/70 border border-indigo-200/70 text-xs text-indigo-900 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        Active Membership Window:{' '}
                        <strong>
                          {formatInvoiceDate(coverageStartDate)} – {formatInvoiceDate(coverageEndDate)}
                        </strong>{' '}
                        ({totals.months} month{totals.months === 1 ? '' : 's'}, non-auto-renewing)
                      </span>
                    </div>
                  )}
                </div>

                {/* 3. Payer Details */}
                <div className="space-y-3 pt-2 border-t border-stone-100">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#f16622]" />
                    <span>3. Who Is Paying This Invoice?</span>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handlePayerModeChange(false)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        !payerIsMember
                          ? 'bg-orange-50 border-orange-300 text-orange-900 shadow-2xs'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>Someone Else (Parent / Grandma / Sponsor)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePayerModeChange(true)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        payerIsMember
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-2xs'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <User className="w-4 h-4" />
                      <span>Member Paying Directly</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Payer Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={payerName}
                        onChange={(e) => setPayerName(e.target.value)}
                        placeholder={payerIsMember ? 'Member full name' : "e.g. Margaret Smith (Steve's Grandma)"}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Payer Email (optional — pre-fills receipt)
                      </label>
                      <input
                        type="email"
                        value={payerEmail}
                        onChange={(e) => setPayerEmail(e.target.value)}
                        placeholder="payer@email.com"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Due Date (optional)
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Payer Phone (optional, internal only)
                      </label>
                      <input
                        type="tel"
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        placeholder="(818) 555-0123"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">
                      Note Shown on Invoice (optional)
                    </label>
                    <input
                      type="text"
                      value={payerMemo}
                      onChange={(e) => setPayerMemo(e.target.value)}
                      placeholder="e.g. Thank you for covering Steve's Spring membership!"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Live Invoice Summary Preview */}
              <div className="lg:col-span-5 flex flex-col justify-between bg-stone-50 rounded-2xl border border-stone-200 p-5 space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-widest text-stone-500">
                        Live Invoice Preview
                      </p>
                      <h3 className="font-fredoka text-lg font-bold text-stone-900">
                        Social Medium Makerspace
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">
                      DRAFT
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-white border border-stone-200/80">
                      <p className="text-[10px] font-bold uppercase text-stone-400">Billed To (Payer)</p>
                      <p className="font-bold text-stone-900 mt-0.5 truncate">
                        {payerName.trim() || '—'}
                      </p>
                      {payerEmail && (
                        <p className="text-[11px] text-stone-500 truncate">{payerEmail}</p>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                      <p className="text-[10px] font-bold uppercase text-emerald-700">
                        Active Member Account
                      </p>
                      <p className="font-bold text-emerald-950 mt-0.5 truncate">
                        {memberContext?.fullName || selectedMember?.name || 'Select member...'}
                      </p>
                      {selectedMember && (
                        <p className="text-[11px] font-mono text-emerald-700">
                          Neon #{selectedMember.accountId}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-stone-900">
                          {selectedTier?.displayName || 'Membership'}
                        </p>
                        <p className="text-xs text-stone-500">
                          {totals.months} month{totals.months === 1 ? '' : 's'} ×{' '}
                          {formatCents(totals.unitPriceCents)}/mo
                        </p>
                        {coverageStartDate && coverageEndDate && (
                          <p className="text-[11px] text-indigo-700 font-medium mt-0.5">
                            {formatInvoiceDate(coverageStartDate)} – {formatInvoiceDate(coverageEndDate)}
                          </p>
                        )}
                      </div>
                      <p className="font-bold text-stone-900 shrink-0">
                        {formatCents(totals.subtotalCents)}
                      </p>
                    </div>

                    {totals.discountCents > 0 && (
                      <div className="flex items-center justify-between text-xs text-emerald-700 pt-1.5 border-t border-stone-100">
                        <span>Discount / Adjustment</span>
                        <span className="font-bold">-{formatCents(totals.discountCents)}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2.5 border-t border-stone-200">
                      <span className="font-bold text-stone-900">Total Due</span>
                      <span className="font-fredoka text-2xl font-bold text-emerald-700">
                        {formatCents(totals.totalCents)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/80 text-xs text-sky-900 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      When paid,{' '}
                      <strong>
                        {memberContext?.fullName || selectedMember?.name || 'the selected member'}
                      </strong>{' '}
                      becomes an <strong>Active Member</strong> in Neon CRM for all{' '}
                      <strong>
                        {totals.months} month{totals.months === 1 ? '' : 's'}
                      </strong>{' '}
                      — never the payer.
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {createError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{createError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isCreating}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isCreating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Invoice &amp; Payment Link...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Create Invoice ({formatCents(totals.totalCents)})</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Invoices Ledger */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-fredoka text-lg font-bold text-stone-900">
              Membership Invoices ({filteredInvoices.length})
            </h3>
            <p className="text-xs text-stone-500">
              All generated invoices are permanently stored on the beneficiary member&apos;s Neon CRM profile.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl border border-stone-200">
              {(['all', 'unpaid', 'paid', 'void'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-stone-900 shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Filter invoices..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 w-44"
              />
            </div>
          </div>
        </div>

        {loadError && (
          <div className="m-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {isLoadingData ? (
          <div className="py-12 text-center text-stone-500 text-sm flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading invoices from Neon CRM...</span>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <Receipt className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="font-bold text-stone-700 text-sm">No invoices found</p>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Create your first multi-month membership invoice above to generate a shareable payment link.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredInvoices.map((inv) => {
              const badge = statusBadgeConfig(inv.status);
              const payUrl = buildInvoicePaymentUrl(inv.id, inv.publicToken);
              const isLinkCopied = copiedKey === `link-${inv.id}`;

              return (
                <div
                  key={inv.id}
                  className="p-4 sm:px-5 hover:bg-stone-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-extrabold text-stone-900">
                        #{inv.invoiceNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${badge.classes}`}
                      >
                        {badge.icon}
                        <span>{badge.label}</span>
                      </span>
                      <span className="text-sm font-extrabold text-stone-900">
                        {formatCents(inv.totalCents)}
                      </span>
                      <span className="text-xs text-stone-500">
                        · {inv.months} mo{inv.months === 1 ? '' : 's'} {inv.membershipLevelName}
                      </span>
                    </div>

                    <div className="text-xs text-stone-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        Member: <strong className="text-stone-900">{inv.memberName}</strong>{' '}
                        <span className="font-mono text-[11px] text-stone-400">
                          (#{inv.memberAccountId})
                        </span>
                      </span>
                      <span>
                        Payer: <strong className="text-stone-800">{inv.payerName}</strong>
                      </span>
                      {inv.coverageStartDate && inv.coverageEndDate && (
                        <span className="text-indigo-700 font-medium">
                          {formatInvoiceDate(inv.coverageStartDate)} –{' '}
                          {formatInvoiceDate(inv.coverageEndDate)}
                        </span>
                      )}
                    </div>

                    {inv.status === 'paid' && (
                      <div className="text-[11px] text-emerald-700 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>
                          Paid {inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : ''} via{' '}
                          <strong>{inv.paymentMethod || 'Neon Pay'}</strong>
                        </span>
                        {inv.neonMembershipId && (
                          <span className="font-mono">Neon Membership #{inv.neonMembershipId}</span>
                        )}
                        {inv.paymentTransactionNumber && (
                          <span className="font-mono">Ref: {inv.paymentTransactionNumber}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPrintInvoiceTarget(inv)}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#344ea2] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                      title={inv.status === 'paid' ? 'Preview & print/save PDF receipt' : 'Preview & print/save PDF invoice'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{inv.status === 'paid' ? 'Print Receipt' : 'Print / PDF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openShareModal(inv)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Share Message</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(`link-${inv.id}`, payUrl)}
                      className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {isLinkCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    <a
                      href={payUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1 transition-colors"
                      title="Open public invoice page"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </a>

                    {inv.status === 'unpaid' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openActivateModal(inv)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          title="Mark paid manually & activate membership in Neon CRM"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Paid</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleVoidInvoice(inv)}
                          disabled={voidingId === inv.id}
                          className="p-1.5 rounded-xl bg-white hover:bg-rose-50 border border-stone-200 hover:border-rose-200 text-stone-400 hover:text-rose-600 cursor-pointer transition-colors disabled:opacity-40"
                          title="Void invoice"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Share Payment Link & Pre-Written Message Modal */}
      {shareInvoice && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-50 border-b border-emerald-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-fredoka text-lg font-bold text-stone-900">
                    Invoice #{shareInvoice.invoiceNumber} Ready
                  </h3>
                  <p className="text-xs text-emerald-800">
                    {formatCents(shareInvoice.totalCents)} · {shareInvoice.memberName} (Billed to{' '}
                    {shareInvoice.payerName})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareInvoice(null)}
                className="p-1.5 rounded-xl hover:bg-emerald-100 text-stone-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Direct Link Box */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Direct Payment Link
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={buildInvoicePaymentUrl(shareInvoice.id, shareInvoice.publicToken)}
                    className="flex-1 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono text-stone-700"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        'modal-link',
                        buildInvoicePaymentUrl(shareInvoice.id, shareInvoice.publicToken)
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedKey === 'modal-link' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Pre-Written Message */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Ready-to-Send Message (Editable)
                </label>
                <textarea
                  rows={7}
                  value={shareMessageDraft}
                  onChange={(e) => setShareMessageDraft(e.target.value)}
                  className="w-full p-3 rounded-xl border border-stone-300 text-xs leading-relaxed text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = shareInvoice;
                      setShareInvoice(null);
                      setPrintInvoiceTarget(target);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-[#344ea2] hover:bg-[#293e85] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / Save PDF</span>
                  </button>

                  <a
                    href={buildInvoicePaymentUrl(shareInvoice.id, shareInvoice.publicToken)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Link</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyText('modal-msg', shareMessageDraft)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  {copiedKey === 'modal-msg' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Full Message Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Full Message</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable US Letter Invoice / PDF Preview Modal */}
      <PrintableInvoiceModal
        invoice={printInvoiceTarget}
        onClose={() => setPrintInvoiceTarget(null)}
      />

      {/* Mark Paid & Activate Membership Modal (Offline / Hosted Form Fallback) */}
      {activateTarget && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-indigo-50 border-b border-indigo-200/80 flex items-center justify-between">
              <div>
                <h3 className="font-fredoka text-lg font-bold text-stone-900">
                  Mark Paid &amp; Activate Membership
                </h3>
                <p className="text-xs text-indigo-800">
                  Invoice #{activateTarget.invoiceNumber} · {formatCents(activateTarget.totalCents)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivateTarget(null)}
                className="p-1.5 rounded-xl hover:bg-indigo-100 text-stone-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmActivate} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                This will create an active{' '}
                <strong>
                  {activateTarget.months}-month {activateTarget.membershipLevelName}
                </strong>{' '}
                ({formatInvoiceDate(activateTarget.coverageStartDate)} –{' '}
                {formatInvoiceDate(activateTarget.coverageEndDate)}) directly on{' '}
                <strong>
                  {activateTarget.memberName} (#{activateTarget.memberAccountId})
                </strong>{' '}
                in Neon CRM.
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  How Was This Paid?
                </label>
                <select
                  value={activateTender}
                  onChange={(e) => setActivateTender(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-medium"
                >
                  <option value={2}>Credit Card (Neon Hosted Form / Offline Terminal)</option>
                  <option value={1}>Cash</option>
                  <option value={3}>Check</option>
                  <option value={8}>Bank Transfer / Zelle / EFT</option>
                  <option value={10}>Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Paid By (Payer Name)
                </label>
                <input
                  type="text"
                  value={activatePayerName}
                  onChange={(e) => setActivatePayerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Reference / Check / Confirmation # (optional)
                </label>
                <input
                  type="text"
                  value={activateRef}
                  onChange={(e) => setActivateRef(e.target.value)}
                  placeholder="e.g. Check #1042 or Neon Payment ID"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              {activateError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{activateError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActivateTarget(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActivating}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isActivating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Activating in Neon...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm &amp; Activate Member</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
