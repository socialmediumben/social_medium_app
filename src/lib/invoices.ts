import { NEON_PROXY_URL } from './neon';
import {
  ActivateStaffInvoiceInput,
  CreateStaffInvoiceInput,
  InvoiceMemberContext,
  InvoiceMembershipTierOption,
  InvoicePaymentConfig,
  PayPublicInvoiceInput,
  PublicInvoiceRecord,
  StaffInvoiceRecord,
  StaffInvoicesSummary,
} from './types';

export const PRODUCTION_INVOICE_ORIGIN = 'https://app.socialmedium.space';

/**
 * Formats integer cents as USD currency (e.g., 30000 -> "$300.00").
 */
export function formatCents(cents: number): string {
  const safe = Math.round(Number(cents) || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe / 100);
}

/**
 * Formats a YYYY-MM-DD ISO date into a friendly display date (e.g., "Jan 1, 2027").
 */
export function formatInvoiceDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const match = String(isoDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(isoDate);
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(dt.getTime())) return String(isoDate);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Adds integer calendar months to YYYY-MM-DD using UTC math and clamps month-end overflow.
 */
export function addMonthsToISO(startISO: string, months: number): string {
  const match = String(startISO || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const mInt = Math.max(1, Math.min(36, Math.round(Number(months) || 1)));

  const totalMonthIndex = y * 12 + (m - 1) + mInt;
  const targetYear = Math.floor(totalMonthIndex / 12);
  const targetMonthZero = ((totalMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonthZero + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);

  return `${String(targetYear).padStart(4, '0')}-${String(targetMonthZero + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

/**
 * Computes Neon CRM's inclusive membership coverage end date (start + N months - 1 day).
 */
export function computeCoverageEndDate(startISO: string, months: number): string {
  const nextCycle = addMonthsToISO(startISO, months);
  if (!nextCycle) return '';
  const [y, m, d] = nextCycle.split('-').map(Number);
  const endDt = new Date(Date.UTC(y, m - 1, d - 1));
  return `${String(endDt.getUTCFullYear()).padStart(4, '0')}-${String(endDt.getUTCMonth() + 1).padStart(2, '0')}-${String(endDt.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Computes exact integer-cent invoice totals.
 */
export function computeInvoiceTotals(
  unitPriceCents: number,
  months: number,
  discountCents = 0
): {
  months: number;
  unitPriceCents: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
} {
  const safeMonths = Math.max(1, Math.min(36, Math.round(Number(months) || 1)));
  const safeUnit = Math.max(0, Math.round(Number(unitPriceCents) || 0));
  const subtotalCents = safeUnit * safeMonths;
  const safeDiscount = Math.min(subtotalCents, Math.max(0, Math.round(Number(discountCents) || 0)));
  return {
    months: safeMonths,
    unitPriceCents: safeUnit,
    subtotalCents,
    discountCents: safeDiscount,
    totalCents: subtotalCents - safeDiscount,
  };
}

/**
 * Builds the canonical public payment URL for a given invoice.
 * Always targets the public root (/pay/?id=...&k=...) so beta testing still produces clean links
 * (or uses localhost when running locally).
 */
export function buildInvoicePaymentUrl(invoiceId: string, publicToken: string): string {
  const params = new URLSearchParams({
    id: invoiceId,
    k: publicToken,
  });

  if (typeof window !== 'undefined') {
    const { hostname, origin } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${origin}/pay/?${params.toString()}`;
    }
  }
  return `${PRODUCTION_INVOICE_ORIGIN}/pay/?${params.toString()}`;
}

/**
 * Builds a friendly, ready-to-paste text/email message addressed to the payer.
 */
export function buildInvoiceShareMessage(invoice: StaffInvoiceRecord): string {
  const payUrl = buildInvoicePaymentUrl(invoice.id, invoice.publicToken);
  const amountStr = formatCents(invoice.totalCents);
  const moLabel = `${invoice.months} month${invoice.months === 1 ? '' : 's'}`;
  const rangeStr =
    invoice.coverageStartDate && invoice.coverageEndDate
      ? `${formatInvoiceDate(invoice.coverageStartDate)} – ${formatInvoiceDate(invoice.coverageEndDate)}`
      : '';
  const dueStr = invoice.dueDate ? ` (due ${formatInvoiceDate(invoice.dueDate)})` : '';

  if (invoice.payerIsMember) {
    return [
      `Hi ${invoice.payerName}!`,
      ``,
      `Here is your Social Medium Makerspace invoice (#${invoice.invoiceNumber}) for ${moLabel} of ${invoice.membershipLevelName} (${amountStr}${dueStr})${rangeStr ? ` covering ${rangeStr}` : ''}.`,
      ``,
      `You can view and pay securely online here:`,
      payUrl,
      ``,
      `Once paid, your membership will automatically be active on your account. Thank you for being part of Social Medium!`,
    ].join('\n');
  }

  return [
    `Hi ${invoice.payerName}!`,
    ``,
    `Here is the Social Medium Makerspace invoice (#${invoice.invoiceNumber}) for ${invoice.memberName}'s ${moLabel} of ${invoice.membershipLevelName} (${amountStr}${dueStr})${rangeStr ? ` covering ${rangeStr}` : ''}.`,
    ``,
    `You can view and pay securely online here:`,
    payUrl,
    ``,
    `Once paid, the membership will automatically be applied directly to ${invoice.memberName}'s account. Thank you so much for supporting Social Medium!`,
  ].join('\n');
}

/**
 * Builds a pre-filled fallback Neon Hosted Form URL when API online token checkout is restricted.
 */
export function buildHostedFallbackFormUrl(invoice: PublicInvoiceRecord): string {
  const base =
    invoice.paymentConfig?.fallbackFormUrl ||
    'https://socialmedium.app.neoncrm.com/forms/store-donation-form';
  const params = new URLSearchParams();
  params.set('amount', (invoice.totalCents / 100).toFixed(2));
  params.set(
    'purpose',
    `Invoice ${invoice.invoiceNumber} — ${invoice.memberName} (${invoice.months} mo ${invoice.membershipLevelName})`
  );
  return `${base}${base.includes('?') ? '&' : '?'}${params.toString()}`;
}

// ==========================================
// API CLIENT CALLS
// ==========================================

export async function fetchInvoiceCatalog(forceRefresh = false): Promise<{
  success: boolean;
  tiers: InvoiceMembershipTierOption[];
  paymentConfig?: InvoicePaymentConfig;
  error?: string;
}> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/invoices/catalog${forceRefresh ? '?refresh=true' : ''}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        tiers: [],
        error: data?.error || `Failed to load membership tiers (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      tiers: Array.isArray(data.tiers) ? data.tiers : [],
      paymentConfig: data.paymentConfig,
    };
  } catch (err: unknown) {
    return {
      success: false,
      tiers: [],
      error: err instanceof Error ? err.message : 'Network error loading membership tiers.',
    };
  }
}

export async function fetchInvoiceMemberContext(accountId: string): Promise<{
  success: boolean;
  member?: InvoiceMemberContext;
  error?: string;
}> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/invoices/member-context/${encodeURIComponent(accountId)}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data.member) {
      return {
        success: false,
        error: data?.error || `Failed to inspect member's current membership (HTTP ${res.status}).`,
      };
    }
    return { success: true, member: data.member };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error loading member membership context.',
    };
  }
}

