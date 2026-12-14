const GV_ACCOUNT_INDEX_KEY = 'sm_gv_account_index';

/**
 * Formats a US phone number into E.164 (+1XXXXXXXXXX) for Google Voice deep links.
 */
export function toE164Phone(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (digits.length >= 10 && rawPhone.trim().startsWith('+')) return `+${digits}`;
  return null;
}

export function getGoogleVoiceAccountIndex(): string {
  if (typeof window === 'undefined') return '0';
  try {
    const saved = localStorage.getItem(GV_ACCOUNT_INDEX_KEY);
    if (saved && /^[0-9]$/.test(saved)) return saved;
  } catch {}
  return '0';
}

export function setGoogleVoiceAccountIndex(index: string): void {
  if (typeof window === 'undefined') return;
  const clean = /^[0-9]$/.test(index) ? index : '0';
  try {
    localStorage.setItem(GV_ACCOUNT_INDEX_KEY, clean);
    window.dispatchEvent(new CustomEvent('sm_gv_settings_updated', { detail: { accountIndex: clean } }));
  } catch {}
}

export function getGoogleVoiceHelperVersion(): string | null {
  if (typeof document === 'undefined') return null;
  return document.documentElement?.dataset?.smGvHelper || null;
}

export function getGoogleVoiceInboxUrl(accountIndex?: string): string {
  const idx = accountIndex ?? getGoogleVoiceAccountIndex();
  return `https://voice.google.com/u/${idx}/messages`;
}

export interface GoogleVoiceTextOptions {
  name?: string;
  message?: string;
  accountIndex?: string;
}

/**
 * Builds a Google Voice Messages URL that:
 * 1. Opens an existing thread natively via ?itemId=t.+1...
 * 2. Carries a client-only #sm_gv=1 hash payload read by the Social Medium Chrome Extension
 *    to automatically start a new conversation and pre-fill the message draft (never auto-sends).
 */
export function getGoogleVoiceTextUrl(
  rawPhone?: string | null,
  options?: GoogleVoiceTextOptions
): string | null {
  const e164 = toE164Phone(rawPhone);
  if (!e164) return null;

  const idx = options?.accountIndex ?? getGoogleVoiceAccountIndex();
  const base = `https://voice.google.com/u/${idx}/messages?itemId=t.${encodeURIComponent(e164)}`;

  const hashParams = new URLSearchParams();
  hashParams.set('sm_gv', '1');
  hashParams.set('to', e164);
  if (options?.name?.trim()) {
    hashParams.set('name', options.name.trim());
  }
  if (options?.message?.trim()) {
    // Keep hash reasonably sized for URL limits
    hashParams.set('msg', options.message.trim().slice(0, 1500));
  }

  return `${base}#${hashParams.toString()}`;
}

export function getGoogleVoiceCallUrl(
  rawPhone?: string | null,
  accountIndex?: string
): string | null {
  const e164 = toE164Phone(rawPhone);
  if (!e164) return null;
  const idx = accountIndex ?? getGoogleVoiceAccountIndex();
  return `https://voice.google.com/u/${idx}/calls?a=nc,${encodeURIComponent(e164)}`;
}
