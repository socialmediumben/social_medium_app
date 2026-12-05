'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Plus,
  Trash2,
  EyeOff,
  Sparkles,
  ArrowRightLeft,
  Users,
  Lock,
  ExternalLink,
} from 'lucide-react';
import {
  RetentionParticipant,
  SecretBubbleConnection,
} from '@/lib/types';
import {
  connectSecretBubble,
  disconnectSecretBubble,
  fetchRetentionReports,
} from '@/lib/neon';

const SECRET_LABEL_PRESETS: Array<{ label: string; inverse: string }> = [
  { label: 'Friend', inverse: 'Friend' },
  { label: 'Parent', inverse: 'Child' },
  { label: 'Child', inverse: 'Parent' },
  { label: 'Guardian', inverse: 'Child' },
  { label: 'Caregiver', inverse: 'Child' },
  { label: 'Spouse', inverse: 'Spouse' },
  { label: 'Partner', inverse: 'Partner' },
  { label: 'Sibling', inverse: 'Sibling' },
  { label: 'Family', inverse: 'Family' },
  { label: 'Roommate', inverse: 'Roommate' },
  { label: 'Coworker', inverse: 'Coworker' },
  { label: 'Project Partner', inverse: 'Project Partner' },
  { label: 'Mentor', inverse: 'Mentee' },
  { label: 'Mentee', inverse: 'Mentor' },
  { label: 'Connected', inverse: 'Connected' },
];

function getInverseLabel(label: string): string {
  const match = SECRET_LABEL_PRESETS.find(
    (p) => p.label.toLowerCase() === label.trim().toLowerCase()
  );
  return match ? match.inverse : label.trim() || 'Connected';
}

