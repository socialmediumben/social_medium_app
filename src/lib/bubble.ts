'use client';

import {
  BuddyBubbleMember,
  BuddyBubbleState,
  MemberProfile,
  getGreetingName,
  CustomBubbleGroup,
  BubbleJoinInvite,
  BuiltInBubbleId,
} from './types';
import {
  isSandboxAccount,
  INITIAL_SANDBOX_BUDDIES,
  INITIAL_SANDBOX_CUSTOM_BUBBLES,
  SANDBOX_ACCOUNT_ID,
} from './sandbox';
import {
  searchMemberByTapCard,
  fetchMemberProfileByAccountId,
  normalizeNfcTapCard,
} from './neon';

const BUBBLE_STORAGE_PREFIX = 'sm_buddy_bubble_';
const CUSTOM_BUBBLE_STORAGE_PREFIX = 'sm_custom_bubbles_';

/**
 * Returns the localStorage key for a specific member's Buddy Bubble.
 */
export function getBuddyBubbleStorageKey(accountId: string): string {
  const cleanId = String(accountId || 'guest').trim();
  return `${BUBBLE_STORAGE_PREFIX}${cleanId}`;
}

/**
 * Loads the active Buddy Bubble members for the specified account ID.
 */
export function loadBuddyBubble(accountId?: string | null): BuddyBubbleMember[] {
  if (!accountId) return [];
  const cleanId = String(accountId).trim();

  // 1. Sandbox Account Support
  if (isSandboxAccount(cleanId)) {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(getBuddyBubbleStorageKey(SANDBOX_ACCOUNT_ID));
        if (stored) {
          const parsed: BuddyBubbleState = JSON.parse(stored);
          if (Array.isArray(parsed.buddies)) {
            return parsed.buddies;
          }
        }
      } catch (_) {}
    }
    return [...INITIAL_SANDBOX_BUDDIES];
  }

  // 2. Real Account Local Storage
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(getBuddyBubbleStorageKey(cleanId));
      if (stored) {
        const parsed: BuddyBubbleState = JSON.parse(stored);
        if (Array.isArray(parsed.buddies)) {
          return parsed.buddies;
        }
      }
    } catch (_) {}
  }

  return [];
}

/**
 * Persists the Buddy Bubble state to localStorage and dispatches a live reactive update.
 */
export function saveBuddyBubble(
  accountId: string,
  buddies: BuddyBubbleMember[],
  options?: { skipCloudSync?: boolean }
): BuddyBubbleState {
  const cleanId = String(accountId).trim();
  const state: BuddyBubbleState = {
    accountId: cleanId,
    buddies,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const targetId = isSandboxAccount(cleanId) ? SANDBOX_ACCOUNT_ID : cleanId;
      localStorage.setItem(getBuddyBubbleStorageKey(targetId), JSON.stringify(state));
      window.dispatchEvent(
        new CustomEvent('sm_buddy_bubble_updated', {
          detail: { accountId: targetId, buddies, count: buddies.length },
        })
      );

      // Async Neon One cloud sync for authenticated non-sandbox members (Field 133: "Buddy Bubble")
      if (!isSandboxAccount(cleanId) && !options?.skipCloudSync) {
        syncBuddyBubbleToCloud(cleanId, buddies).catch(() => {});
      }
    } catch (e) {
      console.warn('Failed to save buddy bubble to localStorage:', e);
    }
  }

  return state;
}

/**
 * Resolves a MemberProfile into a standardized BuddyBubbleMember record.
 */
export function convertProfileToBuddyMember(profile: MemberProfile): BuddyBubbleMember {
  return {
    accountId: profile.accountId || profile.tapCard,
    name: profile.name || 'Maker',
    preferredName: getGreetingName(profile),
    pronouns: profile.pronouns || profile.gender || '',
    tapCard: profile.tapCard,
    buddyAvatar: profile.buddyAvatar,
    level: profile.level || 1,
    levelBadge: profile.levelBadge || '🌱',
    levelTitle: profile.levelTitle || 'Novice Maker',
    interests: profile.interests || [],
    addedAt: new Date().toISOString(),
  };
}

/**
 * Adds a new buddy to the member's Buddy Bubble.
 * BIDIRECTIONAL: Also automatically adds currentMember to newBuddy's bubble
 * in local storage and in the cloud settings proxy so both users see each other!
 */
