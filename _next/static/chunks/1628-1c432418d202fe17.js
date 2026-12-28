"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[1628],{1628:(e,t,a)=>{a.d(t,{Ko:()=>n,Ye:()=>s,xM:()=>c});var r=a(72427);function o(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function i(e){return o(e).replace(/\r?\n/g,"<br />")}function n(e,t,a={}){let s="paid"===e.status,c="void"===e.status,l=(a.billToCompany||"").trim(),d=(a.billToAddress||"").trim(),p=(a.poNumber||"").trim(),m=(a.paymentTerms||"").trim()||(e.dueDate?`Due ${(0,r.lI)(e.dueDate)}`:"Due Upon Receipt"),u=!1!==a.includeOnlineLink&&!!t,b=!1!==a.includeQrCode&&u,g=!1!==a.includeCheckInstructions,f=(void 0!==a.customNote?a.customNote:e.payerMemo||"").trim(),h=(0,r.lI)(e.createdAt)||new Date().toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}),y=e.dueDate?(0,r.lI)(e.dueDate):"Upon Receipt",v=e.coverageStartDate&&e.coverageEndDate?`${(0,r.lI)(e.coverageStartDate)} – ${(0,r.lI)(e.coverageEndDate)}`:`${e.months} Month${1===e.months?"":"s"}`,x=s?`Receipt-${e.invoiceNumber}-SocialMedium`:`Invoice-${e.invoiceNumber}-SocialMedium`,$=b?`https://api.qrserver.com/v1/create-qr-code/?size=132x132&margin=4&data=${encodeURIComponent(t)}`:"",w=e.paidAt?new Date(e.paidAt).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"";return`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${o(x)}</title>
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

    \x3c!-- Letterhead & Invoice Metadata --\x3e
    <div class="header">
      <div class="org-block">
        <div class="logo-mark">SM</div>
        <div>
          <h1 class="org-name">Social Medium Makerspace</h1>
          <p class="org-sub">Social Medium \xb7 501(c)(3) Nonprofit Organization</p>
          <p class="org-details">
            7521 Fallbrook Ave, West Hills, CA 91307<br />
            (818) 646-6844 &nbsp;&middot;&nbsp; hello@socialmedium.space &nbsp;&middot;&nbsp; socialmedium.space<br />
            <strong>Federal Tax ID (EIN):</strong> 41-3856715
          </p>
        </div>
      </div>

      <div class="doc-meta">
        <h2 class="doc-type ${s?"paid":c?"void":""}">
          ${s?"RECEIPT":c?"VOID INVOICE":"INVOICE"}
        </h2>
        ${s?'<span class="status-pill status-paid">PAID IN FULL</span>':c?'<span class="status-pill status-void">VOIDED</span>':'<span class="status-pill status-unpaid">AMOUNT DUE</span>'}
        <table class="meta-table">
          <tr>
            <td class="meta-label">Invoice #:</td>
            <td class="meta-value">${o(e.invoiceNumber)}</td>
          </tr>
          <tr>
            <td class="meta-label">Issue Date:</td>
            <td class="meta-value">${o(h)}</td>
          </tr>
          ${!s?`<tr>
            <td class="meta-label">Due Date:</td>
            <td class="meta-value">${o(y)}</td>
          </tr>
          <tr>
            <td class="meta-label">Terms:</td>
            <td class="meta-value">${o(m)}</td>
          </tr>`:`<tr>
            <td class="meta-label">Paid Date:</td>
            <td class="meta-value">${o(w||h)}</td>
          </tr>`}
          ${p?`<tr>
            <td class="meta-label">PO / Ref #:</td>
            <td class="meta-value">${o(p)}</td>
          </tr>`:""}
        </table>
      </div>
    </div>

    \x3c!-- Bill To & Beneficiary --\x3e
    <div class="parties">
      <div class="party-box">
        <p class="party-kicker">Bill To (Payer / Sponsor)</p>
        ${l?`<p class="party-primary">${o(l)}</p>
               <p class="party-secondary">Attn: ${o(e.payerName)}</p>`:`<p class="party-primary">${o(e.payerName)}</p>`}
        ${d?`<p class="party-line">${i(d)}</p>`:""}
        ${e.payerEmail?`<p class="party-line">${o(e.payerEmail)}</p>`:""}
        ${e.payerPhone?`<p class="party-line">${o(e.payerPhone)}</p>`:""}
      </div>

      <div class="party-box beneficiary">
        <p class="party-kicker">Membership Applied To (Member)</p>
        <p class="party-primary">${o(e.memberName)}</p>
        ${e.memberAccountId?`<p class="party-line">Member Account ID: <strong>#${o(e.memberAccountId)}</strong></p>`:""}
        <p class="party-line">Plan: <strong>${o(e.membershipLevelName)}</strong></p>
        <p class="party-line">Active Dates: <strong>${o(v)}</strong></p>
        <p class="party-note">
          ${e.payerIsMember?"Membership activates directly on the member account listed above.":`Payment credits membership strictly to ${o(e.memberName)}'s member account — not the payer/company.`}
        </p>
      </div>
    </div>

    \x3c!-- Itemized Breakdown --\x3e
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
            <p class="item-title">${o(e.membershipLevelName)}</p>
            <p class="item-sub">
              Prepaid multi-month makerspace membership for ${o(e.memberName)}.
              One-time invoice payment — no automatic recurring billing.
            </p>
          </td>
          <td>${o(v)}</td>
          <td class="num">${e.months}</td>
          <td class="num">${o((0,r.$5)(e.unitPriceCents))}</td>
          <td class="num"><strong>${o((0,r.$5)(e.subtotalCents))}</strong></td>
        </tr>
      </tbody>
    </table>

    \x3c!-- Totals --\x3e
    <div class="totals-wrap">
      <table class="totals-table">
        <tr>
          <td class="label">Subtotal</td>
          <td class="val">${o((0,r.$5)(e.subtotalCents))}</td>
        </tr>
        ${e.discountCents>0?`<tr class="discount">
          <td class="label">Discount / Adjustment</td>
          <td class="val">-${o((0,r.$5)(e.discountCents))}</td>
        </tr>`:""}
        <tr class="grand-total ${s?"paid":""}">
          <td class="label">${s?"Total Paid":c?"Voided Total":"Total Due"}</td>
          <td class="val">${o((0,r.$5)(e.totalCents))}</td>
        </tr>
        ${s?`<tr class="balance-row">
          <td class="label">Balance Due</td>
          <td class="val">$0.00</td>
        </tr>`:""}
      </table>
    </div>

    ${f?`<div class="memo-box"><strong>Notes:</strong> ${i(f)}</div>`:""}

    \x3c!-- Payment Instructions (Unpaid) OR Payment Receipt Details (Paid) --\x3e
    ${s?`<div class="payment-panel paid-panel">
      <p class="payment-title">Payment Confirmation &amp; Receipt Details</p>
      <div class="receipt-grid">
        <div class="receipt-item">
          <span>Payment Status</span>
          <strong>Paid in Full (${o(w||h)})</strong>
        </div>
        <div class="receipt-item">
          <span>Payment Method</span>
          <strong>${o(e.paymentMethod||"Neon Pay")}${e.paymentLast4?` (ending ${o(e.paymentLast4)})`:""}</strong>
        </div>
        <div class="receipt-item">
          <span>Paid By</span>
          <strong>${o(e.paidByName||e.payerName)}</strong>
        </div>
        ${e.paymentTransactionNumber?`<div class="receipt-item">
          <span>Transaction / Reference #</span>
          <strong>${o(e.paymentTransactionNumber)}</strong>
        </div>`:""}
        ${e.neonMembershipId?`<div class="receipt-item">
          <span>Neon Membership Record</span>
          <strong>#${o(e.neonMembershipId)}</strong>
        </div>`:""}
      </div>
    </div>`:!c&&(u||g)?`<div class="payment-panel">
      <p class="payment-title">How to Pay This Invoice</p>
      <div class="payment-grid">
        <div class="payment-methods">
          ${u?`<div class="method-block">
            <p class="method-heading">Option 1: Pay Online by Credit / Debit Card (Instant Activation)</p>
            <p class="method-text">
              Open the secure Social Medium payment link below (or scan the QR code) to pay online via Neon Pay:
            </p>
            <div class="pay-url-box">${o(t)}</div>
          </div>`:""}
          ${g?`<div class="method-block">
            <p class="method-heading">${u?"Option 2: ":""}Pay by Check or Company Remittance</p>
            <p class="method-text">
              Make checks payable to <strong>Social Medium</strong> and reference
              <strong>Invoice #${o(e.invoiceNumber)}</strong> in the memo line.<br />
              Mail or deliver to: <strong>Social Medium, 7521 Fallbrook Ave, West Hills, CA 91307</strong>
            </p>
          </div>`:""}
        </div>
        ${b&&$?`<div class="qr-box" id="qrBox">
          <img src="${$}" alt="Scan to pay online" onerror="document.getElementById('qrBox').style.display='none'" />
          <div class="qr-caption">Scan to Pay Online</div>
        </div>`:""}
      </div>
    </div>`:""}

    \x3c!-- Footer --\x3e
    <div class="footer">
      <div>
        <strong>Thank you for supporting Social Medium Makerspace!</strong><br />
        Questions about this invoice? Contact hello@socialmedium.space or (818) 646-6844.
      </div>
      <div style="text-align: right; white-space: nowrap;">
        Invoice #${o(e.invoiceNumber)}
      </div>
    </div>
  </div>
