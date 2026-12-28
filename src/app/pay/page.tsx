'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Receipt,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertCircle,
  Ban,
  Calendar,
  UserCheck,
  CreditCard,
  Printer,
  ExternalLink,
  Loader2,
  Sparkles,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react';
import { PublicInvoiceRecord } from '@/lib/types';
import {
  buildHostedFallbackFormUrl,
  buildInvoicePaymentUrl,
  fetchPublicInvoice,
  formatCents,
  formatInvoiceDate,
  submitPublicInvoicePayment,
} from '@/lib/invoices';
import { printInvoiceDocument } from '@/lib/printable-invoice';

interface NeonPayFieldInstance {
  type?: string;
  mount: (selectorOrEl: string | HTMLElement) => Promise<void> | void;
  unmountField?: (selectorOrEl: string | HTMLElement) => boolean;
  on: (event: string, callback: (payload?: Record<string, unknown>) => void) => boolean;
}

interface NeonPayInstance {
  sessionReady?: boolean;
  canMakePayments: () => Promise<Record<string, unknown>>;
  createField: (type: string, options?: Record<string, unknown>) => NeonPayFieldInstance;
  createToken: (
    field: NeonPayFieldInstance,
    data?: Record<string, unknown>
  ) => Promise<string | { token?: string; last4?: string; card_last_4?: string }>;
}

interface NeonPayConstructor {
  new (publicKey: string, merchantId: string, options?: Record<string, unknown>): NeonPayInstance;
}

declare global {
  interface Window {
    NeonPay?: NeonPayConstructor;
  }
}

const NEONPAY_SCRIPT_SRC = 'https://cdn.app.neononepay.com/4.0/neonpay.js';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL',
  'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME',
  'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH',
  'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI',
  'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

function loadNeonPayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Browser environment required'));
      return;
    }
    if (window.NeonPay) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${NEONPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed loading Neon Pay SDK')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = NEONPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed loading Neon Pay SDK'));
    document.head.appendChild(script);
  });
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return { first: parts[0], last: parts.slice(1).join(' ') };
}

