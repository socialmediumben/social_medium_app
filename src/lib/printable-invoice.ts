import { PublicInvoiceRecord, StaffInvoiceRecord } from './types';
import { formatCents, formatInvoiceDate } from './invoices';

export interface PrintableInvoiceExtras {
  billToCompany?: string;
  billToAddress?: string;
  poNumber?: string;
  paymentTerms?: string;
  includeOnlineLink?: boolean;
  includeQrCode?: boolean;
  includeCheckInstructions?: boolean;
  customNote?: string;
}

export type PrintableInvoiceInput = Pick<
  StaffInvoiceRecord | PublicInvoiceRecord,
  | 'id'
  | 'invoiceNumber'
  | 'status'
  | 'memberName'
  | 'payerIsMember'
  | 'payerName'
  | 'payerEmail'
  | 'membershipLevelName'
  | 'months'
  | 'unitPriceCents'
  | 'subtotalCents'
  | 'discountCents'
  | 'totalCents'
  | 'coverageStartDate'
  | 'coverageEndDate'
  | 'dueDate'
  | 'payerMemo'
  | 'createdAt'
  | 'paidAt'
  | 'paidByName'
  | 'paymentMethod'
  | 'paymentTransactionNumber'
  | 'paymentLast4'
> & {
  memberAccountId?: string;
  payerPhone?: string;
  neonMembershipId?: string | null;
};