export async function fetchStaffInvoices(forceRefresh = false): Promise<{
  success: boolean;
  invoices: StaffInvoiceRecord[];
  summary?: StaffInvoicesSummary;
  paymentConfig?: InvoicePaymentConfig;
  error?: string;
}> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/invoices${forceRefresh ? '?refresh=true' : ''}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        invoices: [],
        error: data?.error || `Failed to load invoices (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      invoices: Array.isArray(data.invoices) ? data.invoices : [],
      summary: data.summary,
      paymentConfig: data.paymentConfig,
    };
  } catch (err: unknown) {
    return {
      success: false,
      invoices: [],
      error: err instanceof Error ? err.message : 'Network error loading invoices.',
    };
  }
}

export async function createStaffInvoice(input: CreateStaffInvoiceInput): Promise<{
  success: boolean;
  invoice?: StaffInvoiceRecord;
  storedInNeon?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data.invoice) {
      return {
        success: false,
        error: data?.error || `Failed to create invoice (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      invoice: data.invoice,
      storedInNeon: Boolean(data.storedInNeon),
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error creating invoice.',
    };
  }
}

export async function voidStaffInvoice(
  invoiceId: string,
  reason?: string
): Promise<{ success: boolean; invoice?: StaffInvoiceRecord; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/invoices/${encodeURIComponent(invoiceId)}/void`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Voided by staff' }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to void invoice (HTTP ${res.status}).`,
      };
    }
    return { success: true, invoice: data.invoice };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error voiding invoice.',
    };
  }
}

export async function activateStaffInvoice(
  invoiceId: string,
  input: ActivateStaffInvoiceInput
): Promise<{ success: boolean; invoice?: StaffInvoiceRecord; error?: string }> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/invoices/${encodeURIComponent(invoiceId)}/activate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to mark invoice paid & activate membership (HTTP ${res.status}).`,
      };
    }
    return { success: true, invoice: data.invoice };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error activating membership.',
    };
  }
}

export async function fetchPublicInvoice(
  invoiceId: string,
  publicToken: string
): Promise<{ success: boolean; invoice?: PublicInvoiceRecord; error?: string }> {
  try {
    const params = new URLSearchParams({ k: publicToken });
    const res = await fetch(
      `${NEON_PROXY_URL}/api/invoices/${encodeURIComponent(invoiceId)}?${params.toString()}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data.invoice) {
      return {
        success: false,
        error: data?.error || 'Invoice not found or payment link is invalid.',
      };
    }
    return { success: true, invoice: data.invoice };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unable to reach Social Medium billing server.',
    };
  }
}

export async function submitPublicInvoicePayment(
  invoiceId: string,
  payload: PayPublicInvoiceInput
): Promise<{
  success: boolean;
  invoice?: PublicInvoiceRecord;
  alreadyPaid?: boolean;
  onlineTokenRestricted?: boolean;
  fallbackFormUrl?: string;
  error?: string;
}> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/invoices/${encodeURIComponent(invoiceId)}/pay`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        invoice: data?.invoice,
        alreadyPaid: Boolean(data?.alreadyPaid),
        onlineTokenRestricted: Boolean(data?.onlineTokenRestricted),
        fallbackFormUrl: data?.fallbackFormUrl,
        error: data?.error || `Payment failed (HTTP ${res.status}).`,
      };
    }
    return { success: true, invoice: data.invoice };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error processing payment.',
    };
  }
}