function PublicInvoicePayContent() {
  const searchParams = useSearchParams();
  const invoiceId = searchParams.get('id') || '';
  const publicKeyToken = searchParams.get('k') || '';
  const hasRequiredParams = Boolean(invoiceId && publicKeyToken);

  const [invoice, setInvoice] = useState<PublicInvoiceRecord | null>(null);
  const [loading, setLoading] = useState(hasRequiredParams);
  const [loadError, setLoadError] = useState<string | null>(
    hasRequiredParams
      ? null
      : 'This payment link is incomplete. Please double-check the link sent by Social Medium.'
  );

  // Billing Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('CA');
  const [zipCode, setZipCode] = useState('');

  // Neon Pay SDK state
  const cardMountRef = useRef<HTMLDivElement | null>(null);
  const neonPayRef = useRef<NeonPayInstance | null>(null);
  const cardFieldRef = useRef<NeonPayFieldInstance | null>(null);
  const [cardReady, setCardReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [forceFallbackMode, setForceFallbackMode] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  // Payment submission state
  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // 1. Load public invoice
  useEffect(() => {
    let active = true;
    if (!invoiceId || !publicKeyToken) {
      return () => {
        active = false;
      };
    }

    fetchPublicInvoice(invoiceId, publicKeyToken).then((res) => {
      if (!active) return;
      if (res.success && res.invoice) {
        setInvoice(res.invoice);
        const { first, last } = splitName(res.invoice.payerName);
        setFirstName(first);
        setLastName(last);
        setEmail(res.invoice.payerEmail || '');
      } else {
        setLoadError(res.error || 'Invoice not found or payment link is invalid.');
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [invoiceId, publicKeyToken]);

  const isFallbackMode = Boolean(
    forceFallbackMode ||
      invoice?.paymentConfig?.checkoutMode === 'hosted_fallback' ||
      !invoice?.paymentConfig?.merchantId ||
      !invoice?.paymentConfig?.publicKey
  );

  // 2. Mount PCI-compliant Neon Pay v4.0 Card field when invoice is unpaid & in direct mode
  useEffect(() => {
    if (!invoice || invoice.status !== 'unpaid' || isFallbackMode) return;
    const { merchantId, publicKey } = invoice.paymentConfig || {};
    if (!merchantId || !publicKey) return;

    let cancelled = false;
    const mountEl = cardMountRef.current;

    loadNeonPayScript()
      .then(async () => {
        if (cancelled || !window.NeonPay || !mountEl) return;
        mountEl.innerHTML = '';

        const np = new window.NeonPay(publicKey, merchantId);
        neonPayRef.current = np;
        await np.canMakePayments();
        if (cancelled) return;

        const field = np.createField('card', {
          style: {
            base: {
              fontSize: '15px',
              color: '#1c1917',
              fontFamily: 'Roboto, system-ui, sans-serif',
            },
          },
        });
        cardFieldRef.current = field;
        field.on('ready', () => {
          if (!cancelled) setCardReady(true);
        });
        field.on('change', (ev) => {
          const maybeErr = (ev as { error?: { message?: string } } | undefined)?.error?.message;
          if (!cancelled && maybeErr) {
            setPayError(maybeErr);
          } else if (!cancelled) {
            setPayError(null);
          }
        });
        await field.mount(mountEl);

        // Safety fallback in case the 'ready' event fired before listener or silently
        window.setTimeout(() => {
          if (!cancelled) setCardReady(true);
        }, 1800);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('[Public Invoice] NeonPay SDK load warning:', err);
        setSdkError('Unable to initialize embedded Neon Pay card fields in this browser.');
        setForceFallbackMode(true);
      });

    return () => {
      cancelled = true;
      if (cardFieldRef.current?.unmountField && mountEl) {
        try {
          cardFieldRef.current.unmountField(mountEl);
        } catch {
          // ignore unmount cleanup errors
        }
      }
      cardFieldRef.current = null;
      neonPayRef.current = null;
    };
  }, [invoice, isFallbackMode]);

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || invoice.status !== 'unpaid') return;
    setPayError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setPayError('Please enter the cardholder first and last name.');
      return;
    }
    if (!addressLine1.trim() || !city.trim() || !stateCode.trim() || !zipCode.trim()) {
      setPayError('Please enter your complete billing address (street, city, state, and ZIP code).');
      return;
    }
    if (!neonPayRef.current || !cardFieldRef.current) {
      setPayError('Secure card input is still loading. Please wait a second and try again.');
      return;
    }

    setIsPaying(true);
    try {
      const tokenResult = await neonPayRef.current.createToken(cardFieldRef.current, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        address_line_1: addressLine1.trim(),
        address_line_2: addressLine2.trim(),
        address_city: city.trim(),
        address_state: stateCode.trim().toUpperCase(),
        address_zip: zipCode.trim(),
        address_country: 'US',
        email: email.trim(),
      });

      const tokenStr =
        typeof tokenResult === 'string'
          ? tokenResult
          : String(tokenResult?.token || '').trim();
      const last4 =
        typeof tokenResult === 'object' && tokenResult
          ? String(tokenResult.last4 || tokenResult.card_last_4 || '')
          : '';

      if (!tokenStr) {
        setPayError('Could not verify your card details. Please check card number, expiration, and CVC.');
        setIsPaying(false);
        return;
      }

      const payRes = await submitPublicInvoicePayment(invoice.id, {
        k: publicKeyToken,
        token: tokenStr,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim() || undefined,
        cardLast4: last4 || undefined,
        billingAddress: {
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim() || undefined,
          city: city.trim(),
          stateProvinceCode: stateCode.trim().toUpperCase(),
          zipCode: zipCode.trim(),
        },
      });

      if (payRes.success && payRes.invoice) {
        setInvoice(payRes.invoice);
        setIsPaying(false);
        return;
      }

      if (payRes.alreadyPaid && payRes.invoice) {
        setInvoice(payRes.invoice);
        setIsPaying(false);
        return;
      }

      if (payRes.onlineTokenRestricted) {
        setFallbackNotice(
          'Direct in-page card checkout is restricted by the payment gateway for this account. Please complete payment securely using our official Neon Pay checkout button below.'
        );
        setForceFallbackMode(true);
        setIsPaying(false);
        return;
      }

      setPayError(payRes.error || 'Payment could not be completed. Please try again.');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : 'Please double-check your card number, expiration date, and security code.';
      setPayError(msg || 'Card validation failed. Please review your card details.');
    } finally {
      setIsPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#344ea2]/10 text-[#344ea2] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
        <p className="font-fredoka text-lg font-bold text-stone-800">
          Loading Social Medium Invoice...
        </p>
        <p className="text-xs text-stone-500">Verifying secure payment link</p>
      </div>
    );
  }

  if (loadError || !invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-stone-200 shadow-lg p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-fredoka text-2xl font-bold text-stone-900">
              Invoice Link Unavailable
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              {loadError || 'We could not locate this invoice.'}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600 space-y-1.5 text-left">
            <p className="font-bold text-stone-800">Need help from Social Medium?</p>
            <p className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#344ea2]" />
              <span>hello@socialmedium.space</span>
            </p>
            <p className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#344ea2]" />
              <span>(818) 646-6844</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isPaid = invoice.status === 'paid';
  const isVoid = invoice.status === 'void';
  const hostedFallbackUrl = buildHostedFallbackFormUrl(invoice);

  return (
    <div className="min-h-screen py-6 sm:py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Brand Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#3bc0cd] via-[#344ea2] to-[#f16622] text-white font-fredoka font-bold text-lg flex items-center justify-center shadow-sm">
              SM
            </div>
            <div>
              <h1 className="font-fredoka text-xl sm:text-2xl font-bold text-stone-900 leading-tight">
                Social Medium Makerspace
              </h1>
              <p className="text-xs text-stone-500">
                Social Medium Nonprofit · 7521 Fallbrook Ave, West Hills, CA 91307 · EIN 41-3856715
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              printInvoiceDocument(
                invoice,
                buildInvoicePaymentUrl(invoice.id, publicKeyToken)
              )
            }
            className="print:hidden px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isPaid ? 'Print / Save Receipt' : 'Print / Save PDF Invoice'}</span>
          </button>
        </div>

        {/* Main Invoice Card */}
        <div className="bg-white rounded-3xl border border-stone-200 shadow-md overflow-hidden">
          {/* Status Banner */}
          <div
            className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
              isPaid
                ? 'bg-emerald-50 border-emerald-200'
                : isVoid
                ? 'bg-stone-100 border-stone-200'
                : 'bg-gradient-to-r from-[#344ea2] to-[#273c82] text-white border-[#344ea2]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {isPaid ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              ) : isVoid ? (
                <Ban className="w-6 h-6 text-stone-500 shrink-0" />
              ) : (
                <Receipt className="w-6 h-6 text-[#3bc0cd] shrink-0" />
              )}
              <div>
                <p
                  className={`text-[11px] font-mono font-bold uppercase tracking-wider ${
                    isPaid
                      ? 'text-emerald-700'
                      : isVoid
                      ? 'text-stone-500'
                      : 'text-sky-200'
                  }`}
                >
                  {isPaid ? 'Payment Receipt' : isVoid ? 'Voided Invoice' : 'Membership Invoice'}
                </p>
                <h2
                  className={`font-fredoka text-xl font-bold ${
                    isPaid
                      ? 'text-emerald-950'
                      : isVoid
                      ? 'text-stone-700'
                      : 'text-white'
                  }`}
                >
                  Invoice #{invoice.invoiceNumber}
                </h2>
              </div>
            </div>

            <div className="text-right">
              <p
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  isPaid
                    ? 'text-emerald-700'
                    : isVoid
                    ? 'text-stone-500'
                    : 'text-sky-200'
                }`}
              >
                {isPaid ? 'Paid in Full' : isVoid ? 'Void' : 'Amount Due'}
              </p>
              <p
                className={`font-fredoka text-2xl sm:text-3xl font-bold ${
                  isPaid
                    ? 'text-emerald-800'
                    : isVoid
                    ? 'text-stone-500 line-through'
                    : 'text-white'
                }`}
              >
                {formatCents(invoice.totalCents)}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Billed To vs Member Beneficiary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                  Billed To (Payer)
                </p>
                <p className="font-bold text-stone-900 text-base">{invoice.payerName}</p>
                {invoice.payerEmail && (
                  <p className="text-xs text-stone-600">{invoice.payerEmail}</p>
                )}
                <div className="pt-1.5 text-[11px] text-stone-500 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>Issued: {formatInvoiceDate(invoice.createdAt)}</span>
                  {invoice.dueDate && <span>Due: {formatInvoiceDate(invoice.dueDate)}</span>}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Membership Applied To</span>
                </p>
                <p className="font-bold text-emerald-950 text-base">{invoice.memberName}</p>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  {invoice.payerIsMember
                    ? 'Payment activates membership directly on your Social Medium member account.'
                    : `Payment activates membership directly on ${invoice.memberName}'s account — not the payer's.`}
                </p>
              </div>
            </div>

            {/* Itemized Membership Breakdown */}
            <div className="rounded-2xl border border-stone-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
                <span>Description</span>
                <span>Amount</span>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-bold text-stone-900 text-sm sm:text-base flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#344ea2] shrink-0" />
                      <span>
                        {invoice.membershipLevelName} — {invoice.months} Month
                        {invoice.months === 1 ? '' : 's'}
                      </span>
                    </p>
                    <p className="text-xs text-stone-600">
                      {formatCents(invoice.unitPriceCents)}/month × {invoice.months} month
                      {invoice.months === 1 ? '' : 's'} (one-time payment, no auto-renewal)
                    </p>
                    {invoice.coverageStartDate && invoice.coverageEndDate && (
                      <p className="text-xs font-semibold text-indigo-700 inline-flex items-center gap-1.5 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200/70 mt-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          Active Dates: {formatInvoiceDate(invoice.coverageStartDate)} –{' '}
                          {formatInvoiceDate(invoice.coverageEndDate)}
                        </span>
                      </p>
                    )}
                  </div>
                  <p className="font-bold text-stone-900 text-sm sm:text-base shrink-0">
                    {formatCents(invoice.subtotalCents)}
                  </p>
                </div>

                {invoice.discountCents > 0 && (
                  <div className="flex items-center justify-between text-sm text-emerald-700 pt-2.5 border-t border-stone-100">
                    <span>Discount / Adjustment</span>
                    <span className="font-bold">-{formatCents(invoice.discountCents)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-stone-200">
                  <span className="font-bold text-stone-900 text-base">
                    {isPaid ? 'Total Paid' : 'Total Due'}
                  </span>
                  <span className="font-fredoka text-2xl font-bold text-stone-900">
                    {formatCents(invoice.totalCents)}
                  </span>
                </div>
              </div>
            </div>

            {invoice.payerMemo && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs sm:text-sm text-amber-950">
                <span className="font-bold">Note from Social Medium: </span>
                {invoice.payerMemo}
              </div>
            )}

            {/* STATE A: PAID RECEIPT */}
            {isPaid && (
              <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                  <div>
                    <h3 className="font-fredoka text-lg font-bold text-emerald-950">
                      Thank You! Payment Received &amp; Membership Active
                    </h3>
                    <p className="text-xs text-emerald-800">
                      <strong>{invoice.memberName}</strong> is now active for{' '}
                      <strong>
                        {formatInvoiceDate(invoice.coverageStartDate)} –{' '}
                        {formatInvoiceDate(invoice.coverageEndDate)}
                      </strong>
                      .
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-emerald-200/70 text-xs text-emerald-900">
                  <div>
                    <span className="text-emerald-700 font-semibold">Paid By:</span>{' '}
                    <strong>{invoice.paidByName || invoice.payerName}</strong>
                  </div>
                  <div>
                    <span className="text-emerald-700 font-semibold">Date Paid:</span>{' '}
                    <strong>
                      {invoice.paidAt ? new Date(invoice.paidAt).toLocaleString() : 'Completed'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-emerald-700 font-semibold">Payment Method:</span>{' '}
                    <strong>
                      {invoice.paymentMethod || 'Neon Pay'}
                      {invoice.paymentLast4 ? ` (•••• ${invoice.paymentLast4})` : ''}
                    </strong>
                  </div>
                  {invoice.paymentTransactionNumber && (
                    <div>
                      <span className="text-emerald-700 font-semibold">Confirmation #:</span>{' '}
                      <strong className="font-mono">{invoice.paymentTransactionNumber}</strong>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STATE B: VOIDED */}
            {isVoid && (
              <div className="p-5 rounded-2xl bg-stone-100 border border-stone-200 text-center space-y-1.5">
                <Ban className="w-7 h-7 text-stone-400 mx-auto" />
                <p className="font-bold text-stone-800 text-sm">This Invoice Has Been Voided</p>
                <p className="text-xs text-stone-600">
                  No payment is due on this link. Please reach out to Social Medium if you need an updated invoice.
                </p>
              </div>
            )}

            {/* STATE C: UNPAID — DIRECT NEON PAY CHECKOUT OR HOSTED FALLBACK */}
            {!isPaid && !isVoid && (
              <div className="print:hidden pt-2 border-t border-stone-200 space-y-4">
                {isFallbackMode ? (
                  <div className="p-5 sm:p-6 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#344ea2] text-white flex items-center justify-center shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-fredoka text-lg font-bold text-stone-900">
                          Pay Securely via Social Medium&apos;s Neon Pay Form
                        </h3>
                        <p className="text-xs text-stone-600 leading-relaxed">
                          {fallbackNotice ||
                            sdkError ||
                            `Click below to complete your ${formatCents(
                              invoice.totalCents
                            )} payment through Social Medium's secure Neon One checkout page. Once submitted, our team will confirm and activate ${
                              invoice.memberName
                            }'s ${invoice.months}-month membership.`}
                        </p>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-sky-200/80 text-xs text-stone-700 space-y-1">
                      <p>
                        <strong>Amount to Enter:</strong> {formatCents(invoice.totalCents)}
                      </p>
                      <p>
                        <strong>Reference / Memo:</strong> Invoice #{invoice.invoiceNumber} —{' '}
                        {invoice.memberName} ({invoice.months} mos)
                      </p>
                    </div>

                    <a
                      href={hostedFallbackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3.5 px-5 rounded-xl bg-[#f16622] hover:bg-[#d95717] text-white font-bold text-sm shadow-sm inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Pay {formatCents(invoice.totalCents)} via Neon Pay</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                ) : (
                  <form onSubmit={handlePaySubmit} className="space-y-5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="font-fredoka text-lg font-bold text-stone-900 flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-[#344ea2]" />
                        <span>Secure Card Payment</span>
                      </h3>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                        <Lock className="w-3 h-3" />
                        <span>Encrypted by Neon Pay</span>
                      </span>
                    </div>

                    {/* Cardholder Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-600 mb-1">
                          Cardholder First Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="given-name"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-600 mb-1">
                          Cardholder Last Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="family-name"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Receipt Email Address
                      </label>
                      <input
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                      />
                    </div>

                    {/* PCI-Compliant Neon Pay Hosted Card Field */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-stone-600">
                        Credit or Debit Card <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-[#344ea2]/25 focus-within:border-[#344ea2] min-h-[48px]">
                        {!cardReady && (
                          <div className="flex items-center gap-2 text-xs text-stone-400 py-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Loading secure Neon Pay card fields...</span>
                          </div>
                        )}
                        <div ref={cardMountRef} id="neonpay-card-field" />
                      </div>
                    </div>

                    {/* Billing Address (Required for Neon Pay AVS) */}
                    <div className="space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Billing Address</span>
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-stone-600 mb-1">
                            Street Address <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            autoComplete="address-line1"
                            value={addressLine1}
                            onChange={(e) => setAddressLine1(e.target.value)}
                            placeholder="123 Main St"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-600 mb-1">
                            Apt / Unit
                          </label>
                          <input
                            type="text"
                            autoComplete="address-line2"
                            value={addressLine2}
                            onChange={(e) => setAddressLine2(e.target.value)}
                            placeholder="Optional"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="col-span-2">
                          <label className="block text-xs font-semibold text-stone-600 mb-1">
                            City <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            autoComplete="address-level2"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="West Hills"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-600 mb-1">
                            State <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={stateCode}
                            onChange={(e) => setStateCode(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                          >
                            {US_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-600 mb-1">
                            ZIP Code <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            autoComplete="postal-code"
                            value={zipCode}
                            onChange={(e) => setZipCode(e.target.value)}
                            placeholder="91307"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                          />
                        </div>
                      </div>
                    </div>

                    {payError && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{payError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isPaying || !cardReady}
                      className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isPaying ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span>Processing {formatCents(invoice.totalCents)} Payment...</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>Pay {formatCents(invoice.totalCents)} Now</span>
                        </>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Card details are processed directly by Neon Pay and never touch our servers.</span>
                      </span>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-stone-500 pb-6">
          Questions about this invoice? Email{' '}
          <a href="mailto:hello@socialmedium.space" className="underline hover:text-stone-800">
            hello@socialmedium.space
          </a>{' '}
          or call (818) 646-6844.
        </p>
      </div>
    </div>
  );
}

export default function PublicInvoicePayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-stone-500 font-mono text-sm">
          Loading invoice...
        </div>
      }
    >
      <PublicInvoicePayContent />
    </Suspense>
  );
}
