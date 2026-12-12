'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { FlaskConical, Lock, ExternalLink, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDevMode } from '@/context/DevModeContext';
import { TapCardLogin } from '@/components/TapCardLogin';
import { APP_VERSION } from '@/lib/version';

export const IS_BETA_ENV = process.env.NEXT_PUBLIC_IS_BETA === 'true';
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const PRODUCTION_APP_URL = 'https://app.socialmedium.space';
export const BETA_APP_URL = 'https://app.socialmedium.space/beta/';

export function BetaGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { member, isLoading, logout, isImpersonating } = useAuth();
  const { canAccessDev } = useDevMode();

  // Production build: pass straight through with zero overhead
  if (!IS_BETA_ENV) {
    return <>{children}</>;
  }

  // Allow OAuth callback route to complete sign-in cleanly
  if (pathname?.startsWith('/auth/callback')) {
    return <>{children}</>;
  }

  // Avoid flashing beta UI before auth state resolves
  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center animate-pulse">
          <FlaskConical className="w-7 h-7" />
        </div>
        <div>
          <h1 className="font-fredoka text-xl font-bold text-white">
            Verifying Developer Beta Access...
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Checking App Developer permissions for the beta preview branch.
          </p>
        </div>
      </div>
    );
  }

  // Not signed in yet: show Tap Card / Member Login framed as Developer Beta
  if (!member) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-600 text-stone-950 px-4 py-2.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 shrink-0" />
            <span>
              DEVELOPER BETA ENVIRONMENT (v{APP_VERSION}) · App Developer sign-in required
            </span>
          </div>
          <a
            href={PRODUCTION_APP_URL}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-950/15 hover:bg-stone-950/25 text-stone-950 transition-colors"
          >
            <span>Go to Live App</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-12">
          <TapCardLogin />
        </main>
      </div>
    );
  }

  // Signed in, but NOT an authorized App Developer: block access cleanly
  if (!canAccessDev) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-stone-200 shadow-lg p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-700 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-extrabold uppercase tracking-wider">
              <FlaskConical className="w-3 h-3" />
              <span>Beta Preview Branch</span>
            </div>
            <h1 className="font-fredoka text-2xl font-bold text-stone-900">
              Developer Beta Access Only
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              You&apos;re signed in as <strong>{member.name}</strong>, which does not have{' '}
              <strong>App Developer</strong> permissions enabled. This beta preview is reserved for
              testing upcoming features before release.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <a
              href={PRODUCTION_APP_URL}
              className="w-full py-2.5 px-4 rounded-xl bg-[#344ea2] hover:bg-[#2a3f85] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <span>Return to Live App</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={logout}
              className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out / Switch Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized App Developer (including during dev impersonation): render persistent Beta Banner + App
  return (
    <>
      <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 text-stone-950 px-4 py-1.5 text-[11px] sm:text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 shadow-xs z-50">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-950 text-amber-300 text-[10px] font-mono uppercase tracking-wider">
            <FlaskConical className="w-3 h-3" />
            <span>BETA</span>
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
            <span>
              Developer Preview (<code>beta</code> branch · v{APP_VERSION})
              {isImpersonating ? ' · Impersonating' : ''}
            </span>
          </span>
        </div>
        <a
          href={PRODUCTION_APP_URL}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-stone-950/15 hover:bg-stone-950/25 text-stone-950 font-bold transition-colors shrink-0"
        >
          <span>Live App</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
      {children}
    </>
  );
}
