import {
  MemberProfile,
  CommunityAnnouncement,
  CreateActivityInput,
  NeonPropertyItem,
  NeonSystemUser,
  PortalPhotoRecord,
  GameRoomMediaItem,
  GameRoomPreset,
  StoreItem,
  PortalDoorSettings,
  ImpactCampaignSettings,
  GivingTuesdayCreditResult,
  NeonCampaignSummary,
  NeonCampaignDetail,
  VolunteerSession,
  GiveGetSummary,
  GiveGetServiceCategory,
  KioskDisplaySettings,
  VerifiedStatus,
  MinorStatus,
  FunnelStage,
  LeadStatus,
  RetentionReportsResponse,
  RetentionUpdateInput,
  RetentionUpdateResponse,
  RetentionBulkUpdateInput,
  RetentionBulkUpdateResponse,
  RetentionMessageTemplate,
  SpecialInterestOption,
  BuddyBubbleMember,
  CustomBubbleGroup,
  SecretBubbleConnectInput,
  SecretBubbleMutationResponse,
  OutreachEventOption,
  OutreachEventRegistrationsBucket,
  OutreachClubBucket,
  AppFeedbackItem,
  AppFeedbackStatus,
  CreateAppFeedbackInput,
  CreateStaffParticipantInput,
  CreateStaffParticipantResponse,
  RewardBuddyBucksInput,
  RewardBuddyBucksResponse,
  StaffHighlightsData,
} from './types';
import { calculateLevelFromXp } from './gamification';
import { isSandboxAccount, INITIAL_SANDBOX_MEMBER } from './sandbox';

export const NEON_PROXY_URL = 'https://neon-kiosk.onrender.com';

// Neon One Constituent OAuth 2.0 Credentials & Endpoints
export const NEON_OAUTH_CLIENT_ID =
  'QBY_hNyRYp1-aVKwOmQ8ELY6tCd6vW2KJ00k57X3hWCY1wsiz87dFfD7lT7hVgqiyjsBkw8VUPJoOuBy0xVnfg==';
export const NEON_OAUTH_AUTH_URL =
  'https://socialmedium.app.neoncrm.com/nx/auth/oauth/auth';

/**
 * Computes the OAuth callback redirect URI based on the current window origin.
 */
export function getNeonOAuthRedirectUri(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/auth/callback/`;
  }
  return 'https://app.socialmedium.space/auth/callback/';
}

/**
 * Generates the full Neon One OAuth authorization URL.
 */
export function getNeonOAuthLoginUrl(): string {
  const redirectUri = getNeonOAuthRedirectUri();
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: NEON_OAUTH_CLIENT_ID,
    redirect_uri: redirectUri,
  });
  return `${NEON_OAUTH_AUTH_URL}?${params.toString()}`;
}

export interface NeonLookupResult {
  success: boolean;
  member?: MemberProfile;
  error?: string;
}

export interface NeonUpdateResult {
  success: boolean;
  error?: string;
}

export interface NeonInterestOption {
  id: string;
  name: string;
}

// System Users Cache
let cachedSystemUsers: NeonSystemUser[] | null = null;

export async function fetchNeonSystemUsers(): Promise<NeonSystemUser[]> {
  if (cachedSystemUsers) return cachedSystemUsers;
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/properties/systemUsers`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        cachedSystemUsers = data
          .filter((u: any) => !u.lastName?.includes('(Deactivated User)'))
          .map((u: any) => ({
            id: String(u.id || ''),
            name: `${u.firstName || ''} ${u.lastName || ''}`.trim(),
            firstName: (u.firstName || '').trim(),
            lastName: (u.lastName || '').trim(),
          }));
        return cachedSystemUsers;
      }
    }
  } catch (_) {}

  // Fallback to active makerspace system users if network unavailable
  return [
    { id: '3', name: 'Ben Braunstein', firstName: 'Ben', lastName: 'Braunstein' },
    { id: '3585', name: 'Chelsea Union', firstName: 'Chelsea', lastName: 'Union' },
    { id: '3508', name: 'DJ Harrigan', firstName: 'DJ', lastName: 'Harrigan' },
    { id: '3643', name: 'Ilana Jaffe-Lewis', firstName: 'Ilana', lastName: 'Jaffe-Lewis' },
    { id: '3644', name: 'Max Ben-Dror', firstName: 'Max', lastName: 'Ben-Dror' },
    { id: '3645', name: 'Starline Hodge', firstName: 'Starline', lastName: 'Hodge' },
  ];
}

/**
 * Standard Interest options configured in Neon One Custom Field 81 ("Interests").
 */
export const NEON_INTEREST_OPTIONS: NeonInterestOption[] = [
  { id: '12', name: 'Cosplay' },
  { id: '13', name: 'Electronics' },
  { id: '11', name: 'Games' },
  { id: '3', name: 'Process Art' },
  { id: '1', name: 'Film' },
  { id: '2', name: 'Fine Arts' },
  { id: '6', name: 'Miniatures/Model Making' },
  { id: '7', name: 'Puppets' },
  { id: '10', name: 'Digital Fab.' },
  { id: '30', name: 'Fiber Arts' },
  { id: '8', name: 'Show & Tell' },
  { id: '9', name: 'Maker Melee' },
  { id: '4', name: 'Education' },
  { id: '29', name: 'Family Programs' },
];

export interface NeonGenderOption {
  code: string;
  name: string;
}

export const NEON_GENDER_OPTIONS: NeonGenderOption[] = [
  { code: 'HH', name: 'He/Him' },
  { code: 'HT', name: 'He/Them' },
  { code: 'SH', name: 'She//Her' },
  { code: 'ST', name: 'She/Them' },
  { code: 'TT', name: 'They/Them' },
  { code: 'ANY', name: 'Any' },
  { code: 'OTHER', name: 'Other' },
];

/**
 * Fetches an individual member profile and custom fields directly by Neon Account ID.
 */
