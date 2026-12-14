'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  CheckCircle2,
  AlertCircle,
  Puzzle,
  ExternalLink,
  ShieldCheck,
  Copy,
  Check,
} from 'lucide-react';
import {
  getGoogleVoiceAccountIndex,
  getGoogleVoiceHelperVersion,
  setGoogleVoiceAccountIndex,
} from '@/lib/google-voice';

interface GoogleVoiceHelperModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GoogleVoiceHelperModal({ isOpen, onClose }: GoogleVoiceHelperModalProps) {
  const [helperVersion, setHelperVersion] = useState<string | null>(() => getGoogleVoiceHelperVersion());
  const [accountIndex, setAccountIndex] = useState<string>(() => getGoogleVoiceAccountIndex());
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const check = () => setHelperVersion(getGoogleVoiceHelperVersion());
    window.addEventListener('sm_gv_helper_ready', check);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('sm_gv_helper_ready', check);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const downloadHref = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/downloads/sm-google-voice-helper.zip`;

  const handleAccountIndexChange = (next: string) => {
    setAccountIndex(next);
    setGoogleVoiceAccountIndex(next);
  };

  const handleCopyExtensionsUrl = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
              <Puzzle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
                Google Voice Helper Extension
              </h3>
              <p className="text-[11px] text-stone-500">
                1-click new messages &amp; draft prefill in Google Voice web
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Voice Helper modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs sm:text-sm text-stone-700">
          {/* Live Extension Detection Banner */}
          {helperVersion ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-xs sm:text-sm">
                  Extension Active (v{helperVersion})
                </div>
                <p className="text-xs text-emerald-800">
                  Clicking <strong>Text in Google Voice</strong> will automatically start a new conversation to that member and pre-fill your message draft.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-950">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-xs sm:text-sm">
                  Extension Not Detected in This Browser
                </div>
                <p className="text-xs text-amber-900">
                  Google Voice web does not support starting brand-new SMS threads via URL alone. Install this tiny staff Chrome extension once on your computer to enable automatic recipient &amp; draft filling.
                </p>
              </div>
            </div>
          )}

          {/* Google Account Slot Picker */}
          <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-stone-800">
                Google Voice Account Slot (Multi-Account Chrome)
              </label>
              <select
                value={accountIndex}
                onChange={(e) => handleAccountIndexChange(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-mono font-bold text-stone-800 cursor-pointer"
              >
                <option value="0">/u/0/ (Default)</option>
                <option value="1">/u/1/ (2nd Account)</option>
                <option value="2">/u/2/ (3rd Account)</option>
                <option value="3">/u/3/ (4th Account)</option>
                <option value="4">/u/4/ (5th Account)</option>
              </select>
            </div>
            <p className="text-[11px] text-stone-500">
              Open <a href={`https://voice.google.com/u/${accountIndex}/messages`} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline font-medium inline-flex items-center gap-0.5">voice.google.com/u/{accountIndex}/messages <ExternalLink className="w-3 h-3" /></a> to verify it opens your Social Medium Google Voice account. Saved per browser.
            </p>
          </div>

          {/* Download & Install Steps */}
          <div className="space-y-3">
            <a
              href={downloadHref}
              download="sm-google-voice-helper.zip"
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-2 shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download Chrome Extension (.zip)</span>
            </a>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-900">1-Minute Chrome Install:</div>
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-stone-700">
                <li>
                  Unzip <code>sm-google-voice-helper.zip</code> somewhere permanent (like Documents).
                </li>
                <li className="flex flex-wrap items-center gap-1.5">
                  <span>Open</span>
                  <code className="px-1.5 py-0.5 rounded bg-white border border-stone-200 font-mono text-[11px] text-stone-900">
                    chrome://extensions
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyExtensionsUrl}
                    className="px-2 py-0.5 rounded-md bg-white hover:bg-stone-100 border border-stone-200 text-[11px] font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                  </button>
                  <span>in a new Chrome tab.</span>
                </li>
                <li>
                  Toggle <strong>Developer mode</strong> ON (top-right corner).
                </li>
                <li>
                  Click <strong>Load unpacked</strong>, pick the unzipped <code>sm-google-voice-helper</code> folder, then refresh this page!
                </li>
              </ol>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-stone-500 px-1">
              <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <span>
                <strong>Human-in-the-loop safety:</strong> The extension only runs on <code>voice.google.com</code> and <code>app.socialmedium.space</code>, requires zero special permissions, and <strong>never</strong> clicks Send automatically.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
