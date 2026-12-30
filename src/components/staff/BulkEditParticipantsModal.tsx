'use client';

import React, { useState } from 'react';
import {
  X,
  Star,
  Plus,
  Check,
  Save,
  UserCheck,
  UserRoundCheck,
  ShieldAlert,
  Flame,
  Snowflake,
  StickyNote,
  Layers,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  FunnelStage,
  LeadStatus,
  MinorStatus,
  RetentionBulkUpdateInput,
  RetentionParticipant,
  RetentionReportsSummary,
  SpecialInterestOption,
  VerifiedStatus,
} from '@/lib/types';
import {
  addSpecialInterestOption,
  bulkUpdateRetentionParticipants,
} from '@/lib/neon';

export type BulkEditTab =
  | 'specialInterests'
  | 'pointOfContact'
  | 'funnelStage'
  | 'verified'
  | 'minor'
  | 'leadStatus'
  | 'appendStaffNote';

interface BulkEditParticipantsModalProps {
  selectedParticipants: RetentionParticipant[];
  initialTab?: BulkEditTab;
  specialInterestOptions: SpecialInterestOption[];
  pointOfContactOptions: SpecialInterestOption[];
  staffDisplayName: string;
  staffSystemUserId?: string;
  onSpecialInterestOptionsUpdated: (options: SpecialInterestOption[]) => void;
  onBulkUpdated: (
    participants: RetentionParticipant[],
    summary: RetentionReportsSummary | null | undefined
  ) => void;
  onClose: () => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const FUNNEL_OPTIONS: Array<{ value: FunnelStage; label: string }> = [
  { value: 'Lead', label: 'Lead' },
  { value: 'Special Interests', label: 'Special Interests' },
  { value: 'Participant', label: 'Participant' },
  { value: 'Active', label: 'Active' },
  { value: 'Leader', label: 'Leader' },
  { value: '', label: 'Untagged (Clear)' },
  { value: 'Nope', label: 'Nope (Exclude)' },
];

const MINOR_OPTIONS: Array<{ value: MinorStatus; label: string }> = [
  { value: 'No', label: 'No (Adult)' },
  { value: 'Yes', label: 'Yes (Minor)' },
  { value: 'Unknown', label: 'Unknown' },
  { value: '', label: 'Untagged (Clear)' },
];

export function BulkEditParticipantsModal({
  selectedParticipants,
  initialTab = 'specialInterests',
  specialInterestOptions,
  pointOfContactOptions,
  staffDisplayName,
  staffSystemUserId,
  onSpecialInterestOptionsUpdated,
  onBulkUpdated,
  onClose,
  onToast,
}: BulkEditParticipantsModalProps) {
  const [activeTab, setActiveTab] = useState<BulkEditTab>(initialTab);

  // Special Interests state
  const [siAction, setSiAction] = useState<'add' | 'remove' | 'replace'>('add');
  const [pickedSpecialInterests, setPickedSpecialInterests] = useState<string[]>([]);
  const [newSiInput, setNewSiInput] = useState<string>('');
  const [isAddingSi, setIsAddingSi] = useState<boolean>(false);

  // Other field drafts
  const [pickedPointOfContact, setPickedPointOfContact] = useState<string>(
    () => pointOfContactOptions[0]?.name || ''
  );
  const [pickedFunnel, setPickedFunnel] = useState<FunnelStage>('Participant');
  const [pickedVerified, setPickedVerified] = useState<VerifiedStatus>('Known');
  const [pickedMinor, setPickedMinor] = useState<MinorStatus>('No');
  const [pickedLeadStatus, setPickedLeadStatus] = useState<LeadStatus>('Hot');
  const [coldCooldownDays, setColdCooldownDays] = useState<number>(30);
  const [appendNoteDraft, setAppendNoteDraft] = useState<string>('');

  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [resultErrors, setResultErrors] = useState<Array<{ accountId: string; error: string }>>([]);

  const count = selectedParticipants.length;
  const previewNames = selectedParticipants.slice(0, 4).map((p) => p.name);
  const remainingCount = Math.max(0, count - previewNames.length);

  const handleAddNewOption = async () => {
    const clean = newSiInput.trim();
    if (!clean) return;
    setIsAddingSi(true);
    try {
      const res = await addSpecialInterestOption(clean);
      if (!res.success) {
        onToast('error', res.error || 'Could not add Special Interest in Neon One.');
        return;
      }
      if (res.options && res.options.length > 0) {
        onSpecialInterestOptionsUpdated(res.options);
      }
      const addedName = res.option?.name || clean;
      setPickedSpecialInterests((prev) =>
        prev.some((s) => s.toLowerCase() === addedName.toLowerCase()) ? prev : [...prev, addedName]
      );
      setNewSiInput('');
      onToast(
        'success',
        res.alreadyExists
          ? `"${addedName}" already exists in Neon One — selected it for you.`
          : `Added "${addedName}" to Neon One Special Interests & selected it!`
      );
    } finally {
      setIsAddingSi(false);
    }
  };

  const canSubmit = (() => {
    if (count === 0 || isApplying) return false;
    if (activeTab === 'specialInterests') {
      return siAction === 'replace' || pickedSpecialInterests.length > 0;
    }
    if (activeTab === 'pointOfContact') {
      return pointOfContactOptions.length > 0;
    }
    if (activeTab === 'funnelStage') {
      if (pickedFunnel === 'Special Interests') {
        return pickedSpecialInterests.length > 0;
      }
      return true;
    }
    if (activeTab === 'appendStaffNote') {
      return appendNoteDraft.trim().length > 0;
    }
    return true;
  })();

  const handleApply = async () => {
    if (!canSubmit) return;
    setIsApplying(true);
    setResultErrors([]);

    try {
      const payload: RetentionBulkUpdateInput = {
        accountIds: selectedParticipants.map((p) => p.accountId),
        staffName: staffDisplayName,
        staffSystemUserId,
      };

      let actionDesc = '';
      if (activeTab === 'specialInterests') {
        payload.specialInterests = pickedSpecialInterests;
        payload.specialInterestsAction = siAction;
        actionDesc =
          siAction === 'add'
            ? `added Special Interest(s) "${pickedSpecialInterests.join(', ')}"`
            : siAction === 'remove'
            ? `removed Special Interest(s) "${pickedSpecialInterests.join(', ')}"`
            : pickedSpecialInterests.length > 0
            ? `replaced Special Interests with "${pickedSpecialInterests.join(', ')}"`
            : 'cleared Special Interests';
      } else if (activeTab === 'pointOfContact') {
        payload.pointOfContact = pickedPointOfContact;
        actionDesc = pickedPointOfContact
          ? `assigned Point of Contact "${pickedPointOfContact}"`
          : 'cleared Point of Contact';
      } else if (activeTab === 'funnelStage') {
        payload.funnelStage = pickedFunnel;
        if (pickedFunnel === 'Special Interests') {
          payload.specialInterests = pickedSpecialInterests;
          payload.specialInterestsAction = 'add';
        }
        actionDesc = pickedFunnel
          ? `set Funnel Stage to "${pickedFunnel}"`
          : 'cleared Funnel Stage';
      } else if (activeTab === 'verified') {
        payload.verified = pickedVerified;
        actionDesc = `marked Verified = "${pickedVerified}"`;
      } else if (activeTab === 'minor') {
        payload.minor = pickedMinor;
        actionDesc = pickedMinor ? `set Minor = "${pickedMinor}"` : 'cleared Minor status';
      } else if (activeTab === 'leadStatus') {
        payload.leadStatus = pickedLeadStatus;
        if (pickedLeadStatus === 'Cold') {
          payload.cooldownDays = coldCooldownDays;
        } else {
          payload.clearCooldown = true;
        }
        actionDesc =
          pickedLeadStatus === 'Hot'
            ? 'marked as Hot Lead'
            : pickedLeadStatus === 'Cold'
            ? `marked as Cold (${coldCooldownDays}d cooldown)`
            : 'cleared Hot/Cold Lead Status';
      } else if (activeTab === 'appendStaffNote') {
        payload.appendStaffNote = appendNoteDraft.trim();
        actionDesc = 'appended Staff Note';
      }

      const res = await bulkUpdateRetentionParticipants(payload);
      if (!res.success && (!res.updatedCount || res.updatedCount === 0)) {
        onToast('error', res.error || 'Bulk update failed.');
        if (res.errors && res.errors.length > 0) {
          setResultErrors(res.errors);
        }
        return;
      }

      if (res.participants && res.participants.length > 0) {
        onBulkUpdated(res.participants, res.summary);
      }

      const updatedN = res.updatedCount ?? res.participants?.length ?? count;
      const failedN = res.failedCount ?? 0;

      if (failedN > 0 && res.errors && res.errors.length > 0) {
        setResultErrors(res.errors);
        onToast(
          'error',
          `Updated ${updatedN} of ${count} people (${failedN} could not be updated — see details).`
        );
      } else {
        onToast(
          'success',
          `✅ Successfully ${actionDesc} for ${updatedN} ${updatedN === 1 ? 'person' : 'people'} in Neon One!`
        );
        onClose();
      }
    } finally {
      setIsApplying(false);
    }
  };

  const renderSpecialInterestsPicker = (showModeToggle: boolean) => (
    <div className="space-y-3">
      {showModeToggle && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200">
          <span className="text-xs font-bold text-amber-950">Update Mode:</span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-amber-200 text-xs">
            {(
              [
                { id: 'add', label: 'Add to Existing' },
                { id: 'remove', label: 'Remove' },
                { id: 'replace', label: 'Replace All' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSiAction(mode.id)}
                className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                  siAction === mode.id
                    ? 'bg-amber-500 text-stone-950 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-stone-500">
        {!showModeToggle
          ? 'Required when moving people to Funnel Stage "Special Interests" — selected interests will be added while preserving any existing tags.'
          : siAction === 'add'
          ? 'Adds your selected Special Interest(s) to every checked person while preserving any Special Interests they already have.'
          : siAction === 'remove'
          ? 'Removes only the checked Special Interest(s) from the selected people, leaving their other Special Interests intact.'
          : 'Replaces each selected person\'s Special Interests with the exact set checked below.'}
      </p>

      <div className="flex flex-wrap gap-2">
        {specialInterestOptions.map((opt) => {
          const isChecked = pickedSpecialInterests.some(
            (s) => s.toLowerCase() === opt.name.toLowerCase()
          );
          return (
            <button
              key={opt.id || opt.name}
              type="button"
              onClick={() =>
                setPickedSpecialInterests((prev) =>
                  isChecked
                    ? prev.filter((s) => s.toLowerCase() !== opt.name.toLowerCase())
                    : [...prev, opt.name]
                )
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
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

      {/* Add new Special Interest directly to Neon One */}
      <div className="pt-2.5 border-t border-stone-200 space-y-1.5">
        <label className="text-xs font-bold text-stone-700 block">
          Need a new Special Interest? Add it directly to Neon One:
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newSiInput}
            onChange={(e) => setNewSiInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddNewOption();
              }
            }}
            placeholder="e.g. Maker Melee, Animatronics, Woodworking..."
            className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
          <button
            type="button"
            disabled={isAddingSi || !newSiInput.trim()}
            onClick={handleAddNewOption}
            className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAddingSi ? 'Adding...' : 'Add to Neon'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[70] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 bg-stone-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-fredoka font-bold text-lg">
                Bulk Edit {count} {count === 1 ? 'Person' : 'People'}
              </h3>
              <p className="text-xs text-stone-300 mt-0.5">
                {previewNames.join(', ')}
                {remainingCount > 0 ? ` + ${remainingCount} more` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isApplying}
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Field Switcher Tabs */}
        <div className="px-5 py-3 bg-stone-50 border-b border-stone-200 flex flex-wrap gap-1.5 shrink-0">
          {(
            [
              { id: 'specialInterests', label: '⭐ Special Interests' },
              { id: 'pointOfContact', label: 'Point of Contact' },
              { id: 'funnelStage', label: 'Funnel Stage' },
              { id: 'verified', label: 'Verified' },
              { id: 'minor', label: 'Minor Status' },
              { id: 'leadStatus', label: 'Hot / Cold Lead' },
              { id: 'appendStaffNote', label: 'Append Staff Note' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              disabled={isApplying}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'specialInterests' && renderSpecialInterestsPicker(true)}

          {activeTab === 'pointOfContact' && (
            <div className="space-y-3">
              <p className="text-xs text-stone-500">
                Assign Neon One&apos;s <strong>Point of Contact</strong> staff member across all {count} selected accounts:
              </p>
              {pointOfContactOptions.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  No staff options were loaded from Neon One&apos;s <strong>Point of Contact</strong> custom field yet. Click <strong>Refresh</strong> in the Staff portal to sync the latest Neon custom fields.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {pointOfContactOptions.map((opt) => (
                    <button
                      key={opt.id || opt.name}
                      type="button"
                      onClick={() => setPickedPointOfContact(opt.name)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border text-left cursor-pointer transition-all flex items-center gap-2 ${
                        pickedPointOfContact.toLowerCase() === opt.name.toLowerCase()
                          ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                          : 'bg-stone-50 hover:bg-teal-50/70 text-stone-700 border-stone-200 hover:border-teal-300'
                      }`}
                    >
                      <UserRoundCheck className="w-4 h-4 shrink-0" />
                      <span className="truncate">{opt.name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPickedPointOfContact('')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border text-left cursor-pointer transition-all flex items-center gap-2 ${
                      pickedPointOfContact === ''
                        ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-600 border-stone-200'
                    }`}
                  >
                    <span>Unassigned (Clear)</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'funnelStage' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {FUNNEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value || 'clear'}
                    type="button"
                    onClick={() => setPickedFunnel(opt.value)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border text-left cursor-pointer transition-all ${
                      pickedFunnel === opt.value
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {pickedFunnel === 'Special Interests' && (
                <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
                  {renderSpecialInterestsPicker(false)}
                </div>
              )}
              {pickedFunnel === 'Nope' && (
                <div className="p-3 rounded-xl bg-stone-100 border border-stone-200 text-xs text-stone-700">
                  Marking as <strong>Nope</strong> excludes these accounts from Retention Reports and logs a Neon One Activity on each account.
                </div>
              )}
            </div>
          )}

          {activeTab === 'verified' && (
            <div className="space-y-3">
              <p className="text-xs text-stone-500">
                Set Neon One&apos;s <strong>Verified</strong> field across all {count} selected accounts:
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(['Known', 'Unknown'] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPickedVerified(val)}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition-all flex items-center gap-2.5 ${
                      pickedVerified === val
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                    }`}
                  >
                    <UserCheck className="w-5 h-5" />
                    <div>
                      <p className="font-bold text-sm">{val}</p>
                      <p className={`text-[11px] ${pickedVerified === val ? 'text-emerald-100' : 'text-stone-500'}`}>
                        {val === 'Known' ? 'Verified real participant' : 'Needs staff triage'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'minor' && (
            <div className="space-y-3">
              <p className="text-xs text-stone-500">
                Set Neon One&apos;s <strong>Minor</strong> field (Field 85) across all {count} selected accounts:
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {MINOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value || 'clear'}
                    type="button"
                    onClick={() => setPickedMinor(opt.value)}
                    className={`px-3.5 py-3 rounded-xl text-xs font-bold border text-left cursor-pointer transition-all flex items-center gap-2 ${
                      pickedMinor === opt.value
                        ? opt.value === 'Yes'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                          : 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                    }`}
                  >
                    {opt.value === 'Yes' && <ShieldAlert className="w-4 h-4" />}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'leadStatus' && (
            <div className="space-y-3">
              <p className="text-xs text-stone-500">
                Update <strong>Lead Status</strong> &amp; outreach cooldown for all {count} selected accounts (logs a Neon Activity for Hot/Cold):
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPickedLeadStatus('Hot')}
                  className={`p-3 rounded-xl border text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                    pickedLeadStatus === 'Hot'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-stone-50 hover:bg-rose-50 text-stone-700 border-stone-200'
                  }`}
                >
                  <Flame className="w-4 h-4" />
                  <span>Mark Hot</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickedLeadStatus('Cold')}
                  className={`p-3 rounded-xl border text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                    pickedLeadStatus === 'Cold'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-stone-50 hover:bg-sky-50 text-stone-700 border-stone-200'
                  }`}
                >
                  <Snowflake className="w-4 h-4" />
                  <span>Mark Cold</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickedLeadStatus('')}
                  className={`p-3 rounded-xl border text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                    pickedLeadStatus === ''
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                  }`}
                >
                  <span>Clear Status</span>
                </button>
              </div>

              {pickedLeadStatus === 'Cold' && (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                  <span className="font-bold text-sky-950">❄️ Cooldown Length:</span>
                  <div className="flex items-center gap-1.5">
                    {[30, 90, 365].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setColdCooldownDays(days)}
                        className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                          coldCooldownDays === days
                            ? 'bg-sky-600 text-white'
                            : 'bg-white text-sky-800 border border-sky-200'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'appendStaffNote' && (
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                <StickyNote className="w-4 h-4 text-amber-600" />
                <span>Append a Dated Note to Staff Notes (preserves existing notes)</span>
              </label>
              <textarea
                rows={4}
                value={appendNoteDraft}
                onChange={(e) => setAppendNoteDraft(e.target.value)}
                placeholder="e.g. Invited to December Maker Melee — great fit for future build battles!"
                className="w-full p-3 rounded-xl border border-stone-300 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <p className="text-[11px] text-stone-500">
                Appends <span className="font-mono">[MM-DD-YY · {staffDisplayName}] your note</span> to a new line on each selected person&apos;s Neon One <strong>Staff Notes</strong> field.
              </p>
            </div>
          )}

          {/* Partial Errors Box if any */}
          {resultErrors.length > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>{resultErrors.length} account(s) could not be updated:</span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5 max-h-28 overflow-y-auto">
                {resultErrors.map((e) => (
                  <li key={e.accountId}>
                    Account #{e.accountId}: {e.error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-stone-500">
            {isApplying
              ? `Updating ${count} accounts in Neon One (paced safely)...`
              : `${count} ${count === 1 ? 'account' : 'accounts'} will be updated in Neon One`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isApplying}
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleApply}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-xs"
            >
              {isApplying ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {isApplying
                  ? 'Applying to Neon...'
                  : `Apply to ${count} ${count === 1 ? 'Person' : 'People'}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