export async function fetchMemberProfileByAccountId(
  accountId: string,
  fallbackTapCard?: string
): Promise<NeonLookupResult> {
  if (!accountId) {
    return { success: false, error: 'Account ID is required.' };
  }

  if (isSandboxAccount(accountId)) {
    return { success: true, member: { ...INITIAL_SANDBOX_MEMBER } };
  }

  try {
    const accountResponse = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`);
    const accountData = await accountResponse.json();

    if (!accountResponse.ok || !accountData.individualAccount) {
      // If accountId might be a tap card number (e.g. 8-10 digits), fall back to searching by tap card
      if (typeof accountId === 'string' && /^\d{8,10}$/.test(accountId.trim())) {
        try {
          const tapLookup = await searchMemberByTapCard(accountId.trim());
          if (tapLookup.success && tapLookup.member) {
            return tapLookup;
          }
        } catch (_) {}
      }
      return { success: false, error: 'Failed to load member details from Neon One.' };
    }

    const ind = accountData.individualAccount;
    const contact = ind.primaryContact || {};
    const firstName = contact.firstName || '';
    const lastName = contact.lastName || '';
    const preferredName = contact.preferredName || '';
    const fullName = `${firstName} ${lastName}`.trim() || 'Member';
    const email = contact.email1 || '';
    const phone =
      (contact.addresses && contact.addresses[0]?.phone1) ||
      ind.smsNumber ||
      contact.phone1 ||
      '';
    const membershipTier = ind.accountCurrentMembershipStatus
      ? `${ind.accountCurrentMembershipStatus} Member`
      : 'Active Member';

    // Parse Neon One Primary Contact Gender / Pronouns
    const genderObj = contact.gender || {};
    const rawGenderCode = genderObj.code || '';
    const rawGenderName = genderObj.name || genderObj.description || '';
    let legacyPronouns = '';

    // Parse custom fields:
    // Field 116 = Certifications (list / optionValues)
    // Field 117 = Portal Media (string value)
    // Field 114 = Tap Card (string value)
    // Field 81  = Interests (list / optionValues)
    // Field 83  = Custom Interests (string value)
    // Field 118 = App Developer (checkbox option "TRUE")
    // Field 82  = Pronouns (Legacy)
    let certsList: string[] = [];
    let portalMediaUrl = '';
    let foundTapCard = fallbackTapCard || '';
    let interestsList: string[] = [];
    let customInterestsStr = '';
    let isAppDeveloper = false;
    let isBoardMember = false;
    let isVolunteer = false;
    let parsedVolunteerHours: number | undefined = undefined;
    let parsedStoreBalance: number | undefined = undefined;
    let parsedXp: number | undefined = undefined;
    let parsedBuddyAvatar: string | undefined = undefined;
    let parsedBuddyBucks: number | undefined = undefined;
    let parsedVerified: VerifiedStatus | undefined = undefined;
    let parsedFunnelStage: FunnelStage | undefined = undefined;
    let parsedLeadStatus: LeadStatus | undefined = undefined;
    let parsedOutreachCooldownUntil: string | undefined = undefined;
    let parsedPhotoAlbumUrl: string | undefined = undefined;
    let parsedStaffNotes: string | undefined = undefined;
    let parsedMinor: MinorStatus | undefined = undefined;
    let parsedSpecialInterests: string[] = [];

    const customFields: any[] = ind.accountCustomFields || [];
    for (const field of customFields) {
      const fieldId = String(field.id);
      const fieldName = (field.name || '').toLowerCase();

      const rawVal = field.value !== undefined && field.value !== null ? String(field.value).trim() : '';

      // 1. Buddy Avatar Config Field (Field 120) - MUST NEVER BE CONFUSED WITH XP
      if (
        fieldId === '120' ||
        fieldId === BUDDY_AVATAR_FIELD_ID ||
        fieldName === 'buddy avatar' ||
        fieldName.includes('buddy avatar') ||
        fieldName.includes('buddy_avatar') ||
        fieldName === 'avatar'
      ) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('sm_neon_buddy_avatar_field_id', '120');
          } catch (_) {}
        }
        if (rawVal && rawVal.startsWith('{')) {
          parsedBuddyAvatar = rawVal;
        }
        continue;
      }

      // 2. Buddy Bucks In-App Currency Field (Field 121)
      if (
        fieldId === '121' ||
        fieldId === BUDDY_BUCKS_FIELD_ID ||
        fieldName === 'buddy bucks' ||
        fieldName.includes('buddy bucks') ||
        fieldName.includes('buddy buck') ||
        fieldName.includes('buddy_bucks')
      ) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('sm_neon_buddy_bucks_field_id', '121');
          } catch (_) {}
        }
        if (rawVal !== '') {
          const num = parseInt(rawVal.replace(/[^0-9]/g, ''), 10);
          if (!isNaN(num) && num >= 0 && num < 1000000) {
            parsedBuddyBucks = num;
          }
        }
        continue;
      }

      // 3. XP / Experience Points (Field 122) - NEVER Field 120, NEVER parse JSON or dates!
      if (
        fieldId === '122' ||
        fieldId === XP_FIELD_ID ||
        fieldName === 'experience points' ||
        fieldName === 'xp' ||
        fieldName === 'xp points'
      ) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('sm_neon_xp_field_id', '122');
          } catch (_) {}
        }
        // Guard against JSON strings, dates, or timestamps
        if (rawVal !== '' && !rawVal.startsWith('{') && !rawVal.includes('"') && !rawVal.includes('-')) {
          const num = parseInt(rawVal.replace(/[^0-9]/g, ''), 10);
          if (!isNaN(num) && num >= 0 && num < 1000000) {
            parsedXp = num;
          }
        }
        continue;
      }

      // 4. Store Balance / Wallet / Tab (Field 119)
      if (
        fieldId === '119' ||
        fieldId === STORE_BALANCE_FIELD_ID ||
        fieldName.includes('store balance') ||
        fieldName.includes('wallet') ||
        fieldName.includes('store_balance') ||
        fieldName.includes('tab balance') ||
        fieldName === 'balance'
      ) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('sm_neon_balance_field_id', '119');
          } catch (_) {}
        }
        if (rawVal !== '') {
          const num = parseFloat(rawVal.replace(/[^0-9.-]/g, ''));
          if (!isNaN(num)) {
            parsedStoreBalance = num;
            if (typeof window !== 'undefined' && accountId) {
              try {
                localStorage.setItem(`sm_balance_${accountId}`, num.toFixed(2));
              } catch (_) {}
            }
          }
        }
        continue;
      }

      // Pronouns (Legacy Field 82)
      if (fieldId === '82' || fieldName.includes('pronoun')) {
        if (Array.isArray(field.optionValues) && field.optionValues[0]) {
          legacyPronouns = field.optionValues[0].name || String(field.optionValues[0]);
        } else if (field.value) {
          legacyPronouns = String(field.value);
        }
      }

      // Certifications
      if (fieldId === '116' || fieldName === 'certifications') {
        if (Array.isArray(field.optionValues)) {
          certsList = field.optionValues.map((opt: any) => opt.name || String(opt));
        } else if (field.value) {
          certsList = [String(field.value)];
        }
      }

      // Portal Media
      if (fieldId === '117' || fieldName === 'portal media') {
        portalMediaUrl = field.value || '';
      }

      // Tap Card
      if (fieldId === '114' || fieldName === 'tap card') {
        if (field.value) {
          foundTapCard = field.value;
        }
      }

      // Interests (Field 81)
      if (fieldId === '81' || fieldName === 'interests') {
        if (Array.isArray(field.optionValues)) {
          interestsList = field.optionValues.map((opt: any) => opt.name || String(opt));
        } else if (field.value) {
          interestsList = [String(field.value)];
        }
      }

      // Custom Interests (Field 83)
      if (fieldId === '83' || fieldName === 'custom interests') {
        customInterestsStr = field.value || '';
      }

      // App Developer (Field 118)
      if (fieldId === '118' || fieldName === 'app developer') {
        if (Array.isArray(field.optionValues) && field.optionValues.length > 0) {
          isAppDeveloper = field.optionValues.some((opt: any) => {
            const val = (opt.name || opt.value || String(opt)).toUpperCase();
            return val === 'TRUE' || val === 'YES' || val === '1';
          });
        } else if (field.value) {
          const val = String(field.value).toUpperCase();
          isAppDeveloper = val === 'TRUE' || val === 'YES' || val === '1';
        }
      }

      // Board Member (Field 123)
      if (fieldId === '123' || fieldName === 'board member' || fieldName.includes('board member')) {
        if (Array.isArray(field.optionValues) && field.optionValues.length > 0) {
          isBoardMember = field.optionValues.some((opt: any) => {
            const val = (opt.name || opt.value || String(opt)).toUpperCase();
            return val === 'TRUE' || val === 'YES' || val === '1';
          });
        } else if (field.value) {
          const val = String(field.value).toUpperCase();
          isBoardMember = val === 'TRUE' || val === 'YES' || val === '1';
        }
      }

      // Volunteer (Field Name: "Volunteer")
      if (
        fieldName === 'volunteer' ||
        (fieldName.startsWith('volunteer') &&
          !fieldName.includes('hour') &&
          !fieldName.includes('session') &&
          !fieldName.includes('orientation') &&
          !fieldName.includes('recruit'))
      ) {
        if (Array.isArray(field.optionValues) && field.optionValues.length > 0) {
          isVolunteer = field.optionValues.some((opt: any) => {
            const val = (opt.name || opt.value || String(opt)).toUpperCase();
            return val === 'TRUE' || val === 'YES' || val === '1';
          });
        } else if (field.value) {
          const val = String(field.value).toUpperCase();
          isVolunteer = val === 'TRUE' || val === 'YES' || val === '1';
        }
      }

      // Volunteer Hours (Field 125)
      if (
        fieldId === '125' ||
        fieldId === VOLUNTEER_HOURS_FIELD_ID ||
        fieldName === 'volunteer hours' ||
        fieldName.includes('volunteer hour')
      ) {
        if (rawVal !== '') {
          const num = parseFloat(rawVal.replace(/[^0-9.-]/g, ''));
          if (!isNaN(num) && num >= 0) {
            parsedVolunteerHours = num;
            if (typeof window !== 'undefined' && accountId) {
              try {
                localStorage.setItem(`sm_volunteer_hours_${accountId}`, String(num));
              } catch (_) {}
            }
          }
        }
      }

      // Retention Custom Fields (Fields 126–130, matched by exact name or ID)
      const singleOptionText =
        Array.isArray(field.optionValues) && field.optionValues[0]
          ? String(field.optionValues[0].name || field.optionValues[0].value || '').trim()
          : rawVal;

      if (fieldId === '126' || fieldName === 'verified') {
        const lower = singleOptionText.toLowerCase();
        if (lower === 'known') parsedVerified = 'Known';
        else if (lower === 'unknown') parsedVerified = 'Unknown';
      }

      if (fieldId === '127' || fieldName === 'funnel stage') {
        const stageMap: Record<string, FunnelStage> = {
          nope: 'Nope',
          lead: 'Lead',
          'special interests': 'Special Interests',
          participant: 'Participant',
          active: 'Active',
          leader: 'Leader',
        };
        const matched = stageMap[singleOptionText.toLowerCase()];
        if (matched) parsedFunnelStage = matched;
      }

      if (fieldId === '128' || fieldName === 'lead status') {
        const lower = singleOptionText.toLowerCase();
        if (lower === 'hot') parsedLeadStatus = 'Hot';
        else if (lower === 'cold') parsedLeadStatus = 'Cold';
      }

      if (fieldId === '129' || fieldName === 'outreach cooldown until') {
        if (rawVal) {
          parsedOutreachCooldownUntil = rawVal;
        }
      }

      if (fieldId === '130' || fieldName === 'photo album url') {
        if (rawVal) {
          parsedPhotoAlbumUrl = rawVal;
        }
      }

      if (fieldId === '131' || fieldName === 'staff notes') {
        if (rawVal) {
          parsedStaffNotes = rawVal;
        }
      }

      if (fieldId === '85' || fieldName === 'minor') {
        const lower = singleOptionText.toLowerCase();
        if (lower === 'yes') parsedMinor = 'Yes';
        else if (lower === 'no') parsedMinor = 'No';
        else if (lower === 'unknown') parsedMinor = 'Unknown';
      }

      if (fieldId === '132' || fieldName === 'special interests') {
        if (Array.isArray(field.optionValues)) {
          parsedSpecialInterests = field.optionValues
            .map((opt: any) => String(opt.name || opt).trim())
            .filter(Boolean);
        } else if (rawVal) {
          parsedSpecialInterests = rawVal
            .split(/[|;,]+/)
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }
    }

    // Determine if constituent is a Neon One System User (Staff access)
    const systemUsers = await fetchNeonSystemUsers();
    const checkFirst = (firstName || '').trim().toLowerCase();
    const checkPref = (preferredName || '').trim().toLowerCase();
    const checkLast = (lastName || '').trim().toLowerCase();

    let isSystemUser = systemUsers.some(
      (u) =>
        u.lastName.toLowerCase() === checkLast &&
        (u.firstName.toLowerCase() === checkFirst || (checkPref && u.firstName.toLowerCase() === checkPref))
    );

    if (isAppDeveloper) {
      isSystemUser = true; // All developers automatically have staff access
    }

    // If no custom field exists in CRM yet, check local cache fallback
    if (parsedStoreBalance === undefined && typeof window !== 'undefined' && accountId) {
      const localCachedBal = localStorage.getItem(`sm_balance_${accountId}`);
      if (localCachedBal !== null) {
        const num = parseFloat(localCachedBal);
        if (!isNaN(num)) {
          parsedStoreBalance = num;
        }
      }
    }
    const finalStoreBalance = parsedStoreBalance !== undefined ? parsedStoreBalance : 0.00;

    if (typeof window !== 'undefined' && accountId) {
      if (parsedXp === undefined) {
        const localCachedXp = localStorage.getItem(`sm_xp_${accountId}`);
        if (localCachedXp !== null) {
          const num = parseInt(localCachedXp, 10);
          if (!isNaN(num) && num >= 0 && num < 1000000) {
            parsedXp = num;
          } else {
            // Corrupt timestamp in cache! Clear it!
            localStorage.removeItem(`sm_xp_${accountId}`);
          }
        }
      }
    }

    const finalXp = parsedXp !== undefined && parsedXp < 1000000 ? parsedXp : 0;
    if (typeof window !== 'undefined' && accountId) {
      try {
        localStorage.setItem(`sm_xp_${accountId}`, String(finalXp));
      } catch (_) {}
    }

    // Sync XP to Neon One if currently blank in Neon One
    if (parsedXp === undefined && accountId) {
      updateMemberXpInNeon(accountId, finalXp).catch(() => {});
    }

    // Determine Buddy Bucks (resolve from Neon field 121, local cache, or 50 starter grant)
    let finalBuddyBucks = parsedBuddyBucks;
    if (finalBuddyBucks === undefined) {
      if (typeof window !== 'undefined' && accountId) {
        try {
          const cachedBucks = localStorage.getItem(`sm_buddy_bucks_${accountId}`);
          if (cachedBucks !== null) {
            const num = parseInt(cachedBucks, 10);
            if (!isNaN(num) && num >= 0 && num < 1000000) {
              finalBuddyBucks = num;
            }
          }
        } catch (_) {}
      }
      if (finalBuddyBucks === undefined) {
        finalBuddyBucks = 50; // Starter grant
      }
      // If blank in Neon One, initialize it to Neon One field 121
      if (accountId) {
        updateMemberBuddyBucksInNeon(accountId, finalBuddyBucks).catch(() => {});
      }
    }

    // Determine Buddy Avatar (resolve from Neon field 120 or local cache fallback)
    let finalBuddyAvatar = parsedBuddyAvatar;
    if (!finalBuddyAvatar && typeof window !== 'undefined' && accountId) {
      try {
        const cachedAvatar = localStorage.getItem(`sm_buddy_avatar_${accountId}`);
        if (cachedAvatar && cachedAvatar.trim().startsWith('{')) {
          finalBuddyAvatar = cachedAvatar.trim();
          // If blank in Neon One CRM, automatically sync it so Kiosk and Portal Door get it immediately!
          updateMemberBuddyConfigInNeon(accountId, finalBuddyAvatar).catch(() => {});
        }
      } catch (_) {}
    }

    const levelState = calculateLevelFromXp(finalXp);

    const mappedGenderName = rawGenderCode
      ? NEON_GENDER_OPTIONS.find((g) => g.code.toUpperCase() === rawGenderCode.toUpperCase())?.name
      : undefined;
    const resolvedPronouns = rawGenderName || mappedGenderName || legacyPronouns || '';

    if (typeof window !== 'undefined' && accountId) {
      const localVol = localStorage.getItem(`sm_is_volunteer_${accountId}`);
      if (localVol !== null) {
        isVolunteer = localVol === 'true';
      }
    }

    const memberProfile: MemberProfile = {
      accountId: String(accountId),
      tapCard: foundTapCard,
      firstName,
      lastName,
      preferredName: preferredName || undefined,
      gender: rawGenderName || resolvedPronouns || undefined,
      genderCode: rawGenderCode || undefined,
      pronouns: resolvedPronouns || undefined,
      name: fullName,
      email,
      phone,
      membershipTier,
      membershipStatus: ind.accountCurrentMembershipStatus || 'Active',
      certifications: certsList,
      portalMedia: portalMediaUrl,
      interests: interestsList,
      customInterests: customInterestsStr,
      isSystemUser,
      isAppDeveloper,
      isBoardMember,
      isVolunteer,
      volunteerHours: parsedVolunteerHours,
      storeBalance: finalStoreBalance,
      xp: finalXp,
      level: levelState.level,
      levelTitle: levelState.title,
      levelBadge: levelState.badgeEmoji,
      levelReward: levelState.reward,
      buddyAvatar: finalBuddyAvatar,
      buddyBucks: finalBuddyBucks,
      verified: parsedVerified,
      funnelStage: parsedFunnelStage,
      leadStatus: parsedLeadStatus,
      outreachCooldownUntil: parsedOutreachCooldownUntil,
      photoAlbumUrl: parsedPhotoAlbumUrl,
      staffNotes: parsedStaffNotes,
      minor: parsedMinor,
      specialInterests: parsedSpecialInterests.length > 0 ? parsedSpecialInterests : undefined,
    };

    // Auto-sync Giving Tuesday donations for 1:1 Buddy Bucks in the background
    if (accountId && typeof window !== 'undefined') {
      setTimeout(() => {
        syncGivingTuesdayDonationsForMember(String(accountId)).catch(() => {});
      }, 600);
    }

    return { success: true, member: memberProfile };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to connect to Neon One backend proxy.',
    };
  }
}

/**
 * Normalizes any NFC/RFID Tap Card format to canonical decimal ID.
 * Supports:
 * - 8-10 digit decimal: "1423631962"
 * - 8-char hex (e.g. from USB readers): "54dae65a" -> "1423631962"
 * - 7-byte / 4-byte UID from phone (colon/space/dash): "5A:E6:DA:54:25:41:89" -> "1423631962"
 * - 14-char raw hex from phone: "5ae6da54254189" -> "1423631962"
 */
export function normalizeNfcTapCard(raw: string): string {
  if (!raw) return '';
  const clean = String(raw).trim();

  // 1. If it's already an 8-10 digit decimal number, return as-is
  if (/^\d{8,10}$/.test(clean)) {
    return clean;
  }

  // 2. 7-byte (or 4-byte) UID separated by colons, hyphens, or spaces (e.g. from phone "5A:E6:DA:54:25:41:89")
  const byteParts = clean.split(/[:\-\s]+/);
  if (byteParts.length >= 4 && byteParts.every((p) => /^[0-9a-fA-F]{1,2}$/.test(p))) {
    const hex4Reverse = byteParts.slice(0, 4).reverse().map((p) => p.padStart(2, '0')).join('');
    const dec = parseInt(hex4Reverse, 16);
    if (!isNaN(dec)) return dec.toString();
  }

  // 3. 14-hex character unspaced string (7 bytes from phone, e.g. "5AE6DA54254189")
  if (/^[0-9a-fA-F]{14}$/.test(clean)) {
    const b0 = clean.substring(0, 2);
    const b1 = clean.substring(2, 4);
    const b2 = clean.substring(4, 6);
    const b3 = clean.substring(6, 8);
    const dec = parseInt(b3 + b2 + b1 + b0, 16);
    if (!isNaN(dec)) return dec.toString();
  }

  // 4. 7 or 8-hex character string (e.g. USB reader "544ca65a" or "54dae65a")
  if (/^[0-9a-fA-F]{7,8}$/.test(clean)) {
    const dec = parseInt(clean, 16);
    if (!isNaN(dec)) return dec.toString();
  }

  // 5. Generic hex string up to 16 characters
  if (/^[0-9a-fA-F]{6,16}$/.test(clean)) {
    try {
      const dec = parseInt(clean, 16);
      if (!isNaN(dec)) return dec.toString();
    } catch (_) {}
  }

  return clean;
}

/**
 * Returns all viable cross-representation IDs (raw, decimal, hex, reversed-byte endianness) for CRM search.
 */
export function getCandidateTapCardIds(raw: string): string[] {
  if (!raw) return [];
  const clean = String(raw).trim();
  if (!clean) return [];

  const candidates = new Set<string>();

  // 1. Prioritize canonical decimal representations first for fast CRM matching
  const norm = normalizeNfcTapCard(clean);
  if (norm) {
    candidates.add(norm);
  }

  // Normalize delimiters (colons, dashes, spaces) so raw NFC hardware UIDs can be tested
  const unspaced = clean.replace(/[:\-\s]+/g, '');
  if (unspaced && unspaced !== clean) {
    candidates.add(unspaced);
    candidates.add(unspaced.toLowerCase());
    candidates.add(unspaced.toUpperCase());
  }

  const hexTestTarget = /^[0-9a-fA-F]{6,16}$/.test(unspaced) ? unspaced : /^[0-9a-fA-F]{6,16}$/.test(clean) ? clean : '';

  // If it's hexadecimal (e.g. 544ca65a or 045ae6da542541), derive decimal candidates immediately
  if (hexTestTarget) {
    try {
      const dec = parseInt(hexTestTarget, 16);
      if (!isNaN(dec)) candidates.add(dec.toString());
    } catch (_) {}

    if (/^[0-9a-fA-F]{7,8}$/.test(hexTestTarget)) {
      try {
        const pad = hexTestTarget.padStart(8, '0');
        const b0 = pad.substring(0, 2);
        const b1 = pad.substring(2, 4);
        const b2 = pad.substring(4, 6);
        const b3 = pad.substring(6, 8);
        const rev = parseInt(b3 + b2 + b1 + b0, 16);
        if (!isNaN(rev)) candidates.add(rev.toString());
      } catch (_) {}
    }

    if (/^[0-9a-fA-F]{14}$/.test(hexTestTarget)) {
      try {
        const b0 = hexTestTarget.substring(0, 2);
        const b1 = hexTestTarget.substring(2, 4);
        const b2 = hexTestTarget.substring(4, 6);
        const b3 = hexTestTarget.substring(6, 8);
        const decRev = parseInt(b3 + b2 + b1 + b0, 16);
        if (!isNaN(decRev)) candidates.add(decRev.toString());
        const decDir = parseInt(b0 + b1 + b2 + b3, 16);
        if (!isNaN(decDir)) candidates.add(decDir.toString());
        const fullBigInt = BigInt('0x' + hexTestTarget).toString();
        candidates.add(fullBigInt);
      } catch (_) {}
    }
  }

  // 2. Also test raw input and case variants
  candidates.add(clean);
  candidates.add(clean.toLowerCase());
  candidates.add(clean.toUpperCase());

  // If it's a decimal number (e.g. 1414309466)
  if (/^\d+$/.test(clean)) {
    try {
      const num = Number(clean);
      if (!isNaN(num) && num < 0xFFFFFFFF) {
        const hex8 = num.toString(16).padStart(8, '0');
        candidates.add(hex8.toLowerCase());
        candidates.add(hex8.toUpperCase());

        const b0 = hex8.substring(0, 2);
        const b1 = hex8.substring(2, 4);
        const b2 = hex8.substring(4, 6);
        const b3 = hex8.substring(6, 8);
        const revHex = b3 + b2 + b1 + b0;
        candidates.add(revHex.toLowerCase());
        candidates.add(revHex.toUpperCase());

        const revDec = parseInt(revHex, 16);
        if (!isNaN(revDec)) candidates.add(revDec.toString());
      }
    } catch (_) {}
  }

  return Array.from(candidates);
}

/**
 * Searches Neon One for a member by their exact "Tap Card" custom field,
 * then retrieves their complete account profile and custom fields.
 * Automatically normalizes hex ("54dae65a"), 7-byte phone scans, and decimal IDs.
 */
export async function searchMemberByTapCard(tapCard: string): Promise<NeonLookupResult> {
  const cleanCard = tapCard.trim();
  if (!cleanCard) {
    return { success: false, error: 'Tap Card cannot be empty.' };
  }
  if (isSandboxAccount(cleanCard)) {
    return { success: true, member: { ...INITIAL_SANDBOX_MEMBER } };
  }
  const normalizedCard = normalizeNfcTapCard(cleanCard);

  try {
    const executeSearch = async (cardVal: string) => {
      const searchResponse = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          searchFields: [
            {
              field: 'Tap Card',
              operator: 'EQUAL',
              value: cardVal,
            },
          ],
          outputFields: ['First Name', 'Last Name', 'Preferred Name', 'Account ID'],
          pagination: {
            currentPage: 0,
            pageSize: 10,
          },
        }),
      });

      const searchData = await searchResponse.json();
      return { ok: searchResponse.ok, searchData };
    };

    const candidates = getCandidateTapCardIds(cleanCard);
    let matchedAccountId: string | null = null;
    let matchedCardVal: string = normalizedCard;

    for (const cand of candidates) {
      const res = await executeSearch(cand);
      if (res.ok && res.searchData?.searchResults?.length > 0) {
        matchedAccountId = String(res.searchData.searchResults[0]['Account ID'] || res.searchData.searchResults[0].accountId || '');
        matchedCardVal = cand;
        break;
      }
    }

    if (!matchedAccountId) {
      return { success: false, error: `No member found in Neon One with Tap Card "${cleanCard}".` };
    }

    // 2. Fetch full account record
    return await fetchMemberProfileByAccountId(matchedAccountId, matchedCardVal);
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to connect to Neon One backend proxy.',
    };
  }
}

/**
 * Exchanges a Neon One OAuth authorization code for an account token,
 * then retrieves the authenticated constituent's complete profile.
 */
export async function authenticateWithNeonOAuth(
  code: string,
  redirectUri: string
): Promise<NeonLookupResult> {
  if (!code) {
    return { success: false, error: 'Authorization code is missing.' };
  }

  try {
    const tokenResponse = await fetch(`${NEON_PROXY_URL}/api/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || tokenData.error) {
      const msg =
        tokenData.error_description ||
        tokenData.error ||
        tokenData.message ||
        'OAuth authentication failed.';
      return { success: false, error: msg };
    }

    // Extract Account ID from OAuth token response.
    // In Neon One Constituent OAuth, the "access_token" value is literally the constituent's Account ID!
    let rawId =
      tokenData.access_token ||
      tokenData.account_id ||
      tokenData.accountId ||
      tokenData.sub ||
      tokenData.user_id ||
      tokenData.data?.accountId ||
      tokenData.data?.account_id ||
      tokenData.id;

    if (!rawId && typeof tokenData === 'string' && /^\d+$/.test(tokenData.trim())) {
      rawId = tokenData.trim();
    }

    // If access_token is formatted as a JWT (header.payload.signature), extract ID from payload
    if (typeof rawId === 'string' && rawId.includes('.')) {
      try {
        const payloadBase64 = rawId.split('.')[1];
        const payloadJson = atob(payloadBase64.replace(/-/g, '+').replace(/_/g, '/'));
        const parsed = JSON.parse(payloadJson);
        rawId = parsed.accountId || parsed.account_id || parsed.sub || parsed.id || rawId;
      } catch (_) {}
    }

    if (!rawId) {
      console.error('Neon One token response payload:', tokenData);
      return {
        success: false,
        error: `Authentication succeeded, but no account ID was identified in token response: ${JSON.stringify(tokenData)}`,
      };
    }

    const cleanAccountId = String(rawId).replace(/^bearer\s+/i, '').trim();
    return await fetchMemberProfileByAccountId(cleanAccountId);
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Error communicating with Neon One OAuth proxy.',
    };
  }
}

/**
 * Updates the "Portal Media" single-line text field (ID 117) directly in Neon One.
 */
export async function updatePortalMediaInNeon(
  accountId: string,
  mediaUrl: string
): Promise<NeonUpdateResult> {
  if (!accountId) {
    return { success: false, error: 'No account ID provided for update.' };
  }
  if (isSandboxAccount(accountId)) {
    return { success: true };
  }

  try {
    const payload = {
      individualAccount: {
        accountCustomFields: [
          {
            id: '117',
            value: mediaUrl,
          },
        ],
      },
    };

    const response = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      const msg = errData?.message || errData?.[0]?.message || 'Failed to save to Neon One.';
      return { success: false, error: msg };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Error updating Portal Media in Neon One.',
    };
  }
}

/**
 * Updates the member's Interests (Field 81) and Custom Interests (Field 83) directly in Neon One.
 */
export async function updateMemberInterestsInNeon(
  accountId: string,
  selectedOptionNames: string[],
  customInterests: string
): Promise<NeonUpdateResult> {
  if (!accountId) {
    return { success: false, error: 'No account ID provided for update.' };
  }
  if (isSandboxAccount(accountId)) {
    return { success: true };
  }

  try {
    // Map selected names or IDs to option value objects
    const optionValues = selectedOptionNames
      .map((item) => {
        const found = NEON_INTEREST_OPTIONS.find(
          (opt) => opt.name.toLowerCase() === item.toLowerCase() || opt.id === item
        );
        return found ? { id: found.id, name: found.name } : null;
      })
      .filter(Boolean);

    const payload = {
      individualAccount: {
        accountCustomFields: [
          {
            id: '81',
            optionValues: optionValues,
          },
          {
            id: '83',
            value: (customInterests || '').trim(),
          },
        ],
      },
    };

    const response = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      const msg =
        errData?.message ||
        errData?.[0]?.message ||
        'Failed to update interests in Neon One.';
      return { success: false, error: msg };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Error updating interests in Neon One.',
    };
  }
}

function normalizeCertNameForNeon(raw: string, level?: 'Beginner' | 'Advanced'): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  if (lower.includes('(beginner)') || lower.includes('(advanced)') || lower.includes('(master)') || lower.includes('(level 2)')) {
    return clean;
  }
  if (level === 'Advanced') return `${clean} (Advanced)`;
  if (level === 'Beginner') return `${clean} (Beginner)`;
  return clean;
}

async function resolveCertificationOptionValuesInNeon(
  certNames: string[]
): Promise<{ optionValues: Array<{ id: string; name: string }>; canonicalNames: string[] }> {
  const cleanRequested = Array.from(
    new Set(certNames.map((c) => String(c || '').trim()).filter(Boolean))
  );
  if (cleanRequested.length === 0) {
    return { optionValues: [], canonicalNames: [] };
  }

  const fetchField116 = async () => {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/customFields/116`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Failed to fetch Neon Certifications field #116 (HTTP ${res.status}).`);
    }
    return res.json();
  };

  let fieldDef = await fetchField116();
  let existingOptions: Array<{ id?: string | number; name?: string; [key: string]: any }> =
    Array.isArray(fieldDef?.optionValues) ? fieldDef.optionValues : [];

  const matchOption = (
    name: string,
    opts: Array<{ id?: string | number; name?: string }>
  ): { id: string; name: string } | null => {
    const lower = name.toLowerCase();
    const exact = opts.find((o) => String(o.name || '').trim().toLowerCase() === lower);
    if (exact && exact.id !== undefined) {
      return { id: String(exact.id), name: String(exact.name || '').trim() };
    }
    if (!lower.includes('(beginner)') && !lower.includes('(advanced)')) {
      const beginnerCandidate = `${lower} (beginner)`;
      const beginnerMatch = opts.find(
        (o) => String(o.name || '').trim().toLowerCase() === beginnerCandidate
      );
      if (beginnerMatch && beginnerMatch.id !== undefined) {
        return { id: String(beginnerMatch.id), name: String(beginnerMatch.name || '').trim() };
      }
    }
    return null;
  };

  // Identify any requested certifications that don't yet exist as checkbox options on Neon Field 116
  const missingCanonicalNames: string[] = [];
  for (const raw of cleanRequested) {
    if (!matchOption(raw, existingOptions)) {
      const canonical = normalizeCertNameForNeon(raw, 'Beginner');
      if (
        canonical &&
        !missingCanonicalNames.some((m) => m.toLowerCase() === canonical.toLowerCase())
      ) {
        missingCanonicalNames.push(canonical);
      }
    }
  }

  // Safely append missing options to Neon Field 116 while preserving every existing option ID
  if (missingCanonicalNames.length > 0) {
    const updatedPayload = {
      ...fieldDef,
      optionValues: [
        ...existingOptions,
        ...missingCanonicalNames.map((name) => ({
          name,
          visibleOnPublicForms: true,
          visibleOnConstituentForms: true,
        })),
      ],
    };
    const putRes = await fetch(`${NEON_PROXY_URL}/api/v2/customFields/116`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedPayload),
    });
    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => null);
      const errMsg =
        errData?.message ||
        errData?.[0]?.message ||
        `Failed to add new certification option(s) (${missingCanonicalNames.join(', ')}) to Neon Field 116.`;
      throw new Error(errMsg);
    }
    // Re-fetch Field 116 to obtain the newly assigned Neon Option IDs
    fieldDef = await fetchField116();
    existingOptions = Array.isArray(fieldDef?.optionValues) ? fieldDef.optionValues : [];
  }

  const resolvedById = new Map<string, { id: string; name: string }>();
  for (const raw of cleanRequested) {
    const matched = matchOption(raw, existingOptions);
    if (matched) {
      resolvedById.set(matched.id, matched);
    }
  }

  const optionValues = Array.from(resolvedById.values());
  return {
    optionValues,
    canonicalNames: optionValues.map((o) => o.name),
  };
}