</body>
</html>`}function s(e,t,a={}){if("u"<typeof document)return;let r=n(e,t,a),o=document.createElement("iframe");o.setAttribute("aria-hidden","true"),o.style.position="fixed",o.style.right="0",o.style.bottom="0",o.style.width="0",o.style.height="0",o.style.border="0",o.style.opacity="0",o.style.pointerEvents="none",document.body.appendChild(o);let i=o.contentWindow,c=o.contentDocument||i?.document;if(!i||!c)return void document.body.removeChild(o);let l=!1,d=document.title,p="paid"===e.status?`Receipt-${e.invoiceNumber}-SocialMedium`:`Invoice-${e.invoiceNumber}-SocialMedium`,m=()=>{if(!l){l=!0,document.title=p;try{i.focus(),i.print()}finally{window.setTimeout(()=>{document.title=d,o.parentNode&&o.parentNode.removeChild(o)},1500)}}};c.open(),c.write(r),c.close();let u=c.querySelector("#qrBox img");if(u&&!u.complete){let e=window.setTimeout(m,1800);u.addEventListener("load",()=>{window.clearTimeout(e),window.setTimeout(m,80)},{once:!0}),u.addEventListener("error",()=>{window.clearTimeout(e),m()},{once:!0})}else window.setTimeout(m,150)}function c(e,t,a={}){let r=new Blob([n(e,t,a)],{type:"text/html;charset=utf-8"}),o=URL.createObjectURL(r);if(!window.open(o,"_blank","noopener,noreferrer")){URL.revokeObjectURL(o),s(e,t,a);return}window.setTimeout(()=>URL.revokeObjectURL(o),6e4)}},72427:(e,t,a)=>{a.d(t,{$5:()=>o,GK:()=>l,MD:()=>b,R$:()=>m,Uu:()=>g,_H:()=>s,hD:()=>u,hI:()=>n,lI:()=>i,li:()=>p,n7:()=>f,p:()=>h,pr:()=>y,vt:()=>d,zp:()=>c});var r=a(45903);function o(e){let t=Math.round(Number(e)||0);return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2}).format(t/100)}function i(e){if(!e)return"";let t=String(e).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);if(!t)return String(e);let a=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])));return Number.isNaN(a.getTime())?String(e):new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(a)}function n(e,t){let a=function(e,t){let a=String(e||"").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!a)return"";let r=Number(a[1]),o=Number(a[2]),i=Number(a[3]),n=12*r+(o-1)+Math.max(1,Math.min(36,Math.round(Number(t)||1))),s=Math.floor(n/12),c=(n%12+12)%12,l=Math.min(i,new Date(Date.UTC(s,c+1,0)).getUTCDate());return`${String(s).padStart(4,"0")}-${String(c+1).padStart(2,"0")}-${String(l).padStart(2,"0")}`}(e,t);if(!a)return"";let[r,o,i]=a.split("-").map(Number),n=new Date(Date.UTC(r,o-1,i-1));return`${String(n.getUTCFullYear()).padStart(4,"0")}-${String(n.getUTCMonth()+1).padStart(2,"0")}-${String(n.getUTCDate()).padStart(2,"0")}`}function s(e,t,a=0){let r=Math.max(1,Math.min(36,Math.round(Number(t)||1))),o=Math.max(0,Math.round(Number(e)||0)),i=o*r,n=Math.min(i,Math.max(0,Math.round(Number(a)||0)));return{months:r,unitPriceCents:o,subtotalCents:i,discountCents:n,totalCents:i-n}}function c(e,t){let a=new URLSearchParams({id:e,k:t});{let{hostname:e,origin:t}=window.location;if("localhost"===e||"127.0.0.1"===e)return`${t}/pay/?${a.toString()}`}return`https://app.socialmedium.space/pay/?${a.toString()}`}function l(e){let t=c(e.id,e.publicToken),a=o(e.totalCents),r=`${e.months} month${1===e.months?"":"s"}`,n=e.coverageStartDate&&e.coverageEndDate?`${i(e.coverageStartDate)} – ${i(e.coverageEndDate)}`:"",s=e.dueDate?` (due ${i(e.dueDate)})`:"";return e.payerIsMember?[`Hi ${e.payerName}!`,"",`Here is your Social Medium Makerspace invoice (#${e.invoiceNumber}) for ${r} of ${e.membershipLevelName} (${a}${s})${n?` covering ${n}`:""}.`,"\nYou can view and pay securely online here:",t,"\nOnce paid, your membership will automatically be active on your account. Thank you for being part of Social Medium!"].join("\n"):[`Hi ${e.payerName}!`,"",`Here is the Social Medium Makerspace invoice (#${e.invoiceNumber}) for ${e.memberName}'s ${r} of ${e.membershipLevelName} (${a}${s})${n?` covering ${n}`:""}.`,"\nYou can view and pay securely online here:",t,"",`Once paid, the membership will automatically be applied directly to ${e.memberName}'s account. Thank you so much for supporting Social Medium!`].join("\n")}function d(e){let t=e.paymentConfig?.fallbackFormUrl||"https://socialmedium.app.neoncrm.com/forms/store-donation-form",a=new URLSearchParams;return a.set("amount",(e.totalCents/100).toFixed(2)),a.set("purpose",`Invoice ${e.invoiceNumber} — ${e.memberName} (${e.months} mo ${e.membershipLevelName})`),`${t}${t.includes("?")?"&":"?"}${a.toString()}`}async function p(e=!1){try{let t=await fetch(`${r.NEON_PROXY_URL}/api/invoices/catalog${e?"?refresh=true":""}`,{cache:"no-store"}),a=await t.json().catch(()=>null);if(!t.ok||!a?.success)return{success:!1,tiers:[],error:a?.error||`Failed to load membership tiers (HTTP ${t.status}).`};return{success:!0,tiers:Array.isArray(a.tiers)?a.tiers:[],paymentConfig:a.paymentConfig}}catch(e){return{success:!1,tiers:[],error:e instanceof Error?e.message:"Network error loading membership tiers."}}}async function m(e){try{let t=await fetch(`${r.NEON_PROXY_URL}/api/invoices/member-context/${encodeURIComponent(e)}`,{cache:"no-store"}),a=await t.json().catch(()=>null);if(!t.ok||!a?.success||!a.member)return{success:!1,error:a?.error||`Failed to inspect member's current membership (HTTP ${t.status}).`};return{success:!0,member:a.member}}catch(e){return{success:!1,error:e instanceof Error?e.message:"Network error loading member membership context."}}}async function u(e=!1){try{let t=await fetch(`${r.NEON_PROXY_URL}/api/invoices${e?"?refresh=true":""}`,{cache:"no-store"}),a=await t.json().catch(()=>null);if(!t.ok||!a?.success)return{success:!1,invoices:[],error:a?.error||`Failed to load invoices (HTTP ${t.status}).`};return{success:!0,invoices:Array.isArray(a.invoices)?a.invoices:[],summary:a.summary,paymentConfig:a.paymentConfig}}catch(e){return{success:!1,invoices:[],error:e instanceof Error?e.message:"Network error loading invoices."}}}async function b(e){try{let t=await fetch(`${r.NEON_PROXY_URL}/api/invoices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(e)}),a=await t.json().catch(()=>null);if(!t.ok||!a?.success||!a.invoice)return{success:!1,error:a?.error||`Failed to create invoice (HTTP ${t.status}).`};return{success:!0,invoice:a.invoice,storedInNeon:!!a.storedInNeon}}catch(e){return{success:!1,error:e instanceof Error?e.message:"Network error creating invoice."}}}async function g(e,t){try{let a=await fetch(`${r.NEON_PROXY_URL}/api/invoices/${encodeURIComponent(e)}/void`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason:t||"Voided by staff"})}),o=await a.json().catch(()=>null);if(!a.ok||!o?.success)return{success:!1,error:o?.error||`Failed to void invoice (HTTP ${a.status}).`};return{success:!0,invoice:o.invoice}}catch(e){return{success:!1,error:e instanceof Error?e.message:"Network error voiding invoice."}}}async function f(e,t){try{let a=await fetch(`${r.NEON_PROXY_URL}/api/invoices/${encodeURIComponent(e)}/activate`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(t)}),o=await a.json().catch(()=>null);if(!a.ok||!o?.success)return{success:!1,error:o?.error||`Failed to mark invoice paid & activate membership (HTTP ${a.status}).`};return{success:!0,invoice:o.invoice}}catch(e){return{success:!1,error:e instanceof Error?e.message:"Network error activating membership."}}}async function h(e,t){try{let a=new URLSearchParams({k:t}),o=await fetch(`${r.NEON_PROXY_URL}/api/invoices/${encodeURIComponent(e)}?${a.toString()}`,{cache:"no-store"}),i=await o.json().catch(()=>null);if(!o.ok||!i?.success||!i.invoice)return{success:!1,error:i?.error||"Invoice not found or payment link is invalid."};return{success:!0,invoice:i.invoice}}catch(e){return{success:!1,error:e instanceof Error?e.message:"Unable to reach Social Medium billing server."}}}async function y(e,t){try{let a=await fetch(`${r.NEON_PROXY_URL}/api/invoices/${encodeURIComponent(e)}/pay`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(t)}),o=await a.json().catch(()=>null);if(!a.ok||!o?.success)return{success:!1,invoice:o?.invoice,alreadyPaid:!!o?.alreadyPaid,onlineTokenRestricted:!!o?.onlineTokenRestricted,fallbackFormUrl:o?.fallbackFormUrl,error:o?.error||`Payment failed (HTTP ${a.status}).`};return{success:!0,invoice:o.invoice}}catch(e){return{success:!1,error:e instanceof Error?e.message:"Network error processing payment."}}}}}]);