export function addBuddyToBubble(
  accountId: string,
  newBuddy: BuddyBubbleMember,
  currentMemberProfile?: MemberProfile | null
): { success: boolean; buddies: BuddyBubbleMember[]; error?: string; alreadyAdded?: boolean } {
  const cleanId = String(accountId).trim();
  const buddyId = String(newBuddy.accountId || '').trim();

  if (!cleanId) {
    return { success: false, buddies: [], error: 'Your account ID is missing.' };
  }
  if (!buddyId) {
    return { success: false, buddies: loadBuddyBubble(cleanId), error: 'Invalid buddy account.' };
  }
  if (cleanId.toLowerCase() === buddyId.toLowerCase()) {
    return { success: false, buddies: loadBuddyBubble(cleanId), error: "You can't add yourself to your own Buddy Bubble!" };
  }

  // 1. Add newBuddy to User A's bubble
  const currentBuddies = loadBuddyBubble(cleanId);
  const existingIdx = currentBuddies.findIndex(
    (b) => b.accountId.toLowerCase() === buddyId.toLowerCase()
  );

  let updatedList: BuddyBubbleMember[];
  let alreadyAdded = false;

  if (existingIdx >= 0) {
    alreadyAdded = true;
    updatedList = [...currentBuddies];
    updatedList[existingIdx] = {
      ...updatedList[existingIdx],
      ...newBuddy,
      addedAt: updatedList[existingIdx].addedAt || newBuddy.addedAt || new Date().toISOString(),
    };
  } else {
    const fullBuddy: BuddyBubbleMember = {
      ...newBuddy,
      addedAt: newBuddy.addedAt || new Date().toISOString(),
    };
    updatedList = [fullBuddy, ...currentBuddies];
  }

  // 2. BIDIRECTIONAL: Also add User A to User B's bubble locally & in Neon One!
  if (currentMemberProfile) {
    saveBuddyBubble(cleanId, updatedList, { skipCloudSync: true });
    try {
      const myRecord = convertProfileToBuddyMember(currentMemberProfile);
      const recipientBuddies = loadBuddyBubble(buddyId);
      const rIdx = recipientBuddies.findIndex(
        (b) => b.accountId.toLowerCase() === cleanId.toLowerCase()
      );

      let updatedRecipientList: BuddyBubbleMember[];
      if (rIdx >= 0) {
        updatedRecipientList = [...recipientBuddies];
        updatedRecipientList[rIdx] = {
          ...updatedRecipientList[rIdx],
          ...myRecord,
        };
      } else {
        updatedRecipientList = [myRecord, ...recipientBuddies];
      }

      // Save to recipient's local storage key (same-device convenience)
      const rTargetId = isSandboxAccount(buddyId) ? SANDBOX_ACCOUNT_ID : buddyId;
      localStorage.setItem(
        getBuddyBubbleStorageKey(rTargetId),
        JSON.stringify({
          accountId: rTargetId,
          buddies: updatedRecipientList,
          updatedAt: new Date().toISOString(),
        })
      );

      // Sync both User A and User B directly to Neon One "Buddy Bubble" custom field (Field 133)
      if (!isSandboxAccount(cleanId) && !isSandboxAccount(buddyId)) {
        syncBuddyBubbleToCloud(cleanId, updatedList, {
          targetAccountId: buddyId,
          myProfile: myRecord,
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('Bidirectional buddy addition notice:', e);
    }
  } else {
    saveBuddyBubble(cleanId, updatedList);
  }

  return { success: true, buddies: updatedList, alreadyAdded };
}

/**
 * Removes a buddy from the member's Buddy Bubble.
 */
export function removeBuddyFromBubble(
  accountId: string,
  buddyAccountId: string
): BuddyBubbleMember[] {
  const cleanId = String(accountId).trim();
  const cleanBuddyId = String(buddyAccountId).trim();
  const current = loadBuddyBubble(cleanId);
  const filtered = current.filter(
    (b) => b.accountId.toLowerCase() !== cleanBuddyId.toLowerCase()
  );

  saveBuddyBubble(cleanId, filtered);
  return filtered;
}

/**
 * Records a high-five or bubble cheer sent to a buddy.
 */
export function cheerBuddyInBubble(
  accountId: string,
  buddyAccountId: string
): BuddyBubbleMember | null {
  const cleanId = String(accountId).trim();
  const cleanBuddyId = String(buddyAccountId).trim();
  const current = loadBuddyBubble(cleanId);
  const idx = current.findIndex(
    (b) => b.accountId.toLowerCase() === cleanBuddyId.toLowerCase()
  );

  if (idx >= 0) {
    const updated = [...current];
    updated[idx] = {
      ...updated[idx],
      lastCheeredAt: new Date().toISOString(),
    };
    saveBuddyBubble(cleanId, updated);
    return updated[idx];
  }

  return null;
}

/**
 * Builds a clean, compact pairing URL for a member's Buddy Pass.
 * Uses concise query parameters so the QR code matrix is lower density and scans instantly.
 */
export function generateBuddyPassUrl(member: MemberProfile | null | undefined): string {
  if (!member) return '';
  const baseUrl =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://app.socialmedium.space';

  const accountId = encodeURIComponent(member.accountId || member.tapCard || '');
  const tapCard = encodeURIComponent(member.tapCard || '');
  const preferredName = encodeURIComponent(getGreetingName(member));

  // Compact URL: /profile?add={accountId}&band={tapCard}&name={preferredName}
  return `${baseUrl}/profile?add=${accountId}&band=${tapCard}&name=${preferredName}`;
}

/**
 * Generates an unobstructed, high-contrast QR Code URL with Level H (30%) error correction.
 */
export function generateBuddyPassQrCodeUrl(passUrl: string, size = 320): string {
  if (!passUrl) return '';
  const encoded = encodeURIComponent(passUrl);
  // ecc=H: highest error correction recovery rate
  // qzone=4: clean margin so camera auto-focus locks on immediately
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encoded}&ecc=H&qzone=4&margin=4`;
}

/**
 * Resolves buddy information from either an Account ID, Tap Card UID, URL, or scan data.
 */
export async function resolveBuddyFromScanOrUid(
  rawInput: string
): Promise<{ success: boolean; member?: BuddyBubbleMember; error?: string }> {
  const clean = String(rawInput || '').trim();
  if (!clean) {
    return { success: false, error: 'No tag or card data detected.' };
  }

  // 1. Check if input is a URL (e.g. from QR scan, NFC NDEF, or link share)
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.includes('add=') ||
    clean.includes('buddy=') ||
    clean.includes('card=') ||
    clean.includes('tapCard=') ||
    clean.includes('band=')
  ) {
    try {
      const url = new URL(
        clean,
        typeof window !== 'undefined' ? window.location.origin : 'https://app.socialmedium.space'
      );
      const targetParam =
        url.searchParams.get('add') ||
        url.searchParams.get('buddy') ||
        url.searchParams.get('card') ||
        url.searchParams.get('tapCard') ||
        url.searchParams.get('band');
      const nameParam = url.searchParams.get('name');
      const bandParam = url.searchParams.get('band') || url.searchParams.get('card') || url.searchParams.get('tapCard');

      if (targetParam) {
        // A. Check if it matches a sandbox / demo account
        if (isSandboxAccount(targetParam)) {
          return { success: true, member: { ...INITIAL_SANDBOX_BUDDIES[0] } };
        }
        const demoBuddy = INITIAL_SANDBOX_BUDDIES.find(
          (b) => b.accountId === targetParam || b.tapCard === targetParam
        );
        if (demoBuddy) {
          return { success: true, member: demoBuddy };
        }

        // B. Try lookup by tapCard in Neon
        const tapRes = await searchMemberByTapCard(targetParam);
        if (tapRes.success && tapRes.member) {
          return { success: true, member: convertProfileToBuddyMember(tapRes.member) };
        }

        // C. Try lookup by accountId in Neon
        const accRes = await fetchMemberProfileByAccountId(targetParam);
        if (accRes.success && accRes.member) {
          return { success: true, member: convertProfileToBuddyMember(accRes.member) };
        }

        // D. Fallback: use URL payload
        return {
          success: true,
          member: {
            accountId: targetParam,
            name: decodeURIComponent(nameParam || 'Fellow Maker'),
            preferredName: decodeURIComponent(nameParam || 'Fellow Maker'),
            tapCard: bandParam || undefined,
            level: 1,
            levelBadge: '🌱',
            levelTitle: 'Maker',
            addedAt: new Date().toISOString(),
          },
        };
      }
    } catch (_) {}
  }

  // 2. Check Sandbox / Demo identifiers
  if (isSandboxAccount(clean)) {
    return { success: true, member: { ...INITIAL_SANDBOX_BUDDIES[0] } };
  }

  // 3. Try normalizing as NFC card UID / band ID
  const normalizedCard = normalizeNfcTapCard(clean);

  // Check demo buddy presets
  const demoMatch = INITIAL_SANDBOX_BUDDIES.find(
    (b) =>
      b.accountId.toLowerCase() === clean.toLowerCase() ||
      (b.tapCard && b.tapCard === clean) ||
      (b.tapCard && b.tapCard === normalizedCard)
  );
  if (demoMatch) {
    return { success: true, member: demoMatch };
  }

  // 4. Query Neon CRM by tapCard
  try {
    const tapLookup = await searchMemberByTapCard(normalizedCard);
    if (tapLookup.success && tapLookup.member) {
      return { success: true, member: convertProfileToBuddyMember(tapLookup.member) };
    }
  } catch (_) {}

  // 5. Query Neon CRM by accountId
  try {
    const accLookup = await fetchMemberProfileByAccountId(clean);
    if (accLookup.success && accLookup.member) {
      return { success: true, member: convertProfileToBuddyMember(accLookup.member) };
    }
  } catch (_) {}

  return {
    success: false,
    error: `Could not find a member registered with Band / ID "${clean}".`,
  };
}

/**
 * Cloud sync for outbound Buddy Bubble connections directly to Neon One (Field 133: "Buddy Bubble").
 */
async function syncBuddyBubbleToCloud(
  accountId: string,
  buddies: BuddyBubbleMember[],
  reciprocalBuddy?: {
    targetAccountId: string;
    myProfile: BuddyBubbleMember;
  }
): Promise<void> {
  if (isSandboxAccount(accountId) || !accountId) return;

  try {
    const { saveNeonBuddyBubble } = await import('./neon');
    await saveNeonBuddyBubble(accountId, {
      buddies,
      ...(reciprocalBuddy ? { reciprocalBuddy } : {}),
    });
  } catch (_) {}
}

/**
 * Background refresh of buddies' profiles AND cloud synchronization directly with
 * Neon One's "Buddy Bubble" custom field (Field 133).
 */
export async function refreshBuddyProfiles(
  accountId: string,
  buddies: BuddyBubbleMember[]
): Promise<BuddyBubbleMember[]> {
  if (!accountId || isSandboxAccount(accountId)) {
    return buddies;
  }

  let updated = [...buddies];
  let hasLocalChanges = false;
  let needsPushToNeon = false;

  // 1. Fetch cloud Buddy Bubble directly from Neon One (Field 133)
  try {
    const { fetchNeonBuddyBubble } = await import('./neon');
    const neonRes = await fetchNeonBuddyBubble(accountId);
    if (neonRes.success) {
      const cloudBuddies = neonRes.buddies || [];
      cloudBuddies.forEach((cb) => {
        if (!cb.accountId || cb.accountId.toLowerCase() === accountId.toLowerCase()) return;
        const idx = updated.findIndex(
          (b) => b.accountId.toLowerCase() === cb.accountId.toLowerCase()
        );
        if (idx < 0) {
          updated.unshift(cb);
          hasLocalChanges = true;
        } else {
          // Merge cloud flags (e.g. favorite / bubbleIds) while preserving locally cached avatar/interests
          const mergedBubbleIds = Array.from(
            new Set([...(updated[idx].bubbleIds || []), ...(cb.bubbleIds || [])])
          );
          const mergedFavorite = Boolean(updated[idx].isFavorite || cb.isFavorite);
          if (
            mergedBubbleIds.length !== (updated[idx].bubbleIds || []).length ||
            mergedFavorite !== Boolean(updated[idx].isFavorite)
          ) {
            updated[idx] = {
              ...updated[idx],
              bubbleIds: mergedBubbleIds.length > 0 ? mergedBubbleIds : undefined,
              isFavorite: mergedFavorite || undefined,
            };
            hasLocalChanges = true;
          }
        }
      });

      // If localStorage has buddies not yet stored in Neon One (e.g., migrating legacy local buddies), push them up!
      const cloudIds = new Set(cloudBuddies.map((b) => b.accountId.toLowerCase()));
      if (updated.some((b) => !cloudIds.has(b.accountId.toLowerCase()))) {
        needsPushToNeon = true;
      }
    }
  } catch (_) {}

  // 2. Refresh live avatar/level/title/interests for existing buddies
  await Promise.all(
    updated.slice(0, 12).map(async (buddy, index) => {
      try {
        const res = await fetchMemberProfileByAccountId(buddy.accountId);
        if (res.success && res.member) {
          const m = res.member;
          const freshAvatar = m.buddyAvatar;
          const freshLevel = m.level;
          const freshBadge = m.levelBadge;
          const freshTitle = m.levelTitle;
          const freshInterests = m.interests;

          if (
            (freshAvatar && freshAvatar !== buddy.buddyAvatar) ||
            (freshLevel && freshLevel !== buddy.level) ||
            (freshBadge && freshBadge !== buddy.levelBadge) ||
            (freshTitle && freshTitle !== buddy.levelTitle) ||
            (freshInterests && freshInterests.length > 0 && (!buddy.interests || buddy.interests.length === 0))
          ) {
            updated[index] = {
              ...buddy,
              buddyAvatar: freshAvatar || buddy.buddyAvatar,
              level: freshLevel || buddy.level,
              levelBadge: freshBadge || buddy.levelBadge,
              levelTitle: freshTitle || buddy.levelTitle,
              interests: freshInterests && freshInterests.length > 0 ? freshInterests : buddy.interests,
            };
            hasLocalChanges = true;
          }
        }
      } catch (_) {}
    })
  );

  if (hasLocalChanges) {
    saveBuddyBubble(accountId, updated, { skipCloudSync: !needsPushToNeon });
  } else if (needsPushToNeon) {
    syncBuddyBubbleToCloud(accountId, updated).catch(() => {});
  }

  return updated;
}

/**
 * Toggles a buddy's favorite status (Best Buddies).
 */
export function toggleBuddyFavorite(
  accountId: string,
  buddyAccountId: string
): BuddyBubbleMember[] {
  const cleanId = String(accountId || '').trim();
  const cleanBuddyId = String(buddyAccountId || '').trim();
  const current = loadBuddyBubble(cleanId);
  const idx = current.findIndex(
    (b) => b.accountId.toLowerCase() === cleanBuddyId.toLowerCase()
  );

  if (idx >= 0) {
    const updated = [...current];
    updated[idx] = {
      ...updated[idx],
      isFavorite: !updated[idx].isFavorite,
    };
    saveBuddyBubble(cleanId, updated);
    return updated;
  }
  return current;
}

/**
 * Returns the localStorage key for custom bubble groups for an account.
 */
export function getCustomBubbleStorageKey(accountId: string): string {
  const cleanId = String(accountId || 'guest').trim();
  return `${CUSTOM_BUBBLE_STORAGE_PREFIX}${cleanId}`;
}

/**
 * Loads the user's custom bubble groups (e.g. "D&D Club", "Denim Jacket Squad").
 */
export function loadUserCustomBubbles(accountId?: string | null): CustomBubbleGroup[] {
  if (!accountId) return [];
  const cleanId = String(accountId).trim();

  // 1. Sandbox support
  if (isSandboxAccount(cleanId)) {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(getCustomBubbleStorageKey(SANDBOX_ACCOUNT_ID));
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [...INITIAL_SANDBOX_CUSTOM_BUBBLES];
  }

  // 2. Real account
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(getCustomBubbleStorageKey(cleanId));
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
  }

  return [];
}

/**
 * Saves custom bubbles to localStorage, dispatches an update event, and syncs to cloud proxy.
 */
export function saveUserCustomBubbles(
  accountId: string,
  groups: CustomBubbleGroup[],
  options?: { skipCloudSync?: boolean }
): void {
  const cleanId = String(accountId).trim();
  if (!cleanId) return;

  if (typeof window !== 'undefined') {
    try {
      const targetId = isSandboxAccount(cleanId) ? SANDBOX_ACCOUNT_ID : cleanId;
      localStorage.setItem(getCustomBubbleStorageKey(targetId), JSON.stringify(groups));
      window.dispatchEvent(
        new CustomEvent('sm_custom_bubbles_updated', {
          detail: { accountId: targetId, bubbles: groups, count: groups.length },
        })
      );

      // Async cloud sync for authenticated non-sandbox members
      if (!isSandboxAccount(cleanId) && !options?.skipCloudSync) {
        syncCustomBubblesToCloud(cleanId, groups).catch(() => {});
      }
    } catch (e) {
      console.warn('Failed to save custom bubbles to localStorage:', e);
    }
  }
}

/**
 * Atomically syncs both buddies and customBubbles in a single Neon One POST so
 * mutual buddy & custom-bubble propagation never races across two separate requests.
 */
async function syncFullBubbleStateToCloud(
  accountId: string,
  buddies: BuddyBubbleMember[],
  customBubbles: CustomBubbleGroup[]
): Promise<void> {
  if (isSandboxAccount(accountId) || !accountId) return;
  try {
    const { saveNeonBuddyBubble } = await import('./neon');
    await saveNeonBuddyBubble(accountId, {
      buddies,
      customBubbles,
    });
  } catch (_) {}
}

/**
 * Creates a new custom bubble circle.
 * The creator is automatically added as a member and the initial administrator.
 */
export function createCustomBubble(
  creatorAccountId: string,
  name: string,
  icon = '🫧',
  description = '',
  initialMemberIds: string[] = []
): CustomBubbleGroup {
  const cleanCreator = String(creatorAccountId).trim();
  const currentGroups = loadUserCustomBubbles(cleanCreator);

  // Generate unique ID
  const newId = `bubble_grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const allMembers = Array.from(new Set([cleanCreator, ...initialMemberIds]));

  const newGroup: CustomBubbleGroup = {
    id: newId,
    name: name.trim(),
    description: description.trim(),
    icon: icon.trim() || '🫧',
    creatorAccountId: cleanCreator,
    adminAccountIds: [cleanCreator],
    memberAccountIds: allMembers,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updated = [newGroup, ...currentGroups];

  // Update bubbleIds for buddies in creator's bubble and sync BOTH atomically in one Neon POST
  if (initialMemberIds.length > 0) {
    saveUserCustomBubbles(cleanCreator, updated, { skipCloudSync: true });
    const buddies = loadBuddyBubble(cleanCreator);
    const updatedBuddies = buddies.map((b) => {
      if (initialMemberIds.includes(b.accountId)) {
        const existing = b.bubbleIds || [];
        return { ...b, bubbleIds: Array.from(new Set([...existing, newId])) };
      }
      return b;
    });
    saveBuddyBubble(cleanCreator, updatedBuddies, { skipCloudSync: true });
    syncFullBubbleStateToCloud(cleanCreator, updatedBuddies, updated).catch(() => {});
  } else {
    saveUserCustomBubbles(cleanCreator, updated);
  }

  return newGroup;
}

/**
 * Updates a custom bubble's name, description, or icon (Admin only).
 */
export function updateCustomBubble(
  bubble: CustomBubbleGroup,
  requesterAccountId: string
): { success: boolean; error?: string; bubble?: CustomBubbleGroup } {
  const cleanRequester = String(requesterAccountId).trim();
  const groups = loadUserCustomBubbles(cleanRequester);
  const idx = groups.findIndex((g) => g.id === bubble.id);

  if (idx < 0) {
    return { success: false, error: 'Bubble not found.' };
  }

  const existing = groups[idx];
  const isAdmin =
    existing.adminAccountIds.some(
      (id) => id.toLowerCase() === cleanRequester.toLowerCase()
    ) || existing.creatorAccountId.toLowerCase() === cleanRequester.toLowerCase();

  if (!isAdmin) {
    return { success: false, error: 'Only a Bubble Admin can edit this bubble.' };
  }

  const updatedGroup: CustomBubbleGroup = {
    ...existing,
    name: bubble.name.trim() || existing.name,
    description: bubble.description !== undefined ? bubble.description.trim() : existing.description,
    icon: bubble.icon.trim() || existing.icon,
    color: bubble.color || existing.color,
    updatedAt: new Date().toISOString(),
  };

  const updatedGroups = [...groups];
  updatedGroups[idx] = updatedGroup;
  saveUserCustomBubbles(cleanRequester, updatedGroups);

  return { success: true, bubble: updatedGroup };
}

/**
 * Adds members to a custom bubble (Admin only).
 */
export function addMembersToCustomBubble(
  bubbleId: string,
  memberAccountIds: string[],
  adminAccountId: string
): { success: boolean; error?: string; bubble?: CustomBubbleGroup } {
  const cleanAdmin = String(adminAccountId).trim();
  const groups = loadUserCustomBubbles(cleanAdmin);
  const idx = groups.findIndex((g) => g.id === bubbleId);

  if (idx < 0) return { success: false, error: 'Bubble not found.' };

  const existing = groups[idx];
  const isAdmin =
    existing.adminAccountIds.some(
      (id) => id.toLowerCase() === cleanAdmin.toLowerCase()
    ) || existing.creatorAccountId.toLowerCase() === cleanAdmin.toLowerCase();

  if (!isAdmin) {
    return { success: false, error: 'Only a Bubble Admin can add members.' };
  }

  const mergedMembers = Array.from(new Set([...existing.memberAccountIds, ...memberAccountIds]));
  const updatedGroup: CustomBubbleGroup = {
    ...existing,
    memberAccountIds: mergedMembers,
    updatedAt: new Date().toISOString(),
  };

  const updatedGroups = [...groups];
  updatedGroups[idx] = updatedGroup;
  saveUserCustomBubbles(cleanAdmin, updatedGroups, { skipCloudSync: true });

  // Also update buddy records in Big Bubble and sync both atomically to Neon One
  const buddies = loadBuddyBubble(cleanAdmin);
  const updatedBuddies = buddies.map((b) => {
    if (memberAccountIds.includes(b.accountId)) {
      const existingBubbles = b.bubbleIds || [];
      return { ...b, bubbleIds: Array.from(new Set([...existingBubbles, bubbleId])) };
    }
    return b;
  });
  saveBuddyBubble(cleanAdmin, updatedBuddies, { skipCloudSync: true });
  syncFullBubbleStateToCloud(cleanAdmin, updatedBuddies, updatedGroups).catch(() => {});

  return { success: true, bubble: updatedGroup };
}

/**
 * Removes a member from a custom bubble (Admin or self).
 */
export function removeMemberFromCustomBubble(
  bubbleId: string,
  memberAccountId: string,
  requesterAccountId: string
): { success: boolean; error?: string; bubble?: CustomBubbleGroup } {
  const cleanRequester = String(requesterAccountId).trim();
  const cleanMember = String(memberAccountId).trim();
  const groups = loadUserCustomBubbles(cleanRequester);
  const idx = groups.findIndex((g) => g.id === bubbleId);

  if (idx < 0) return { success: false, error: 'Bubble not found.' };

  const existing = groups[idx];
  const isAdmin = existing.adminAccountIds.some(
    (id) => id.toLowerCase() === cleanRequester.toLowerCase()
  );
  const isSelf = cleanRequester.toLowerCase() === cleanMember.toLowerCase();

  if (!isAdmin && !isSelf) {
    return { success: false, error: 'Permission denied.' };
  }

  const updatedMembers = existing.memberAccountIds.filter(
    (id) => id.toLowerCase() !== cleanMember.toLowerCase()
  );
  const updatedAdmins = existing.adminAccountIds.filter(
    (id) => id.toLowerCase() !== cleanMember.toLowerCase()
  );

  const updatedGroup: CustomBubbleGroup = {
    ...existing,
    memberAccountIds: updatedMembers,
    adminAccountIds: updatedAdmins.length > 0 ? updatedAdmins : [existing.creatorAccountId],
    updatedAt: new Date().toISOString(),
  };

  let updatedGroups: CustomBubbleGroup[];
  if (isSelf) {
    // Member is leaving this bubble -> remove it from their own list (server propagates removal to remaining members)
    updatedGroups = groups.filter((g) => g.id !== bubbleId);
  } else {
    updatedGroups = [...groups];
    updatedGroups[idx] = updatedGroup;
  }
  saveUserCustomBubbles(cleanRequester, updatedGroups, { skipCloudSync: true });

  // Update buddy record in Big Bubble and sync both atomically
  const buddies = loadBuddyBubble(cleanRequester);
  const updatedBuddies = buddies.map((b) => {
    if (isSelf || b.accountId.toLowerCase() === cleanMember.toLowerCase()) {
      return { ...b, bubbleIds: (b.bubbleIds || []).filter((id) => id !== bubbleId) };
    }
    return b;
  });
  saveBuddyBubble(cleanRequester, updatedBuddies, { skipCloudSync: true });
  syncFullBubbleStateToCloud(cleanRequester, updatedBuddies, updatedGroups).catch(() => {});

  return { success: true, bubble: updatedGroup };
}

/**
 * Promotes an existing member to an Administrator of the bubble (Admin only).
 */
export function promoteBubbleAdmin(
  bubbleId: string,
  targetAccountId: string,
  currentAdminAccountId: string
): { success: boolean; error?: string; bubble?: CustomBubbleGroup } {
  const cleanCurrent = String(currentAdminAccountId).trim();
  const cleanTarget = String(targetAccountId).trim();
  const groups = loadUserCustomBubbles(cleanCurrent);
  const idx = groups.findIndex((g) => g.id === bubbleId);

  if (idx < 0) return { success: false, error: 'Bubble not found.' };

  const existing = groups[idx];
  const isAdmin = existing.adminAccountIds.some(
    (id) => id.toLowerCase() === cleanCurrent.toLowerCase()
  );

  if (!isAdmin) {
    return { success: false, error: 'Only an existing Admin can add additional Admins.' };
  }

  if (!existing.memberAccountIds.some((id) => id.toLowerCase() === cleanTarget.toLowerCase())) {
    return { success: false, error: 'Target user must be a member of this bubble first.' };
  }

  const updatedAdmins = Array.from(new Set([...existing.adminAccountIds, cleanTarget]));
  const updatedGroup: CustomBubbleGroup = {
    ...existing,
    adminAccountIds: updatedAdmins,
    updatedAt: new Date().toISOString(),
  };

  const updatedGroups = [...groups];
  updatedGroups[idx] = updatedGroup;
  saveUserCustomBubbles(cleanCurrent, updatedGroups);

  return { success: true, bubble: updatedGroup };
}

/**
 * Deletes a custom bubble (Admin or creator only).
 */
export function deleteCustomBubble(
  bubbleId: string,
  requesterAccountId: string
): { success: boolean; error?: string } {
  const cleanRequester = String(requesterAccountId).trim();
  const groups = loadUserCustomBubbles(cleanRequester);
  const existing = groups.find((g) => g.id === bubbleId);

  if (!existing) return { success: false, error: 'Bubble not found.' };

  const isAdmin =
    existing.adminAccountIds.some(
      (id) => id.toLowerCase() === cleanRequester.toLowerCase()
    ) || existing.creatorAccountId.toLowerCase() === cleanRequester.toLowerCase();

  if (!isAdmin) {
    return { success: false, error: 'Only a Bubble Admin can delete this bubble.' };
  }

  const updatedGroups = groups.filter((g) => g.id !== bubbleId);
  saveUserCustomBubbles(cleanRequester, updatedGroups, { skipCloudSync: true });

  // Clean up bubbleIds across all buddies and sync both atomically
  const buddies = loadBuddyBubble(cleanRequester);
  const updatedBuddies = buddies.map((b) => ({
    ...b,
    bubbleIds: (b.bubbleIds || []).filter((id) => id !== bubbleId),
  }));
  saveBuddyBubble(cleanRequester, updatedBuddies, { skipCloudSync: true });
  syncFullBubbleStateToCloud(cleanRequester, updatedBuddies, updatedGroups).catch(() => {});

  return { success: true };
}

/**
 * Assigns or unassigns a single buddy to multiple custom bubbles at once.
 */
export function assignBuddyToBubbles(
  accountId: string,
  buddyAccountId: string,
  targetBubbleIds: string[],
  isFavorite?: boolean
): { buddies: BuddyBubbleMember[]; bubbles: CustomBubbleGroup[] } {
  const cleanId = String(accountId).trim();
  const cleanBuddyId = String(buddyAccountId).trim();

  // 1. Update buddy in Big Bubble
  const buddies = loadBuddyBubble(cleanId);
  const bIdx = buddies.findIndex((b) => b.accountId.toLowerCase() === cleanBuddyId.toLowerCase());
  let updatedBuddies = [...buddies];
  if (bIdx >= 0) {
    updatedBuddies[bIdx] = {
      ...updatedBuddies[bIdx],
      bubbleIds: targetBubbleIds,
      isFavorite: isFavorite !== undefined ? isFavorite : updatedBuddies[bIdx].isFavorite,
    };
    saveBuddyBubble(cleanId, updatedBuddies, { skipCloudSync: true });
  }

  // 2. Update member lists across custom bubbles
  const groups = loadUserCustomBubbles(cleanId);
  const updatedGroups = groups.map((g) => {
    const shouldBeIn = targetBubbleIds.includes(g.id);
    const isCurrentlyIn = g.memberAccountIds.some(
      (id) => id.toLowerCase() === cleanBuddyId.toLowerCase()
    );

    if (shouldBeIn && !isCurrentlyIn) {
      return {
        ...g,
        memberAccountIds: [...g.memberAccountIds, cleanBuddyId],
        updatedAt: new Date().toISOString(),
      };
    } else if (!shouldBeIn && isCurrentlyIn) {
      return {
        ...g,
        memberAccountIds: g.memberAccountIds.filter(
          (id) => id.toLowerCase() !== cleanBuddyId.toLowerCase()
        ),
        adminAccountIds: g.adminAccountIds.filter(
          (id) => id.toLowerCase() !== cleanBuddyId.toLowerCase()
        ),
        updatedAt: new Date().toISOString(),
      };
    }
    return g;
  });

  saveUserCustomBubbles(cleanId, updatedGroups, { skipCloudSync: true });
  syncFullBubbleStateToCloud(cleanId, updatedBuddies, updatedGroups).catch(() => {});
  return { buddies: updatedBuddies, bubbles: updatedGroups };
}

/**
 * Builds a clean pairing deep link for inviting members to a specific custom bubble.
 */
export function generateBubbleJoinUrl(
  bubble: CustomBubbleGroup,
  adminProfile: MemberProfile | null | undefined
): string {
  const baseUrl =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://app.socialmedium.space';

  const bubbleId = encodeURIComponent(bubble.id);
  const name = encodeURIComponent(bubble.name);
  const icon = encodeURIComponent(bubble.icon);
  const adminName = encodeURIComponent(getGreetingName(adminProfile));
  const adminId = encodeURIComponent(adminProfile?.accountId || adminProfile?.tapCard || '');

  return `${baseUrl}/profile?tab=bubble&joinBubble=${bubbleId}&name=${name}&icon=${icon}&admin=${adminName}&adminId=${adminId}`;
}

/**
 * Generates an unobstructed, high-contrast QR code URL for a custom bubble join pass.
 */
export function generateBubbleJoinQrCodeUrl(joinUrl: string, size = 320): string {
  if (!joinUrl) return '';
  const encoded = encodeURIComponent(joinUrl);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encoded}&ecc=H&qzone=4&margin=4`;
}

/**
 * Generates an in-person check-in URL for members to scan with their phone camera.
 */
export function generateBubbleCheckInUrl(
  bubble: CustomBubbleGroup,
  adminMember?: MemberProfile | null
): string {
  if (!bubble) return '';
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://app.socialmedium.space';
  const today = getLocalDateString();
  const params = new URLSearchParams({
    action: 'bubble-checkin',
    bubbleId: bubble.id,
    date: today,
    bubbleName: bubble.name,
    bubbleIcon: bubble.icon,
  });
  if (adminMember?.accountId) {
    params.set('adminId', adminMember.accountId);
  }
  return `${baseUrl}?${params.toString()}`;
}

/**
 * Generates a high-contrast QR code URL for in-person bubble check-in.
 */
export function generateBubbleCheckInQrCodeUrl(checkInUrl: string, size = 320): string {
  if (!checkInUrl) return '';
  const encoded = encodeURIComponent(checkInUrl);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encoded}&ecc=H&qzone=4&margin=4`;
}

/**
 * Handles a user accepting a join invite to a custom bubble.
 */
export async function joinCustomBubbleFromInvite(
  accountId: string,
  invite: BubbleJoinInvite,
  currentMember: MemberProfile | null
): Promise<{ success: boolean; error?: string; bubble?: CustomBubbleGroup }> {
  const cleanId = String(accountId).trim();
  if (!cleanId) return { success: false, error: 'Your account ID is missing.' };

  const groups = loadUserCustomBubbles(cleanId);
  const existing = groups.find((g) => g.id === invite.bubbleId);

  let targetGroup: CustomBubbleGroup;
  if (existing) {
    if (!existing.memberAccountIds.includes(cleanId)) {
      targetGroup = {
        ...existing,
        memberAccountIds: [...existing.memberAccountIds, cleanId],
        updatedAt: new Date().toISOString(),
      };
      const updated = groups.map((g) => (g.id === invite.bubbleId ? targetGroup : g));
      saveUserCustomBubbles(cleanId, updated);
    } else {
      targetGroup = existing;
    }
  } else {
    // New group joining for this user
    targetGroup = {
      id: invite.bubbleId,
      name: invite.name,
      description: invite.description || '',
      icon: invite.icon || '🫧',
      creatorAccountId: invite.inviterAccountId || 'maker',
      adminAccountIds: [invite.inviterAccountId || 'maker'],
      memberAccountIds: [cleanId, ...(invite.inviterAccountId ? [invite.inviterAccountId] : [])],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = [targetGroup, ...groups];
    saveUserCustomBubbles(cleanId, updated);
  }

  // If inviter provided and not yet in Big Bubble, automatically connect bidirectionally!
  if (invite.inviterAccountId && invite.inviterAccountId.toLowerCase() !== cleanId.toLowerCase()) {
    try {
      const buddies = loadBuddyBubble(cleanId);
      const exists = buddies.some(
        (b) => b.accountId.toLowerCase() === invite.inviterAccountId.toLowerCase()
      );
      if (!exists) {
        const inviterBuddy: BuddyBubbleMember = {
          accountId: invite.inviterAccountId,
          name: invite.inviterName || 'Fellow Maker',
          preferredName: invite.inviterName || 'Fellow Maker',
          level: 1,
          levelBadge: '🌱',
          levelTitle: 'Maker',
          bubbleIds: [invite.bubbleId],
          addedAt: new Date().toISOString(),
        };
        addBuddyToBubble(cleanId, inviterBuddy, currentMember);
      }
    } catch (_) {}
  }

  return { success: true, bubble: targetGroup };
}

// ==========================================
// IN-PERSON CHECK-IN & REWARD LOGIC
// ==========================================

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's check-in record for a given custom bubble, if it exists.
 */
export function getBubbleTodayCheckIn(
  bubble: CustomBubbleGroup,
  dateStr: string = getLocalDateString()
) {
  if (!bubble.checkIns || !Array.isArray(bubble.checkIns)) return undefined;
  return bubble.checkIns.find((c) => c.date === dateStr);
}

/**
 * Checks whether a specific member has already checked in to this bubble today.
 */
export function hasMemberCheckedInToday(
  bubble: CustomBubbleGroup,
  memberAccountId: string,
  dateStr: string = getLocalDateString()
): boolean {
  const cleanId = String(memberAccountId || '').trim().toLowerCase();
  if (!cleanId) return false;
  const todayRecord = getBubbleTodayCheckIn(bubble, dateStr);
  if (!todayRecord || !Array.isArray(todayRecord.checkedInAccountIds)) return false;
  return todayRecord.checkedInAccountIds.some(
    (id) => String(id).trim().toLowerCase() === cleanId
  );
}

export interface BubbleCheckInResult {
  success: boolean;
  alreadyCheckedIn?: boolean;
  pointsAwarded: number;
  bubblePointsAwarded: number;
  fullPartyBonus: boolean;
  bubble: CustomBubbleGroup;
  memberName: string;
  error?: string;
}

/**
 * Processes an in-person check-in for a member in a custom bubble:
 * - Awards +5 Buddy Bucks to the member
 * - Awards +5 Buddy Bucks to the bubble wallet
 * - Enforces 1 check-in per member per bubble per calendar day
 * - Awards Full Party Bonus (+5 extra to everyone and bubble) if 100% of bubble members checked in today
 */
export async function checkInMemberToBubble(
  bubbleId: string,
  memberAccountId: string,
  memberName?: string,
  activeViewerAccountId?: string
): Promise<BubbleCheckInResult> {
  const cleanMemberId = String(memberAccountId || '').trim();
  const cleanViewerId = String(activeViewerAccountId || cleanMemberId).trim();
  const today = getLocalDateString();

  if (!bubbleId) {
    return {
      success: false,
      pointsAwarded: 0,
      bubblePointsAwarded: 0,
      fullPartyBonus: false,
      bubble: null as any,
      memberName: memberName || 'Maker',
      error: 'Missing bubble ID.',
    };
  }

  if (!cleanMemberId) {
    return {
      success: false,
      pointsAwarded: 0,
      bubblePointsAwarded: 0,
      fullPartyBonus: false,
      bubble: null as any,
      memberName: memberName || 'Maker',
      error: 'Missing member account ID.',
    };
  }

  // 1. Load bubble groups for viewer (or search across storage)
  let groups = loadUserCustomBubbles(cleanViewerId);
  let bubbleIdx = groups.findIndex((g) => g.id === bubbleId);

  // If not found in viewer's list, attempt to load from member's list
  if (bubbleIdx === -1 && cleanMemberId !== cleanViewerId) {
    groups = loadUserCustomBubbles(cleanMemberId);
    bubbleIdx = groups.findIndex((g) => g.id === bubbleId);
  }

  if (bubbleIdx === -1) {
    return {
      success: false,
      pointsAwarded: 0,
      bubblePointsAwarded: 0,
      fullPartyBonus: false,
      bubble: null as any,
      memberName: memberName || 'Maker',
      error: 'Bubble not found.',
    };
  }

  const currentBubble = { ...groups[bubbleIdx] };
  currentBubble.buddyBucks = currentBubble.buddyBucks ?? 0;
  currentBubble.checkIns = Array.isArray(currentBubble.checkIns) ? [...currentBubble.checkIns] : [];

  // If member is not yet in memberAccountIds, add them so they become part of the bubble
  if (!currentBubble.memberAccountIds.some((id) => id.toLowerCase() === cleanMemberId.toLowerCase())) {
    currentBubble.memberAccountIds = [...currentBubble.memberAccountIds, cleanMemberId];
  }

  // 2. Find or initialize today's record
  let todayRecordIdx = currentBubble.checkIns.findIndex((c) => c.date === today);
  let todayRecord = todayRecordIdx >= 0 ? { ...currentBubble.checkIns[todayRecordIdx] } : null;

  if (!todayRecord) {
    todayRecord = {
      date: today,
      checkedInAccountIds: [],
      fullPartyBonusAwarded: false,
      checkInTimestamps: {},
    };
  } else {
    todayRecord.checkedInAccountIds = [...todayRecord.checkedInAccountIds];
    todayRecord.checkInTimestamps = { ...(todayRecord.checkInTimestamps || {}) };
  }

  // 3. Enforce 1 check-in per user per bubble per day
  const alreadyCheckedIn = todayRecord.checkedInAccountIds.some(
    (id) => id.toLowerCase() === cleanMemberId.toLowerCase()
  );

  if (alreadyCheckedIn) {
    return {
      success: false,
      alreadyCheckedIn: true,
      pointsAwarded: 0,
      bubblePointsAwarded: 0,
      fullPartyBonus: false,
      bubble: currentBubble,
      memberName: memberName || 'Maker',
      error: 'Already checked in today! (1 check-in per member per day)',
    };
  }

  // 4. Award standard +5 Buddy Bucks to member and bubble wallet
  const { awardBuddyBucks } = await import('./buddy');
  await awardBuddyBucks(
    cleanMemberId,
    5,
    `Checked in to ${currentBubble.name} in person`
  );

  currentBubble.buddyBucks += 5;
  todayRecord.checkedInAccountIds.push(cleanMemberId);
  todayRecord.checkInTimestamps = todayRecord.checkInTimestamps || {};
  todayRecord.checkInTimestamps[cleanMemberId] = new Date().toISOString();

  let memberPointsTotal = 5;
  let bubblePointsTotal = 5;
  let fullPartyBonus = false;

  // 5. Check Full Party Condition: Did 100% of members check in today?
  const allMembersCheckedIn =
    currentBubble.memberAccountIds.length > 0 &&
    currentBubble.memberAccountIds.every((mId) =>
      todayRecord!.checkedInAccountIds.some(
        (checkedId) => checkedId.toLowerCase() === mId.toLowerCase()
      )
    );

  if (allMembersCheckedIn && !todayRecord.fullPartyBonusAwarded) {
    todayRecord.fullPartyBonusAwarded = true;
    fullPartyBonus = true;

    // Award +5 extra to bubble wallet
    currentBubble.buddyBucks += 5;
    bubblePointsTotal += 5;

    // Award +5 extra to EVERY member in the bubble!
    for (const memberId of currentBubble.memberAccountIds) {
      await awardBuddyBucks(
        memberId,
        5,
        `🎉 Full Party attendance bonus with ${currentBubble.name}!`
      );
    }
    memberPointsTotal += 5;
  }

  // 6. Save updated record into bubble
  if (todayRecordIdx >= 0) {
    currentBubble.checkIns[todayRecordIdx] = todayRecord;
  } else {
    currentBubble.checkIns.push(todayRecord);
  }
  currentBubble.updatedAt = new Date().toISOString();

  // 7. Update storage for viewer and sync
  groups[bubbleIdx] = currentBubble;
  saveUserCustomBubbles(cleanViewerId, groups);

  // If member is different account, also ensure their local storage is updated if accessible
  if (cleanMemberId !== cleanViewerId) {
    try {
      const memberGroups = loadUserCustomBubbles(cleanMemberId);
      const mIdx = memberGroups.findIndex((g) => g.id === bubbleId);
      if (mIdx >= 0) {
        memberGroups[mIdx] = currentBubble;
        saveUserCustomBubbles(cleanMemberId, memberGroups);
      }
    } catch (_) {}
  }

  // 8. Fire global event for UI reactivity
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sm_bubble_checkin_success', {
        detail: {
          bubbleId: currentBubble.id,
          bubbleName: currentBubble.name,
          memberAccountId: cleanMemberId,
          memberName: memberName || 'Maker',
          pointsAwarded: memberPointsTotal,
          bubblePointsAwarded: bubblePointsTotal,
          fullPartyBonus,
          bubbleWallet: currentBubble.buddyBucks,
        },
      })
    );
  }

  return {
    success: true,
    pointsAwarded: memberPointsTotal,
    bubblePointsAwarded: bubblePointsTotal,
    fullPartyBonus,
    bubble: currentBubble,
    memberName: memberName || 'Maker',
  };
}