function updateLocalCertCaches(accountIds: string[], certifications: string[]) {
  if (typeof window === 'undefined') return;
  const cleanIds = Array.from(new Set(accountIds.map((id) => String(id || '').trim()).filter(Boolean)));
  try {
    for (const id of cleanIds) {
      const storedMember = localStorage.getItem(`sm_member_${id}`);
      if (storedMember) {
        const parsed = JSON.parse(storedMember);
        parsed.certifications = certifications;
        localStorage.setItem(`sm_member_${id}`, JSON.stringify(parsed));
      }
    }
    const activeSession = localStorage.getItem('sm_active_member');
    if (activeSession) {
      const parsedActive = JSON.parse(activeSession);
      const activeId = String(parsedActive.accountId || '').trim();
      const activeTap = String(parsedActive.tapCard || '').trim();
      if (cleanIds.some((id) => id === activeId || id === activeTap)) {
        parsedActive.certifications = certifications;
        localStorage.setItem('sm_active_member', JSON.stringify(parsedActive));
      }
    }
    window.dispatchEvent(
      new CustomEvent('sm_member_updated', {
        detail: { accountId: cleanIds[0] || '', accountIds: cleanIds, certifications },
      })
    );
  } catch (_) {}
}

/**
 * Updates the member's Certifications (Field 116, Checkbox) in Neon One and local cache.
 * Resolves exact Neon Option IDs (and safely adds missing options to Field 116 if needed).
 */
export async function updateMemberCertificationsInNeon(
  accountId: string,
  certifications: string[]
): Promise<NeonUpdateResult & { certifications?: string[] }> {
  if (!accountId) {
    return { success: false, error: 'No account ID provided for update.' };
  }

  // Handle sandbox account
  if (isSandboxAccount(accountId)) {
    updateLocalCertCaches([accountId], certifications);
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('sm_sandbox_member');
        if (stored) {
          const parsed = JSON.parse(stored);
          parsed.certifications = certifications;
          localStorage.setItem('sm_sandbox_member', JSON.stringify(parsed));
        }
      } catch (_) {}
    }
    return { success: true, certifications };
  }

  try {
    const resolvedAccountId = (await resolveNeonAccountId(accountId)) || accountId;
    const { optionValues, canonicalNames } = await resolveCertificationOptionValuesInNeon(certifications);

    const payload = {
      individualAccount: {
        accountCustomFields: [
          {
            id: '116',
            optionValues,
          },
        ],
      },
    };

    const response = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${resolvedAccountId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      const msg =
        errData?.message ||
        errData?.[0]?.message ||
        `Failed to update certifications in Neon One (HTTP ${response.status}).`;
      return { success: false, error: msg };
    }

    updateLocalCertCaches([accountId, resolvedAccountId], canonicalNames);
    return { success: true, certifications: canonicalNames };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Error updating certifications in Neon One.',
    };
  }
}

/**
 * Fetches a member's LIVE existing certifications from Neon One Field 116, merges the newly
 * granted certification without overwriting prior certifications, and PATCHes Field 116 with
 * valid Neon Checkbox option IDs.
 */
export async function grantMemberCertificationInNeon(
  accountId: string,
  certificationString: string,
  level?: 'Beginner' | 'Advanced'
): Promise<NeonUpdateResult & { certifications?: string[] }> {
  if (!accountId || !certificationString?.trim()) {
    return { success: false, error: 'Account ID and certification name are required.' };
  }

  const normalizedNewCert = normalizeCertNameForNeon(certificationString, level);

  if (isSandboxAccount(accountId)) {
    let existingCerts: string[] = [];
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('sm_sandbox_member') || localStorage.getItem(`sm_member_${accountId}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed.certifications)) existingCerts = parsed.certifications;
        }
      } catch (_) {}
    }
    const merged = existingCerts.some((c) => c.toLowerCase() === normalizedNewCert.toLowerCase())
      ? existingCerts
      : [...existingCerts, normalizedNewCert];
    return updateMemberCertificationsInNeon(accountId, merged);
  }

  try {
    const resolvedAccountId = (await resolveNeonAccountId(accountId)) || accountId;

    // Fetch live Neon account so we preserve all existing certifications on Field 116
    let liveExistingCerts: string[] = [];
    const accRes = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${resolvedAccountId}`, {
      cache: 'no-store',
    });
    if (accRes.ok) {
      const accData = await accRes.json().catch(() => null);
      const ind = accData?.individualAccount || accData?.companyAccount;
      const customFields = Array.isArray(ind?.accountCustomFields) ? ind.accountCustomFields : [];
      const certField = customFields.find(
        (cf: any) =>
          String(cf.id) === '116' || String(cf.name || '').trim().toLowerCase() === 'certifications'
      );
      if (certField) {
        if (Array.isArray(certField.optionValues)) {
          liveExistingCerts = certField.optionValues
            .map((opt: any) => String(opt?.name || opt || '').trim())
            .filter(Boolean);
        } else if (certField.value) {
          liveExistingCerts = [String(certField.value).trim()].filter(Boolean);
        }
      }
    }

    const merged = liveExistingCerts.some(
      (c) => c.toLowerCase() === normalizedNewCert.toLowerCase()
    )
      ? liveExistingCerts
      : [...liveExistingCerts, normalizedNewCert];

    return await updateMemberCertificationsInNeon(resolvedAccountId, merged);
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Error granting certification in Neon One.',
    };
  }
}

/**
 * Updates primary contact details (first name, last name, preferred name, pronouns/gender, email, phone) in Neon One.
 */
export async function updateMemberContactInNeon(
  accountId: string,
  fields: {
    firstName?: string;
    lastName?: string;
    preferredName?: string;
    genderCode?: string;
    email?: string;
    phone?: string;
  }
): Promise<NeonUpdateResult> {
  if (!accountId) {
    return { success: false, error: 'Account ID is required.' };
  }

  try {
    const contactPayload: any = {};
    if (fields.firstName !== undefined) contactPayload.firstName = fields.firstName;
    if (fields.lastName !== undefined) contactPayload.lastName = fields.lastName;
    if (fields.preferredName !== undefined) contactPayload.preferredName = fields.preferredName;
    if (fields.genderCode !== undefined) {
      contactPayload.gender = fields.genderCode ? { code: fields.genderCode } : null;
    }
    if (fields.email !== undefined) contactPayload.email1 = fields.email;

    const accountPayload: any = {
      primaryContact: contactPayload,
    };
    if (fields.phone !== undefined) {
      accountPayload.smsNumber = fields.phone.replace(/[^0-9]/g, '');
    }

    const response = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ individualAccount: accountPayload }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      const msg =
        errData?.message ||
        errData?.[0]?.message ||
        'Failed to update member contact in Neon One.';
      return { success: false, error: msg };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Error updating member contact in Neon One.',
    };
  }
}

/**
 * Fetches the active community announcement from the backend proxy.
 */
export async function fetchCommunityAnnouncement(): Promise<CommunityAnnouncement | null> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/announcement`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.announcement || null;
  } catch {
    return null;
  }
}

/**
 * Updates the community announcement via the backend proxy.
 */
export async function updateCommunityAnnouncement(announcement: {
  title: string;
  message: string;
  author?: string;
  active?: boolean;
}): Promise<{ success: boolean; announcement?: CommunityAnnouncement; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/announcement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(announcement),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Failed to update announcement.' };
    }
    return { success: true, announcement: data.announcement };
  } catch (err: any) {
    return { success: false, error: err.message || 'Error updating announcement.' };
  }
}

export interface GlobalAppSettings {
  updatedAt?: string;
  brandLogo?: string | null;
  moduleVisibility?: {
    costumeContest?: CostumeContestVisibility;
    gameRoom?: 'all' | 'staff' | 'none';
    store?: 'all' | 'staff' | 'none';
    impact?: 'all' | 'staff' | 'none';
    [key: string]: any;
  };
  portalDoorSettings?: PortalDoorSettings;
  xpRules?: any[] | null;
  levelTiers?: any[] | null;
  toolMappings?: any[] | null;
  storeSettings?: {
    donationFormUrl?: string;
    balanceFieldId?: string;
    xpFieldId?: string;
  };
  impactSettings?: ImpactCampaignSettings;
  giveGetSettings?: {
    hourlyRate?: number;
    categories?: GiveGetServiceCategory[];
    defaultCategoryId?: string;
  };
  kioskDisplaySettings?: KioskDisplaySettings;
  [key: string]: any;
}

export const DEFAULT_KIOSK_DISPLAY_SETTINGS: KioskDisplaySettings = {
  enabled: true,
  googlePhotosAlbumUrl: '',
  albumTitle: 'Social Medium Makerspace Highlights',
  slideshowIntervalSeconds: 8,
  transitionEffect: 'ken-burns',
  displayMode: 'slideshow',
  showMakerspaceLogo: true,
  showTimeAndDate: true,
  showCompanionAppQr: true,
  photoUrls: [],
  updatedAt: new Date().toISOString(),
};

const KIOSK_DISPLAY_STORAGE_KEY = 'sm_kiosk_display_settings';

/**
 * Fetches the current live Kiosk Display settings from cloud settings or local cache.
 */
export async function fetchKioskDisplaySettings(): Promise<KioskDisplaySettings> {
  // 1. Check local cache first for instant response
  let cached: KioskDisplaySettings | null = null;
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(KIOSK_DISPLAY_STORAGE_KEY);
      if (stored) cached = JSON.parse(stored);
    } catch (_) {}
  }

  // 2. Fetch from cloud global app settings
  try {
    const globalSettings = await fetchGlobalAppSettings();
    if (globalSettings?.kioskDisplaySettings) {
      const merged: KioskDisplaySettings = {
        ...DEFAULT_KIOSK_DISPLAY_SETTINGS,
        ...globalSettings.kioskDisplaySettings,
      };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(KIOSK_DISPLAY_STORAGE_KEY, JSON.stringify(merged));
          window.dispatchEvent(new CustomEvent('sm_kiosk_display_updated', { detail: merged }));
        } catch (_) {}
      }
      return merged;
    }
  } catch (err) {
    console.warn('[Kiosk Display] Notice: Cloud fetch failed, using local settings:', err);
  }

  return cached || DEFAULT_KIOSK_DISPLAY_SETTINGS;
}

/**
 * Updates Kiosk Display settings across the makerspace and synchronizes with cloud.
 */
export async function updateKioskDisplaySettings(
  partial: Partial<KioskDisplaySettings>
): Promise<{ success: boolean; settings?: KioskDisplaySettings; error?: string }> {
  const current = await fetchKioskDisplaySettings();
  const merged: KioskDisplaySettings = {
    ...current,
    ...partial,
    updatedAt: new Date().toISOString(),
  };

  // 1. Immediately update localStorage and notify listeners
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(KIOSK_DISPLAY_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('sm_kiosk_display_updated', { detail: merged }));
    } catch (_) {}
  }

  // 2. Persist to Neon One proxy global app settings
  const res = await updateGlobalAppSettings({ kioskDisplaySettings: merged });
  if (!res.success) {
    return {
      success: false,
      settings: merged,
      error: res.error || 'Saved locally, but failed to sync to cloud.',
    };
  }

  return { success: true, settings: merged };
}

export const DEFAULT_IMPACT_SETTINGS: ImpactCampaignSettings = {
  enabled: true,
  campaignId: '2',
  campaignName: 'Giving Tuesday 2026',
  goalAmount: 5000,
  raisedAmount: 0,
  pledgedAmount: 0,
  donorCount: 0,
  pledgeCount: 0,
  donationFormUrl: 'https://socialmedium.app.neoncrm.com/donation.jsp?campaign=2&',
  headline: 'Help Us Grow Social Medium Makerspace!',
  description:
    'Every dollar supports our accessible community equipment, tools, and hands-on workshops. Thank you for making a difference!',
  thermometerColor: '#f16622',
  useLiveNeonStats: true,
  buddyBucksRewardRatio: 1,
  updatedAt: new Date().toISOString(),
};

const IMPACT_SETTINGS_STORAGE_KEY = 'sm_impact_settings';

/**
 * Fetches all available Neon One fundraising campaigns from the backend proxy.
 */
export async function fetchNeonCampaigns(): Promise<NeonCampaignSummary[]> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/campaigns`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data)) {
      return data;
    }
    return [];
  } catch (err) {
    console.warn('[Impact] Failed to fetch Neon campaigns:', err);
    return [];
  }
}

/**
 * Fetches complete details & live statistics for a specific Neon One campaign.
 */
export async function fetchNeonCampaignDetail(campaignId: string): Promise<NeonCampaignDetail | null> {
  const cleanId = String(campaignId || '').trim();
  if (!cleanId) return null;
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/campaigns/${cleanId}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn(`[Impact] Failed to fetch details for campaign ${cleanId}:`, err);
    return null;
  }
}

/**
 * Retrieves the active Impact fundraising campaign settings with local and global fallback.
 */
export async function fetchImpactCampaignSettings(): Promise<ImpactCampaignSettings> {
  // 1. Try global backend settings first
  try {
    const globalSettings = await fetchGlobalAppSettings();
    if (globalSettings?.impactSettings) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(IMPACT_SETTINGS_STORAGE_KEY, JSON.stringify(globalSettings.impactSettings));
      }
      return globalSettings.impactSettings;
    }
  } catch (_) {}

  // 2. Check local storage
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(IMPACT_SETTINGS_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (_) {}
  }

  return DEFAULT_IMPACT_SETTINGS;
}

/**
 * Saves and synchronizes Impact fundraising campaign settings locally and globally across all platforms.
 */
export async function saveImpactCampaignSettings(
  settings: Partial<ImpactCampaignSettings>
): Promise<{ success: boolean; settings?: ImpactCampaignSettings; error?: string }> {
  const current = await fetchImpactCampaignSettings();
  const merged: ImpactCampaignSettings = {
    ...current,
    ...settings,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(IMPACT_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('sm_impact_settings_updated', { detail: merged }));
    } catch (_) {}
  }

  const res = await updateGlobalAppSettings({ impactSettings: merged });
  return {
    success: res.success,
    settings: res.settings?.impactSettings || merged,
    error: res.error,
  };
}

/**
 * Synchronizes a member's direct Giving Tuesday donations from Neon One CRM
 * and credits 1 Buddy Buck per dollar donated (idempotently).
 */
export async function syncGivingTuesdayDonationsForMember(
  accountId?: string | null
): Promise<GivingTuesdayCreditResult> {
  if (!accountId) {
    return { newCreditedBucks: 0, totalDonated: 0, newDonationIds: [], alreadyCreditedDonationIds: [] };
  }

  // In sandbox demo mode, skip querying real CRM
  if (isSandboxAccount(accountId)) {
    return { newCreditedBucks: 0, totalDonated: 0, newDonationIds: [], alreadyCreditedDonationIds: [] };
  }

  const storageKey = `sm_giving_tuesday_credited_${accountId}`;
  let alreadyCredited: string[] = [];
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) alreadyCredited = JSON.parse(stored);
    } catch (_) {}
  }

  // Active Impact Campaign settings
  const impactSettings = await fetchImpactCampaignSettings();
  const targetCampaignId = String(impactSettings.campaignId || '2').trim();
  const rewardRatio =
    typeof impactSettings.buddyBucksRewardRatio === 'number' && impactSettings.buddyBucksRewardRatio >= 0
      ? impactSettings.buddyBucksRewardRatio
      : 1; // Default 1:1 Buddy Buck per dollar

  let donations: any[] = [];
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}/donations?pageSize=100`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      donations = data?.donations || [];
    }
  } catch (err) {
    console.warn('[Giving Tuesday] Failed to query donations for account:', err);
    return { newCreditedBucks: 0, totalDonated: 0, newDonationIds: [], alreadyCreditedDonationIds: alreadyCredited };
  }

  let newCreditedBucks = 0;
  let totalDonated = 0;
  const newDonationIds: string[] = [];

  for (const d of donations) {
    if (d.status && d.status.toLowerCase() !== 'succeeded') continue;
    const donationId = String(d.id || '');
    if (!donationId) continue;

    const campId = String(d.campaign?.id || '');
    const campName = (d.campaign?.name || '').trim().toLowerCase();

    // Check if donation is designated for Giving Tuesday
    const isGivingTuesday =
      campId === targetCampaignId ||
      campName.includes('giving tuesday') ||
      campName.includes('giving-tuesday') ||
      campName === 'giving tuesday 2026';

    if (!isGivingTuesday) continue;

    const amt = Number(d.amount) || 0;
    if (amt <= 0) continue;

    totalDonated += amt;

    if (!alreadyCredited.includes(donationId)) {
      const bucksToAward = Math.floor(amt * rewardRatio);
      if (bucksToAward > 0) {
        newCreditedBucks += bucksToAward;
        newDonationIds.push(donationId);
      }
    }
  }

  if (newCreditedBucks > 0) {
    const { awardBuddyBucks } = await import('./buddy');
    await awardBuddyBucks(
      accountId,
      newCreditedBucks,
      `Giving Tuesday Donation (+${newCreditedBucks} BB)`
    );

    const updatedCredited = [...alreadyCredited, ...newDonationIds];
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, JSON.stringify(updatedCredited));
        window.dispatchEvent(
          new CustomEvent('sm_giving_tuesday_bucks_awarded', {
            detail: {
              accountId,
              bucksAwarded: newCreditedBucks,
              newDonationIds,
              totalDonated,
            },
          })
        );
      } catch (_) {}
    }

    return {
      newCreditedBucks,
      totalDonated,
      newDonationIds,
      alreadyCreditedDonationIds: updatedCredited,
    };
  }

  return {
    newCreditedBucks: 0,
    totalDonated,
    newDonationIds: [],
    alreadyCreditedDonationIds: alreadyCredited,
  };
}

/**
 * Simulates a Giving Tuesday donation (for testing, sandbox demo, and developer mode)
 * and immediately awards the 1:1 Buddy Bucks with celebration events.
 */
export async function simulateGivingTuesdayDonation(
  accountId: string,
  amount: number
): Promise<{ success: boolean; bucksAwarded: number; newBalance: number }> {
  const safeAmt = Math.max(1, Math.round(amount));
  const donationId = `sim_gt_${Date.now()}`;
  const storageKey = `sm_giving_tuesday_credited_${accountId}`;

  let alreadyCredited: string[] = [];
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) alreadyCredited = JSON.parse(stored);
    } catch (_) {}
  }

  const { awardBuddyBucks } = await import('./buddy');
  const newBalance = await awardBuddyBucks(
    accountId,
    safeAmt,
    `Giving Tuesday Donation ($${safeAmt})`
  );

  const updatedCredited = [...alreadyCredited, donationId];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedCredited));
      window.dispatchEvent(
        new CustomEvent('sm_giving_tuesday_bucks_awarded', {
          detail: {
            accountId,
            bucksAwarded: safeAmt,
            newDonationIds: [donationId],
            totalDonated: safeAmt,
            isSimulation: true,
          },
        })
      );
    } catch (_) {}
  }

  return { success: true, bucksAwarded: safeAmt, newBalance };
}

/**
 * Fetches global app and developer settings synchronized across all users and devices.
 */
export async function fetchGlobalAppSettings(): Promise<GlobalAppSettings | null> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/app-settings?_t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.settings || null;
  } catch (e) {
    console.warn('[App Settings] Failed to fetch global settings:', e);
    return null;
  }
}

/**
 * Updates global app and developer settings to affect all users across the makerspace.
 */
export async function updateGlobalAppSettings(
  partial: Partial<GlobalAppSettings>
): Promise<{ success: boolean; settings?: GlobalAppSettings; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/app-settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Failed to update global settings.' };
    }
    return { success: true, settings: data.settings };
  } catch (err: any) {
    return { success: false, error: err.message || 'Error updating global settings.' };
  }
}

/**
 * Fetches the current live developer settings from the physical Portal Door.
 */
export async function fetchPortalDoorSettings(): Promise<PortalDoorSettings | null> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/portal-door/settings?_t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.settings || null;
  } catch (e) {
    console.warn('[Portal Door Settings] Failed to fetch settings:', e);
    return null;
  }
}

/**
 * Remotely updates developer settings on the physical Portal Door.
 */
export async function updatePortalDoorSettings(
  partial: Partial<PortalDoorSettings>
): Promise<{ success: boolean; settings?: PortalDoorSettings; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/portal-door/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...partial, updatedBy: 'phone' }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Failed to update Portal Door settings.' };
    }
    return { success: true, settings: data.settings };
  } catch (err: any) {
    return { success: false, error: err.message || 'Error updating Portal Door settings.' };
  }
}

/**
 * Fetches available Neon One activity types (e.g. Invitation, Ask, Stewardship, Discovery, Other).
 */
export async function fetchActivityTypes(): Promise<NeonPropertyItem[]> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/properties/activityTypes`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [
      { id: '1', name: 'Invitation' },
      { id: '2', name: 'Ask / Solicitation' },
      { id: '3', name: 'Thank You / Stewardship' },
      { id: '4', name: 'Discovery' },
      { id: '5', name: 'Other' },
    ];
  }
}

