'use client';

import { CertificationRequest } from './types';
import {
  INITIAL_SANDBOX_CERTIFICATION_REQUESTS,
  SANDBOX_ACCOUNT_ID,
  SANDBOX_TAP_CARD,
  SANDBOX_CERT_REQUESTS_STORAGE_KEY,
  isSandboxAccount,
  isSandboxSession,
  isSandboxCertificationRequest,
} from './sandbox';
import {
  fetchGlobalAppSettings,
  updateGlobalAppSettings,
  grantMemberCertificationInNeon,
  createNeonActivity,
} from './neon';

const CERT_REQUESTS_STORAGE_KEY = 'sm_certification_requests';

/**
 * Loads all certification requests from localStorage.
 * - In Sandbox Demo mode: reads isolated sandbox storage and falls back to demo seeds.
 * - In the live app: reads live storage, strips any leaked demo entries, and defaults to [].
 */
export function loadCertificationRequests(): CertificationRequest[] {
  if (typeof window === 'undefined') {
    return [];
  }

  if (isSandboxSession()) {
    try {
      const raw = localStorage.getItem(SANDBOX_CERT_REQUESTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[Certifications] Failed to parse sandbox certification requests:', err);
    }

    return [...INITIAL_SANDBOX_CERTIFICATION_REQUESTS];
  }

  try {
    const raw = localStorage.getItem(CERT_REQUESTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((r) => !isSandboxCertificationRequest(r));
        if (cleaned.length !== parsed.length) {
          // Automatically purge previously leaked demo seed records from live browser storage
          localStorage.setItem(CERT_REQUESTS_STORAGE_KEY, JSON.stringify(cleaned));
        }
        return cleaned;
      }
    }
  } catch (err) {
    console.warn('[Certifications] Failed to parse local certification requests:', err);
  }

  return [];
}

/**
 * Persists certification requests to localStorage, notifies reactive listeners,
 * and (in live mode only) background-syncs to the Neon cloud settings proxy.
 */
export function saveCertificationRequests(
  requests: CertificationRequest[],
  options?: { skipCloudSync?: boolean }
): void {
  if (typeof window === 'undefined') return;

  try {
    if (isSandboxSession()) {
      localStorage.setItem(SANDBOX_CERT_REQUESTS_STORAGE_KEY, JSON.stringify(requests));
      window.dispatchEvent(
        new CustomEvent('sm_cert_requests_updated', { detail: requests })
      );
      return;
    }

    const liveRequests = requests.filter((r) => !isSandboxCertificationRequest(r));
    localStorage.setItem(CERT_REQUESTS_STORAGE_KEY, JSON.stringify(liveRequests));
    window.dispatchEvent(
      new CustomEvent('sm_cert_requests_updated', { detail: liveRequests })
    );

    if (!options?.skipCloudSync) {
      // Sync to global app settings proxy in background
      updateGlobalAppSettings({ certificationRequests: liveRequests }).catch((err) => {
        console.warn('[Certifications] Background cloud sync notice:', err);
      });
    }
  } catch (err) {
    console.error('[Certifications] Failed saving certification requests:', err);
  }
}

/**
 * Cloud refresh: fetches live certification requests from Neon cloud settings proxy
 * and merges any new or updated requests into local storage.
 * In Sandbox Demo mode, stays strictly local and never reads/writes cloud settings.
 */