function escapeHtml(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeMultilineHtml(raw: string | null | undefined): string {
  return escapeHtml(raw).replace(/\r?\n/g, '<br />');
}

/**
 * Generates a complete, self-contained US Letter printable HTML invoice document.
 * Completely isolated from the main app's 3in x 2in thermal nametag @page rules in globals.css.
 */
export function buildPrintableInvoiceHtml(
  invoice: PrintableInvoiceInput,
  paymentUrl: string,
  extras: PrintableInvoiceExtras = {}
): string {
  const isPaid = invoice.status === 'paid';
  const isVoid = invoice.status === 'void';

  const billToCompany = (extras.billToCompany || '').trim();
  const billToAddress = (extras.billToAddress || '').trim();
  const poNumber = (extras.poNumber || '').trim();
  const paymentTerms = (extras.paymentTerms || '').trim() || (invoice.dueDate ? `Due ${formatInvoiceDate(invoice.dueDate)}` : 'Due Upon Receipt');
  const includeOnlineLink = extras.includeOnlineLink !== false && Boolean(paymentUrl);
  const includeQrCode = extras.includeQrCode !== false && includeOnlineLink;
  const includeCheckInstructions = extras.includeCheckInstructions !== false;
  const finalNote = (extras.customNote !== undefined ? extras.customNote : invoice.payerMemo || '').trim();

  const issueDateStr = formatInvoiceDate(invoice.createdAt) || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const dueDateStr = invoice.dueDate ? formatInvoiceDate(invoice.dueDate) : 'Upon Receipt';
  const coverageStr =
    invoice.coverageStartDate && invoice.coverageEndDate
      ? `${formatInvoiceDate(invoice.coverageStartDate)} – ${formatInvoiceDate(invoice.coverageEndDate)}`
      : `${invoice.months} Month${invoice.months === 1 ? '' : 's'}`;

  const docTitle = isPaid
    ? `Receipt-${invoice.invoiceNumber}-SocialMedium`
    : `Invoice-${invoice.invoiceNumber}-SocialMedium`;

  const statusBadgeHtml = isPaid
    ? `<span class="status-pill status-paid">PAID IN FULL</span>`
    : isVoid
    ? `<span class="status-pill status-void">VOIDED</span>`
    : `<span class="status-pill status-unpaid">AMOUNT DUE</span>`;

  const qrImgUrl = includeQrCode
    ? `https://api.qrserver.com/v1/create-qr-code/?size=132x132&margin=4&data=${encodeURIComponent(paymentUrl)}`
    : '';

  const paidDateStr = invoice.paidAt
    ? new Date(invoice.paidAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page {
      size: letter portrait;
      margin: 0.48in;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1c1917;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 10pt;
      line-height: 1.45;
    }

    .sheet {
      width: 100%;
      max-width: 7.54in;
      margin: 0 auto;
      padding: 0;
      background: #ffffff;
    }

    @media screen {
      body {
        background: #f5f5f4;
        padding: 20px 16px;
      }
      .sheet {
        background: #ffffff;
        padding: 36px 40px;
        border: 1px solid #e7e5e4;
        border-radius: 12px;
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
      }
    }

    /* Top Accent Bar */
    .accent-bar {
      height: 5px;
      width: 100%;
      border-radius: 99px;
      background: linear-gradient(90deg, #3bc0cd 0%, #344ea2 55%, #f16622 100%);
      margin-bottom: 18px;
    }

    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 16px;
      border-bottom: 1.5px solid #e7e5e4;
    }

    .org-block {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }

    .logo-mark {
      width: 44px;
      height: 44px;
      border-radius: 11px;
      background: linear-gradient(135deg, #3bc0cd 0%, #344ea2 55%, #f16622 100%);
      color: #ffffff;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .org-name {
      margin: 0;
      font-size: 16pt;
      font-weight: 800;
      color: #0c0a09;
      letter-spacing: -0.015em;
      line-height: 1.15;
    }

    .org-sub {
      margin: 2px 0 6px 0;
      font-size: 8.5pt;
      font-weight: 700;
      color: #344ea2;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .org-details {
      margin: 0;
      font-size: 8.5pt;
      color: #57534e;
      line-height: 1.45;
    }

    .doc-meta {
      text-align: right;
      min-width: 215px;
    }

    .doc-type {
      margin: 0 0 6px 0;
      font-size: 20pt;
      font-weight: 900;
      letter-spacing: 0.04em;
      color: #344ea2;
      line-height: 1;
    }

    .doc-type.paid {
      color: #047857;
    }

    .doc-type.void {
      color: #78716c;
    }

    .status-pill {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 99px;
      font-size: 7.5pt;
      font-weight: 800;
      letter-spacing: 0.06em;
      margin-bottom: 10px;
    }

    .status-unpaid {
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fcd34d;
    }

    .status-paid {
      background: #d1fae5;
      color: #065f46;
      border: 1px solid #6ee7b7;
    }

    .status-void {
      background: #f5f5f4;
      color: #57534e;
      border: 1px solid #d6d3d1;
    }

    .meta-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
    }

    .meta-table td {
      padding: 2px 0;
    }

    .meta-label {
      color: #78716c;
      font-weight: 600;
      text-align: right;
      padding-right: 10px !important;
    }

    .meta-value {
      color: #1c1917;
      font-weight: 700;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    /* Two-Column Parties Section */
    .parties {
      display: flex;
      gap: 16px;
      margin-top: 16px;
      margin-bottom: 18px;
    }

    .party-box {
      flex: 1;
      border: 1px solid #e7e5e4;
      border-radius: 10px;
      padding: 12px 14px;
      background: #fafaf9;
    }

    .party-box.beneficiary {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }

    .party-kicker {
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #78716c;
      margin: 0 0 5px 0;
    }

    .party-box.beneficiary .party-kicker {
      color: #047857;
    }

    .party-primary {
      font-size: 11pt;
      font-weight: 800;
      color: #0c0a09;
      margin: 0 0 2px 0;
    }

    .party-secondary {
      font-size: 9pt;
      font-weight: 600;
      color: #292524;
      margin: 0 0 2px 0;
    }

    .party-line {
      font-size: 8.5pt;
      color: #57534e;
      margin: 2px 0 0 0;
    }

    .party-note {
      font-size: 8pt;
      color: #065f46;
      margin: 6px 0 0 0;
      padding-top: 6px;
      border-top: 1px dashed #86efac;
    }

    /* Line Items Table */
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      border: 1px solid #e7e5e4;
      border-radius: 10px;
      overflow: hidden;
    }

    .items-table thead th {
      background: #1c1917;
      color: #ffffff;
      font-size: 8pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 9px 12px;
      text-align: left;
    }

    .items-table thead th.num,
    .items-table tbody td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .items-table tbody td {
      padding: 12px;
      border-bottom: 1px solid #e7e5e4;
      vertical-align: top;
      font-size: 9.2pt;
    }

    .item-title {
      font-weight: 800;
      color: #0c0a09;
      font-size: 10pt;
      margin: 0 0 3px 0;
    }

    .item-sub {
      font-size: 8.3pt;
      color: #57534e;
      margin: 0;
    }

    /* Totals */
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 18px;
    }

    .totals-table {
      width: 280px;
      border-collapse: collapse;
      font-size: 9.2pt;
    }

    .totals-table td {
      padding: 5px 8px;
    }

    .totals-table td.label {
      color: #57534e;
      font-weight: 600;
    }

    .totals-table td.val {
      text-align: right;
      font-weight: 700;
      color: #1c1917;
      font-variant-numeric: tabular-nums;
    }

    .totals-table tr.discount td {
      color: #047857;
    }

    .totals-table tr.grand-total td {
      padding-top: 9px;
      padding-bottom: 9px;
      border-top: 2px solid #1c1917;
      border-bottom: 2px solid #1c1917;
      font-size: 12pt;
      font-weight: 900;
      color: #0c0a09;
      background: #fafaf9;
    }

    .totals-table tr.grand-total.paid td {
      border-color: #059669;
      color: #065f46;
      background: #ecfdf5;
    }

    .totals-table tr.balance-row td {
      padding-top: 6px;
      font-size: 9pt;
      font-weight: 800;
      color: #047857;
    }

    /* Memo Box */
    .memo-box {
      padding: 10px 14px;
      border-radius: 9px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      font-size: 8.8pt;
      color: #78350f;
      margin-bottom: 16px;
    }

    .memo-box strong {
      color: #451a03;
    }

    /* Payment Instructions / Receipt Confirmation */
    .payment-panel {
      border: 1.5px solid #cbd5e1;
      border-radius: 11px;
      padding: 14px 16px;
      background: #f8fafc;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }

    .payment-panel.paid-panel {
      border-color: #6ee7b7;
      background: #ecfdf5;
    }

    .payment-title {
      margin: 0 0 10px 0;
      font-size: 9pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #344ea2;
    }

    .payment-panel.paid-panel .payment-title {
      color: #065f46;
    }

    .payment-grid {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }

    .payment-methods {
      flex: 1;
      min-width: 0;
    }

    .method-block {
      margin-bottom: 10px;
    }

    .method-block:last-child {
      margin-bottom: 0;
    }

    .method-heading {
      font-size: 8.8pt;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 2px 0;
    }

    .method-text {
      font-size: 8.3pt;
      color: #475569;
      margin: 0;
      line-height: 1.45;
    }

    .pay-url-box {
      margin-top: 5px;
      padding: 6px 9px;
      border-radius: 6px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 7.8pt;
      color: #1d4ed8;
      word-break: break-all;
    }

    .qr-box {
      text-align: center;
      flex-shrink: 0;
      padding: 8px;
      border-radius: 10px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
    }

    .qr-box img {
      display: block;
      width: 96px;
      height: 96px;
      margin: 0 auto 4px auto;
    }

    .qr-caption {
      font-size: 7pt;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .receipt-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 18px;
      font-size: 8.8pt;
    }

    .receipt-item span {
      display: block;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #047857;
    }

    .receipt-item strong {
      color: #064e3b;
    }

    /* Footer */
    .footer {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid #e7e5e4;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 8pt;
      color: #78716c;
    }

    .footer strong {
      color: #44403c;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="accent-bar"></div>

    <!-- Letterhead & Invoice Metadata -->
    <div class="header">
      <div class="org-block">
        <div class="logo-mark">SM</div>
        <div>
          <h1 class="org-name">Social Medium Makerspace</h1>
          <p class="org-sub">Social Medium · 501(c)(3) Nonprofit Organization</p>
          <p class="org-details">
            7521 Fallbrook Ave, West Hills, CA 91307<br />
            (818) 646-6844 &nbsp;&middot;&nbsp; hello@socialmedium.space &nbsp;&middot;&nbsp; socialmedium.space<br />
            <strong>Federal Tax ID (EIN):</strong> 41-3856715
          </p>
        </div>
      </div>

      <div class="doc-meta">
        <h2 class="doc-type ${isPaid ? 'paid' : isVoid ? 'void' : ''}">
          ${isPaid ? 'RECEIPT' : isVoid ? 'VOID INVOICE' : 'INVOICE'}
        </h2>
        ${statusBadgeHtml}
        <table class="meta-table">
          <tr>
            <td class="meta-label">Invoice #:</td>
            <td class="meta-value">${escapeHtml(invoice.invoiceNumber)}</td>
          </tr>
          <tr>
            <td class="meta-label">Issue Date:</td>
            <td class="meta-value">${escapeHtml(issueDateStr)}</td>
          </tr>
          ${
            !isPaid
              ? `<tr>
            <td class="meta-label">Due Date:</td>
            <td class="meta-value">${escapeHtml(dueDateStr)}</td>
          </tr>
          <tr>
            <td class="meta-label">Terms:</td>
            <td class="meta-value">${escapeHtml(paymentTerms)}</td>
          </tr>`
              : `<tr>
            <td class="meta-label">Paid Date:</td>
            <td class="meta-value">${escapeHtml(paidDateStr || issueDateStr)}</td>
          </tr>`
          }
          ${
            poNumber
              ? `<tr>
            <td class="meta-label">PO / Ref #:</td>
            <td class="meta-value">${escapeHtml(poNumber)}</td>
          </tr>`
              : ''
          }
        </table>
      </div>
    </div>

    <!-- Bill To & Beneficiary -->
    <div class="parties">
      <div class="party-box">
        <p class="party-kicker">Bill To (Payer / Sponsor)</p>
        ${
          billToCompany
            ? `<p class="party-primary">${escapeHtml(billToCompany)}</p>
               <p class="party-secondary">Attn: ${escapeHtml(invoice.payerName)}</p>`
            : `<p class="party-primary">${escapeHtml(invoice.payerName)}</p>`
        }
        ${billToAddress ? `<p class="party-line">${escapeMultilineHtml(billToAddress)}</p>` : ''}
        ${invoice.payerEmail ? `<p class="party-line">${escapeHtml(invoice.payerEmail)}</p>` : ''}
        ${invoice.payerPhone ? `<p class="party-line">${escapeHtml(invoice.payerPhone)}</p>` : ''}
      </div>

      <div class="party-box beneficiary">
        <p class="party-kicker">Membership Applied To (Member)</p>
        <p class="party-primary">${escapeHtml(invoice.memberName)}</p>
        ${
          invoice.memberAccountId
            ? `<p class="party-line">Member Account ID: <strong>#${escapeHtml(invoice.memberAccountId)}</strong></p>`
            : ''
        }
        <p class="party-line">Plan: <strong>${escapeHtml(invoice.membershipLevelName)}</strong></p>
        <p class="party-line">Active Dates: <strong>${escapeHtml(coverageStr)}</strong></p>
        <p class="party-note">
          ${
            invoice.payerIsMember
              ? 'Membership activates directly on the member account listed above.'
              : `Payment credits membership strictly to ${escapeHtml(invoice.memberName)}'s member account — not the payer/company.`
          }
        </p>
      </div>
    </div>

    <!-- Itemized Breakdown -->
    <table class="items-table">
      <thead>
        <tr>
          <th style="width: 44%;">Description</th>
          <th style="width: 24%;">Coverage Period</th>
          <th class="num" style="width: 9%;">Months</th>
          <th class="num" style="width: 11%;">Rate</th>
          <th class="num" style="width: 12%;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <p class="item-title">${escapeHtml(invoice.membershipLevelName)}</p>
            <p class="item-sub">
              Prepaid multi-month makerspace membership for ${escapeHtml(invoice.memberName)}.
              One-time invoice payment — no automatic recurring billing.
            </p>
          </td>
          <td>${escapeHtml(coverageStr)}</td>
          <td class="num">${invoice.months}</td>
          <td class="num">${escapeHtml(formatCents(invoice.unitPriceCents))}</td>
          <td class="num"><strong>${escapeHtml(formatCents(invoice.subtotalCents))}</strong></td>
        </tr>
      </tbody>
    </table>

    <!-- Totals -->
    <div class="totals-wrap">
      <table class="totals-table">
        <tr>
          <td class="label">Subtotal</td>
          <td class="val">${escapeHtml(formatCents(invoice.subtotalCents))}</td>
        </tr>
        ${
          invoice.discountCents > 0
            ? `<tr class="discount">
          <td class="label">Discount / Adjustment</td>
          <td class="val">-${escapeHtml(formatCents(invoice.discountCents))}</td>
        </tr>`
            : ''
        }
        <tr class="grand-total ${isPaid ? 'paid' : ''}">
          <td class="label">${isPaid ? 'Total Paid' : isVoid ? 'Voided Total' : 'Total Due'}</td>
          <td class="val">${escapeHtml(formatCents(invoice.totalCents))}</td>
        </tr>
        ${
          isPaid
            ? `<tr class="balance-row">
          <td class="label">Balance Due</td>
          <td class="val">$0.00</td>
        </tr>`
            : ''
        }
      </table>
    </div>

    ${
      finalNote
        ? `<div class="memo-box"><strong>Notes:</strong> ${escapeMultilineHtml(finalNote)}</div>`
        : ''
    }

    <!-- Payment Instructions (Unpaid) OR Payment Receipt Details (Paid) -->
    ${
      isPaid
        ? `<div class="payment-panel paid-panel">
      <p class="payment-title">Payment Confirmation &amp; Receipt Details</p>
      <div class="receipt-grid">
        <div class="receipt-item">
          <span>Payment Status</span>
          <strong>Paid in Full (${escapeHtml(paidDateStr || issueDateStr)})</strong>
        </div>
        <div class="receipt-item">
          <span>Payment Method</span>
          <strong>${escapeHtml(invoice.paymentMethod || 'Neon Pay')}${invoice.paymentLast4 ? ` (ending ${escapeHtml(invoice.paymentLast4)})` : ''}</strong>
        </div>
        <div class="receipt-item">
          <span>Paid By</span>
          <strong>${escapeHtml(invoice.paidByName || invoice.payerName)}</strong>
        </div>
        ${
          invoice.paymentTransactionNumber
            ? `<div class="receipt-item">
          <span>Transaction / Reference #</span>
          <strong>${escapeHtml(invoice.paymentTransactionNumber)}</strong>
        </div>`
            : ''
        }
        ${
          invoice.neonMembershipId
            ? `<div class="receipt-item">
          <span>Neon Membership Record</span>
          <strong>#${escapeHtml(invoice.neonMembershipId)}</strong>
        </div>`
            : ''
        }
      </div>
    </div>`
        : !isVoid && (includeOnlineLink || includeCheckInstructions)
        ? `<div class="payment-panel">
      <p class="payment-title">How to Pay This Invoice</p>
      <div class="payment-grid">
        <div class="payment-methods">
          ${
            includeOnlineLink
              ? `<div class="method-block">
            <p class="method-heading">Option 1: Pay Online by Credit / Debit Card (Instant Activation)</p>
            <p class="method-text">
              Open the secure Social Medium payment link below (or scan the QR code) to pay online via Neon Pay:
            </p>
            <div class="pay-url-box">${escapeHtml(paymentUrl)}</div>
          </div>`
              : ''
          }
          ${
            includeCheckInstructions
              ? `<div class="method-block">
            <p class="method-heading">${includeOnlineLink ? 'Option 2: ' : ''}Pay by Check or Company Remittance</p>
            <p class="method-text">
              Make checks payable to <strong>Social Medium</strong> and reference
              <strong>Invoice #${escapeHtml(invoice.invoiceNumber)}</strong> in the memo line.<br />
              Mail or deliver to: <strong>Social Medium, 7521 Fallbrook Ave, West Hills, CA 91307</strong>
            </p>
          </div>`
              : ''
          }
        </div>
        ${
          includeQrCode && qrImgUrl
            ? `<div class="qr-box" id="qrBox">
          <img src="${qrImgUrl}" alt="Scan to pay online" onerror="document.getElementById('qrBox').style.display='none'" />
          <div class="qr-caption">Scan to Pay Online</div>
        </div>`
            : ''
        }
      </div>
    </div>`
        : ''
    }

    <!-- Footer -->
    <div class="footer">
      <div>
        <strong>Thank you for supporting Social Medium Makerspace!</strong><br />
        Questions about this invoice? Contact hello@socialmedium.space or (818) 646-6844.
      </div>
      <div style="text-align: right; white-space: nowrap;">
        Invoice #${escapeHtml(invoice.invoiceNumber)}
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Prints a clean US Letter invoice/receipt using an isolated hidden iframe
 * (never blocked by popup blockers, never affected by globals.css 3in x 2in nametag rules).
 */
export function printInvoiceDocument(
  invoice: PrintableInvoiceInput,
  paymentUrl: string,
  extras: PrintableInvoiceExtras = {}
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const html = buildPrintableInvoiceHtml(invoice, paymentUrl, extras);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument || win?.document;
  if (!win || !doc) {
    document.body.removeChild(iframe);
    return;
  }

  let printed = false;
  const prevTitle = document.title;
  const suggestedTitle =
    invoice.status === 'paid'
      ? `Receipt-${invoice.invoiceNumber}-SocialMedium`
      : `Invoice-${invoice.invoiceNumber}-SocialMedium`;

  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    document.title = suggestedTitle;
    try {
      win.focus();
      win.print();
    } finally {
      window.setTimeout(() => {
        document.title = prevTitle;
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    }
  };

  doc.open();
  doc.write(html);
  doc.close();

  // Wait briefly for QR code image (if enabled) before opening the browser print dialog
  const qrImg = doc.querySelector<HTMLImageElement>('#qrBox img');
  if (qrImg && !qrImg.complete) {
    const fallbackTimer = window.setTimeout(triggerPrint, 1800);
    qrImg.addEventListener(
      'load',
      () => {
        window.clearTimeout(fallbackTimer);
        window.setTimeout(triggerPrint, 80);
      },
      { once: true }
    );
    qrImg.addEventListener(
      'error',
      () => {
        window.clearTimeout(fallbackTimer);
        triggerPrint();
      },
      { once: true }
    );
  } else {
    window.setTimeout(triggerPrint, 150);
  }
}

/**
 * Opens the standalone printable invoice document in a dedicated browser tab
 * (handy if staff want to view full-screen or print from a separate tab).
 */
export function openPrintableInvoiceInNewTab(
  invoice: PrintableInvoiceInput,
  paymentUrl: string,
  extras: PrintableInvoiceExtras = {}
): void {
  if (typeof window === 'undefined') return;
  const html = buildPrintableInvoiceHtml(invoice, paymentUrl, extras);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const tab = window.open(blobUrl, '_blank', 'noopener,noreferrer');
  if (!tab) {
    // Popup blocked — fall back to direct hidden-iframe print
    URL.revokeObjectURL(blobUrl);
    printInvoiceDocument(invoice, paymentUrl, extras);
    return;
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}