/**
 * Fetches available Neon One activity statuses (e.g. Not Started, In Progress, Completed, Deferred).
 */
export async function fetchActivityStatuses(): Promise<NeonPropertyItem[]> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/properties/activityStatuses`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [
      { id: '2', name: 'Not Started' },
      { id: '3', name: 'In Progress' },
      { id: '4', name: 'Completed' },
      { id: '5', name: 'Waiting For Others' },
      { id: '6', name: 'Deferred' },
      { id: '7', name: 'Other' },
    ];
  }
}

/**
 * Searches Neon CRM constituent accounts by name or account ID.
 */
export async function searchNeonAccounts(
  query: string
): Promise<Array<{ accountId: string; name: string; email?: string }>> {
  const clean = (query || '').trim();
  if (!clean) return [];

  const runSearch = async (searchFields: Array<{ field: string; operator: string; value: string }>) => {
    const res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        searchFields,
        outputFields: ['Account ID', 'First Name', 'Last Name', 'Email 1'],
        pagination: { currentPage: 0, pageSize: 10 },
      }),
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data.searchResults) ? data.searchResults : [];
  };

  try {
    let rawResults: any[] = [];
    if (/^\d+$/.test(clean)) {
      rawResults = await runSearch([{ field: 'Account ID', operator: 'EQUAL', value: clean }]);
    } else if (clean.includes('@')) {
      rawResults = await runSearch([{ field: 'Email 1', operator: 'CONTAIN', value: clean }]);
    } else if (clean.includes(' ')) {
      const parts = clean.split(/\s+/).filter(Boolean);
      const first = parts[0];
      const last = parts.slice(1).join(' ');
      rawResults = await runSearch([
        { field: 'First Name', operator: 'CONTAIN', value: first },
        { field: 'Last Name', operator: 'CONTAIN', value: last },
      ]);
      if (rawResults.length === 0) {
        rawResults = await runSearch([{ field: 'First Name', operator: 'CONTAIN', value: clean }]);
      }
    } else {
      const [byFirst, byLast] = await Promise.all([
        runSearch([{ field: 'First Name', operator: 'CONTAIN', value: clean }]),
        runSearch([{ field: 'Last Name', operator: 'CONTAIN', value: clean }]),
      ]);
      rawResults = [...byFirst, ...byLast];
    }

    const seen = new Set<string>();
    const mapped: Array<{ accountId: string; name: string; email?: string }> = [];
    for (const item of rawResults) {
      const accountId = String(item['Account ID'] || item.accountId || '').trim();
      if (!accountId || seen.has(accountId)) continue;
      seen.add(accountId);
      const first = item['First Name'] || '';
      const last = item['Last Name'] || '';
      const email = item['Email 1'] || item.email || '';
      const name = `${first} ${last}`.trim() || `Account #${accountId}`;
      mapped.push({ accountId, name, email });
    }
    return mapped.slice(0, 12);
  } catch {
    return [];
  }
}

/**
 * Converts 24-hour time (e.g. "14:30") to Neon One CRM required 12-hour AM/PM format (e.g. "2:30 PM").
 */
export function formatTimeToNeon12Hour(timeStr?: string): string | null {
  if (!timeStr || !timeStr.trim()) return null;
  const clean = timeStr.trim();
  if (/(am|pm)/i.test(clean)) return clean;

  const [hStr, mStr] = clean.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return null;

  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;

  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

/**
 * Creates a new Activity record in Neon CRM.
 * Supports multiple client accounts and multiple assigned staff members.
 */
export async function createNeonActivity(
  input: CreateActivityInput
): Promise<{ success: boolean; activityId?: string; error?: string }> {
  if (!input.subject || !input.subject.trim()) {
    return { success: false, error: 'Activity subject is required.' };
  }

  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const formattedStartTime = formatTimeToNeon12Hour(input.startTime);
    const formattedEndTime = formatTimeToNeon12Hour(input.endTime);

    const payload: any = {
      subject: input.subject.trim(),
      status: { id: input.statusId || '4' }, // Default to "Completed"
      priority: input.priority || 'Normal',
      activityDates: {
        startDate: input.startDate || todayStr,
        startTime: formattedStartTime,
        endDate: input.endDate || null,
        endTime: formattedEndTime,
        timeZone: {
          id: '82', // (GMT-07:00) Pacific Time - Los Angeles
        },
      },
    };

    if (input.typeId) {
      payload.activityType = { id: input.typeId };
    }

    // Support multiple staff users
    const staffIds: string[] = [];
    if (Array.isArray(input.systemUserIds)) {
      staffIds.push(...input.systemUserIds.filter(Boolean));
    }
    if (input.systemUserId && !staffIds.includes(input.systemUserId)) {
      staffIds.push(input.systemUserId);
    }
    if (staffIds.length > 0) {
      payload.systemUserId = staffIds;
    }

    // Support multiple constituent accounts
    const accountIds: string[] = [];
    if (Array.isArray(input.accountIds)) {
      accountIds.push(...input.accountIds.filter(Boolean));
    }
    if (input.accountId && !accountIds.includes(input.accountId)) {
      accountIds.push(input.accountId);
    }
    if (accountIds.length > 0) {
      payload.clientAccount = accountIds.map((id) => ({ accountId: String(id) }));
    }

    if (input.note && input.note.trim()) {
      payload.note = input.note.trim();
    }

    const response = await fetch(`${NEON_PROXY_URL}/api/v2/activities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      let errMsg = 'Failed to create activity in Neon One.';
      if (Array.isArray(data) && data[0]?.message) {
        errMsg = data.map((d: any) => d.message).join(' ');
      } else if (data?.message) {
        errMsg = data.message;
      }
      return { success: false, error: errMsg };
    }

    return { success: true, activityId: String(data.id || '') };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error creating Neon CRM activity.' };
  }
}

export const GOOGLE_SHEET_PHOTOBOOTH_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1vwXuw-TBYxUXKXUSipa2drArRNXZuKNwbXFhxcVbIc0/gviz/tq?tqx=out:csv&sheet=Photobooth_Photos';

export const APPS_SCRIPT_PHOTOBOOTH_URL =
  'https://script.google.com/macros/s/AKfycbw8sI54Tsza9NwwLd-Id3DgGBg69L4N0VxwSp9d3_dryLdSB5CvmPGtPpzt2uymKRjwcQ/exec';

/**
 * Parses CSV text into rows and columns handling quotes and escapes.
 */
function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField.trim());
      if (currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Fetches member photos directly from the permanent Google Sheet "Photobooth_Photos" tab.
 * This guarantees 24/7 availability even when the kiosk is off and Render is asleep.
 */
export async function fetchPhotoboothPhotosFromSheet(cardId?: string): Promise<PortalPhotoRecord[]> {
  try {
    const res = await fetch(`${GOOGLE_SHEET_PHOTOBOOTH_CSV_URL}&t=${Date.now()}`);
    if (!res.ok) return [];
    const text = await res.text();
    const rows = parseCsv(text);
    if (!rows || rows.length < 2) return [];

    // Header index detection
    const header = rows[0];
    let timeIdx = 0;
    let cardIdx = 1;
    let titleIdx = 2;
    let urlIdx = 4;
    let fileIdx = 5;

    let isPhotoboothSheet = false;
    for (let i = 0; i < header.length; i++) {
      const norm = String(header[i] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (norm.includes('time') || norm.includes('date')) timeIdx = i;
      else if (norm.includes('card') || norm === 'id') cardIdx = i;
      else if (norm.includes('title') || norm.includes('name')) titleIdx = i;
      else if (norm.includes('url') || norm.includes('image') || norm.includes('link')) {
        urlIdx = i;
        isPhotoboothSheet = true;
      } else if (norm.includes('file')) {
        fileIdx = i;
        isPhotoboothSheet = true;
      }
    }

    // If Google Sheet returned default first tab rather than Photobooth_Photos, skip
    if (!isPhotoboothSheet && !header.some(h => String(h).toLowerCase().includes('card'))) {
      return [];
    }

    const candidateIds = new Set<string>();
    if (cardId) {
      const clean = String(cardId).trim().toLowerCase();
      const allCands = getCandidateTapCardIds(clean);
      allCands.forEach(c => candidateIds.add(String(c).trim().toLowerCase()));
    }

    const photos: PortalPhotoRecord[] = [];

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      let rawUrl = String(row[urlIdx] || '').trim();
      let fileId = String(row[fileIdx] || '').trim();

      const driveMatch = rawUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/);
      if (driveMatch && driveMatch[1]) {
        if (!fileId) fileId = driveMatch[1];
        rawUrl = `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
      } else if (!rawUrl.startsWith('http') && fileId) {
        rawUrl = `https://lh3.googleusercontent.com/d/${fileId}`;
      }

      if (!rawUrl || !rawUrl.startsWith('http')) continue;

      const rawCardField = String(row[cardIdx] || '').trim();
      // Split multiple card IDs by comma, semicolon, pipe, slash, or space
      const cardTokens = rawCardField.split(/[,;|\/\s]+/).map(t => t.trim()).filter(Boolean);

      if (candidateIds.size > 0) {
        let match = false;
        for (const token of cardTokens) {
          const tClean = token.toLowerCase();
          const tNorm = normalizeNfcTapCard(tClean).toLowerCase();
          let tHex = '';
          let tDec = '';
          if (/^\d+$/.test(tClean)) {
            try {
              tHex = Number(tClean).toString(16).toLowerCase();
            } catch (_) {}
            tDec = tClean;
          } else if (/^[0-9a-fA-F]+$/.test(tClean)) {
            tHex = tClean;
            try {
              const parsed = parseInt(tClean, 16);
              if (!isNaN(parsed)) tDec = parsed.toString();
            } catch (_) {}
          }
          if (
            candidateIds.has(tClean) ||
            candidateIds.has(tNorm) ||
            (tHex && candidateIds.has(tHex)) ||
            (tDec && candidateIds.has(tDec))
          ) {
            match = true;
            break;
          }
        }
        if (!match) continue;
      }

      const rawTime = row[timeIdx];
      const timeMs = rawTime ? new Date(rawTime).getTime() : Date.now();

      photos.push({
        id: fileId || `sheet_${r}_${Date.now()}`,
        cardId: rawCardField,
        url: rawUrl,
        fileId: fileId,
        downloadUrl: fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : rawUrl,
        timestamp: !isNaN(timeMs) ? new Date(timeMs).toISOString() : new Date().toISOString(),
      });
    }

    return photos;
  } catch {
    return [];
  }
}

/**
 * Fetches recent photobooth photos taken at the Portal Door kiosk, optionally filtered by card ID.
 * Multi-source query: combines Google Sheets database with Render proxy and local cache.
 */
export async function fetchPortalPhotos(cardId?: string): Promise<PortalPhotoRecord[]> {
  try {
    const photoMap = new Map<string, PortalPhotoRecord>();

    // 1. Fetch from Google Sheet permanent database (primary ground truth)
    const sheetPhotos = await fetchPhotoboothPhotosFromSheet(cardId);
    sheetPhotos.forEach((p) => {
      if (p && p.url) photoMap.set(p.url, p);
    });

    // Provide sample photo for sandbox demo account
    if (cardId && isSandboxAccount(cardId)) {
      const demoPhoto: PortalPhotoRecord = {
        id: 'sandbox_demo_photo_1',
        cardId: 'DEMO-2026',
        url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
        downloadUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
        timestamp: '2026-11-15T19:30:00Z',
      };
      if (!photoMap.has(demoPhoto.url)) {
        photoMap.set(demoPhoto.url, demoPhoto);
      }
    }

    // 2. Fetch from Render proxy / in-memory cache
    try {
      const url = cardId
        ? `${NEON_PROXY_URL}/api/portal-photos?cardId=${encodeURIComponent(cardId)}`
        : `${NEON_PROXY_URL}/api/portal-photos`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.photos)) {
          data.photos.forEach((p: PortalPhotoRecord) => {
            if (p && p.url && !photoMap.has(p.url)) {
              photoMap.set(p.url, p);
            }
          });
        }
      }
    } catch (_) {}

    const all = Array.from(photoMap.values());
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const recent = all.filter((p) => {
      if (!p.timestamp) return true;
      const t = new Date(p.timestamp).getTime();
      return isNaN(t) || (now - t <= THIRTY_DAYS_MS);
    });

    recent.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
    return recent;
  } catch {
    return [];
  }
}

/**
 * Saves a new portal photo record to the backend proxy and persistent datastores.
 */
export async function savePortalPhotoRecord(photo: {
  cardId: string;
  url: string;
  fileId?: string;
  downloadUrl?: string;
  timestamp?: string;
}): Promise<boolean> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/portal-photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(photo),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ============================================================================
// Costume Contest Types & API
// ============================================================================

export interface CostumeContestEntry {
  id: string;
  photoUrl: string;
  fileId?: string;
  cardIds?: string[];
  participantNames?: string[];
  costumeTitle?: string;
  timestamp: string;
  votesCount?: number;
  votePercentage?: number;
}

export type CostumeContestVisibility = 'all' | 'staff' | 'none';

export interface CostumeContestState {
  success: boolean;
  status: 'submissions' | 'voting' | 'ended';
  visibility?: CostumeContestVisibility;
  updatedAt?: string;
  entries: CostumeContestEntry[];
  totalVotes: number;
  userVotedEntryId?: string | null;
  leaderboard?: CostumeContestEntry[] | null;
}

/**
 * Helper to determine if a user with the given dev/staff status can view the contest.
 */
export function canViewContest(
  visibility: CostumeContestVisibility = 'all',
  isDev = false,
  isStaff = false
): boolean {
  if (isDev) return true; // Developers can always view and manage it
  if (visibility === 'all') return true;
  if (visibility === 'staff') return isStaff;
  return false; // 'none'
}

/**
 * Fetches the current Costume Contest state and entries.
 */
export async function fetchCostumeContest(
  isDev = false,
  voterId?: string
): Promise<CostumeContestState | null> {
  try {
    const params = new URLSearchParams();
    if (isDev) params.set('dev', 'true');
    if (voterId) params.set('voterId', voterId);
    params.set('_t', String(Date.now()));

    const qs = params.toString();
    const url = `${NEON_PROXY_URL}/api/costume-contest${qs ? `?${qs}` : ''}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.success) return null;

    if (data.visibility && typeof window !== 'undefined') {
      try {
        const isLocked = localStorage.getItem('sm_contest_visibility_locked') === 'true';
        if (!isLocked) {
          const prev = localStorage.getItem('sm_contest_visibility');
          if (prev !== data.visibility) {
            localStorage.setItem('sm_contest_visibility', data.visibility);
            window.dispatchEvent(new CustomEvent('contest_visibility_changed', { detail: data.visibility }));
          }
        }
      } catch (_) {}
    }

    return data as CostumeContestState;
  } catch (err) {
    console.warn('[Costume Contest] fetch error:', err);
    return null;
  }
}

/**
 * Updates the visibility setting of the Costume Contest ('all' | 'staff' | 'none').
 */
export async function setCostumeContestVisibility(
  visibility: CostumeContestVisibility
): Promise<boolean> {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sm_contest_visibility', visibility);
      localStorage.setItem('sm_contest_visibility_locked', 'true');
      window.dispatchEvent(new CustomEvent('contest_visibility_changed', { detail: visibility }));
    } catch (_) {}
  }
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/costume-contest/visibility`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visibility }),
    });
    return res.ok;
  } catch (err) {
    console.warn('[Costume Contest] set visibility error:', err);
    return false;
  }
}

/**
 * Changes the active status of the Costume Contest ('submissions' | 'voting' | 'ended').
 */
export async function setCostumeContestStatus(
  status: 'submissions' | 'voting' | 'ended'
): Promise<boolean> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/costume-contest/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Casts a vote for an entry in the Costume Contest (1 vote per voterId).
 */
export async function castCostumeContestVote(
  voterId: string,
  entryId: string
): Promise<{ success: boolean; totalVotes?: number; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/costume-contest/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voterId, entryId }),
    });
    const data = await res.json();
    return {
      success: res.ok && Boolean(data.success),
      totalVotes: data.totalVotes,
      error: data.error,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error voting.' };
  }
}

/**
 * Deletes an entry from the Costume Contest (developer only).
 */
export async function deleteCostumeContestEntry(entryId: string): Promise<boolean> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/costume-contest/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Resets the Costume Contest back to blank state (developer only).
 */
export async function resetCostumeContest(): Promise<boolean> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/costume-contest/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ============================================================================
// Game Room Media API (Google Drive & "Game_Room_Media" Google Sheets Tab)
// ============================================================================
// Game Room Media API (Google Drive "Game Room Media" & Sheets "Game_Room_Media")
// ============================================================================

const GAMEROOM_MEDIA_CACHE_KEY = 'sm_gameroom_custom_media_cache';

function getCachedGameRoomMedia(): GameRoomMediaItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GAMEROOM_MEDIA_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedGameRoomMedia(items: GameRoomMediaItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GAMEROOM_MEDIA_CACHE_KEY, JSON.stringify(items));
  } catch {}
}

