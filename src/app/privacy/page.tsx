import React from 'react';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | Social Medium App',
  description: 'Privacy Policy for the Social Medium Makerspace App and Google Voice Helper Chrome Extension.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-10 space-y-6">
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-6">
        <div className="flex items-start gap-3 border-b border-stone-100 pb-5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-fredoka text-2xl sm:text-3xl font-bold text-stone-900">
              Privacy Policy
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Social Medium Makerspace App &amp; Google Voice Helper Chrome Extension · Last Updated December 14, 2026
            </p>
          </div>
        </div>

        <section className="space-y-2 text-sm text-stone-700 leading-relaxed">
          <h2 className="font-fredoka text-lg font-bold text-stone-900">
            1. Social Medium — Google Voice Helper Chrome Extension
          </h2>
          <p>
            The <strong>Social Medium — Google Voice Helper</strong> Chrome extension is an internal staff productivity tool built exclusively for authorized staff members of Social Medium Makerspace.
          </p>
          <ul className="list-disc list-inside space-y-1.5 pl-1">
            <li>
              <strong>No Data Collection:</strong> The extension does <strong>not</strong> collect, store, log, transmit, sell, or share any personal data, browsing history, phone numbers, contacts, or message contents with any third-party server or external service.
            </li>
            <li>
              <strong>Local-Only Operation:</strong> When a staff member clicks &quot;Text in Google Voice&quot; inside <code>app.socialmedium.space</code>, the browser passes the recipient phone number and drafted message locally via the URL fragment (<code>#sm_gv=1...</code>). The extension reads that fragment locally in the browser, stores it temporarily in <code>sessionStorage</code> during navigation, fills the Google Voice web compose fields on <code>voice.google.com</code>, and immediately clears <code>sessionStorage</code>.
            </li>
            <li>
              <strong>Human-in-the-Loop Control:</strong> The extension never sends text messages automatically. Staff always review the recipient and draft and click Send manually.
            </li>
            <li>
              <strong>Minimal Scope:</strong> The extension only runs on <code>voice.google.com</code> and <code>app.socialmedium.space</code> (plus local development <code>localhost:3000</code>) and requests no additional Chrome permissions.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-stone-700 leading-relaxed">
          <h2 className="font-fredoka text-lg font-bold text-stone-900">
            2. Social Medium Makerspace Web App
          </h2>
          <p>
            The Social Medium App connects exclusively to Social Medium&apos;s authorized Neon One CRM organization account to manage member profiles, space check-ins, event registrations, tool certifications, and staff operations. Member data is never sold or shared with advertisers or unauthorized third parties.
          </p>
        </section>

        <section className="space-y-2 text-sm text-stone-700 leading-relaxed">
          <h2 className="font-fredoka text-lg font-bold text-stone-900">
            3. Contact Us
          </h2>
          <p>
            If you have any questions about this Privacy Policy or our internal staff tools, please contact Social Medium Makerspace at{' '}
            <a href="mailto:info@socialmedium.space" className="text-[#344ea2] font-semibold hover:underline">
              info@socialmedium.space
            </a>
            .
          </p>
        </section>

        <div className="pt-4 border-t border-stone-100">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 hover:text-stone-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Social Medium App</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
