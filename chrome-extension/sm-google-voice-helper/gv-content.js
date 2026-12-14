(() => {
  'use strict';

  const STORAGE_KEY = 'sm_gv_pending_payload_v1';
  const MAX_AGE_MS = 90 * 1000;

  // 1. Capture hash payload immediately at document_start BEFORE Angular's router strips it
  function captureHashPayload() {
    const rawHash = window.location.hash || '';
    if (!rawHash || !rawHash.includes('sm_gv=1')) return null;

    const hashQuery = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
    const params = new URLSearchParams(hashQuery);
    if (params.get('sm_gv') !== '1') return null;

    const to = (params.get('to') || '').trim();
    if (!to) return null;

    const payload = {
      to,
      name: (params.get('name') || '').trim(),
      msg: params.get('msg') || '',
      createdAt: Date.now(),
    };

    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}

    // Clean the hash from the URL bar while keeping path + query intact
    try {
      const cleanUrl = window.location.pathname + window.location.search;
      window.history.replaceState(null, '', cleanUrl);
    } catch (_) {}

    return payload;
  }

  function readPendingPayload() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.to) return null;
      if (Date.now() - (parsed.createdAt || 0) > MAX_AGE_MS) {
        sessionStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearPendingPayload() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  // Run immediately at document_start
  captureHashPayload();

  // ─── DOM & Angular Helpers ──────────────────────────────────────────────────

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function digitsOnly(str) {
    return String(str || '').replace(/\D/g, '');
  }

  function last10Digits(str) {
    const d = digitsOnly(str);
    return d.length >= 10 ? d.slice(-10) : d;
  }

  function formatDisplayPhone(raw) {
    const d = last10Digits(raw);
    if (d.length === 10) {
      return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
    }
    return raw;
  }

  function isVisible(el) {
    if (!el || !(el instanceof HTMLElement)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function setNativeValue(el, value) {
    el.focus();
    if (el instanceof HTMLTextAreaElement) {
      const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
      if (desc && desc.set) desc.set.call(el, value);
      else el.value = value;
    } else if (el instanceof HTMLInputElement) {
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      if (desc && desc.set) desc.set.call(el, value);
      else el.value = value;
    } else if (el.isContentEditable) {
      el.textContent = value;
    }

    try {
      el.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, data: value, inputType: 'insertText' }));
    } catch (_) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function pressEnter(el) {
    const opts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    el.dispatchEvent(new KeyboardEvent('keydown', opts));
    el.dispatchEvent(new KeyboardEvent('keypress', opts));
    el.dispatchEvent(new KeyboardEvent('keyup', opts));
  }

  function findMessageComposer() {
    const selectors = [
      'textarea[aria-label*="Type a message" i]',
      'textarea[placeholder*="Type a message" i]',
      'gv-message-entry textarea',
      'textarea[gv-test-id*="message" i]',
      'div[contenteditable="true"][aria-label*="Type a message" i]',
      'div[contenteditable="true"][aria-label*="message" i]',
    ];
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        if (isVisible(node) && !node.hasAttribute('disabled')) return node;
      }
    }
    return null;
  }

  function findSendNewMessageButton() {
    const directSelectors = [
      '[gv-test-id="send-new-message"]',
      'button[aria-label*="Send new message" i]',
      '[role="button"][aria-label*="Send new message" i]',
      'button[aria-label*="Send a message" i]',
      '[role="button"][aria-label*="Send a message" i]',
    ];
    for (const sel of directSelectors) {
      const el = document.querySelector(sel);
      if (el && isVisible(el)) return el;
    }

    const candidates = document.querySelectorAll('button, [role="button"], div.grey-button, mat-list-item');
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (text === 'send new message' || text === 'send a message') {
        return el;
      }
    }
    return null;
  }

  function findRecipientInput() {
    const selectors = [
      'input[placeholder*="Type a name or phone number" i]',
      'input[aria-label*="Type a name or phone number" i]',
      'input[placeholder*="name or phone" i]',
      'input[aria-label*="name or phone" i]',
      'gv-recipient-picker input',
      'gv-make-call-recipient-input input',
      'input[aria-label="To"]',
      'input[placeholder="To"]',
    ];
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        if (isVisible(node) && !node.hasAttribute('disabled')) return node;
      }
    }
    return null;
  }

  function findRecipientSuggestion(targetLast10) {
    const selectors = [
      'button[gv-test-id*="send-to" i]',
      '[gv-test-id*="send-to" i]',
      'gv-contact-list button',
      'gv-contact-list [role="button"]',
      'gv-contact-list [role="option"]',
      'gv-send-to-button button',
      'gv-send-to-button',
      '[role="listbox"] [role="option"]',
      '.mat-mdc-option',
      '.mat-option',
    ];

    // 1. Prefer explicit "Send to <number>" button
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        if (!isVisible(node)) continue;
        const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^send to\b/i.test(text) || (targetLast10 && digitsOnly(text).includes(targetLast10))) {
          return node;
        }
      }
    }

    // 2. Fallback: scan visible buttons/list items containing "Send to"
    const fallbackNodes = document.querySelectorAll('button, [role="button"], [role="option"], [role="menuitem"]');
    for (const node of fallbackNodes) {
      if (!isVisible(node)) continue;
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.length < 80 && /^send to\b/i.test(text)) {
        return node;
      }
    }

    return null;
  }

  function isActiveThreadMatching(targetLast10) {
    if (!targetLast10) return false;
    // Check current URL query parameter first
    const urlDigits = digitsOnly(decodeURIComponent(window.location.search || ''));
    if (urlDigits.includes(targetLast10)) {
      // Also make sure we didn't fall back to an empty / non-matching thread header
      const composer = findMessageComposer();
      if (composer) return true;
    }

    // Check visible thread header area
    const headerSelectors = [
      'gv-thread-details header',
      'gv-message-thread-header',
      'gv-conversation-header',
      '[gv-test-id*="thread-header" i]',
      'h1, h2, h3',
    ];
    for (const sel of headerSelectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        if (!isVisible(node)) continue;
        if (digitsOnly(node.textContent || '').includes(targetLast10)) {
          return true;
        }
      }
    }
    return false;
  }

  async function waitUntil(fn, timeoutMs = 8000, intervalMs = 150) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const result = fn();
      if (result) return result;
      await sleep(intervalMs);
    }
    return null;
  }

  // ─── Floating Status Pill UI ────────────────────────────────────────────────

  function createStatusBanner(payload) {
    const existing = document.getElementById('sm-gv-helper-banner');
    if (existing) existing.remove();

    const wrap = document.createElement('div');
    wrap.id = 'sm-gv-helper-banner';
    wrap.style.cssText = [
      'position: fixed',
      'bottom: 18px',
      'right: 18px',
      'z-index: 2147483647',
      'max-width: 340px',
      'background: #1c1917',
      'color: #f5f5f4',
      'border: 1px solid rgba(59, 192, 205, 0.45)',
      'border-radius: 14px',
      'padding: 12px 14px',
      'box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35)',
      'font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      'font-size: 12px',
      'line-height: 1.4',
    ].join(';');

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;';

    const title = document.createElement('strong');
    title.textContent = 'Social Medium GV Helper';
    title.style.cssText = 'color:#3bc0cd;font-size:12px;letter-spacing:0.01em;';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.style.cssText = 'background:transparent;border:none;color:#a8a29e;font-size:16px;cursor:pointer;padding:0 4px;line-height:1;';
    closeBtn.onclick = () => wrap.remove();

    header.appendChild(title);
    header.appendChild(closeBtn);

    const statusLine = document.createElement('div');
    statusLine.style.cssText = 'color:#e7e5e4;margin-bottom:8px;';
    statusLine.textContent = `Opening message to ${payload.name || formatDisplayPhone(payload.to)}...`;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';

    const makeBtn = (label, textToCopy) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = [
        'background: rgba(255,255,255,0.1)',
        'color: #ffffff',
        'border: 1px solid rgba(255,255,255,0.18)',
        'border-radius: 8px',
        'padding: 4px 8px',
        'font-size: 11px',
        'font-weight: 600',
        'cursor: pointer',
      ].join(';');
      btn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(textToCopy);
          const orig = btn.textContent;
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = orig; }, 1600);
        } catch (_) {}
      };
      return btn;
    };

    actions.appendChild(makeBtn(`Copy ${formatDisplayPhone(payload.to)}`, payload.to));
    if (payload.msg) {
      actions.appendChild(makeBtn('Copy Draft', payload.msg));
    }

    wrap.appendChild(header);
    wrap.appendChild(statusLine);
    wrap.appendChild(actions);

    document.body.appendChild(wrap);

    return {
      setStatus(text, tone = 'info') {
        statusLine.textContent = text;
        if (tone === 'success') {
          wrap.style.borderColor = 'rgba(16, 185, 129, 0.7)';
          statusLine.style.color = '#a7f3d0';
        } else if (tone === 'warn') {
          wrap.style.borderColor = 'rgba(245, 158, 11, 0.7)';
          statusLine.style.color = '#fde68a';
        }
      },
      autoHide(ms = 6500) {
        setTimeout(() => {
          if (wrap.isConnected) wrap.remove();
        }, ms);
      },
    };
  }

  // ─── Main Orchestration ─────────────────────────────────────────────────────

  let isRunning = false;

  async function runAutomation() {
    if (isRunning) return;
    const payload = captureHashPayload() || readPendingPayload();
    if (!payload) return;

    // Make sure we are on a messages view (if user hit account chooser or sign-in, keep payload in sessionStorage!)
    if (!window.location.pathname.includes('/messages')) {
      return;
    }

    isRunning = true;
    // Wait for document.body to exist
    await waitUntil(() => document.body, 5000, 50);
    if (!document.body) {
      isRunning = false;
      return;
    }

    const banner = createStatusBanner(payload);
    const targetLast10 = last10Digits(payload.to);
    const displayLabel = payload.name
      ? `${payload.name} (${formatDisplayPhone(payload.to)})`
      : formatDisplayPhone(payload.to);

    try {
      // Wait for Google Voice Angular shell to render either the Send New Message button or a composer
      banner.setStatus(`Waiting for Google Voice to load (${displayLabel})...`);
      const uiReady = await waitUntil(
        () => findSendNewMessageButton() || findMessageComposer() || findRecipientInput(),
        14000,
        200
      );

      if (!uiReady) {
        banner.setStatus('Google Voice did not finish loading — use the Copy buttons below.', 'warn');
        clearPendingPayload();
        isRunning = false;
        return;
      }

      // Give Angular a moment to resolve ?itemId=t.+1... if an existing thread is opening
      await sleep(750);

      let composer = null;
      if (isActiveThreadMatching(targetLast10)) {
        composer = findMessageComposer();
      }

      // If no matching existing thread opened, start a New Message to the recipient
      if (!composer) {
        let recipientInput = findRecipientInput();

        if (!recipientInput) {
          const newMsgBtn = findSendNewMessageButton();
          if (newMsgBtn) {
            banner.setStatus(`Starting new message to ${displayLabel}...`);
            newMsgBtn.click();
            recipientInput = await waitUntil(() => findRecipientInput(), 6000, 150);
          }
        }

        if (!recipientInput) {
          banner.setStatus('Could not open recipient box — click "Send new message" and use Copy below.', 'warn');
          clearPendingPayload();
          isRunning = false;
          return;
        }

        // Fill phone number into the "To" input
        banner.setStatus(`Entering ${formatDisplayPhone(payload.to)}...`);
        await sleep(200);
        setNativeValue(recipientInput, payload.to);
        await sleep(450);

        // Click Google Voice's "Send to (XXX) XXX-XXXX" suggestion or press Enter
        const suggestion = await waitUntil(() => findRecipientSuggestion(targetLast10), 3000, 150);
        if (suggestion) {
          suggestion.click();
        } else {
          pressEnter(recipientInput);
        }

        // Wait for the message composer textarea to appear
        composer = await waitUntil(() => findMessageComposer(), 6000, 150);
      }

      if (!composer) {
        banner.setStatus('Recipient entered — click the contact suggestion if prompted, then paste your draft.', 'warn');
        clearPendingPayload();
        isRunning = false;
        return;
      }

      // Pre-fill message draft if provided (NEVER auto-click Send!)
      if (payload.msg && payload.msg.trim()) {
        await sleep(250);
        setNativeValue(composer, payload.msg.trim());
        composer.focus();
        banner.setStatus(`Ready! Message drafted for ${displayLabel}. Review and click Send.`, 'success');
      } else {
        composer.focus();
        banner.setStatus(`Conversation ready for ${displayLabel}! Type your message and click Send.`, 'success');
      }

      clearPendingPayload();
      banner.autoHide(7000);
    } catch (err) {
      console.warn('[Social Medium GV Helper] Error:', err);
      banner.setStatus('Could not auto-fill Google Voice — use the Copy buttons below.', 'warn');
      clearPendingPayload();
    } finally {
      isRunning = false;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAutomation, { once: true });
  } else {
    runAutomation();
  }

  window.addEventListener('hashchange', () => {
    if (captureHashPayload()) {
      runAutomation();
    }
  });
})();