/**
 * Fetches Game Room custom media items from the cloud database.
 */
export async function fetchGameRoomMedia(
  cardId?: string,
  refresh: boolean = false,
  isDev: boolean = false
): Promise<GameRoomMediaItem[]> {
  try {
    const params = new URLSearchParams();
    if (cardId) params.set('cardId', cardId);
    if (refresh) params.set('refresh', 'true');
    if (isDev) params.set('dev', 'true');
    params.set('_t', String(Date.now()));

    const qs = params.toString();
    const url = `${NEON_PROXY_URL}/api/gameroom-media${qs ? `?${qs}` : ''}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return getCachedGameRoomMedia();
    const data = await res.json();
    if (data && Array.isArray(data.items)) {
      const cached = getCachedGameRoomMedia();
      const map = new Map<string, GameRoomMediaItem>();
      cached.forEach((i) => {
        const key = i.fileId || i.id || i.url;
        if (key) map.set(key, i);
      });
      data.items.forEach((i: GameRoomMediaItem) => {
        const key = i.fileId || i.id || i.url;
        if (key) map.set(key, i);
      });
      const merged = Array.from(map.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      saveCachedGameRoomMedia(merged);
      return merged;
    }
    return getCachedGameRoomMedia();
  } catch (err) {
    console.warn('[Game Room Media] fetch error:', err);
    return getCachedGameRoomMedia();
  }
}

/**
 * Uploads a custom battlemap, scene, or portrait to Google Drive and links it
 * to the user in the "Game_Room_Media" spreadsheet tab.
 */
export async function uploadGameRoomMedia(input: {
  cardId: string;
  uploaderName?: string;
  title: string;
  type: string;
  targetScreen?: string;
  visibility?: 'private' | 'public';
  fileData: string;
  fileName: string;
  mimeType: string;
}): Promise<{ success: boolean; item?: GameRoomMediaItem; error?: string }> {
  const payload = {
    action: 'upload_gameroom_media',
    cardId: input.cardId,
    uploaderName: input.uploaderName || '',
    title: input.title,
    type: input.type,
    targetScreen: input.targetScreen || 'table',
    visibility: input.visibility || 'public',
    file: input.fileData,
    image: input.fileData,
    data: input.fileData,
    fileName: input.fileName,
    mimeType: input.mimeType,
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/gameroom-media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }

    if (res.ok && data.success && data.item) {
      const cached = getCachedGameRoomMedia();
      const updated = [
        data.item,
        ...cached.filter((i) => i.id !== data.item.id && (!data.item.fileId || i.fileId !== data.item.fileId)),
      ];
      saveCachedGameRoomMedia(updated);
      return { success: true, item: data.item };
    }

    // Direct Google Apps Script Web App fallback if proxy encountered an issue
    console.warn('[Game Room Media] Proxy notice:', data.error || res.status, '- attempting Google Drive upload...');
    const directRes = await fetch('https://script.google.com/macros/s/AKfycbw8sI54Tsza9NwwLd-Id3DgGBg69L4N0VxwSp9d3_dryLdSB5CvmPGtPpzt2uymKRjwcQ/exec', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    const directData = await directRes.json();
    if (directData && (directData.status === 'success' || directData.success)) {
      const item: GameRoomMediaItem = directData.item || {
        id: directData.fileId || `media_${Date.now()}`,
        fileId: directData.fileId || '',
        cardId: input.cardId,
        uploaderName: input.uploaderName || '',
        title: input.title,
        type: (input.type as any) || 'map',
        targetScreen: (input.targetScreen as any) || 'table',
        visibility: input.visibility || 'public',
        url: directData.url || '',
        downloadUrl: directData.downloadUrl || directData.url || '',
        timestamp: new Date().toISOString(),
      };
      const cached = getCachedGameRoomMedia();
      const updated = [
        item,
        ...cached.filter((i) => i.id !== item.id && (!item.fileId || i.fileId !== item.fileId)),
      ];
      saveCachedGameRoomMedia(updated);
      return { success: true, item };
    }

    return { success: false, error: data.error || directData.message || 'Upload failed' };
  } catch (err: any) {
    try {
      const directRes = await fetch('https://script.google.com/macros/s/AKfycbw8sI54Tsza9NwwLd-Id3DgGBg69L4N0VxwSp9d3_dryLdSB5CvmPGtPpzt2uymKRjwcQ/exec', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      const directData = await directRes.json();
      if (directData && (directData.status === 'success' || directData.success)) {
        const item: GameRoomMediaItem = directData.item || {
          id: directData.fileId || `media_${Date.now()}`,
          fileId: directData.fileId || '',
          cardId: input.cardId,
          uploaderName: input.uploaderName || '',
          title: input.title,
          type: (input.type as any) || 'map',
          targetScreen: (input.targetScreen as any) || 'table',
          visibility: input.visibility || 'public',
          url: directData.url || '',
          downloadUrl: directData.downloadUrl || directData.url || '',
          timestamp: new Date().toISOString(),
        };
        const cached = getCachedGameRoomMedia();
        const updated = [
          item,
          ...cached.filter((i) => i.id !== item.id && (!item.fileId || i.fileId !== item.fileId)),
        ];
        saveCachedGameRoomMedia(updated);
        return { success: true, item };
      }
    } catch (_) {}
    return { success: false, error: err.message || 'Network error during upload' };
  }
}

/**
 * Deletes a Game Room media piece from the cloud database and Google Drive.
 */
export async function deleteGameRoomMedia(idOrFileId: string): Promise<boolean> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/gameroom-media/${encodeURIComponent(idOrFileId)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ==============================================================================
// GAME ROOM CUSTOM PRESETS
// ==============================================================================
const GAMEROOM_PRESETS_CACHE_KEY = 'sm_gameroom_custom_presets_cache';

export async function fetchGameRoomPresets(
  cardId?: string,
  isDev: boolean = false
): Promise<GameRoomPreset[]> {
  const cleanCard = cardId ? normalizeNfcTapCard(cardId) || cardId : '';
  const query = new URLSearchParams();
  if (cleanCard) query.set('cardId', cleanCard);
  if (isDev) query.set('dev', 'true');

  let cachedList: GameRoomPreset[] = [];
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(GAMEROOM_PRESETS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) cachedList = parsed;
      }
    } catch (_) {}
  }

  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/gameroom-presets?${query.toString()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.presets)) {
        // Merge server presets with existing cached presets so a server restart never erases user presets
        const presetMap = new Map<string, GameRoomPreset>();
        const cachedById = new Map<string, GameRoomPreset>();
        cachedList.forEach((c) => {
          if (c && c.id) cachedById.set(c.id, c);
        });
        // Add server presets first (preserving local overlay fields if backend hasn't stored them yet)
        data.presets.forEach((p: GameRoomPreset) => {
          if (p && p.id) {
            const localCopy = cachedById.get(p.id);
            presetMap.set(p.id, {
              ...(localCopy
                ? {
                    showWindowMullions: localCopy.showWindowMullions,
                    tableGridEnabled: localCopy.tableGridEnabled,
                    tableGridShape: localCopy.tableGridShape,
                    tableGridColor: localCopy.tableGridColor,
                    tableWhiteBorder: localCopy.tableWhiteBorder,
                  }
                : {}),
              ...p,
            });
          }
        });

        // Add any cached presets that might not be on the server yet (e.g. cold restart)
        const missingOnServer: GameRoomPreset[] = [];
        cachedList.forEach((cachedItem) => {
          if (cachedItem && cachedItem.id && !presetMap.has(cachedItem.id)) {
            const isOwner = cleanCard && (cachedItem.cardId === cleanCard || (normalizeNfcTapCard(cachedItem.cardId || '') === cleanCard));
            if (cachedItem.visibility === 'public' || isOwner || isDev) {
              presetMap.set(cachedItem.id, cachedItem);
              if (data.presets.length === 0 || isOwner || isDev) {
                missingOnServer.push(cachedItem);
              }
            }
          }
        });

        const merged = Array.from(presetMap.values());
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(GAMEROOM_PRESETS_CACHE_KEY, JSON.stringify(merged));
          } catch (_) {}
        }

        // Re-sync missing local presets to backend in background
        if (missingOnServer.length > 0) {
          missingOnServer.forEach((presetToSync) => {
            fetch(`${NEON_PROXY_URL}/api/gameroom-presets`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(presetToSync),
            }).catch(() => {});
          });
        }

        return merged;
      }
    }
  } catch (err) {
    console.warn('[Game Room Presets] Cloud fetch failed, falling back to local cache:', err);
  }

  // Fallback to local storage cache if network is unavailable
  return cachedList;
}

export async function saveGameRoomPreset(
  preset: Partial<GameRoomPreset>
): Promise<{ success: boolean; preset?: GameRoomPreset; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/gameroom-presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preset),
    });

    const data = await res.json();
    if (res.ok && data.success && data.preset) {
      // Preserve newly added overlay fields even if backend proxy hasn't redeployed yet
      const savedPreset: GameRoomPreset = {
        ...data.preset,
        ...(preset.showWindowMullions !== undefined ? { showWindowMullions: preset.showWindowMullions } : {}),
        ...(preset.tableGridEnabled !== undefined ? { tableGridEnabled: preset.tableGridEnabled } : {}),
        ...(preset.tableGridShape !== undefined ? { tableGridShape: preset.tableGridShape } : {}),
        ...(preset.tableGridColor !== undefined ? { tableGridColor: preset.tableGridColor } : {}),
        ...(preset.tableWhiteBorder !== undefined ? { tableWhiteBorder: preset.tableWhiteBorder } : {}),
      };
      if (typeof window !== 'undefined') {
        try {
          const cached = localStorage.getItem(GAMEROOM_PRESETS_CACHE_KEY);
          const list: GameRoomPreset[] = cached ? JSON.parse(cached) : [];
          const idx = list.findIndex((p) => p.id === savedPreset.id);
          if (idx >= 0) list[idx] = savedPreset;
          else list.unshift(savedPreset);
          localStorage.setItem(GAMEROOM_PRESETS_CACHE_KEY, JSON.stringify(list));
        } catch (_) {}
      }
      return { success: true, preset: savedPreset };
    }

    // Even if server reported an error, save locally as fallback so user doesn't lose work
    if (typeof window !== 'undefined') {
      try {
        const fallbackPreset: GameRoomPreset = {
          id: preset.id || `preset_${Date.now()}`,
          name: preset.name || 'Custom Preset',
          description: preset.description || '',
          lightingName: preset.lightingName || 'Custom Glow',
          lightingHex: preset.lightingHex || '#f59e0b',
          brightness: preset.brightness || 80,
          windowMedia: preset.windowMedia || '',
          windowMediaUrl: preset.windowMediaUrl || '',
          frameMedia: preset.frameMedia || '',
          frameMediaUrl: preset.frameMediaUrl || '',
          tableMedia: preset.tableMedia || '',
          tableMediaUrl: preset.tableMediaUrl || '',
          showWindowMullions: preset.showWindowMullions,
          tableGridEnabled: preset.tableGridEnabled,
          tableGridShape: preset.tableGridShape,
          tableGridColor: preset.tableGridColor,
          tableWhiteBorder: preset.tableWhiteBorder,
          tag: preset.tag || 'Custom',
          cardId: preset.cardId || '',
          uploaderName: preset.uploaderName || 'Member',
          visibility: preset.visibility || 'public',
          isCustom: true,
          createdAt: preset.createdAt || new Date().toISOString(),
        };
        const cached = localStorage.getItem(GAMEROOM_PRESETS_CACHE_KEY);
        const list: GameRoomPreset[] = cached ? JSON.parse(cached) : [];
        const idx = list.findIndex((p) => p.id === fallbackPreset.id);
        if (idx >= 0) list[idx] = fallbackPreset;
        else list.unshift(fallbackPreset);
        localStorage.setItem(GAMEROOM_PRESETS_CACHE_KEY, JSON.stringify(list));
        return { success: true, preset: fallbackPreset };
      } catch (_) {}
    }
    return { success: false, error: data.error || 'Failed to save preset' };
  } catch (err: any) {
    if (typeof window !== 'undefined') {
      try {
        const fallbackPreset: GameRoomPreset = {
          id: preset.id || `preset_${Date.now()}`,
          name: preset.name || 'Custom Preset',
          description: preset.description || '',
          lightingName: preset.lightingName || 'Custom Glow',
          lightingHex: preset.lightingHex || '#f59e0b',
          brightness: preset.brightness || 80,
          windowMedia: preset.windowMedia || '',
          windowMediaUrl: preset.windowMediaUrl || '',
          frameMedia: preset.frameMedia || '',
          frameMediaUrl: preset.frameMediaUrl || '',
          tableMedia: preset.tableMedia || '',
          tableMediaUrl: preset.tableMediaUrl || '',
          showWindowMullions: preset.showWindowMullions,
          tableGridEnabled: preset.tableGridEnabled,
          tableGridShape: preset.tableGridShape,
          tableGridColor: preset.tableGridColor,
          tableWhiteBorder: preset.tableWhiteBorder,
          tag: preset.tag || 'Custom',
          cardId: preset.cardId || '',
          uploaderName: preset.uploaderName || 'Member',
          visibility: preset.visibility || 'public',
          isCustom: true,
          createdAt: new Date().toISOString(),
        };
        const cached = localStorage.getItem(GAMEROOM_PRESETS_CACHE_KEY);
        const list: GameRoomPreset[] = cached ? JSON.parse(cached) : [];
        const idx = list.findIndex((p) => p.id === fallbackPreset.id);
        if (idx >= 0) list[idx] = fallbackPreset;
        else list.unshift(fallbackPreset);
        localStorage.setItem(GAMEROOM_PRESETS_CACHE_KEY, JSON.stringify(list));
        return { success: true, preset: fallbackPreset };
      } catch (_) {}
    }
    return { success: false, error: err.message || 'Network error saving preset' };
  }
}

export async function deleteGameRoomPreset(id: string): Promise<boolean> {
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(GAMEROOM_PRESETS_CACHE_KEY);
      if (cached) {
        const list: GameRoomPreset[] = JSON.parse(cached);
        const filtered = list.filter((p) => p.id !== id);
        localStorage.setItem(GAMEROOM_PRESETS_CACHE_KEY, JSON.stringify(filtered));
      }
    } catch (_) {}
  }

  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/gameroom-presets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ==============================================================================
// STORE SELF-CHECKOUT, HYBRID WALLET & DONATIONS SYSTEM
// ==============================================================================

export const MAX_STORE_TAB_LIMIT = 25.00;

export const DEFAULT_STORE_ITEMS: StoreItem[] = [
  {
    id: 'soda-cold',
    name: 'Chilled Soda',
    category: 'Snack Bar',
    price: 2.00,
    description: 'Coke, Diet Coke, Sprite, Dr. Pepper, or Sunkist from the fridge',
    icon: '🥤',
  },
  {
    id: 'sparkling-water',
    name: 'Sparkling Water',
    category: 'Snack Bar',
    price: 1.50,
    description: 'LaCroix or Bubly chilled can',
    icon: '💧',
  },
  {
    id: 'energy-drink',
    name: 'Monster / Red Bull',
    category: 'Snack Bar',
    price: 3.00,
    description: 'High caffeine energy booster for late-night makers',
    icon: '⚡',
  },
  {
    id: 'snack-chips',
    name: 'Chips & Pretzels',
    category: 'Snack Bar',
    price: 1.50,
    description: 'Individual snack bags from the pantry',
    icon: '🥨',
  },
  {
    id: 'candy-bar',
    name: 'Candy Bar / Chocolate',
    category: 'Snack Bar',
    price: 1.00,
    description: 'Assorted chocolate bars & sweets',
    icon: '🍫',
  },
  {
    id: 'arduino-nano',
    name: 'Arduino Nano Microcontroller',
    category: 'Materials Store',
    price: 7.00,
    description: 'Breadboard-friendly ATmega328P with USB connection',
    icon: '🤖',
  },
  {
    id: 'pi-pico',
    name: 'Raspberry Pi Pico',
    category: 'Materials Store',
    price: 6.00,
    description: 'RP2040 dual-core ARM Cortex-M0+ board',
    icon: '🍓',
  },
  {
    id: 'breadboard-half',
    name: 'Solderless Breadboard',
    category: 'Materials Store',
    price: 3.00,
    description: '400 tie-point prototyping breadboard',
    icon: '🔌',
  },
  {
    id: 'filament-100g',
    name: 'PLA 3D Filament (100g)',
    category: 'Materials Store',
    price: 3.00,
    description: 'High quality 1.75mm PLA filament by weight',
    icon: '🧵',
  },
  {
    id: 'acrylic-sheet',
    name: 'Laser Acrylic Scrap Sheet',
    category: 'Materials Store',
    price: 2.50,
    description: '1/8" cast acrylic scrap sheet for laser cutting',
    icon: '✨',
  },
];

export const GOOGLE_SHEET_STORE_ITEMS_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1vwXuw-TBYxUXKXUSipa2drArRNXZuKNwbXFhxcVbIc0/gviz/tq?tqx=out:csv&sheet=Store_Items';

export const STORE_BALANCE_FIELD_ID = '119';
export const BUDDY_AVATAR_FIELD_ID = '120';
export const BUDDY_BUCKS_FIELD_ID = '121';
export const XP_FIELD_ID = '122';
export const BOARD_MEMBER_FIELD_ID = '123';
export const VOLUNTEER_HOURS_FIELD_ID = '125';
export const STORE_CAMPAIGN_ID = '1';
export const STORE_CAMPAIGN_CODE = 'STORE';

/**
 * Fetches store items directly from the permanent SM App Database Google Sheet ("Store_Items" tab).
 * Supports columns: Name / Item_Name, Category, Price / Suggested_Donation, Description, Icon, Active
 */
export async function fetchStoreItemsFromSheet(): Promise<StoreItem[]> {
  try {
    const res = await fetch(`${GOOGLE_SHEET_STORE_ITEMS_CSV_URL}&_t=${Date.now()}`);
    if (!res.ok) return [];
    const text = await res.text();
    const rows = parseCsv(text);
    if (!rows || rows.length < 2) return [];

    const header = rows[0].map((h) => String(h || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''));

    let nameIdx = -1;
    let catIdx = -1;
    let priceIdx = -1;
    let descIdx = -1;
    let iconIdx = -1;
    let activeIdx = -1;

    for (let i = 0; i < header.length; i++) {
      const col = header[i];
      if (col.includes('name') || col.includes('item') || col.includes('title')) nameIdx = i;
      else if (col.includes('cat') || col.includes('type') || col.includes('section')) catIdx = i;
      else if (
        col.includes('price') ||
        col.includes('donation') ||
        col.includes('cost') ||
        col.includes('amount') ||
        col.includes('suggested')
      )
        priceIdx = i;
      else if (col.includes('desc') || col.includes('detail') || col.includes('note')) descIdx = i;
      else if (col.includes('icon') || col.includes('emoji')) iconIdx = i;
      else if (col.includes('active') || col.includes('status') || col.includes('enabled')) activeIdx = i;
    }

    // If no price/donation or name column detected, the tab likely doesn't exist yet (Google Sheet returned default tab)
    if (nameIdx === -1 || priceIdx === -1) {
      return [];
    }

    const items: StoreItem[] = [];
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;

      const name = String(row[nameIdx] || '').trim();
      if (!name) continue;

      if (activeIdx !== -1) {
        const activeVal = String(row[activeIdx] || '').trim().toLowerCase();
        if (
          activeVal === 'false' ||
          activeVal === 'no' ||
          activeVal === '0' ||
          activeVal === 'inactive' ||
          activeVal === 'archived'
        ) {
          continue;
        }
      }

      const rawPrice = String(row[priceIdx] || '').replace(/[^0-9.-]/g, '');
      const priceNum = parseFloat(rawPrice);
      if (isNaN(priceNum)) continue;

      const rawCat = catIdx !== -1 ? String(row[catIdx] || '').trim() : '';
      const category = rawCat || 'Other';

      const desc = descIdx !== -1 ? String(row[descIdx] || '').trim() : '';
      const icon = iconIdx !== -1 ? String(row[iconIdx] || '').trim() : '';

      items.push({
        id: `sheet-${r}-${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        name,
        category,
        price: Math.round(priceNum * 100) / 100,
        description: desc || undefined,
        icon: icon || undefined,
      });
    }

    if (items.length > 0 && typeof window !== 'undefined') {
      try {
        localStorage.setItem('sm_store_sheet_items', JSON.stringify(items));
        localStorage.setItem('sm_store_sheet_sync_time', new Date().toISOString());
      } catch (_) {}
    }

    return items;
  } catch (err) {
    console.warn('[Store Sheet] Fetch error:', err);
    return [];
  }
}

