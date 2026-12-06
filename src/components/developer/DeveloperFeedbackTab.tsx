'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Bug,
  Lightbulb,
  RefreshCw,
  Search,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquarePlus,
  Mail,
  User,
  Globe,
  Save,
  Tag,
} from 'lucide-react';
import { fetchAppFeedback, updateAppFeedbackStatus } from '@/lib/neon';
import { AppFeedbackItem, AppFeedbackStatus, AppFeedbackType } from '@/lib/types';
import { openFeedbackModal } from '@/components/FeedbackModal';

const STATUS_OPTIONS: Array<{
  value: AppFeedbackStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    value: 'open',
    label: 'Open',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  {
    value: 'in_progress',
    label: 'In Progress',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  {
    value: 'resolved',
    label: 'Resolved',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  {
    value: 'wont_fix',
    label: "Won't Fix",
    badgeClass: 'bg-stone-100 text-stone-600 border-stone-200',
  },
];

function formatFeedbackDate(iso?: string): string {
  if (!iso) return 'Unknown date';
  try {
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return iso;
    return dt.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

interface DeveloperFeedbackTabProps {
  onOpenCountChange?: (count: number) => void;
}

export function DeveloperFeedbackTab({ onOpenCountChange }: DeveloperFeedbackTabProps) {
  const [items, setItems] = useState<AppFeedbackItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [typeFilter, setTypeFilter] = useState<'all' | AppFeedbackType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | AppFeedbackStatus>('active');
  const [searchQuery, setSearchQuery] = useState('');

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  const loadFeedback = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError('');

      const res = await fetchAppFeedback(forceRefresh);
      if (!res.success) {
        setError(res.error || 'Failed to load bug reports & ideas.');
      } else {
        setItems(res.items);
        setNoteDrafts((prev) => {
          const next = { ...prev };
          for (const item of res.items) {
            if (next[item.id] === undefined) {
              next[item.id] = item.devNotes || '';
            }
          }
          return next;
        });
        onOpenCountChange?.(res.openCount);
      }

      setIsLoading(false);
      setIsRefreshing(false);
    },
    [onOpenCountChange]
  );

  useEffect(() => {
    loadFeedback(false);
  }, [loadFeedback]);

  const counts = useMemo(() => {
    let openBugs = 0;
    let openIdeas = 0;
    let inProgress = 0;
    let resolved = 0;

    for (const item of items) {
      if (item.status === 'open') {
        if (item.type === 'bug') openBugs++;
        else openIdeas++;
      } else if (item.status === 'in_progress') {
        inProgress++;
      } else if (item.status === 'resolved') {
        resolved++;
      }
    }

    return {
      total: items.length,
      openBugs,
      openIdeas,
      inProgress,
      resolved,
      activeTotal: openBugs + openIdeas + inProgress,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter === 'active') {
        if (item.status !== 'open' && item.status !== 'in_progress') return false;
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.title,
        item.description,
        item.submitterName,
        item.submitterEmail,
        item.submitterAccountId,
        item.pageUrl,
        item.devNotes,
        item.appVersion,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, typeFilter, statusFilter, searchQuery]);

  const handleStatusChange = async (item: AppFeedbackItem, nextStatus: AppFeedbackStatus) => {
    setSavingId(item.id);
    setError('');

    const res = await updateAppFeedbackStatus(item.id, { status: nextStatus });
    setSavingId(null);

    if (!res.success || !res.item) {
      setError(res.error || 'Could not update status.');
      return;
    }

    setItems((prev) => {
      const updated = prev.map((it) => (it.id === item.id ? res.item! : it));
      const newOpenCount = updated.filter(
        (i) => i.status === 'open' || i.status === 'in_progress'
      ).length;
      onOpenCountChange?.(newOpenCount);
      return updated;
    });
    setSavedNoticeId(item.id);
    setTimeout(() => setSavedNoticeId((cur) => (cur === item.id ? null : cur)), 2000);
  };

  const handleSaveNotes = async (item: AppFeedbackItem) => {
    setSavingId(item.id);
    setError('');
    const draft = (noteDrafts[item.id] ?? '').trim();

    const res = await updateAppFeedbackStatus(item.id, { devNotes: draft });
    setSavingId(null);

    if (!res.success || !res.item) {
      setError(res.error || 'Could not save developer notes.');
      return;
    }

    setItems((prev) => prev.map((it) => (it.id === item.id ? res.item! : it)));
    setSavedNoticeId(item.id);
    setTimeout(() => setSavedNoticeId((cur) => (cur === item.id ? null : cur)), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-xl bg-rose-100 text-rose-600">
              <Bug className="w-4 h-4" />
            </span>
            <h2 className="font-fredoka text-xl font-bold text-stone-900">
              User Bug Reports & Feature Ideas
            </h2>
          </div>
          <p className="text-xs text-stone-500">
            Submitted via the <strong>Feedback</strong> button across the app and stored permanently
            in Neon One CRM.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openFeedbackModal('bug')}
            className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-rose-500" />
            <span>Submit Test</span>
          </button>
          <button
            type="button"
            onClick={() => loadFeedback(true)}
            disabled={isRefreshing || isLoading}
            className="px-3.5 py-2 rounded-xl bg-[#344ea2] hover:bg-[#2a3f85] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/70">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
            Open Bugs
          </div>
          <div className="font-fredoka text-2xl font-bold text-rose-900 mt-0.5">
            {counts.openBugs}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Open Ideas
          </div>
          <div className="font-fredoka text-2xl font-bold text-amber-950 mt-0.5">
            {counts.openIdeas}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/70">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            In Progress
          </div>
          <div className="font-fredoka text-2xl font-bold text-indigo-950 mt-0.5">
            {counts.inProgress}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Resolved
          </div>
          <div className="font-fredoka text-2xl font-bold text-emerald-950 mt-0.5">
            {counts.resolved}
          </div>
        </div>
      </div>

      {/* Filters & Search Card */}
      <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-3">
        {/* Full-width Search */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, description, member name, email, page URL, or dev notes..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/60 focus:bg-white focus:border-[#3bc0cd] focus:ring-2 focus:ring-[#3bc0cd]/20 outline-none text-sm text-stone-800"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Type Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold uppercase text-stone-400 mr-1">Type:</span>
            {[
              { id: 'all', label: 'All' },
              { id: 'bug', label: '🐛 Bugs' },
              { id: 'idea', label: '💡 Ideas' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id as 'all' | AppFeedbackType)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  typeFilter === opt.id
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold uppercase text-stone-400 mr-1">Status:</span>
            {[
              { id: 'active', label: `Active (${counts.activeTotal})` },
              { id: 'all', label: `All (${counts.total})` },
              { id: 'open', label: 'Open' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'resolved', label: 'Resolved' },
              { id: 'wont_fix', label: "Won't Fix" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[#344ea2] text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="p-12 rounded-3xl bg-white border border-stone-200 text-center text-stone-500 flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#3bc0cd]" />
          <p className="text-sm font-medium">Loading bug reports & ideas from Neon One...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white border border-stone-200 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="font-fredoka text-lg font-bold text-stone-800">
            No matching reports found
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            {items.length === 0
              ? 'Nobody has submitted a bug report or feature idea yet. Click "Feedback" in the top bar anytime to send one!'
              : 'Try switching the status filter to "All" or clearing your search.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const isSaving = savingId === item.id;
            const justSaved = savedNoticeId === item.id;
            const statusMeta =
              STATUS_OPTIONS.find((s) => s.value === item.status) || STATUS_OPTIONS[0];
            const draftNote = noteDrafts[item.id] ?? item.devNotes ?? '';
            const hasNoteChanged = draftNote.trim() !== (item.devNotes || '').trim();

            return (
              <div
                key={item.id}
                className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4"
              >
                {/* Top Bar */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          item.type === 'idea'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {item.type === 'idea' ? (
                          <Lightbulb className="w-3 h-3" />
                        ) : (
                          <Bug className="w-3 h-3" />
                        )}
                        {item.type === 'idea' ? 'Feature Idea' : 'Bug Report'}
                      </span>

                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>

                      <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 font-mono">
                        <Clock className="w-3 h-3" />
                        {formatFeedbackDate(item.createdAt)}
                      </span>
                    </div>

                    <h3 className="font-fredoka text-lg font-bold text-stone-900 break-words">
                      {item.title}
                    </h3>
                  </div>

                  {/* Status Control */}
                  <div className="flex items-center gap-2 shrink-0">
                    {justSaved && (
                      <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Saved
                      </span>
                    )}
                    <select
                      value={item.status}
                      disabled={isSaving}
                      onChange={(e) =>
                        handleStatusChange(item, e.target.value as AppFeedbackStatus)
                      }
                      aria-label="Update feedback status"
                      className="px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-white text-xs font-bold text-stone-800 outline-none focus:border-[#3bc0cd] cursor-pointer disabled:opacity-60"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Description */}
                <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/70 text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                  {item.description}
                </div>

                {/* Context Metadata Pills */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1.5 font-medium text-stone-700">
                    <User className="w-3.5 h-3.5 text-stone-400" />
                    {item.submitterName || 'Guest'}
                    {item.submitterAccountId ? ` (#${item.submitterAccountId})` : ''}
                  </span>

                  {item.submitterEmail && (
                    <a
                      href={`mailto:${item.submitterEmail}`}
                      className="inline-flex items-center gap-1.5 text-[#344ea2] hover:underline font-medium"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {item.submitterEmail}
                    </a>
                  )}

                  {item.pageUrl && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-stone-500">
                      <Globe className="w-3.5 h-3.5 text-stone-400" />
                      {item.pageUrl}
                    </span>
                  )}

                  {item.appVersion && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-stone-400">
                      <Tag className="w-3 h-3" />v{item.appVersion}
                    </span>
                  )}

                  <span className="font-mono text-[10px] text-stone-400">ID: {item.id}</span>
                </div>

                {/* Developer Notes */}
                <div className="pt-2 border-t border-stone-100 flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1">
                      Developer Notes (internal)
                    </label>
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Add triage notes, fix commit, or follow-up reminder..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50/60 focus:bg-white focus:border-[#3bc0cd] outline-none text-xs text-stone-800"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isSaving || !hasNoteChanged}
                    onClick={() => handleSaveNotes(item)}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>Save Note</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
