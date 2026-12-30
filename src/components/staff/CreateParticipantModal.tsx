'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  UserPlus,
  Check,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Phone,
  Mail,
  CreditCard,
  StickyNote,
  Coins,
  Tag,
  Star,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import {
  FunnelStage,
  MinorStatus,
  VerifiedStatus,
  NeonSystemUser,
  RetentionParticipant,
  RetentionReportsSummary,
  SpecialInterestOption,
} from '@/lib/types';
import {
  createStaffParticipantAccount,
  NEON_GENDER_OPTIONS,
} from '@/lib/neon';

const TOUR_ACTIVITY_PRESETS = [
  'Makerspace Tour & Account Created',
  'Check-In',
  'Open House / Walk-In Tour',
  'Workshop Drop-In & Intake',
];

interface CreateParticipantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSearchText?: string;
  existingParticipants: RetentionParticipant[];
  selfInterestOptions: SpecialInterestOption[];
  specialInterestOptions: SpecialInterestOption[];
  pointOfContactOptions: SpecialInterestOption[];
  staffDisplayName: string;
  defaultStaffSystemUserId?: string;
  systemUsers: NeonSystemUser[];
  onAccountCreated: (
    participant: RetentionParticipant,
    summary?: RetentionReportsSummary | null
  ) => void;
  onOpenRewardBucks?: (participant: RetentionParticipant) => void;
  onOpenContactDrawer?: (participant: RetentionParticipant) => void;
}

