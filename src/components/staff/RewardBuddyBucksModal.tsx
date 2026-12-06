'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Coins,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  Activity,
} from 'lucide-react';
import {
  NeonSystemUser,
  RetentionParticipant,
  RetentionReportsSummary,
} from '@/lib/types';
import { rewardParticipantBuddyBucks } from '@/lib/neon';

const QUICK_REWARD_AMOUNTS = [5, 10, 25, 50, 100];

const REWARD_EVENT_PRESETS = [
  'Helped with a Project',
  'Shop Cleanup & Organization',
  'Helped Another Maker',
  'Event / Workshop Assistance',
  'Community Leadership / Hosting',
  'Tool Maintenance / Repair',
  'Custom Reason',
];

interface RewardBuddyBucksModalProps {
  participant: RetentionParticipant | null;
  onClose: () => void;
  staffDisplayName: string;
  defaultStaffSystemUserId?: string;
  systemUsers: NeonSystemUser[];
  onRewarded: (result: {
    accountId: string;
    amountAwarded: number;
    previousBalance: number;
    newBalance: number;
    activityLogged: boolean;
    participant?: RetentionParticipant | null;
    summary?: RetentionReportsSummary | null;
  }) => void;
}

export function RewardBuddyBucksModal({
  participant,
  onClose,
  staffDisplayName,
  defaultStaffSystemUserId,
  systemUsers,
  onRewarded,
}: RewardBuddyBucksModalProps) {
  const [amountInput, setAmountInput] = useState<string>('25');
  const [selectedPreset, setSelectedPreset] = useState<string>(REWARD_EVENT_PRESETS[0]);
  const [customEventTitle, setCustomEventTitle] = useState<string>('');
  const [reasonNote, setReasonNote] = useState<string>('');
  const [selectedStaffUserId, setSelectedStaffUserId] = useState<string>(
    defaultStaffSystemUserId || ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (participant) {
      setAmountInput('25');
      setSelectedPreset(REWARD_EVENT_PRESETS[0]);
      setCustomEventTitle('');
      setReasonNote('');
      setSelectedStaffUserId(defaultStaffSystemUserId || '');
      setErrorMessage(null);
    }
  }, [participant, defaultStaffSystemUserId]);

  if (!participant) return null;

  const parsedAmount = Math.round(Number(amountInput));
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount >= 1 && parsedAmount <= 10000;

  const isStarterBalance =
    participant.buddyBucks === undefined || participant.buddyBucks === null;
  const currentBalance = isStarterBalance ? 50 : participant.buddyBucks!;
  const projectedBalance = isValidAmount ? currentBalance + parsedAmount : currentBalance;

  const effectiveEventCategory =
    selectedPreset === 'Custom Reason' ? customEventTitle.trim() : selectedPreset;
  const selectedStaffObj = systemUsers.find((u) => u.id === selectedStaffUserId);
  const attributedStaffName = selectedStaffObj?.name || staffDisplayName;

  const previewSubject = `Buddy Bucks Reward (+${isValidAmount ? parsedAmount : '?'} BB)${
    effectiveEventCategory
      ? `: ${effectiveEventCategory}`
      : reasonNote.trim()
      ? `: ${reasonNote.trim().slice(0, 50)}`
      : ''
  }`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isValidAmount) {
      setErrorMessage('Please enter a valid Buddy Bucks amount between 1 and 10,000.');
      return;
    }
    if (!effectiveEventCategory && !reasonNote.trim()) {
      setErrorMessage('Please choose or describe what event or interaction earned this reward.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await rewardParticipantBuddyBucks({
        accountId: participant.accountId,
        amount: parsedAmount,
        eventCategory: effectiveEventCategory || undefined,
        reason: reasonNote.trim() || undefined,
        staffName: attributedStaffName,
        staffSystemUserId: selectedStaffUserId || defaultStaffSystemUserId,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Failed to award Buddy Bucks in Neon One.');
        return;
      }

      onRewarded({
        accountId: participant.accountId,
        amountAwarded: res.amountAwarded ?? parsedAmount,
        previousBalance: res.previousBalance ?? currentBalance,
        newBalance: res.newBalance ?? projectedBalance,
        activityLogged: Boolean(res.activityLogged),
        participant: res.participant,
        summary: res.summary,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-stone-900 via-amber-950 to-stone-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-300/30 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-fredoka font-bold text-lg">Reward Buddy Bucks</h3>
              <p className="text-xs text-amber-100/80">
                {participant.name}{' '}
                <span className="font-mono text-amber-300/90">#{participant.accountId}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Balance Preview Banner */}
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                  Buddy Bucks Balance
                </p>
                <p className="text-xs text-amber-900 mt-0.5">
                  {isStarterBalance
                    ? 'Current: 50 BB (starter balance)'
                    : `Current: ${currentBalance} BB`}
                </p>
              </div>
              <div className="text-right">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-stone-950 font-mono text-xs font-black shadow-2xs">
                  <Coins className="w-3.5 h-3.5" />
                  <span>
                    {currentBalance} → {projectedBalance} BB
                  </span>
                </div>
                {isValidAmount && (
                  <p className="text-[10px] font-bold text-emerald-700 mt-0.5">
                    +{parsedAmount} Buddy Bucks
                  </p>
                )}
              </div>
            </div>

            {/* Amount Selector */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-700">
                1. Choose How Many Buddy Bucks to Give
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REWARD_AMOUNTS.map((amt) => {
                  const active = parsedAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountInput(String(amt))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black font-mono border transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-stone-950 border-amber-600 shadow-xs ring-2 ring-amber-200'
                          : 'bg-stone-50 hover:bg-amber-50 text-stone-700 border-stone-200 hover:border-amber-300'
                      }`}
                    >
                      +{amt} BB
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-stone-500">Custom amount:</span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-28 px-3 py-1.5 rounded-xl border border-stone-300 text-sm font-mono font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
                <span className="text-xs font-bold text-amber-800">Buddy Bucks</span>
              </div>
            </div>

            {/* Event / Interaction Reason */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-700">
                2. What Event / Interaction Earned This Reward?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {REWARD_EVENT_PRESETS.map((preset) => {
                  const active = selectedPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSelectedPreset(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>

              {selectedPreset === 'Custom Reason' && (
                <input
                  type="text"
                  value={customEventTitle}
                  onChange={(e) => setCustomEventTitle(e.target.value)}
                  placeholder="Short title (e.g. Built Shelf for Electronics Area)"
                  className="w-full px-3 py-2 rounded-xl border border-indigo-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              )}

              <textarea
                rows={3}
                value={reasonNote}
                onChange={(e) => setReasonNote(e.target.value)}
                placeholder="Add details about what they helped with (recorded permanently on the Neon One Activity)..."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            {/* Staff Attribution */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span>3. Awarded By (Attached to Neon One Activity)</span>
              </label>
              {systemUsers.length > 0 ? (
                <select
                  value={selectedStaffUserId}
                  onChange={(e) => setSelectedStaffUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-800 cursor-pointer"
                >
                  <option value="">{staffDisplayName} (Name recorded in note)</option>
                  {systemUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-700">
                  {staffDisplayName}
                </div>
              )}
            </div>

            {/* Live Neon One Activity Preview */}
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600 space-y-1">
              <div className="font-bold uppercase tracking-wider text-[10px] text-stone-500 flex items-center gap-1">
                <Activity className="w-3 h-3 text-amber-600" />
                <span>Neon One Activity Record Preview</span>
              </div>
              <p className="font-bold text-stone-800">{previewSubject}</p>
              <p className="text-stone-500">
                Account: <strong>{participant.name}</strong> (#{participant.accountId}) · Staff:{' '}
                <strong>{attributedStaffName}</strong>
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isValidAmount}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Awarding &amp; Logging...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    Award +{isValidAmount ? parsedAmount : 0} Buddy Bucks
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
