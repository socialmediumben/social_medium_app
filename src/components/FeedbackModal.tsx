'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  X,
  Bug,
  Lightbulb,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  MessageSquarePlus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { submitAppFeedback } from '@/lib/neon';
import { APP_VERSION } from '@/lib/version';
import { AppFeedbackType } from '@/lib/types';

export const FEEDBACK_MODAL_EVENT = 'sm_open_feedback_modal';

export function openFeedbackModal(defaultType: AppFeedbackType = 'bug') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(FEEDBACK_MODAL_EVENT, { detail: { type: defaultType } })
    );
  }
}

export function FeedbackModal() {
  const pathname = usePathname();
  const { member } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState<AppFeedbackType>('bug');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitterName, setSubmitterName] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedType, setSubmittedType] = useState<AppFeedbackType | null>(null);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.type === 'idea' || detail?.type === 'bug') {
        setType(detail.type);
      } else {
        setType('bug');
      }
      setError('');
      setSubmittedType(null);
      setIsOpen(true);
    };

    window.addEventListener(FEEDBACK_MODAL_EVENT, handleOpen);
    return () => window.removeEventListener(FEEDBACK_MODAL_EVENT, handleOpen);
  }, []);

  // Pre-fill contact fields from signed-in member whenever modal opens
  useEffect(() => {
    if (isOpen && member) {
      setSubmitterName((prev) => prev || member.preferredName || member.name || '');
      setSubmitterEmail((prev) => prev || member.email || '');
    }
  }, [isOpen, member]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting]);

  if (!isOpen) return null;

  const handleReset = () => {
    setTitle('');
    setDescription('');
    setError('');
    setSubmittedType(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setIsOpen(false);
    setTimeout(() => {
      setTitle('');
      setDescription('');
      setError('');
      setSubmittedType(null);
    }, 150);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();

    if (!cleanTitle) {
      setError('Please enter a short summary title.');
      return;
    }
    if (!cleanDesc) {
      setError(
        type === 'bug'
          ? 'Please describe what happened or what went wrong.'
          : 'Please share a few details about your idea.'
      );
      return;
    }

    setIsSubmitting(true);
    setError('');

    const currentUrl =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : pathname || '/';

    const res = await submitAppFeedback({
      type,
      title: cleanTitle,
      description: cleanDesc,
      pageUrl: currentUrl,
      appVersion: APP_VERSION,
      submitterAccountId: member?.accountId || '',
      submitterName: submitterName.trim() || member?.preferredName || member?.name || 'Guest',
      submitterEmail: submitterEmail.trim() || member?.email || '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    });

    setIsSubmitting(false);

    if (!res.success) {
      setError(res.error || 'Something went wrong sending your feedback. Please try again.');
      return;
    }

    setSubmittedType(type);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-6 py-4 flex items-center justify-between border-b ${
            type === 'idea'
              ? 'bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white border-amber-200/70'
              : 'bg-gradient-to-r from-rose-50 via-orange-50/60 to-white border-rose-200/70'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-2xl ${
                type === 'idea'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-rose-500 text-white shadow-xs'
              }`}
            >
              {type === 'idea' ? (
                <Lightbulb className="w-5 h-5" />
              ) : (
                <MessageSquarePlus className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="font-fredoka text-lg font-bold text-stone-900 leading-tight">
                {type === 'idea' ? 'Suggest a New Idea' : 'Report an Issue'}
              </h2>
              <p className="text-xs text-stone-500">
                Sent directly to the Social Medium app developer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {submittedType ? (
          <div className="p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="font-fredoka text-xl font-bold text-stone-900">
                {submittedType === 'idea'
                  ? 'Idea Received — Thank You!'
                  : 'Issue Reported — Thank You!'}
              </h3>
              <p className="text-sm text-stone-600 max-w-sm mx-auto">
                Your {submittedType === 'idea' ? 'suggestion' : 'report'} has been logged for the
                developer to review. Thanks for helping make Social Medium better!
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Send Another
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 rounded-xl bg-[#344ea2] hover:bg-[#2a3f85] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Type Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-stone-100 border border-stone-200/80">
              <button
                type="button"
                onClick={() => setType('bug')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === 'bug'
                    ? 'bg-white text-rose-700 shadow-xs border border-rose-200'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Bug className="w-3.5 h-3.5" />
                <span>Report a Bug</span>
              </button>
              <button
                type="button"
                onClick={() => setType('idea')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === 'idea'
                    ? 'bg-white text-amber-800 shadow-xs border border-amber-200'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Suggest an Idea</span>
              </button>
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                {type === 'bug' ? 'What went wrong?' : 'What is your idea?'}
                <span className="text-rose-500 ml-0.5">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder={
                  type === 'bug'
                    ? 'e.g. Buddy Bubble QR code won’t scan on iPhone'
                    : 'e.g. Add a dark mode or workshop reminder button'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white focus:border-[#3bc0cd] focus:ring-2 focus:ring-[#3bc0cd]/20 outline-none text-sm text-stone-900 transition-all"
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                {type === 'bug' ? 'Details & steps to reproduce' : 'Tell us more about it'}
                <span className="text-rose-500 ml-0.5">*</span>
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={3000}
                placeholder={
                  type === 'bug'
                    ? 'What were you clicking or trying to do? Any error message you saw helps a ton!'
                    : 'How would this feature help you or other makers at Social Medium?'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white focus:border-[#3bc0cd] focus:ring-2 focus:ring-[#3bc0cd]/20 outline-none text-sm text-stone-900 resize-y transition-all"
                required
              />
            </div>

            {/* Optional Contact Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 mb-1">
                  Your Name <span className="font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={submitterName}
                  onChange={(e) => setSubmitterName(e.target.value)}
                  maxLength={100}
                  placeholder="Name or nickname"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50/60 focus:bg-white focus:border-[#3bc0cd] outline-none text-xs text-stone-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-500 mb-1">
                  Email <span className="font-normal">(if you want follow-up)</span>
                </label>
                <input
                  type="email"
                  value={submitterEmail}
                  onChange={(e) => setSubmitterEmail(e.target.value)}
                  maxLength={120}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50/60 focus:bg-white focus:border-[#3bc0cd] outline-none text-xs text-stone-800"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Footer Metadata + Submit */}
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[11px] text-stone-400 font-mono truncate">
                Page: {pathname || '/'} • v{APP_VERSION}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                    type === 'idea'
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>{type === 'idea' ? 'Submit Idea' : 'Send Report'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