/**
 * Retrieves the store items, prioritizing Google Sheet items, then custom items, then defaults.
 */
export function fetchStoreItems(): StoreItem[] {
  if (typeof window === 'undefined') return DEFAULT_STORE_ITEMS;
  try {
    const fromSheet = localStorage.getItem('sm_store_sheet_items');
    if (fromSheet) {
      const parsed = JSON.parse(fromSheet);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    const saved = localStorage.getItem('sm_store_custom_items');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return DEFAULT_STORE_ITEMS;
}

/**
 * Saves custom store inventory list (editable in Developer Studio).
 */
export function saveCustomStoreItems(items: StoreItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('sm_store_custom_items', JSON.stringify(items));
  } catch (_) {}
}

/**
 * Updates a member's store balance in Neon One and local cache.
 * Can be positive (prepaid credit) or negative (active tab up to -$25.00).
 */
export async function updateMemberStoreBalance(
  accountId: string,
  newBalance: number,
  itemsPurchased?: Array<{ name: string; price: number; quantity: number }>
): Promise<{ success: boolean; newBalance: number; error?: string }> {
  const roundedBal = Math.round(newBalance * 100) / 100;

  if (isSandboxAccount(accountId)) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`sm_balance_${accountId}`, roundedBal.toFixed(2));
        const cachedProf = localStorage.getItem(`sm_profile_${accountId}`);
        if (cachedProf) {
          const parsed = JSON.parse(cachedProf);
          parsed.storeBalance = roundedBal;
          localStorage.setItem(`sm_profile_${accountId}`, JSON.stringify(parsed));
        }
      } catch (_) {}
    }
    return { success: true, newBalance: roundedBal };
  }

  // 1. Enforce tab ceiling: Cannot exceed -$25.00 debt
  if (roundedBal < -MAX_STORE_TAB_LIMIT) {
    return {
      success: false,
      newBalance,
      error: `Tab limit exceeded. Maximum allowable tab is $${MAX_STORE_TAB_LIMIT.toFixed(2)}. Please settle your tab via Neon One to continue.`,
    };
  }

  // 2. Always persist locally for instant UI response and offline safety
  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_balance_${accountId}`, roundedBal.toFixed(2));
      const cachedProf = localStorage.getItem(`sm_profile_${accountId}`);
      if (cachedProf) {
        const parsed = JSON.parse(cachedProf);
        parsed.storeBalance = roundedBal;
        localStorage.setItem(`sm_profile_${accountId}`, JSON.stringify(parsed));
      }
    } catch (_) {}
  }

  // 3. Sync to Neon One (uses configured field ID or canonical field 119)
  const configuredFieldId =
    (typeof window !== 'undefined'
      ? localStorage.getItem('sm_neon_balance_field_id')
      : null) || STORE_BALANCE_FIELD_ID;

  try {
    if (configuredFieldId && accountId) {
      await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          individualAccount: {
            accountCustomFields: [
              {
                id: configuredFieldId,
                value: roundedBal.toFixed(2),
              },
            ],
          },
        }),
      });
    }

    // 4. If items were purchased, log an audit activity in Neon One CRM
    if (itemsPurchased && itemsPurchased.length > 0 && accountId) {
      const summaryList = itemsPurchased
        .map((i) => `${i.quantity}x ${i.name} ($${(i.price * i.quantity).toFixed(2)})`)
        .join(', ');
      const totalSpent = itemsPurchased.reduce((acc, curr) => acc + curr.price * curr.quantity, 0);

      createNeonActivity({
        subject: `Store Self-Checkout: $${totalSpent.toFixed(2)}`,
        accountId,
        priority: 'Normal',
        note: `Purchased items: ${summaryList}. New Balance/Tab: $${roundedBal.toFixed(2)}.`,
      }).catch(() => {});
    }

    return { success: true, newBalance: roundedBal };
  } catch (err: any) {
    return { success: true, newBalance: roundedBal, error: 'Saved locally; Neon sync pending.' };
  }
}

export const NEON_STORE_DONATION_FORM_URL =
  'https://socialmedium.app.neoncrm.com/forms/store-donation-form';
export const NEON_GENERAL_DONATION_FORM_URL =
  'https://socialmedium.app.neoncrm.com/forms/donate';

/**
 * Returns the official Neon One Donation or Checkout URL with Campaign Snack Shack (STORE, ID 1).
 * Routes Store Tab Settlement, Wallet Preloads, and Guest Snack Shack Donations to the store donation form.
 */
export function getNeonDonationUrl(
  purpose: 'general' | 'top_up' | 'tab_settle' | 'guest_snack' = 'general',
  amount?: number,
  accountId?: string
): string {
  // Configured custom URLs in Developer Studio
  const customStoreUrl =
    typeof window !== 'undefined'
      ? (localStorage.getItem('sm_neon_store_donation_form_url') || localStorage.getItem('sm_neon_donation_form_url') || '').trim() || null
      : null;
  const customGeneralUrl =
    typeof window !== 'undefined'
      ? (localStorage.getItem('sm_neon_general_donation_form_url') || '').trim() || null
      : null;

  let base = NEON_GENERAL_DONATION_FORM_URL;
  if (purpose === 'tab_settle' || purpose === 'top_up' || purpose === 'guest_snack') {
    base = customStoreUrl || NEON_STORE_DONATION_FORM_URL;
  } else {
    base = customGeneralUrl || customStoreUrl || NEON_GENERAL_DONATION_FORM_URL;
  }

  const params = new URLSearchParams();
  if (amount && amount > 0) {
    params.set('amount', amount.toFixed(2));
  }
  if (accountId && purpose !== 'guest_snack') {
    params.set('donor.accountId', accountId);
    params.set('accountId', accountId);
  }
  if (purpose === 'tab_settle') {
    params.set('purpose', 'Store Tab Settlement');
    params.set('campaign.id', STORE_CAMPAIGN_ID);
    params.set('campaignId', STORE_CAMPAIGN_ID);
    params.set('campaign', STORE_CAMPAIGN_CODE);
    params.set('campaignCode', STORE_CAMPAIGN_CODE);
  } else if (purpose === 'top_up') {
    params.set('purpose', 'Store Gift Card Preload');
    params.set('campaign.id', STORE_CAMPAIGN_ID);
    params.set('campaignId', STORE_CAMPAIGN_ID);
    params.set('campaign', STORE_CAMPAIGN_CODE);
    params.set('campaignCode', STORE_CAMPAIGN_CODE);
  } else if (purpose === 'guest_snack') {
    params.set('purpose', 'Snack Shack Guest Donation');
    params.set('campaign.id', STORE_CAMPAIGN_ID);
    params.set('campaignId', STORE_CAMPAIGN_ID);
    params.set('campaign', STORE_CAMPAIGN_CODE);
    params.set('campaignCode', STORE_CAMPAIGN_CODE);
  }

  const query = params.toString();
  if (query) {
    base += (base.includes('?') ? '&' : '?') + query;
  }
  return base;
}

/**
 * Tops up a member's store wallet balance.
 * Cancels out any active debt first, and puts only the remaining money towards available balance.
 * e.g., -$2.00 tab + $25.00 top-up = +$23.00 available balance.
 */
export async function topUpMemberStoreBalance(
  accountId: string,
  topUpAmount: number,
  knownCurrentBalance?: number
): Promise<{
  success: boolean;
  newBalance: number;
  debtCleared: number;
  creditRemaining: number;
  error?: string;
}> {
  const roundedTopUp = Math.round(topUpAmount * 100) / 100;
  if (!accountId || roundedTopUp <= 0) {
    return {
      success: false,
      newBalance: 0,
      debtCleared: 0,
      creditRemaining: 0,
      error: 'Invalid account ID or top-up amount.',
    };
  }

  // Use authoritative known balance if supplied; otherwise fall back to local cache or 0
  let currentBalance = 0;
  if (typeof knownCurrentBalance === 'number' && !isNaN(knownCurrentBalance)) {
    currentBalance = knownCurrentBalance;
  } else if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(`sm_balance_${accountId}`);
    if (raw !== null) {
      const num = parseFloat(raw);
      if (!isNaN(num)) currentBalance = num;
    }
  }

  let debtCleared = 0;
  let newBalance = 0;

  if (currentBalance < 0) {
    const debt = Math.abs(currentBalance);
    debtCleared = Math.min(debt, roundedTopUp);
    newBalance = Math.round((currentBalance + roundedTopUp) * 100) / 100;
  } else {
    newBalance = Math.round((currentBalance + roundedTopUp) * 100) / 100;
  }

  const creditRemaining = Math.max(0, newBalance);

  // Update in CRM and local cache
  const updateRes = await updateMemberStoreBalance(accountId, newBalance, [
    {
      name: debtCleared > 0 ? `Wallet Top-Up ($${debtCleared.toFixed(2)} tab debt cleared)` : 'Wallet Top-Up',
      price: 0,
      quantity: 1,
    },
  ]);

  if (!updateRes.success) {
    return {
      success: false,
      newBalance: currentBalance,
      debtCleared: 0,
      creditRemaining: Math.max(0, currentBalance),
      error: updateRes.error,
    };
  }

  // Award XP for Space Donation / Tab Settlement
  try {
    const { awardMemberXp } = await import('./gamification');
    awardMemberXp({
      accountId,
      ruleId: 'donation',
      customMultiplier: roundedTopUp,
      note: debtCleared > 0
        ? `Wallet top-up of $${roundedTopUp.toFixed(2)} ($${debtCleared.toFixed(2)} tab debt cleared)`
        : `Wallet top-up of $${roundedTopUp.toFixed(2)}`,
    }).catch(() => {});
  } catch (_) {}

  // Dispatch global balance updated event
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sm_balance_updated', {
        detail: {
          accountId,
          newBalance: updateRes.newBalance,
          debtCleared,
          creditRemaining,
        },
      })
    );
  }

  return {
    success: true,
    newBalance: updateRes.newBalance,
    debtCleared,
    creditRemaining,
  };
}

/**
 * Updates member XP in Neon One CRM custom account field (or local storage fallback).
 */
export async function updateMemberXpInNeon(
  accountId: string,
  newXp: number
): Promise<{ success: boolean; newXp: number; error?: string }> {
  // Sanitize XP to ensure no corrupt timestamps or tap card IDs can ever be saved as XP
  const safeXp = Math.max(0, Math.min(newXp >= 1000000 ? 0 : Math.round(newXp), 999999));
  if (isSandboxAccount(accountId)) {
    return { success: true, newXp: safeXp };
  }

  // 1. Always persist locally
  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_xp_${accountId}`, String(safeXp));
      const cachedProf = localStorage.getItem(`sm_profile_${accountId}`);
      if (cachedProf) {
        const parsed = JSON.parse(cachedProf);
        parsed.xp = safeXp;
        const state = calculateLevelFromXp(safeXp);
        parsed.level = state.level;
        parsed.levelTitle = state.title;
        parsed.levelBadge = state.badgeEmoji;
        parsed.levelReward = state.reward;
        localStorage.setItem(`sm_profile_${accountId}`, JSON.stringify(parsed));
      }
    } catch (_) {}
  }

  // 2. Sync strictly to Neon One Experience Points Field (ID 122)
  const configuredXpFieldId = XP_FIELD_ID;

  try {
    if (accountId) {
      await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          individualAccount: {
            accountCustomFields: [
              {
                id: configuredXpFieldId,
                value: String(safeXp),
              },
            ],
          },
        }),
      });
    }
    return { success: true, newXp: safeXp };
  } catch (err: any) {
    return { success: true, newXp: safeXp, error: 'Saved locally; Neon sync pending.' };
  }
}

/**
 * Checks recent Neon CRM activities for kiosk check-ins or club check-ins
 * and awards XP if not already awarded.
 */
export async function syncRecentNeonActivitiesForXp(
  accountId: string
): Promise<{ awardedCount: number }> {
  if (!accountId || typeof window === 'undefined') return { awardedCount: 0 };
  let awardedCount = 0;

  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/activities`);
    if (!res.ok) return { awardedCount: 0 };
    const data = await res.json();
    const list: any[] = data.searchResults || [];

    const { awardMemberXp } = await import('./gamification');

    for (const act of list) {
      const clientId = String(act['Client ID'] || act.clientId || '');
      if (clientId !== String(accountId)) continue;

      const subject = String(act['Activity Subject'] || act.subject || '').trim();
      const lower = subject.toLowerCase();

      // Kiosk check-in
      if (lower === 'check-in' || lower.includes('kiosk check-in')) {
        const res = await awardMemberXp({
          accountId,
          ruleId: 'kiosk_checkin',
          note: `Physical check-in at kiosk (${act['Activity Date'] || 'Recent'})`,
        });
        if (res.success) awardedCount++;
      }
      // Club check-in
      else if (lower.includes('club check-in') || (lower.includes('club') && lower.includes('check'))) {
        const res = await awardMemberXp({
          accountId,
          ruleId: 'club_checkin',
          note: `${subject} (${act['Activity Date'] || 'Recent'})`,
        });
        if (res.success) awardedCount++;
      }
    }
  } catch (err) {
    console.warn('Failed to sync recent activities for XP:', err);
  }

  return { awardedCount };
}

/**
 * Helper to resolve a Neon Account ID from an input that might be a tap card or account ID.
 */
async function resolveNeonAccountId(idInput: string): Promise<string> {
  const clean = String(idInput || '').trim();
  if (!clean) return '';
  // If id looks like an 8-10 digit tap card, look up the constituent's real account ID
  if (/^\d{8,10}$/.test(clean)) {
    try {
      const searchRes = await searchMemberByTapCard(clean);
      if (searchRes.success && searchRes.member?.accountId) {
        return searchRes.member.accountId;
      }
    } catch (_) {}
  }
  return clean;
}

/**
 * Updates a member's Buddy Avatar configuration in local storage and Neon One.
 */
export async function updateMemberBuddyConfigInNeon(
  accountId: string,
  configJsonStr: string
): Promise<{ success: boolean; configJson: string; error?: string }> {
  let targetAccountId = accountId;
  if (isSandboxAccount(accountId)) {
    return { success: true, configJson: configJsonStr };
  }
  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_buddy_avatar_${accountId}`, configJsonStr);
      const cachedProf = localStorage.getItem(`sm_profile_${accountId}`);
      if (cachedProf) {
        const parsed = JSON.parse(cachedProf);
        parsed.buddyAvatar = configJsonStr;
        localStorage.setItem(`sm_profile_${accountId}`, JSON.stringify(parsed));
      }
      window.dispatchEvent(new CustomEvent('sm_buddy_updated', { detail: configJsonStr }));
    } catch (_) {}
  }

  const configuredFieldId =
    (typeof window !== 'undefined' ? localStorage.getItem('sm_neon_buddy_avatar_field_id') : null) || BUDDY_AVATAR_FIELD_ID;

  try {
    if (configuredFieldId && accountId) {
      // 1. Resolve to actual Neon account ID if accountId is a tap card
      targetAccountId = await resolveNeonAccountId(accountId);
      if (!targetAccountId) targetAccountId = accountId;

      const payload = {
        individualAccount: {
          accountCustomFields: [
            {
              id: configuredFieldId,
              value: configJsonStr,
            },
          ],
        },
      };

      let res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${targetAccountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      // 2. If direct PATCH fails with 404, attempt tap card lookup fallback
      if (!res.ok && res.status === 404 && targetAccountId === accountId) {
        try {
          const lookup = await searchMemberByTapCard(accountId);
          if (lookup.success && lookup.member?.accountId && lookup.member.accountId !== targetAccountId) {
            targetAccountId = lookup.member.accountId;
            res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${targetAccountId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
          }
        } catch (_) {}
      }

      // Also ensure local cache is saved under the resolved accountId
      if (typeof window !== 'undefined' && targetAccountId && targetAccountId !== accountId) {
        try {
          localStorage.setItem(`sm_buddy_avatar_${targetAccountId}`, configJsonStr);
        } catch (_) {}
      }

      if (!res.ok) {
        return { success: false, configJson: configJsonStr, error: 'Saved locally, but failed to sync with Neon One.' };
      }
    }
    return { success: true, configJson: configJsonStr };
  } catch (err: any) {
    return { success: false, configJson: configJsonStr, error: err.message };
  }
}

/**
 * Updates a member's Buddy Bucks balance in local storage and Neon One.
 */
export async function updateMemberBuddyBucksInNeon(
  accountId: string,
  newAmount: number
): Promise<{ success: boolean; newAmount: number; error?: string }> {
  const safeAmount = Math.max(0, Math.round(newAmount));
  if (isSandboxAccount(accountId)) {
    return { success: true, newAmount: safeAmount };
  }
  let targetAccountId = accountId;

  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_buddy_bucks_${accountId}`, String(safeAmount));
      const cachedProf = localStorage.getItem(`sm_profile_${accountId}`);
      if (cachedProf) {
        const parsed = JSON.parse(cachedProf);
        parsed.buddyBucks = safeAmount;
        localStorage.setItem(`sm_profile_${accountId}`, JSON.stringify(parsed));
      }
      window.dispatchEvent(new CustomEvent('sm_buddy_bucks_updated', { detail: safeAmount }));
    } catch (_) {}
  }

  const configuredFieldId =
    (typeof window !== 'undefined' ? localStorage.getItem('sm_neon_buddy_bucks_field_id') : null) || BUDDY_BUCKS_FIELD_ID;

  try {
    if (configuredFieldId && accountId) {
      targetAccountId = await resolveNeonAccountId(accountId);
      if (!targetAccountId) targetAccountId = accountId;

      const payload = {
        individualAccount: {
          accountCustomFields: [
            {
              id: configuredFieldId,
              value: String(safeAmount),
            },
          ],
        },
      };

      let res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${targetAccountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok && res.status === 404 && targetAccountId === accountId) {
        try {
          const lookup = await searchMemberByTapCard(accountId);
          if (lookup.success && lookup.member?.accountId && lookup.member.accountId !== targetAccountId) {
            targetAccountId = lookup.member.accountId;
            res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${targetAccountId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
          }
        } catch (_) {}
      }

      if (typeof window !== 'undefined' && targetAccountId && targetAccountId !== accountId) {
        try {
          localStorage.setItem(`sm_buddy_bucks_${targetAccountId}`, String(safeAmount));
        } catch (_) {}
      }

      if (!res.ok) {
        return { success: false, newAmount: safeAmount, error: 'Saved locally, but failed to sync with Neon One.' };
      }
    }
    return { success: true, newAmount: safeAmount };
  } catch (err: any) {
    return { success: false, newAmount: safeAmount, error: err.message };
  }
}

// ==========================================
// 10. GIVE / GET & BOARD MEMBER SERVICE
// ==========================================

export const DEFAULT_GIVE_GET_HOURLY_RATE = 10; // $10/hour

export const DEFAULT_GIVE_GET_CATEGORIES: GiveGetServiceCategory[] = [
  { id: 'board_meeting', label: 'Board Meeting & Governance', icon: '🏛️', isDefault: true },
  { id: 'committee_work', label: 'Committee Work & Strategy', icon: '💼' },
  { id: 'fundraising_outreach', label: 'Fundraising & Donor Outreach', icon: '🤝' },
  { id: 'space_maintenance', label: 'Space Maintenance & Equipment Care', icon: '🛠️' },
  { id: 'event_hosting', label: 'Event Hosting & Staffing', icon: '🎪' },
  { id: 'teaching_mentorship', label: 'Teaching & Member Mentorship', icon: '🎓' },
  { id: 'general_service', label: 'General Community Service', icon: '📋' },
];

/**
 * Retrieves the configured Give/Get service categories.
 * Reads from localStorage or falls back to DEFAULT_GIVE_GET_CATEGORIES.
 */
export function getGiveGetServiceCategories(): GiveGetServiceCategory[] {
  if (typeof window === 'undefined') return DEFAULT_GIVE_GET_CATEGORIES;
  try {
    const raw = localStorage.getItem('sm_give_get_categories');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return DEFAULT_GIVE_GET_CATEGORIES;
}

/**
 * Returns the default category label from a list of categories.
 */
export function getDefaultGiveGetServiceCategory(categories?: GiveGetServiceCategory[]): string {
  const cats = categories && categories.length > 0 ? categories : getGiveGetServiceCategories();
  const def = cats.find((c) => c.isDefault);
  return def ? def.label : (cats[0]?.label || 'General Community Service');
}

/**
 * Saves Give/Get service categories to localStorage and global app settings.
 */
export async function saveGiveGetServiceCategories(
  categories: GiveGetServiceCategory[]
): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sm_give_get_categories', JSON.stringify(categories));
      window.dispatchEvent(new CustomEvent('sm_give_get_categories_updated', { detail: categories }));
    } catch (_) {}
  }
  // Sync to global app settings on backend proxy
  try {
    const defaultCat = categories.find((c) => c.isDefault);
    await updateGlobalAppSettings({
      giveGetSettings: {
        categories,
        defaultCategoryId: defaultCat?.id || categories[0]?.id,
      },
    });
  } catch (_) {}
}

/**
 * Retrieves all stored volunteer/service sessions for a board member.
 */
export function getMemberVolunteerSessions(accountId: string): VolunteerSession[] {
  if (typeof window === 'undefined' || !accountId) return [];
  try {
    const raw = localStorage.getItem(`sm_board_sessions_${accountId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      }
    }
  } catch (_) {}
  return [];
}