export async function refreshCertificationRequests(): Promise<CertificationRequest[]> {
  const current = loadCertificationRequests();

  if (isSandboxSession()) {
    return current;
  }

  try {
    const settings = await fetchGlobalAppSettings();
    if (settings && Array.isArray(settings.certificationRequests)) {
      const rawCloudRequests: CertificationRequest[] = settings.certificationRequests;
      const hadPollutedCloudData = rawCloudRequests.some((r) =>
        isSandboxCertificationRequest(r)
      );
      const cloudRequests = rawCloudRequests.filter(
        (r) => !isSandboxCertificationRequest(r)
      );

      // Merge: cloud updates win if reviewedAt is newer or new ID
      const mergedMap = new Map<string, CertificationRequest>();
      current.forEach((r) => mergedMap.set(r.id, r));
      cloudRequests.forEach((cr) => {
        const existing = mergedMap.get(cr.id);
        if (!existing) {
          mergedMap.set(cr.id, cr);
        } else {
          // If cloud has review timestamp and existing doesn't, or cloud is newer
          const cloudDate = cr.reviewedAt ? new Date(cr.reviewedAt).getTime() : 0;
          const localDate = existing.reviewedAt ? new Date(existing.reviewedAt).getTime() : 0;
          if (cloudDate >= localDate) {
            mergedMap.set(cr.id, cr);
          }
        }
      });

      const mergedList = Array.from(mergedMap.values());
      // Sort newest requested first
      mergedList.sort(
        (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
      );

      const hasLocalUnsyncedChanges =
        mergedList.length !== cloudRequests.length ||
        mergedList.some((m) => {
          const cloudMatch = cloudRequests.find((c) => c.id === m.id);
          return !cloudMatch || cloudMatch.status !== m.status || cloudMatch.reviewedAt !== m.reviewedAt;
        });

      saveCertificationRequests(mergedList, {
        skipCloudSync: !hadPollutedCloudData && !hasLocalUnsyncedChanges,
      });
      return mergedList;
    }
  } catch (err) {
    console.warn('[Certifications] Failed refreshing certification requests:', err);
  }

  return current;
}

export interface SubmitCertRequestInput {
  accountId: string;
  memberName: string;
  memberEmail?: string;
  tapCard?: string;
  toolId: string;
  toolName: string;
  category?: string;
  level?: 'Beginner' | 'Advanced';
  certificationString?: string;
  memberNote?: string;
}

/**
 * Submits a new tool certification request for a member.
 */
export async function submitCertificationRequest(
  input: SubmitCertRequestInput
): Promise<{ success: boolean; request?: CertificationRequest; error?: string }> {
  if (!input.accountId || !input.toolName) {
    return { success: false, error: 'Member account and tool name are required.' };
  }

  const current = loadCertificationRequests();
  const level = input.level || 'Beginner';
  const certString =
    input.certificationString ||
    (level === 'Advanced' ? `${input.toolName} (Advanced)` : `${input.toolName} (Beginner)`);

  // Check if member already has a pending request for this exact tool and level
  const existingPending = current.find(
    (r) =>
      r.accountId.toLowerCase() === input.accountId.toLowerCase() &&
      r.toolId.toLowerCase() === input.toolId.toLowerCase() &&
      r.level === level &&
      r.status === 'pending'
  );

  if (existingPending) {
    return {
      success: false,
      error: `You already have a pending request for ${certString}. Staff will review it shortly!`,
    };
  }

  const newRequest: CertificationRequest = {
    id: `cert_req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    accountId: input.accountId,
    memberName: input.memberName,
    memberEmail: input.memberEmail,
    tapCard: input.tapCard,
    toolId: input.toolId,
    toolName: input.toolName,
    category: input.category || 'General',
    level,
    certificationString: certString,
    memberNote: input.memberNote?.trim() || '',
    requestedAt: new Date().toISOString(),
    status: 'pending',
  };

  const updated = [newRequest, ...current];
  saveCertificationRequests(updated);

  return { success: true, request: newRequest };
}

/**
 * Approves a certification request:
 * 1. Appends the tool certification to the member's profile & Neon CRM Field 116.
 * 2. Automatically logs an "Equipment Safety Walkthrough" constituent activity in Neon.
 * 3. Awards XP / Buddy Bucks for leveling.
 * 4. Updates request status to 'approved'.
 */
export async function approveCertificationRequest(
  requestId: string,
  reviewerName: string,
  reviewerId?: string,
  adminFeedback?: string
): Promise<{ success: boolean; request?: CertificationRequest; error?: string }> {
  const current = loadCertificationRequests();
  const index = current.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return { success: false, error: 'Certification request not found.' };
  }

  const req = current[index];
  if (req.status === 'approved') {
    return { success: false, error: 'This request is already approved.' };
  }

  const updatedReq: CertificationRequest = {
    ...req,
    status: 'approved',
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewerName,
    adminFeedback: adminFeedback || 'Certification reviewed and approved for independent operation.',
  };

  // In Sandbox Demo mode or for demo requests, update local sandbox profile only and never call real Neon CRM
  if (isSandboxSession() || isSandboxCertificationRequest(req)) {
    current[index] = updatedReq;
    saveCertificationRequests(current);
    if (typeof window !== 'undefined' && isSandboxAccount(req.accountId)) {
      try {
        const profileKey = `sm_profile_${SANDBOX_ACCOUNT_ID}`;
        const rawProfile = localStorage.getItem(profileKey);
        if (rawProfile) {
          const parsed = JSON.parse(rawProfile);
          const existingCerts: string[] = Array.isArray(parsed.certifications)
            ? parsed.certifications
            : [];
          const cleanCert = updatedReq.certificationString;
          if (!existingCerts.some((c) => c.toLowerCase() === cleanCert.toLowerCase())) {
            parsed.certifications = [...existingCerts, cleanCert];
            localStorage.setItem(profileKey, JSON.stringify(parsed));
            localStorage.setItem(`sm_profile_${SANDBOX_TAP_CARD}`, JSON.stringify(parsed));
          }
        }
      } catch (err) {
        console.warn('[Certifications] Error updating sandbox profile certifications:', err);
      }
    }
    return { success: true, request: updatedReq };
  }

  // 1. Grant Certification on Member's Live Neon One Account (Field 116 Checkbox — preserves existing badges)
  const grantRes = await grantMemberCertificationInNeon(
    req.accountId,
    updatedReq.certificationString,
    updatedReq.level
  );
  if (!grantRes.success) {
    return {
      success: false,
      error:
        grantRes.error ||
        'Could not save certification badge to Neon One Field 116. Please try again.',
    };
  }

  // Persist approved status now that Neon One Field 116 has been updated
  current[index] = updatedReq;
  saveCertificationRequests(current);

  // 2. Automatically Log Activity to Neon CRM Constituent Ledger
  try {
    await createNeonActivity({
      subject: `Tool Certification Approved: ${updatedReq.certificationString}`,
      typeId: '6', // Safety / Certification
      statusId: '4', // Completed
      priority: 'Normal',
      systemUserIds: reviewerId ? [reviewerId] : undefined,
      accountId: req.accountId,
      accountIds: [req.accountId],
      note: `Approved by ${reviewerName}. Member verification note: "${req.memberNote || 'Self-reported training completed.'}"${adminFeedback ? ` | Staff Feedback: "${adminFeedback}"` : ''}`,
    });
  } catch (err) {
    console.warn('[Certifications] Notice: Could not record Neon CRM audit activity:', err);
  }

  // 3. Award Leveling XP & Buddy Bucks
  try {
    const { awardBuddyBucks } = await import('./buddy');
    await awardBuddyBucks(
      req.accountId,
      10,
      `Tool certification earned: ${updatedReq.certificationString}`
    );
  } catch (err) {
    console.warn('[Certifications] Reward notice:', err);
  }

  return { success: true, request: updatedReq };
}

/**
 * Re-syncs an already-approved certification request to the member's live Neon One
 * Account Custom Field 116 (Checkbox), preserving all other existing certifications.
 */
export async function resyncApprovedCertificationToNeon(
  requestId: string
): Promise<{ success: boolean; certifications?: string[]; error?: string }> {
  const current = loadCertificationRequests();
  const req = current.find((r) => r.id === requestId);
  if (!req) {
    return { success: false, error: 'Certification request not found.' };
  }
  if (req.status !== 'approved') {
    return { success: false, error: 'Only approved certifications can be synced to Neon One.' };
  }
  if (isSandboxSession() || isSandboxCertificationRequest(req)) {
    return { success: true };
  }
  return grantMemberCertificationInNeon(req.accountId, req.certificationString, req.level);
}

/**
 * Rejects a certification request with staff feedback.
 */
export async function rejectCertificationRequest(
  requestId: string,
  reviewerName: string,
  reviewerId?: string,
  adminFeedback?: string
): Promise<{ success: boolean; request?: CertificationRequest; error?: string }> {
  const current = loadCertificationRequests();
  const index = current.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return { success: false, error: 'Certification request not found.' };
  }

  const req = current[index];
  const updatedReq: CertificationRequest = {
    ...req,
    status: 'rejected',
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewerName,
    adminFeedback: adminFeedback || 'Certification could not be approved at this time. Please speak with a shop lead.',
  };

  current[index] = updatedReq;
  saveCertificationRequests(current);

  return { success: true, request: updatedReq };
}

/**
 * Returns all certification requests submitted by a specific member account.
 */
export function getMemberCertificationRequests(accountId?: string | null): CertificationRequest[] {
  if (!accountId) return [];
  const cleanId = accountId.trim().toLowerCase();
  const all = loadCertificationRequests();
  return all
    .filter((r) => r.accountId.trim().toLowerCase() === cleanId)
    .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
}

/**
 * Returns count of currently unresolved (pending) requests for the staff badge.
 */
export function getPendingCertificationRequestsCount(): number {
  const all = loadCertificationRequests();
  return all.filter((r) => r.status === 'pending').length;
}
