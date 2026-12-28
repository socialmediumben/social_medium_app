'use client';

import React, { useMemo, useState } from 'react';
import {
  Printer,
  X,
  ExternalLink,
  Copy,
  Check,
  Building2,
  FileText,
  QrCode,
  Landmark,
  Link2,
} from 'lucide-react';
import { StaffInvoiceRecord } from '@/lib/types';
import { buildInvoicePaymentUrl, formatCents, formatInvoiceDate } from '@/lib/invoices';
import {
  buildPrintableInvoiceHtml,
  openPrintableInvoiceInNewTab,
  PrintableInvoiceExtras,
  printInvoiceDocument,
} from '@/lib/printable-invoice';

interface PrintableInvoiceModalProps {
  invoice: StaffInvoiceRecord | null;
  onClose: () => void;
}

const TERM_PRESETS = ['Due Upon Receipt', 'Net 15', 'Net 30'];

export function PrintableInvoiceModal({ invoice, onClose }: PrintableInvoiceModalProps) {
  if (!invoice) return null;
  return <PrintableInvoiceModalInner key={invoice.id} invoice={invoice} onClose={onClose} />;
}

function PrintableInvoiceModalInner({
  invoice,
  onClose,
}: {
  invoice: StaffInvoiceRecord;
  onClose: () => void;
}) {
  const paymentUrl = useMemo(
    () => buildInvoicePaymentUrl(invoice.id, invoice.publicToken),
    [invoice.id, invoice.publicToken]
  );

  // Optional corporate / accounting details for the printed copy
  const [billToCompany, setBillToCompany] = useState('');
  const [billToAddress, setBillToAddress] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [paymentTerms, setPaymentTerms] = useState(() =>
    invoice.dueDate ? `Due ${formatInvoiceDate(invoice.dueDate)}` : 'Due Upon Receipt'
  );
  const [customNote, setCustomNote] = useState(() => invoice.payerMemo || '');
  const [includeOnlineLink, setIncludeOnlineLink] = useState(true);
  const [includeQrCode, setIncludeQrCode] = useState(true);
  const [includeCheckInstructions, setIncludeCheckInstructions] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  const extras: PrintableInvoiceExtras = useMemo(
    () => ({
      billToCompany,
      billToAddress,
      poNumber,
      paymentTerms,
      customNote,
      includeOnlineLink,
      includeQrCode: includeOnlineLink && includeQrCode,
      includeCheckInstructions,
    }),
    [
      billToCompany,
      billToAddress,
      poNumber,
      paymentTerms,
      customNote,
      includeOnlineLink,
      includeQrCode,
      includeCheckInstructions,
    ]
  );

  const previewHtml = useMemo(
    () => buildPrintableInvoiceHtml(invoice, paymentUrl, extras),
    [invoice, paymentUrl, extras]
  );

  const isPaid = invoice.status === 'paid';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = paymentUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-6xl w-full max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#344ea2] via-[#2b428c] to-[#1e2f66] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5 text-[#3bc0cd]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-fredoka text-base sm:text-lg font-bold leading-tight truncate">
                {isPaid ? 'Printable Receipt' : 'Printable Invoice'} · #{invoice.invoiceNumber}
              </h3>
              <p className="text-xs text-sky-100 truncate">
                {formatCents(invoice.totalCents)} · Member: {invoice.memberName} · Billed to:{' '}
                {billToCompany.trim() || invoice.payerName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Copy direct online payment link"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => openPrintableInvoiceInNewTab(invoice, paymentUrl, extras)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Open standalone printable page in a new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Tab</span>
            </button>

            <button
              type="button"
              onClick={() => printInvoiceDocument(invoice, paymentUrl, extras)}
              className="px-4 py-1.5 rounded-xl bg-[#f16622] hover:bg-[#d95516] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
              aria-label="Close printable invoice preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: Left Corporate Customization Sidebar + Right Live US Letter Preview */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Controls */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-stone-200 bg-stone-50/70 p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
            <div>
              <h4 className="font-bold text-stone-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#344ea2]" />
                <span>Optional Company / Billing Details</span>
              </h4>
              <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                Add optional company name, address, or PO # for corporate accounting before printing or saving as PDF.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  Company / Organization Name (optional)
                </label>
                <input
                  type="text"
                  value={billToCompany}
                  onChange={(e) => setBillToCompany(e.target.value)}
                  placeholder="e.g. Acme Corp or Regional Center"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  Bill-To Address (optional)
                </label>
                <textarea
                  rows={2}
                  value={billToAddress}
                  onChange={(e) => setBillToAddress(e.target.value)}
                  placeholder={'123 Main St, Suite 200\nLos Angeles, CA 91307'}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    PO / Reference #
                  </label>
                  <input
                    type="text"
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    placeholder="e.g. PO-2026-042"
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    placeholder="Due Upon Receipt"
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                  />
                </div>
              </div>

              {!isPaid && (
                <div className="flex flex-wrap gap-1.5">
                  {TERM_PRESETS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setPaymentTerms(term)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                        paymentTerms === term
                          ? 'bg-[#344ea2] text-white border-[#344ea2]'
                          : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1 flex items-center gap-1">
                  <FileText className="w-3 h-3 text-stone-500" />
                  <span>Notes on Printed Invoice</span>
                </label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional note printed above payment instructions..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#344ea2]/25 focus:border-[#344ea2]"
                />
              </div>
            </div>

            {!isPaid && invoice.status !== 'void' && (
              <div className="pt-3 border-t border-stone-200 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                  Payment Instructions Shown
                </p>

                <label className="flex items-center gap-2 p-2 rounded-xl bg-white border border-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOnlineLink}
                    onChange={(e) => setIncludeOnlineLink(e.target.checked)}
                    className="accent-[#344ea2] w-3.5 h-3.5"
                  />
                  <Link2 className="w-3.5 h-3.5 text-[#344ea2] shrink-0" />
                  <span className="font-semibold text-stone-800">Include Online Payment Link</span>
                </label>

                {includeOnlineLink && (
                  <label className="flex items-center gap-2 p-2 rounded-xl bg-white border border-stone-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeQrCode}
                      onChange={(e) => setIncludeQrCode(e.target.checked)}
                      className="accent-[#344ea2] w-3.5 h-3.5"
                    />
                    <QrCode className="w-3.5 h-3.5 text-[#344ea2] shrink-0" />
                    <span className="font-semibold text-stone-800">Include Scannable QR Code</span>
                  </label>
                )}

                <label className="flex items-center gap-2 p-2 rounded-xl bg-white border border-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCheckInstructions}
                    onChange={(e) => setIncludeCheckInstructions(e.target.checked)}
                    className="accent-[#344ea2] w-3.5 h-3.5"
                  />
                  <Landmark className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="font-semibold text-stone-800">Include Check Remittance Info</span>
                </label>
              </div>
            )}

            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200/80 text-[11px] text-blue-900 leading-relaxed">
              <strong>Tip for PDFs:</strong> Click <strong>Print / Save PDF</strong> above and choose{' '}
              <em>&ldquo;Save as PDF&rdquo;</em> as your destination printer to email a crisp single-page US Letter PDF alongside the payment link.
            </div>
          </div>

          {/* Right Live US Letter Preview */}
          <div className="lg:col-span-8 bg-stone-200/70 p-2 sm:p-4 overflow-hidden flex flex-col min-h-[420px]">
            <iframe
              title={`Printable Invoice #${invoice.invoiceNumber}`}
              srcDoc={previewHtml}
              className="w-full flex-1 rounded-2xl border border-stone-300 bg-white shadow-inner"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