/**
 * Saves a new or updated volunteer service session for a board member,
 * and automatically logs it as an activity in Neon One CRM!
 */
/**
 * Updates a member's "Volunteer Hours" custom field (Field 125) directly in Neon One CRM.
 */
export async function updateMemberVolunteerHoursInNeon(
  accountId: string,
  newHours: number
): Promise<{ success: boolean; newHours: number; error?: string }> {
  const roundedHours = Math.round(newHours * 10) / 10;
  if (isSandboxAccount(accountId)) {
    return { success: true, newHours: roundedHours };
  }

  // 1. Optimistically persist to local storage
  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_volunteer_hours_${accountId}`, String(roundedHours));
      const cachedProf = localStorage.getItem(`sm_profile_${accountId}`);
      if (cachedProf) {
        const parsed = JSON.parse(cachedProf);
        parsed.volunteerHours = roundedHours;
        localStorage.setItem(`sm_profile_${accountId}`, JSON.stringify(parsed));
      }
    } catch (_) {}
  }

  // 2. Direct PATCH to Neon One CRM (Field 125)
  try {
    const targetAccountId = await resolveNeonAccountId(accountId);
    const accIdToUse = targetAccountId || accountId;

    const res = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accIdToUse}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        individualAccount: {
          accountCustomFields: [
            {
              id: VOLUNTEER_HOURS_FIELD_ID,
              value: roundedHours.toFixed(1),
            },
          ],
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn('[Neon One] Failed to update Volunteer Hours custom field:', errText);
      return { success: false, newHours: roundedHours, error: errText };
    }

    return { success: true, newHours: roundedHours };
  } catch (err: any) {
    console.warn('[Neon One] Error patching Volunteer Hours:', err);
    return { success: false, newHours: roundedHours, error: err.message };
  }
}

export async function saveBoardVolunteerSession(
  session: VolunteerSession
): Promise<GiveGetSummary> {
  const accountId = session.accountId;
  let savedSession = { ...session };
  if (isSandboxAccount(accountId)) {
    const existing = getMemberVolunteerSessions(accountId);
    const filtered = existing.filter((s) => s.id !== savedSession.id);
    const updatedSessions = [savedSession, ...filtered];
    if (typeof window !== 'undefined' && accountId) {
      try {
        localStorage.setItem(`sm_board_sessions_${accountId}`, JSON.stringify(updatedSessions));
        window.dispatchEvent(new CustomEvent('sm_give_get_updated', { detail: { accountId } }));
      } catch (_) {}
    }
    return fetchMemberGiveGetSummary(accountId);
  }

  // 1. Sync session as an activity in Neon One CRM
  try {
    const hourlyRate = (typeof window !== 'undefined' && localStorage.getItem('sm_give_get_hourly_rate'))
      ? parseFloat(localStorage.getItem('sm_give_get_hourly_rate') || '10')
      : DEFAULT_GIVE_GET_HOURLY_RATE;
    const creditValue = (session.hours * hourlyRate).toFixed(2);

    const activitySubject = `Volunteer Service: ${session.category} (${session.hours} hrs)`;
    const notesLines = [
      `Volunteer Service: ${session.category}`,
      `Hours Logged: ${session.hours} hrs (Value: $${creditValue} @ $${hourlyRate}/hr)`,
      `Date of Service: ${session.date}`,
      session.notes ? `Details / Notes: ${session.notes}` : null,
    ].filter(Boolean);

    const targetAccountId = await resolveNeonAccountId(accountId);
    const actRes = await createNeonActivity({
      subject: activitySubject,
      statusId: '4', // Completed
      priority: 'Normal',
      startDate: session.date,
      endDate: session.date,
      typeId: '5', // Other
      accountId: targetAccountId || accountId,
      note: notesLines.join('\n'),
    });

    if (actRes.success && actRes.activityId) {
      savedSession.activityId = actRes.activityId;
    }
  } catch (actErr) {
    console.warn('[Give/Get] Background sync of activity to Neon One notice:', actErr);
  }

  // 2. Persist session to local storage for timesheet display
  const existing = getMemberVolunteerSessions(accountId);
  const filtered = existing.filter((s) => s.id !== savedSession.id);
  const updatedSessions = [savedSession, ...filtered];
  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_board_sessions_${accountId}`, JSON.stringify(updatedSessions));
      window.dispatchEvent(new CustomEvent('sm_give_get_updated', { detail: { accountId } }));
    } catch (_) {}
  }

  // 3. Sync cumulative Volunteer Hours directly to Neon One Custom Field 125
  try {
    const targetAccountId = await resolveNeonAccountId(accountId);
    const accIdToUse = targetAccountId || accountId;
    const newCumulativeHours = Math.round(
      updatedSessions.reduce((sum, s) => sum + (Number(s.hours) || 0), 0) * 10
    ) / 10;
    await updateMemberVolunteerHoursInNeon(accIdToUse, newCumulativeHours);
  } catch (vhErr) {
    console.warn('[Give/Get] Failed to update Volunteer Hours in Neon One:', vhErr);
  }

  return await fetchMemberGiveGetSummary(accountId);
}

/**
 * Deletes a volunteer service session for a board member and syncs the updated total to Neon One.
 */
export async function deleteBoardVolunteerSession(
  accountId: string,
  sessionId: string
): Promise<GiveGetSummary> {
  const existing = getMemberVolunteerSessions(accountId);
  const updatedSessions = existing.filter((s) => s.id !== sessionId);

  if (typeof window !== 'undefined' && accountId) {
    try {
      localStorage.setItem(`sm_board_sessions_${accountId}`, JSON.stringify(updatedSessions));
      window.dispatchEvent(new CustomEvent('sm_give_get_updated', { detail: { accountId } }));
    } catch (_) {}
  }

  // Update Neon One Custom Field 125
  try {
    const targetAccountId = await resolveNeonAccountId(accountId);
    const accIdToUse = targetAccountId || accountId;
    const newCumulativeHours = Math.round(
      updatedSessions.reduce((sum, s) => sum + (Number(s.hours) || 0), 0) * 10
    ) / 10;
    await updateMemberVolunteerHoursInNeon(accIdToUse, newCumulativeHours);
  } catch (vhErr) {
    console.warn('[Give/Get] Failed to update Volunteer Hours in Neon One on delete:', vhErr);
  }

  return await fetchMemberGiveGetSummary(accountId);
}

// Aliases for general volunteer hour tracking (accessible to volunteers and board members)
export const saveVolunteerSession = saveBoardVolunteerSession;
export const deleteVolunteerSession = deleteBoardVolunteerSession;

/**
 * Fetches the comprehensive Give/Get summary for a member:
 * - Hard Credit: Direct personal donations from Neon CRM
 * - Soft Credit: Influenced/soft credit gifts from Neon CRM
 * - Volunteer Hours: Synced from Neon One Custom Field 125 ("Volunteer Hours")
 * - Total Give/Get = Hard Credit + Soft Credit + (Volunteer Hours * $10)
 */
/**
 * Determines whether a Neon One donation record is a Snack Shack / Store wallet top-up
 * rather than a direct philanthropic donation.
 */
export function isStoreCampaignDonation(d: any): boolean {
  if (!d) return true;
  const campId = String(d.campaign?.id || '');
  const campName = (d.campaign?.name || '').trim().toLowerCase();
  const originCategory = (d.origin?.originCategory || '').trim().toLowerCase();
  const originDetail = (d.origin?.originDetail || '').trim().toLowerCase();
  const acknowledgeeName = (d.acknowledgee?.name || '').trim().toLowerCase();

  // All previous legacy donations prior to campaign setup were snack store transactions.
  // A donation counts toward Hard Credit only if it has an explicit philanthropic campaign (not Store / Snack Shack).
  const hasSpecificPhilanthropicCampaign = Boolean(
    d.campaign &&
      d.campaign.id &&
      String(d.campaign.id) !== '1' &&
      String(d.campaign.id) !== STORE_CAMPAIGN_ID &&
      campName !== 'store' &&
      !campName.includes('store') &&
      !campName.includes('snack shack')
  );

  return (
    !hasSpecificPhilanthropicCampaign ||
    campId === '1' ||
    campId === STORE_CAMPAIGN_ID ||
    campName === 'store' ||
    campName.includes('store') ||
    campName.includes('snack shack') ||
    campName.includes('wallet') ||
    campName.includes('tab') ||
    originCategory === 'store order form' ||
    originCategory.includes('store') ||
    originCategory.includes('snack shack') ||
    originDetail.includes('store') ||
    originDetail.includes('snack shack') ||
    acknowledgeeName.includes('store') ||
    acknowledgeeName.includes('snack shack')
  );
}

/**
 * Fetches direct (hard-credit) donations for an account from Neon One CRM,
 * automatically excluding donations designated for the "Store" campaign (wallet top-ups / store tabs).
 */
export async function fetchMemberHardCreditExcludingStore(accountId: string): Promise<{
  allTimeHardCredit: number;
  currentYearHardCredit: number;
  excludedStoreDonationsTotal: number;
}> {
  let allTimeHardCredit = 0;
  let currentYearHardCredit = 0;
  let excludedStoreDonationsTotal = 0;
  const currentYear = new Date().getFullYear();

  try {
    let currentPage = 0;
    let totalPages = 1;
    let fetchedAny = false;

    while (currentPage < totalPages && currentPage < 10) {
      const res = await fetch(
        `${NEON_PROXY_URL}/api/v2/accounts/${accountId}/donations?pageSize=100&currentPage=${currentPage}`
      );
      if (!res.ok) break;
      fetchedAny = true;
      const data = await res.json();
      const donations = data?.donations || [];
      for (const d of donations) {
        if (d.status && d.status.toLowerCase() !== 'succeeded') {
          continue;
        }

        const amt = Number(d.amount) || 0;
        if (isStoreCampaignDonation(d)) {
          excludedStoreDonationsTotal += amt;
          continue;
        }

        allTimeHardCredit += amt;
        const dYear = d.date ? new Date(d.date).getFullYear() : null;
        if (dYear === currentYear) {
          currentYearHardCredit += amt;
        }
      }

      if (data?.pagination?.totalPages && data.pagination.totalPages > totalPages) {
        totalPages = data.pagination.totalPages;
      }
      currentPage++;
    }

    if (fetchedAny) {
      return {
        allTimeHardCredit: Math.round(allTimeHardCredit * 100) / 100,
        currentYearHardCredit: Math.round(currentYearHardCredit * 100) / 100,
        excludedStoreDonationsTotal: Math.round(excludedStoreDonationsTotal * 100) / 100,
      };
    }
  } catch (err) {
    console.warn('[Give/Get] Failed to fetch member donations breakdown:', err);
  }

  return {
    allTimeHardCredit: 0,
    currentYearHardCredit: 0,
    excludedStoreDonationsTotal: 0,
  };
}

export async function fetchMemberGiveGetSummary(accountId: string): Promise<GiveGetSummary> {
  if (isSandboxAccount(accountId)) {
    const sessions = getMemberVolunteerSessions(accountId);
    const localSessionHours = sessions.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
    const hourlyRate = (typeof window !== 'undefined' && localStorage.getItem('sm_give_get_hourly_rate'))
      ? parseFloat(localStorage.getItem('sm_give_get_hourly_rate') || '10')
      : DEFAULT_GIVE_GET_HOURLY_RATE;
    const volunteerValue = localSessionHours * hourlyRate;
    const hardCredit = 1250;
    const softCredit = 500;
    const totalGiveGet = hardCredit + softCredit + volunteerValue;
    return {
      accountId,
      hardCredit,
      softCredit,
      volunteerHours: localSessionHours,
      hourlyRate,
      volunteerValue,
      totalGiveGet,
      currentYearHardCredit: hardCredit,
      currentYearSoftCredit: softCredit,
      excludedStoreDonationsTotal: 0,
      sessions,
    };
  }
  let hardCredit = 0;
  let softCredit = 0;
  let currentYearHardCredit = 0;
  let currentYearSoftCredit = 0;
  let excludedStoreDonationsTotal = 0;
  let liveNeonHours: number | null = null;

  // 1. Load local sessions
  const sessions = getMemberVolunteerSessions(accountId);
  const localSessionHours = sessions.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);

  // 2. Query Neon One CRM for hard and soft credit donation totals & Custom Field 125
  if (accountId) {
    try {
      const targetAccountId = await resolveNeonAccountId(accountId);
      const accIdToUse = targetAccountId || accountId;

      // A. Query live Neon One account for Custom Field 125 ("Volunteer Hours")
      try {
        const accRes = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accIdToUse}`);
        if (accRes.ok) {
          const accData = await accRes.json();
          const ind = accData?.individualAccount || {};
          const cfs = ind?.accountCustomFields || [];
          for (const cf of cfs) {
            if (
              String(cf.id) === '125' ||
              String(cf.id) === VOLUNTEER_HOURS_FIELD_ID ||
              (cf.name || '').toLowerCase().includes('volunteer hour')
            ) {
              const raw = String(cf.value || '').trim();
              if (raw !== '') {
                const parsed = parseFloat(raw.replace(/[^0-9.-]/g, ''));
                if (!isNaN(parsed) && parsed >= 0) {
                  liveNeonHours = parsed;
                  if (typeof window !== 'undefined') {
                    try {
                      localStorage.setItem(`sm_volunteer_hours_${accountId}`, String(parsed));
                    } catch (_) {}
                  }
                }
              }
              break;
            }
          }
        }
      } catch (accErr) {
        console.warn('Neon account fetch notice for Volunteer Hours:', accErr);
      }

      // B. Query direct donations excluding the "Store" campaign (wallet top-ups)
      try {
        const hardCreditBreakdown = await fetchMemberHardCreditExcludingStore(accIdToUse);
        hardCredit = hardCreditBreakdown.allTimeHardCredit;
        currentYearHardCredit = hardCreditBreakdown.currentYearHardCredit;
        excludedStoreDonationsTotal = hardCreditBreakdown.excludedStoreDonationsTotal;
      } catch (hcErr) {
        console.warn('Error fetching hard credit excluding store:', hcErr);
      }

      // C. Query soft credit donation totals via search
      const searchRes = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          searchFields: [
            {
              field: 'Account ID',
              operator: 'EQUAL',
              value: accIdToUse,
            },
          ],
          outputFields: [
            'Account ID',
            'All Time Soft Credit Total',
            'Current Calendar Year Soft Credit Total',
          ],
          pagination: {
            currentPage: 0,
            pageSize: 1,
          },
        }),
      });

      if (searchRes.ok) {
        const searchData = await searchRes.json();
        const record = searchData?.searchResults?.[0];
        if (record) {
          const parsedSoft = parseFloat(record['All Time Soft Credit Total'] || '0');
          if (!isNaN(parsedSoft) && parsedSoft >= 0) softCredit = parsedSoft;

          const parsedCySoft = parseFloat(record['Current Calendar Year Soft Credit Total'] || '0');
          if (!isNaN(parsedCySoft) && parsedCySoft >= 0) currentYearSoftCredit = parsedCySoft;

          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(`sm_give_get_hard_${accountId}`, String(hardCredit));
              localStorage.setItem(`sm_give_get_soft_${accountId}`, String(softCredit));
            } catch (_) {}
          }
        }
      }
    } catch (err) {
      console.warn('Neon Give/Get search notice:', err);
    }

    // Fallback to cached totals if offline or network error
    if (hardCredit === 0 && softCredit === 0 && typeof window !== 'undefined') {
      try {
        const cachedHard = localStorage.getItem(`sm_give_get_hard_${accountId}`);
        if (cachedHard) hardCredit = parseFloat(cachedHard) || 0;
        const cachedSoft = localStorage.getItem(`sm_give_get_soft_${accountId}`);
        if (cachedSoft) softCredit = parseFloat(cachedSoft) || 0;
      } catch (_) {}
    }
  }

  // 3. Determine final volunteer hours:
  // Neon One Custom Field 125 is SSOT. If not present yet, use local session hours and sync to Neon.
  let finalVolunteerHours = liveNeonHours !== null ? liveNeonHours : localSessionHours;
  if (liveNeonHours === null && localSessionHours > 0 && accountId) {
    // Auto-sync existing local hours to Neon One Field 125
    updateMemberVolunteerHoursInNeon(accountId, localSessionHours).catch(() => {});
  }

  // 4. Resolve hourly rate (default $10/hr, customizable via Dev Mode)
  let hourlyRate = DEFAULT_GIVE_GET_HOURLY_RATE;
  if (typeof window !== 'undefined') {
    try {
      const storedRate = localStorage.getItem('sm_give_get_hourly_rate');
      if (storedRate) {
        const parsedRate = parseFloat(storedRate);
        if (!isNaN(parsedRate) && parsedRate > 0) hourlyRate = parsedRate;
      }
    } catch (_) {}
  }

  const volunteerValue = Math.round(finalVolunteerHours * hourlyRate * 100) / 100;
  const totalGiveGet = Math.round((hardCredit + softCredit + volunteerValue) * 100) / 100;

  return {
    accountId,
    hardCredit,
    softCredit,
    volunteerHours: finalVolunteerHours,
    hourlyRate,
    volunteerValue,
    totalGiveGet,
    currentYearHardCredit,
    currentYearSoftCredit,
    excludedStoreDonationsTotal,
    sessions,
  };
}

/**
 * Fetches all board members (Custom Field 123 = TRUE) and their Give/Get totals from Neon One CRM for Developer Mode.
 * Reads Volunteer Hours live from Custom Field 125 in Neon One.
 */
export async function fetchBoardRosterSummary(): Promise<
  Array<{
    accountId: string;
    name: string;
    email?: string;
    hardCredit: number;
    softCredit: number;
    volunteerHours: number;
    volunteerValue: number;
    totalGiveGet: number;
  }>
> {
  try {
    let results: any[] = [];
    
    // Checkbox custom fields in Neon One search API match with NOT_BLANK or Option Value ID "89"
    const searchRes = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        searchFields: [
          {
            field: 'Board Member',
            operator: 'NOT_BLANK',
          },
        ],
        outputFields: [
          'Account ID',
          'First Name',
          'Last Name',
          'Preferred Name',
          'Email 1',
          'All Time Donation Total',
          'All Time Soft Credit Total',
          'Current Calendar Year Donation Total',
          'Current Calendar Year Soft Credit Total',
        ],
        pagination: {
          currentPage: 0,
          pageSize: 100,
        },
      }),
    });

    if (searchRes.ok) {
      const data = await searchRes.json();
      results = data?.searchResults || [];
    }

    // Fallback search with Option ID "89" if NOT_BLANK yielded 0 results
    if (results.length === 0) {
      try {
        const fallbackRes = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            searchFields: [
              {
                field: 'Board Member',
                operator: 'EQUAL',
                value: '89',
              },
            ],
            outputFields: [
              'Account ID',
              'First Name',
              'Last Name',
              'Preferred Name',
              'Email 1',
              'All Time Donation Total',
              'All Time Soft Credit Total',
              'Current Calendar Year Donation Total',
              'Current Calendar Year Soft Credit Total',
            ],
            pagination: {
              currentPage: 0,
              pageSize: 100,
            },
          }),
        });
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          results = fallbackData?.searchResults || [];
        }
      } catch (_) {}
    }

    if (results.length === 0) return [];

    // Query each board member's account to fetch Field 125 ("Volunteer Hours") from Neon One
    const roster = await Promise.all(
      results.map(async (r: any) => {
        const accountId = String(r['Account ID'] || '');
        let hours = 0;

        try {
          const accRes = await fetch(`${NEON_PROXY_URL}/api/v2/accounts/${accountId}`);
          if (accRes.ok) {
            const accData = await accRes.json();
            const ind = accData?.individualAccount || {};
            const cfs = ind?.accountCustomFields || [];
            for (const cf of cfs) {
              if (
                String(cf.id) === '125' ||
                String(cf.id) === VOLUNTEER_HOURS_FIELD_ID ||
                (cf.name || '').toLowerCase().includes('volunteer hour')
              ) {
                const parsed = parseFloat(String(cf.value || '0').replace(/[^0-9.-]/g, ''));
                if (!isNaN(parsed) && parsed >= 0) {
                  hours = parsed;
                }
                break;
              }
            }
          }
        } catch (_) {}

        // Fallback to local sessions if Neon One has no hours recorded yet
        if (hours === 0) {
          const sessions = getMemberVolunteerSessions(accountId);
          hours = sessions.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
        }

        let hard = parseFloat(r['All Time Donation Total'] || '0') || 0;
        try {
          const hardBreakdown = await fetchMemberHardCreditExcludingStore(accountId);
          hard = hardBreakdown.allTimeHardCredit;
        } catch (_) {}
        const soft = parseFloat(r['All Time Soft Credit Total'] || '0') || 0;
        const val = Math.round(hours * DEFAULT_GIVE_GET_HOURLY_RATE * 100) / 100;

        const fName = r['Preferred Name'] || r['First Name'] || '';
        const lName = r['Last Name'] || '';
        const name = `${fName} ${lName}`.trim() || `Member #${accountId}`;

        return {
          accountId,
          name,
          email: r['Email 1'] || undefined,
          hardCredit: hard,
          softCredit: soft,
          volunteerHours: hours,
          volunteerValue: val,
          totalGiveGet: Math.round((hard + soft + val) * 100) / 100,
        };
      })
    );

    return roster;
  } catch (_) {
    return [];
  }
}