/**
 * Cloud sync for user's custom bubble groups directly to Neon One (Field 133: "Buddy Bubble").
 */
async function syncCustomBubblesToCloud(
  accountId: string,
  groups: CustomBubbleGroup[]
): Promise<void> {
  if (isSandboxAccount(accountId) || !accountId) return;
  try {
    const { saveNeonBuddyBubble } = await import('./neon');
    await saveNeonBuddyBubble(accountId, {
      customBubbles: groups,
    });
  } catch (_) {}
}

/**
 * Cloud sync fetch of custom bubbles directly from Neon One (Field 133: "Buddy Bubble").
 */
export async function refreshCustomBubbles(
  accountId: string,
  currentGroups: CustomBubbleGroup[]
): Promise<CustomBubbleGroup[]> {
  if (!accountId || isSandboxAccount(accountId)) return currentGroups;

  try {
    const { fetchNeonBuddyBubble } = await import('./neon');
    const neonRes = await fetchNeonBuddyBubble(accountId);
    if (neonRes.success) {
      const cloudGroups = neonRes.customBubbles || [];
      const cloudUpdatedAtMs = neonRes.updatedAt ? new Date(neonRes.updatedAt).getTime() : 0;

      // Once Neon has stored state for this account, treat Neon as authoritative so
      // mutual removals / admin deletions propagate cleanly instead of being resurrected
      // by stale localStorage. Still migrate legacy local-only groups (when cloudUpdatedAtMs === 0)
      // or brand-new local groups created after the last cloud sync.
      const mergedMap = new Map<string, CustomBubbleGroup>();
      for (const cg of cloudGroups) {
        mergedMap.set(cg.id, cg);
      }

      let needsPushToNeon = false;
      for (const lg of currentGroups) {
        const cloudMatch = mergedMap.get(lg.id);
        if (!cloudMatch) {
          const localTimeMs = new Date(lg.updatedAt || lg.createdAt || 0).getTime() || 0;
          if (!cloudUpdatedAtMs || localTimeMs > cloudUpdatedAtMs + 2000) {
            mergedMap.set(lg.id, lg);
            needsPushToNeon = true;
          }
        } else {
          const localTimeMs = new Date(lg.updatedAt || 0).getTime() || 0;
          const cloudTimeMs = new Date(cloudMatch.updatedAt || 0).getTime() || 0;
          if (localTimeMs > cloudTimeMs + 2000) {
            mergedMap.set(lg.id, lg);
            needsPushToNeon = true;
          }
        }
      }

      const merged = Array.from(mergedMap.values());
      const changed = JSON.stringify(merged) !== JSON.stringify(currentGroups);

      if (changed) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(getCustomBubbleStorageKey(accountId), JSON.stringify(merged));
            window.dispatchEvent(
              new CustomEvent('sm_custom_bubbles_updated', {
                detail: { accountId, bubbles: merged, count: merged.length },
              })
            );
          } catch (_) {}
        }
      }
      if (needsPushToNeon) {
        syncCustomBubblesToCloud(accountId, merged).catch(() => {});
      }
      return merged;
    }
  } catch (_) {}

  return currentGroups;
}