export function CreateParticipantModal({
  isOpen,
  onClose,
  initialSearchText = '',
  existingParticipants,
  selfInterestOptions,
  specialInterestOptions,
  pointOfContactOptions,
  staffDisplayName,
  defaultStaffSystemUserId,
  systemUsers,
  onAccountCreated,
  onOpenRewardBucks,
  onOpenContactDrawer,
}: CreateParticipantModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [genderCode, setGenderCode] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [verified, setVerified] = useState<VerifiedStatus | ''>('Known');
  const [minor, setMinor] = useState<MinorStatus>('');
  const [pointOfContact, setPointOfContact] = useState<string>('');
  const [funnelStage, setFunnelStage] = useState<FunnelStage>('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedSpecialInterests, setSelectedSpecialInterests] = useState<string[]>([]);
  const [tapCard, setTapCard] = useState('');
  const [staffNotes, setStaffNotes] = useState('');
  const [initialBuddyBucks, setInitialBuddyBucks] = useState<string>('50');

  // Tour / Visit Activity Log
  const [logTourActivity, setLogTourActivity] = useState(true);
  const [tourActivitySubject, setTourActivitySubject] = useState(TOUR_ACTIVITY_PRESETS[0]);
  const [tourActivityNote, setTourActivityNote] = useState('');
  const [selectedStaffUserId, setSelectedStaffUserId] = useState<string>(
    defaultStaffSystemUserId || ''
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdParticipant, setCreatedParticipant] = useState<RetentionParticipant | null>(null);
  const [createdActivityId, setCreatedActivityId] = useState<string | null>(null);

  const resetForm = (prefillText = '') => {
    const clean = prefillText.trim();
    let preFirst = '';
    let preLast = '';
    let preEmail = '';
    let prePhone = '';
    if (clean) {
      if (clean.includes('@')) {
        preEmail = clean;
      } else if (/^[\d\s()+-]{7,}$/.test(clean)) {
        prePhone = clean;
      } else {
        const parts = clean.split(/\s+/);
        preFirst = parts[0] || '';
        preLast = parts.slice(1).join(' ');
      }
    }
    setFirstName(preFirst);
    setLastName(preLast);
    setPreferredName('');
    setGenderCode('');
    setEmail(preEmail);
    setPhone(prePhone);
    setVerified('Known');
    setMinor('');
    setPointOfContact('');
    setFunnelStage('');
    setSelectedInterests([]);
    setSelectedSpecialInterests([]);
    setTapCard('');
    setStaffNotes('');
    setInitialBuddyBucks('50');
    setLogTourActivity(true);
    setTourActivitySubject(TOUR_ACTIVITY_PRESETS[0]);
    setTourActivityNote('');
    setSelectedStaffUserId(defaultStaffSystemUserId || '');
    setErrorMessage(null);
    setCreatedParticipant(null);
    setCreatedActivityId(null);
  };

  useEffect(() => {
    if (isOpen) {
      resetForm(initialSearchText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialSearchText, defaultStaffSystemUserId]);

  // Live duplicate warning against loaded Neon contacts
  const potentialDuplicates = useMemo(() => {
    const f = firstName.trim().toLowerCase();
    const l = lastName.trim().toLowerCase();
    const em = email.trim().toLowerCase();
    const phDigits = phone.replace(/\D/g, '');
    if (!em && phDigits.length < 7 && !(f && l)) return [];

    return existingParticipants
      .filter((p) => {
        if (em && p.email && p.email.trim().toLowerCase() === em) return true;
        if (phDigits.length >= 7) {
          const existingDigits = (p.phone || '').replace(/\D/g, '');
          if (existingDigits && existingDigits.slice(-10) === phDigits.slice(-10)) return true;
        }
        if (
          f &&
          l &&
          p.firstName.trim().toLowerCase() === f &&
          p.lastName.trim().toLowerCase() === l
        ) {
          return true;
        }
        return false;
      })
      .slice(0, 3);
  }, [existingParticipants, firstName, lastName, email, phone]);

  if (!isOpen) return null;

  const toggleItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    name: string
  ) => {
    setter((prev) =>
      prev.some((s) => s.toLowerCase() === name.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== name.toLowerCase())
        : [...prev, name]
    );
  };

  const selectedStaffObj = systemUsers.find((u) => u.id === selectedStaffUserId);
  const attributedStaffName = selectedStaffObj?.name || staffDisplayName;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('First name and last name are required.');
      return;
    }
    if (funnelStage === 'Special Interests' && selectedSpecialInterests.length === 0) {
      setErrorMessage('Please pick at least one Special Interest when Funnel Stage is "Special Interests".');
      return;
    }

    const parsedBucks = parseInt(initialBuddyBucks, 10);
    const safeStarterBucks = isNaN(parsedBucks) ? 50 : Math.max(0, Math.min(10000, parsedBucks));

    setIsSubmitting(true);
    try {
      const res = await createStaffParticipantAccount({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        preferredName: preferredName.trim() || undefined,
        genderCode: genderCode || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        verified,
        minor,
        pointOfContact: pointOfContact || undefined,
        funnelStage,
        interests: selectedInterests,
        specialInterests: selectedSpecialInterests,
        tapCard: tapCard.trim() || undefined,
        staffNotes: staffNotes.trim() || undefined,
        initialBuddyBucks: safeStarterBucks,
        logTourActivity,
        tourActivitySubject: logTourActivity ? tourActivitySubject.trim() || TOUR_ACTIVITY_PRESETS[0] : undefined,
        tourActivityNote: logTourActivity ? tourActivityNote.trim() || undefined : undefined,
        staffName: attributedStaffName,
        staffSystemUserId: selectedStaffUserId || defaultStaffSystemUserId,
      });

      if (!res.success || !res.participant) {
        setErrorMessage(res.error || 'Failed to create Neon One account.');
        return;
      }

      setCreatedParticipant(res.participant);
      setCreatedActivityId(res.activityId || null);
      onAccountCreated(res.participant, res.summary);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-stone-900 via-stone-900 to-teal-950 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-teal-400/20 text-teal-300 border border-teal-300/30 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-fredoka font-bold text-lg">
                Create New Participant Account
              </h3>
              <p className="text-xs text-stone-300">
                Add a new person directly to Neon One (great for tours &amp; walk-ins) and optionally log their visit.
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

        {/* Success View */}
        {createdParticipant ? (
          <div className="p-6 text-center space-y-5 overflow-y-auto">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h4 className="font-fredoka font-bold text-xl text-stone-900">
                {createdParticipant.name} Created in Neon One!
              </h4>
              <p className="text-xs sm:text-sm text-stone-600">
                Neon Account <strong className="font-mono">#{createdParticipant.accountId}</strong> is now live in Contacts
                {createdActivityId ? (
                  <>
                    {' '}and their tour/visit activity (<span className="font-mono">#{createdActivityId}</span>) has been logged.
                  </>
                ) : (
                  '.'
                )}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700 max-w-md mx-auto space-y-1 text-left">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Name:</span>
                <span className="font-bold text-stone-900">{createdParticipant.name}</span>
              </div>
              {createdParticipant.email && (
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Email:</span>
                  <span className="font-semibold">{createdParticipant.email}</span>
                </div>
              )}
              {createdParticipant.phone && (
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Phone:</span>
                  <span className="font-semibold">{createdParticipant.phone}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Buddy Bucks Balance:</span>
                <span className="font-bold text-amber-700">
                  🪙 {createdParticipant.buddyBucks ?? 50} BB
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {onOpenRewardBucks && (
                <button
                  type="button"
                  onClick={() => {
                    const target = createdParticipant;
                    onClose();
                    onOpenRewardBucks(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Coins className="w-4 h-4" />
                  <span>Reward Buddy Bucks</span>
                </button>
              )}
              {onOpenContactDrawer && (
                <button
                  type="button"
                  onClick={() => {
                    const target = createdParticipant;
                    onClose();
                    onOpenContactDrawer(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open Contact</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => resetForm('')}
                className="px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Another</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Live Duplicate Check Warning */}
              {potentialDuplicates.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Possible existing Neon account found:</span>
                  </div>
                  <div className="space-y-1">
                    {potentialDuplicates.map((dup) => (
                      <div
                        key={dup.accountId}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-amber-200"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-stone-900">{dup.name}</span>{' '}
                          <span className="font-mono text-[10px] text-stone-500">#{dup.accountId}</span>
                          <div className="text-[11px] text-stone-500 truncate">
                            {[dup.email, dup.phone].filter(Boolean).join(' · ') || 'No email/phone'}
                          </div>
                        </div>
                        {onOpenContactDrawer && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenContactDrawer(dup);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            Open Existing
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 1. Core Contact Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1">
                    First Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Alex"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1">
                    Last Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Rivera"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1">
                    Preferred Name <span className="text-stone-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    placeholder="Nickname or preferred first name"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1">
                    Pronouns <span className="text-stone-400 font-normal">(optional)</span>
                  </label>
                  <select
                    value={genderCode}
                    onChange={(e) => setGenderCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30 cursor-pointer"
                  >
                    <option value="">Not specified</option>
                    {NEON_GENDER_OPTIONS.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.name.replace('//', '/')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1 flex items-center gap-1">
                    <Mail className="w-3 h-3 text-stone-400" />
                    <span>Email</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-stone-400" />
                    <span>Mobile / Phone</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>
              </div>

              {/* 2. Staff Intake Fields */}
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-700">
                  Intake &amp; Makerspace Details
                </p>

                <div className={`grid grid-cols-1 ${pointOfContactOptions.length > 0 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5`}>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                      Verified
                    </label>
                    <select
                      value={verified}
                      onChange={(e) => setVerified(e.target.value as VerifiedStatus | '')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-800 cursor-pointer"
                    >
                      <option value="Known">Known (Met in person)</option>
                      <option value="Unknown">Unknown</option>
                      <option value="">Untagged</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                      Minor Status
                    </label>
                    <select
                      value={minor}
                      onChange={(e) => setMinor(e.target.value as MinorStatus)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-800 cursor-pointer"
                    >
                      <option value="">Untagged</option>
                      <option value="No">No (Adult)</option>
                      <option value="Yes">Yes (Minor)</option>
                      <option value="Unknown">Unknown</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                      Funnel Stage
                    </label>
                    <select
                      value={funnelStage}
                      onChange={(e) => setFunnelStage(e.target.value as FunnelStage)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-800 cursor-pointer"
                    >
                      <option value="">Untagged</option>
                      <option value="Lead">Lead</option>
                      <option value="Special Interests">Special Interests</option>
                      <option value="Participant">Participant</option>
                      <option value="Active">Active</option>
                      <option value="Leader">Leader</option>
                    </select>
                  </div>

                  {pointOfContactOptions.length > 0 && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                        Point of Contact
                      </label>
                      <select
                        value={pointOfContact}
                        onChange={(e) => setPointOfContact(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-800 cursor-pointer"
                      >
                        <option value="">Unassigned</option>
                        {pointOfContactOptions.map((opt) => (
                          <option key={opt.id || opt.name} value={opt.name}>
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Interests Pills */}
                {selfInterestOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-violet-500" />
                      <span>Interests Mentioned on Tour (optional)</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {selfInterestOptions.map((opt) => {
                        const active = selectedInterests.some(
                          (s) => s.toLowerCase() === opt.name.toLowerCase()
                        );
                        return (
                          <button
                            key={opt.id || opt.name}
                            type="button"
                            onClick={() =>
                              toggleItem(selectedInterests, setSelectedInterests, opt.name)
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                              active
                                ? 'bg-violet-600 text-white border-violet-600 shadow-2xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:border-violet-300'
                            }`}
                          >
                            {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            <span>{opt.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Special Interests Pills (required if Funnel Stage = Special Interests, or optional) */}
                {specialInterestOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                      <Star className="w-3 h-3 text-amber-500" />
                      <span>
                        Staff Special Interests{' '}
                        {funnelStage === 'Special Interests' ? (
                          <span className="text-rose-600">(required)</span>
                        ) : (
                          '(optional)'
                        )}
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {specialInterestOptions.map((opt) => {
                        const active = selectedSpecialInterests.some(
                          (s) => s.toLowerCase() === opt.name.toLowerCase()
                        );
                        return (
                          <button
                            key={opt.id || opt.name}
                            type="button"
                            onClick={() =>
                              toggleItem(
                                selectedSpecialInterests,
                                setSelectedSpecialInterests,
                                opt.name
                              )
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                              active
                                ? 'bg-amber-500 text-stone-950 border-amber-500 shadow-2xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:border-amber-300'
                            }`}
                          >
                            {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            <span>{opt.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1 flex items-center gap-1">
                      <CreditCard className="w-3 h-3 text-indigo-500" />
                      <span>Tap Card # (optional)</span>
                    </label>
                    <input
                      type="text"
                      value={tapCard}
                      onChange={(e) => setTapCard(e.target.value)}
                      placeholder="Scan or type NFC card number"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1 flex items-center gap-1">
                      <Coins className="w-3 h-3 text-amber-500" />
                      <span>Starter Buddy Bucks</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={initialBuddyBucks}
                      onChange={(e) => setInitialBuddyBucks(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-mono font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1 flex items-center gap-1">
                    <StickyNote className="w-3 h-3 text-amber-500" />
                    <span>Staff Notes (optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={staffNotes}
                    onChange={(e) => setStaffNotes(e.target.value)}
                    placeholder="e.g. Toured woodshop & laser cutter, excited to try Cosplay Club next week..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>
              </div>

              {/* 3. Log Tour / Visit Activity in Neon One */}
              <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-teal-950 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={logTourActivity}
                    onChange={(e) => setLogTourActivity(e.target.checked)}
                    className="w-4 h-4 rounded border-teal-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                  <Calendar className="w-3.5 h-3.5 text-teal-600" />
                  <span>Log a Tour / Visit Activity in Neon One (attached to account &amp; staff)</span>
                </label>

                {logTourActivity && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {TOUR_ACTIVITY_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setTourActivitySubject(preset)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                            tourActivitySubject === preset
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white text-teal-900 border-teal-200 hover:bg-teal-100/70'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-teal-800 mb-1">
                          Activity Subject
                        </label>
                        <input
                          type="text"
                          value={tourActivitySubject}
                          onChange={(e) => setTourActivitySubject(e.target.value)}
                          placeholder="Makerspace Tour & Account Created"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-teal-800 mb-1">
                          Attributed Staff Member
                        </label>
                        {systemUsers.length > 0 ? (
                          <select
                            value={selectedStaffUserId}
                            onChange={(e) => setSelectedStaffUserId(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs font-semibold text-stone-800 cursor-pointer"
                          >
                            <option value="">{staffDisplayName} (Name in note)</option>
                            {systemUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs font-semibold text-stone-700">
                            {staffDisplayName}
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-teal-800 mb-1">
                        Tour / Activity Notes <span className="font-normal text-teal-700">(optional — uses Staff Notes if blank)</span>
                      </label>
                      <input
                        type="text"
                        value={tourActivityNote}
                        onChange={(e) => setTourActivityNote(e.target.value)}
                        placeholder="e.g. Full makerspace walkthrough with Ben"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-teal-200 bg-white text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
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
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Creating in Neon One...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create Participant Account</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