// ============================================================================
// Attendance Reports & Member Retention Funnel API Helpers
// ============================================================================

/**
 * Fetches live retention reports (Hot Leads, LMBNT, LQBNT, ATBNTY, Snoozed, Nope)
 * or the complete Contacts list of all Neon One Individual Accounts (when includeAll = true).
 * Results are cached for 5 minutes server-side unless forceRefresh is true.
 */
export async function fetchRetentionReports(
  forceRefresh = false,
  includeAll = false
): Promise<RetentionReportsResponse> {
  try {
    const params = new URLSearchParams();
    if (forceRefresh) params.set('refresh', 'true');
    if (includeAll) params.set('includeAll', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${NEON_PROXY_URL}/api/retention-reports${query}`, {
      cache: 'no-store',
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        participants: [],
        error:
          data?.error ||
          (res.status === 404
            ? 'Retention Reports API not found on backend proxy yet. Deploy the updated neon_kiosk server to Render.'
            : `Failed to load retention reports (HTTP ${res.status}).`),
      };
    }

    return {
      success: true,
      cached: Boolean(data.cached),
      generatedAt: data.generatedAt,
      referenceDate: data.referenceDate,
      missingFields: Array.isArray(data.missingFields) ? data.missingFields : [],
      fieldMeta: data.fieldMeta,
      summary: data.summary,
      participants: Array.isArray(data.participants) ? data.participants : [],
    };
  } catch (err: any) {
    return {
      success: false,
      participants: [],
      error: err?.message || 'Unable to connect to Neon Kiosk proxy for retention reports.',
    };
  }
}

/**
 * Updates a participant's retention custom fields (Verified, Funnel Stage, Lead Status,
 * Outreach Cooldown Until, Photo Album URL) in Neon One and optionally logs a
 * Retention Outreach activity.
 */
export async function updateRetentionParticipant(
  input: RetentionUpdateInput
): Promise<RetentionUpdateResponse> {
  if (!input.accountId) {
    return { success: false, error: 'Account ID is required.' };
  }

  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/retention-reports/update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to update retention record (HTTP ${res.status}).`,
      };
    }

    return {
      success: true,
      accountId: data.accountId,
      updatedFields: data.updatedFields,
      outreachCooldownUntil: data.outreachCooldownUntil,
      activityId: data.activityId,
      participant: data.participant || null,
      summary: data.summary || null,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error saving retention update.',
    };
  }
}

/**
 * Adds a new selectable option directly to Neon One's "Special Interests" Account Custom Field (Field 132)
 * and returns the updated live options list.
 */
export async function addSpecialInterestOption(
  name: string
): Promise<{
  success: boolean;
  option?: SpecialInterestOption;
  options?: SpecialInterestOption[];
  alreadyExists?: boolean;
  error?: string;
}> {
  const cleanName = name.trim();
  if (!cleanName) {
    return { success: false, error: 'Please enter a Special Interest name.' };
  }

  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/retention-reports/special-interests/options`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: cleanName }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to add Special Interest option (HTTP ${res.status}).`,
      };
    }

    return {
      success: true,
      option: data.option,
      options: Array.isArray(data.options) ? data.options : undefined,
      alreadyExists: Boolean(data.alreadyExists),
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error adding Special Interest option to Neon One.',
    };
  }
}

/**
 * Fetches personal mail-merge message templates for a specific staff member.
 * Returns null if the staff member has not customized their templates yet (use defaults).
 */
export async function fetchStaffRetentionTemplates(
  staffId: string
): Promise<RetentionMessageTemplate[] | null> {
  if (!staffId) return null;
  const storageKey = `sm_retention_templates_${staffId}`;

  let localFallback: RetentionMessageTemplate[] | null = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          localFallback = parsed;
        }
      }
    } catch (_) {}
  }

  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/retention-templates/${encodeURIComponent(staffId)}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.templates) && data.templates.length > 0) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(storageKey, JSON.stringify(data.templates));
          } catch (_) {}
        }
        return data.templates;
      }
      if (data?.success && data.templates === null) {
        return localFallback;
      }
    }
  } catch (_) {}

  return localFallback;
}

/**
 * Saves personal mail-merge message templates for a specific staff member (cloud + local cache).
 */
export async function saveStaffRetentionTemplates(
  staffId: string,
  templates: RetentionMessageTemplate[],
  staffName?: string
): Promise<{ success: boolean; templates: RetentionMessageTemplate[]; error?: string }> {
  const storageKey = `sm_retention_templates_${staffId}`;
  if (typeof window !== 'undefined' && staffId) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(templates));
    } catch (_) {}
  }

  if (!staffId) {
    return { success: true, templates };
  }

  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/retention-templates/${encodeURIComponent(staffId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templates, staffName }),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        templates,
        error: data?.error || 'Saved locally, but failed to sync templates to cloud.',
      };
    }
    return {
      success: true,
      templates: Array.isArray(data.templates) ? data.templates : templates,
    };
  } catch (err: any) {
    return {
      success: false,
      templates,
      error: err?.message || 'Saved locally, but cloud sync is unavailable.',
    };
  }
}

/**
 * Resets a staff member's personal templates back to default starter templates.
 */
export async function resetStaffRetentionTemplates(staffId: string): Promise<void> {
  if (!staffId) return;
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(`sm_retention_templates_${staffId}`);
    } catch (_) {}
  }
  try {
    await fetch(`${NEON_PROXY_URL}/api/retention-templates/${encodeURIComponent(staffId)}`, {
      method: 'DELETE',
    });
  } catch (_) {}
}

/**
 * Fetches a member's Buddy Bubble + Custom Bubbles JSON directly from Neon One (Field 133).
 */
export async function fetchNeonBuddyBubble(accountId: string): Promise<{
  success: boolean;
  updatedAt?: string | null;
  buddies: BuddyBubbleMember[];
  customBubbles: CustomBubbleGroup[];
  error?: string;
}> {
  if (!accountId || isSandboxAccount(accountId)) {
    return { success: false, buddies: [], customBubbles: [] };
  }
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/buddy-bubble/${encodeURIComponent(accountId)}?_t=${Date.now()}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        buddies: [],
        customBubbles: [],
        error: data?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      updatedAt: data.updatedAt || null,
      buddies: Array.isArray(data.buddies) ? data.buddies : [],
      customBubbles: Array.isArray(data.customBubbles) ? data.customBubbles : [],
    };
  } catch (err: any) {
    return {
      success: false,
      buddies: [],
      customBubbles: [],
      error: err?.message || 'Network error fetching Buddy Bubble from Neon One.',
    };
  }
}

/**
 * Syncs a member's Buddy Bubble and/or Custom Bubbles JSON directly to Neon One (Field 133).
 * Optionally also writes the reciprocal buddy entry onto targetAccountId's Neon Buddy Bubble field.
 */
export async function saveNeonBuddyBubble(
  accountId: string,
  payload: {
    buddies?: BuddyBubbleMember[];
    customBubbles?: CustomBubbleGroup[];
    reciprocalBuddy?: {
      targetAccountId: string;
      myProfile: BuddyBubbleMember;
    };
  }
): Promise<{
  success: boolean;
  reciprocalSynced?: boolean;
  error?: string;
}> {
  if (!accountId || isSandboxAccount(accountId)) {
    return { success: false };
  }
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/buddy-bubble/${encodeURIComponent(accountId)}`,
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
        error: data?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      reciprocalSynced: Boolean(data.reciprocalSynced),
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error saving Buddy Bubble to Neon One.',
    };
  }
}

/**
 * Staff-only: Connects two accounts in Neon One's "Secret Bubble" (Field 134) reciprocally.
 * Never modifies either member's user-generated Buddy Bubble (Field 133).
 */
export async function connectSecretBubble(
  input: SecretBubbleConnectInput
): Promise<SecretBubbleMutationResponse> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/secret-bubble/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to connect accounts (HTTP ${res.status}).`,
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error connecting Secret Bubble accounts.',
    };
  }
}

/**
 * Staff-only: Removes a Secret Bubble link from both Neon One accounts (Field 134).
 */
export async function disconnectSecretBubble(
  accountIdA: string,
  accountIdB: string
): Promise<SecretBubbleMutationResponse> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/secret-bubble/disconnect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountIdA, accountIdB }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to disconnect accounts (HTTP ${res.status}).`,
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error disconnecting Secret Bubble accounts.',
    };
  }
}

/**
 * Fetches all Neon One events (5m server-side cached) for Outreach Reports event targeting.
 */
export async function fetchOutreachEvents(
  forceRefresh = false
): Promise<{ success: boolean; events: OutreachEventOption[]; error?: string }> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/outreach/events${forceRefresh ? '?refresh=true' : ''}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        events: [],
        error: data?.error || `Failed to load Neon events (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      events: Array.isArray(data.events) ? data.events : [],
    };
  } catch (err: any) {
    return {
      success: false,
      events: [],
      error: err?.message || 'Network error fetching Neon events.',
    };
  }
}

/**
 * Fetches event registrations (with attended flags, excluding canceled/refunded) for selected Neon event IDs.
 */
export async function fetchOutreachEventRegistrations(
  eventIds: string[],
  forceRefresh = false
): Promise<{
  success: boolean;
  events: Record<string, OutreachEventRegistrationsBucket>;
  error?: string;
}> {
  const cleanIds = Array.from(new Set(eventIds.map((id) => String(id || '').trim()).filter(Boolean)));
  if (cleanIds.length === 0) {
    return { success: true, events: {} };
  }

  try {
    const params = new URLSearchParams({ eventIds: cleanIds.join(',') });
    if (forceRefresh) params.set('refresh', 'true');
    const res = await fetch(
      `${NEON_PROXY_URL}/api/outreach/events/registrations?${params.toString()}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        events: {},
        error: data?.error || `Failed to load event registrations (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      events: data.events || {},
    };
  } catch (err: any) {
    return {
      success: false,
      events: {},
      error: err?.message || 'Network error fetching event registrations.',
    };
  }
}

/**
 * Fetches all Clubs (combining Neon Club Check-In activities and active Neon Club Memberships)
 * grouped into Checked In This Week (Last 7 Days), Active Club Members (not checked in this week), Last 30 Days (8-30d), and Ever.
 */
export async function fetchOutreachClubs(
  forceRefresh = false
): Promise<{
  success: boolean;
  referenceDate?: string;
  clubs: OutreachClubBucket[];
  error?: string;
}> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/outreach/clubs${forceRefresh ? '?refresh=true' : ''}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        clubs: [],
        error: data?.error || `Failed to load Neon club report data (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      referenceDate: data.referenceDate || undefined,
      clubs: Array.isArray(data.clubs) ? data.clubs : [],
    };
  } catch (err: any) {
    return {
      success: false,
      clubs: [],
      error: err?.message || 'Network error fetching Neon club report data.',
    };
  }
}

/**
 * Bulk-updates one or more Neon One fields across multiple selected participants safely.
 */
export async function bulkUpdateRetentionParticipants(
  input: RetentionBulkUpdateInput
): Promise<RetentionBulkUpdateResponse> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/retention-reports/bulk-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      return {
        success: false,
        error: data?.error || `Bulk update failed (HTTP ${res.status}).`,
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error running bulk update in Neon One.',
    };
  }
}

// ==========================================
// APP FEEDBACK (BUG REPORTS & FEATURE IDEAS)
// ==========================================

export async function submitAppFeedback(
  input: CreateAppFeedbackInput
): Promise<{ success: boolean; storedInNeon?: boolean; item?: AppFeedbackItem; error?: string }> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to submit feedback (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      storedInNeon: Boolean(data.storedInNeon),
      item: data.item,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error submitting feedback.',
    };
  }
}

export async function fetchAppFeedback(
  forceRefresh = false
): Promise<{
  success: boolean;
  items: AppFeedbackItem[];
  openCount: number;
  totalCount: number;
  error?: string;
}> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/feedback${forceRefresh ? '?refresh=true' : ''}`,
      { cache: 'no-store' }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        items: [],
        openCount: 0,
        totalCount: 0,
        error: data?.error || `Failed to load feedback (HTTP ${res.status}).`,
      };
    }
    const items = Array.isArray(data.items) ? data.items : [];
    return {
      success: true,
      items,
      openCount: typeof data.openCount === 'number' ? data.openCount : items.filter((i: AppFeedbackItem) => i.status === 'open' || i.status === 'in_progress').length,
      totalCount: typeof data.totalCount === 'number' ? data.totalCount : items.length,
    };
  } catch (err: any) {
    return {
      success: false,
      items: [],
      openCount: 0,
      totalCount: 0,
      error: err?.message || 'Network error loading feedback.',
    };
  }
}

export async function updateAppFeedbackStatus(
  activityId: string,
  updates: { status?: AppFeedbackStatus; devNotes?: string }
): Promise<{ success: boolean; item?: AppFeedbackItem; error?: string }> {
  try {
    const res = await fetch(
      `${NEON_PROXY_URL}/api/feedback/${encodeURIComponent(activityId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to update feedback status (HTTP ${res.status}).`,
      };
    }
    return { success: true, item: data.item };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error updating feedback.',
    };
  }
}

/**
 * Staff-only: Creates a brand-new Neon One Individual Account (e.g. during a tour or walk-in)
 * with initial custom fields and an optional tour/intake activity attached to both the new
 * account and the staff member.
 */
export async function createStaffParticipantAccount(
  input: CreateStaffParticipantInput
): Promise<CreateStaffParticipantResponse> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/staff/accounts/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to create Neon One account (HTTP ${res.status}).`,
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error creating Neon One account.',
    };
  }
}

/**
 * Staff-only: Rewards Buddy Bucks to a participant in Neon One (Field 121) and logs a permanent
 * Neon One Activity attached to both the participant account and the awarding staff member.
 */
export async function rewardParticipantBuddyBucks(
  input: RewardBuddyBucksInput
): Promise<RewardBuddyBucksResponse> {
  try {
    const res = await fetch(`${NEON_PROXY_URL}/api/staff/buddy-bucks/reward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to reward Buddy Bucks (HTTP ${res.status}).`,
      };
    }
    if (typeof window !== 'undefined' && data.accountId && typeof data.newBalance === 'number') {
      try {
        localStorage.setItem(`sm_buddy_bucks_${data.accountId}`, String(data.newBalance));
      } catch (_) {}
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error rewarding Buddy Bucks.',
    };
  }
}

/**
 * Staff-only: Fetches the Staff Highlights report (Membership Changes, Funnel Stage Changes,
 * and Failed Transactions) from the Neon One backend proxy.
 */
export async function fetchStaffHighlights(
  forceRefresh = false
): Promise<{ success: boolean; data?: StaffHighlightsData; error?: string }> {
  try {
    const url = `${NEON_PROXY_URL}/api/staff/highlights${forceRefresh ? '?refresh=true' : ''}`;
    const res = await fetch(url, { cache: 'no-store' });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || `Failed to load Staff Highlights (HTTP ${res.status}).`,
      };
    }
    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error loading Staff Highlights.',
    };
  }
}