interface SecretBubbleModalProps {
  participant: RetentionParticipant;
  knownParticipants: RetentionParticipant[];
  staffDisplayName: string;
  onClose: () => void;
  onParticipantsUpdated: (updates: Array<{ accountId: string; participant?: RetentionParticipant | null; secretBubble?: SecretBubbleConnection[] }>) => void;
  onOpenContact?: (accountId: string) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export function SecretBubbleModal({
  participant,
  knownParticipants,
  staffDisplayName,
  onClose,
  onParticipantsUpdated,
  onOpenContact,
  onToast,
}: SecretBubbleModalProps) {
  const [directory, setDirectory] = useState<RetentionParticipant[]>(knownParticipants);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTarget, setSelectedTarget] = useState<RetentionParticipant | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string>('Friend');
  const [privateNote, setPrivateNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // If opened from Retention Reports (which only has actionable queues), fetch full cached directory once so staff can link ANY Neon contact
  useEffect(() => {
    setDirectory(knownParticipants);
    if (knownParticipants.length < 400) {
      let active = true;
      setIsLoadingDirectory(true);
      fetchRetentionReports(false, true)
        .then((res) => {
          if (active && res.success && Array.isArray(res.participants) && res.participants.length > 0) {
            setDirectory(res.participants);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setIsLoadingDirectory(false);
        });
      return () => {
        active = false;
      };
    }
  }, [knownParticipants]);

  const directoryById = useMemo(() => {
    const map = new Map<string, RetentionParticipant>();
    for (const p of directory) {
      map.set(p.accountId, p);
    }
    return map;
  }, [directory]);

  const currentBuddyList = participant.buddyBubble?.buddies || [];
  const currentCustomBubbles = participant.buddyBubble?.customBubbles || [];
  const currentSecretList = participant.secretBubble || [];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return directory
      .filter((p) => {
        if (p.accountId === participant.accountId) return false;
        const hay = `${p.name} ${p.firstName} ${p.lastName} ${p.preferredName} ${p.email} ${p.phone} ${p.accountId}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 12);
  }, [directory, searchQuery, participant.accountId]);

  const inversePreview = getInverseLabel(selectedLabel);

  const handleConnect = async () => {
    if (!selectedTarget) return;
    setIsSaving(true);
    try {
      const res = await connectSecretBubble({
        accountIdA: participant.accountId,
        accountIdB: selectedTarget.accountId,
        label: selectedLabel,
        reciprocalLabel: inversePreview,
        note: privateNote.trim() || undefined,
        staffName: staffDisplayName,
      });

      if (!res.success) {
        onToast('error', res.error || 'Could not save Secret Bubble connection.');
        return;
      }

      onParticipantsUpdated([
        {
          accountId: participant.accountId,
          participant: res.participantA,
          secretBubble: res.secretBubbleA,
        },
        {
          accountId: selectedTarget.accountId,
          participant: res.participantB,
          secretBubble: res.secretBubbleB,
        },
      ]);

      onToast(
        'success',
        `🕵️ Connected ${participant.name} ↔ ${selectedTarget.name} (${selectedLabel}) in Secret Bubble.`
      );
      setSelectedTarget(null);
      setSearchQuery('');
      setPrivateNote('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisconnect = async (conn: SecretBubbleConnection) => {
    setRemovingId(conn.accountId);
    try {
      const res = await disconnectSecretBubble(participant.accountId, conn.accountId);
      if (!res.success) {
        onToast('error', res.error || 'Could not remove Secret Bubble connection.');
        return;
      }
      onParticipantsUpdated([
        {
          accountId: participant.accountId,
          participant: res.participantA,
          secretBubble: res.secretBubbleA,
        },
        {
          accountId: conn.accountId,
          participant: res.participantB,
          secretBubble: res.secretBubbleB,
        },
      ]);
      onToast('success', `Removed Secret Bubble link with ${conn.name}.`);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[65] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 bg-stone-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-slate-700/80 text-sky-300 border border-slate-500/50 flex items-center justify-center shrink-0">
              <EyeOff className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-fredoka font-bold text-lg">
                  Secret Bubble &amp; Connections
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  Staff Only
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-0.5">
                {participant.name} (#{participant.accountId}) · Stored privately in Neon One &quot;Secret Bubble&quot; — invisible to members.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* 1. Member-Generated Buddy Bubble (Read-Only Reference) */}
          <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold uppercase tracking-wider text-[10px] text-sky-900 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                <span>🫧 Member Buddy Bubble ({currentBuddyList.length})</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-700 text-[10px] font-bold">
                User-Generated · Read-Only
              </span>
            </div>

            {currentBuddyList.length === 0 && currentCustomBubbles.length === 0 ? (
              <p className="text-stone-500 italic">
                This member has not paired with anyone in their Buddy Bubble yet.
              </p>
            ) : (
              <div className="space-y-2">
                {currentBuddyList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentBuddyList.map((b) => {
                      const match = directoryById.get(b.accountId);
                      return (
                        <button
                          key={b.accountId}
                          type="button"
                          onClick={() => {
                            if (onOpenContact) {
                              onClose();
                              onOpenContact(b.accountId);
                            }
                          }}
                          title={
                            match?.lastCheckInDateFormatted
                              ? `Last check-in: ${match.lastCheckInDateFormatted} · Click to view`
                              : 'Click to open contact'
                          }
                          className="px-2.5 py-1 rounded-full bg-white hover:bg-sky-100 border border-sky-300 text-sky-950 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <span>🫧 {b.name}</span>
                          {match?.lastCheckInDateFormatted && (
                            <span className="text-[10px] font-mono text-sky-700">
                              ({match.daysSinceLastCheckIn === 0 ? 'Today' : `${match.daysSinceLastCheckIn}d`})
                            </span>
                          )}
                          {onOpenContact && <ExternalLink className="w-2.5 h-2.5 text-sky-500" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentCustomBubbles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-sky-200/70">
                    <span className="text-[10px] font-bold text-sky-800 uppercase">Circles:</span>
                    {currentCustomBubbles.map((g) => (
                      <span
                        key={g.id}
                        className="px-2 py-0.5 rounded-lg bg-white border border-sky-200 text-sky-900 font-semibold"
                      >
                        {g.icon} {g.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Current Secret Bubble Connections (Staff-Only) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold uppercase tracking-wider text-[10px] text-stone-700 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-600" />
                <span>🕵️ Secret Bubble Connections ({currentSecretList.length})</span>
              </span>
              <span className="text-[11px] text-stone-400">
                Synced reciprocally to both Neon One accounts
              </span>
            </div>

            {currentSecretList.length === 0 ? (
              <p className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-stone-500 italic">
                No staff-only Secret Bubble connections yet. Link someone below!
              </p>
            ) : (
              <div className="space-y-2">
                {currentSecretList.map((conn) => {
                  const match = directoryById.get(conn.accountId);
                  return (
                    <div
                      key={conn.accountId}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (onOpenContact) {
                                onClose();
                                onOpenContact(conn.accountId);
                              }
                            }}
                            className="font-bold text-sm text-stone-900 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{conn.name}</span>
                            {onOpenContact && <ExternalLink className="w-3 h-3 text-stone-400" />}
                          </button>
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-white text-[10px] font-bold">
                            {conn.label}
                          </span>
                          {match?.lastCheckInDateFormatted && (
                            <span className="text-[11px] text-stone-500 font-mono">
                              Last visit: {match.lastCheckInDateFormatted}
                            </span>
                          )}
                        </div>
                        {conn.note && (
                          <p className="text-stone-600 whitespace-pre-wrap">{conn.note}</p>
                        )}
                        {conn.addedBy && (
                          <p className="text-[10px] text-stone-400">
                            Linked by {conn.addedBy}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={removingId === conn.accountId}
                        onClick={() => handleDisconnect(conn)}
                        title="Remove Secret Bubble connection from both accounts"
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-stone-500 hover:text-rose-700 border border-stone-200 hover:border-rose-200 font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{removingId === conn.accountId ? 'Removing...' : 'Unlink'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Add New Secret Bubble Connection */}
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-fredoka font-bold text-sm text-stone-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-600" />
                <span>Connect Another Person in Secret Bubble</span>
              </h4>
              {isLoadingDirectory && (
                <span className="text-[10px] text-stone-400 font-mono">Loading all contacts...</span>
              )}
            </div>

            {/* Person Search / Selected Pill */}
            {selectedTarget ? (
              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-indigo-950 text-sm">{selectedTarget.name}</p>
                  <p className="text-[11px] text-indigo-700">
                    ID #{selectedTarget.accountId}
                    {selectedTarget.phone ? ` · ${selectedTarget.phone}` : ''}
                    {selectedTarget.email ? ` · ${selectedTarget.email}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTarget(null)}
                  className="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold text-[11px] hover:bg-indigo-100 cursor-pointer"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any Neon One contact by name, email, phone, or ID..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                {searchQuery.trim() && (
                  <div className="max-h-44 overflow-y-auto rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
                    {searchResults.length === 0 ? (
                      <p className="p-3 text-stone-400 italic text-center">
                        No matching contacts found.
                      </p>
                    ) : (
                      searchResults.map((cand) => {
                        const alreadySecret = currentSecretList.some(
                          (c) => c.accountId === cand.accountId
                        );
                        return (
                          <button
                            key={cand.accountId}
                            type="button"
                            onClick={() => setSelectedTarget(cand)}
                            className="w-full px-3 py-2 text-left hover:bg-indigo-50/70 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-stone-800 truncate">{cand.name}</p>
                              <p className="text-[11px] text-stone-500 truncate">
                                #{cand.accountId}
                                {cand.phone ? ` · ${cand.phone}` : ''}
                                {cand.lastCheckInDateFormatted
                                  ? ` · Last visit ${cand.lastCheckInDateFormatted}`
                                  : ''}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600 text-[10px] font-bold shrink-0">
                              {alreadySecret ? 'Update Link' : 'Select'}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Connection Label Selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-stone-700 block">
                How is {selectedTarget ? selectedTarget.name : 'this person'} connected to {participant.name}?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SECRET_LABEL_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setSelectedLabel(preset.label)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      selectedLabel === preset.label
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedTarget && (
              <div className="p-2.5 rounded-xl bg-white border border-stone-200 text-[11px] text-stone-700 flex items-center gap-2">
                <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  On <strong>{participant.name}</strong>: tagged as{' '}
                  <strong className="text-slate-900">{selectedLabel}</strong> ({selectedTarget.name}) · On{' '}
                  <strong>{selectedTarget.name}</strong>: tagged as{' '}
                  <strong className="text-slate-900">{inversePreview}</strong> ({participant.name})
                </span>
              </div>
            )}

            {/* Optional Private Staff Note */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700 block">
                Private Staff Note (optional)
              </label>
              <input
                type="text"
                value={privateNote}
                onChange={(e) => setPrivateNote(e.target.value)}
                placeholder="e.g. Always comes together on Thursdays, or parent/pickup contact..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!selectedTarget || isSaving}
                onClick={handleConnect}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving to Neon...' : 'Connect in Secret Bubble'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
