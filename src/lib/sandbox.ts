import { MemberProfile, VolunteerSession, GiveGetSummary, BuddyBubbleMember, CustomBubbleGroup, CertificationRequest, MemberStatsBreakdown, StaffStatsLeaderboard } from './types';

export const SANDBOX_ACCOUNT_ID = 'sandbox-demo';
export const SANDBOX_TAP_CARD = 'DEMO-2026';
export const SANDBOX_CERT_REQUESTS_STORAGE_KEY = 'sm_sandbox_certification_requests';

/**
 * Checks whether a given account ID or card number belongs to the Sandbox Demo.
 */
export function isSandboxAccount(accountIdOrCard?: string | null): boolean {
  if (!accountIdOrCard) return false;
  const val = String(accountIdOrCard).trim().toUpperCase();
  return (
    val === 'SANDBOX-DEMO' ||
    val === 'SANDBOX' ||
    val === 'DEMO' ||
    val === 'DEMO-2026' ||
    val === 'TEST' ||
    val === 'SANDBOX_DEMO' ||
    val.startsWith('SANDBOX-')
  );
}

/**
 * Determines whether the active browser session is currently running in Sandbox Demo mode.
 */
export function isSandboxSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const isSandboxFlag = localStorage.getItem('sm_is_sandbox');
    const activeAcc = localStorage.getItem('sm_active_account_id');
    const activeCard = localStorage.getItem('sm_active_tap_card');
    return isSandboxFlag === 'true' || isSandboxAccount(activeAcc) || isSandboxAccount(activeCard);
  } catch (_) {
    return false;
  }
}

/**
 * Initial sample volunteer sessions for the Sandbox demonstration.
 */
export const INITIAL_SANDBOX_GIVE_GET_SESSIONS: VolunteerSession[] = [
  {
    id: 'demo-vol-1',
    accountId: SANDBOX_ACCOUNT_ID,
    date: '2026-11-05',
    hours: 4.0,
    category: 'Makerspace Maintenance',
    notes: 'Cleaned laser cutter optics and organized 3D print filament shelves',
    createdAt: '2026-11-05T18:00:00Z',
  },
  {
    id: 'demo-vol-2',
    accountId: SANDBOX_ACCOUNT_ID,
    date: '2026-11-12',
    hours: 3.5,
    category: 'Community Workshop Assistance',
    notes: 'Assisted instructor with intro to Arduino electronics workshop',
    createdAt: '2026-11-12T20:30:00Z',
  },
];

/**
 * Baseline Give/Get philanthropic and service summary for the Sandbox demonstration.
 */
export const INITIAL_SANDBOX_GIVE_GET_SUMMARY: GiveGetSummary = {
  accountId: SANDBOX_ACCOUNT_ID,
  hardCredit: 1250,
  softCredit: 500,
  volunteerHours: 25,
  hourlyRate: 10,
  volunteerValue: 250,
  totalGiveGet: 2000,
  currentYearHardCredit: 1250,
  currentYearSoftCredit: 500,
  sessions: INITIAL_SANDBOX_GIVE_GET_SESSIONS,
};

export const INITIAL_SANDBOX_REGISTERED_EVENT_IDS = ['demo-intro-workshop'];

/**
 * Rich realistic stats breakdown for the Sandbox Demo profile ("Jordan Taylor").
 */
export function getSandboxMemberStats(): MemberStatsBreakdown {
  const now = new Date();
  const year = now.getFullYear();
  const yy = String(year).slice(-2);
  const lastVisitIso = `${year}-11-18`;
  return {
    accountId: SANDBOX_ACCOUNT_ID,
    year,
    fetchedAt: now.toISOString(),
    thisYear: {
      amountDonated: 1250,
      donationCount: 4,
      eventsAttended: 7,
      spaceVisits: 34,
      clubCheckInsTotal: 22,
      clubBreakdown: [
        {
          clubId: 'electronics club',
          clubName: 'Electronics Club',
          count: 11,
          lastDate: `${year}-11-14`,
          lastDateFormatted: `11-14-${yy}`,
        },
        {
          clubId: 'ttrpg club',
          clubName: 'TTRPG Club',
          count: 7,
          lastDate: `${year}-11-17`,
          lastDateFormatted: `11-17-${yy}`,
        },
        {
          clubId: 'cosplay club',
          clubName: 'Cosplay Club',
          count: 4,
          lastDate: `${year}-11-11`,
          lastDateFormatted: `11-11-${yy}`,
        },
      ],
      favoriteClub: { clubName: 'Electronics Club', count: 11 },
      mostActiveDayOfWeek: { dayName: 'Thursdays', shortLabel: 'Thu', count: 12 },
      avgVisitsPerMonth: 3.4,
      monthsInAverageDenominator: 10,
    },
    allTime: {
      amountDonated: 1650,
      donationCount: 6,
      eventsAttended: 11,
      spaceVisits: 46,
      clubCheckInsTotal: 31,
      clubBreakdown: [
        {
          clubId: 'electronics club',
          clubName: 'Electronics Club',
          count: 15,
          lastDate: `${year}-11-14`,
          lastDateFormatted: `11-14-${yy}`,
        },
        {
          clubId: 'ttrpg club',
          clubName: 'TTRPG Club',
          count: 10,
          lastDate: `${year}-11-17`,
          lastDateFormatted: `11-17-${yy}`,
        },
        {
          clubId: 'cosplay club',
          clubName: 'Cosplay Club',
          count: 6,
          lastDate: `${year}-11-11`,
          lastDateFormatted: `11-11-${yy}`,
        },
      ],
      favoriteClub: { clubName: 'Electronics Club', count: 15 },
      mostActiveDayOfWeek: { dayName: 'Thursdays', shortLabel: 'Thu', count: 16 },
      avgVisitsPerMonth: 4.2,
      monthsInAverageDenominator: 11,
    },
    membership: {
      activeMonthsAllTime: 11,
      activeMonthsThisYear: 10,
      displayLabel: '11 months',
      totalActiveDaysAllTime: 335,
      isCurrentlyActive: true,
      currentTierName: 'Community Pro Maker',
      memberSinceDate: `${year}-01-16`,
      memberSinceFormatted: `Jan ${year}`,
      termCount: 11,
    },
    lastVisitDate: lastVisitIso,
    lastVisitFormatted: `11-18-${yy}`,
    daysSinceLastVisit: 2,
    firstVisitDate: `${year}-01-18`,
    upcomingEventsCount: 1,
    volunteerHours: 25,
    volunteerHoursThisYear: 7.5,
    certifications: [...INITIAL_SANDBOX_MEMBER.certifications],
    certifiedToolCount: INITIAL_SANDBOX_MEMBER.certifications.length,
    rankings: {
      thisYear: {
        amountDonated: { rank: 3, totalParticipants: 42, percentile: 8, tier: 'top3', label: 'Top 3' },
        eventsAttended: { rank: 8, totalParticipants: 64, percentile: 13, tier: 'top10', label: 'Top 8' },
        spaceVisits: { rank: 14, totalParticipants: 92, percentile: 16, tier: 'top25pct', label: 'Top 16%' },
        clubCheckInsTotal: { rank: 5, totalParticipants: 48, percentile: 11, tier: 'top10', label: 'Top 5' },
        clubs: {
          'electronics club': { rank: 1, totalParticipants: 18, percentile: 6, tier: 'top1', label: '#1' },
          'ttrpg club': { rank: 4, totalParticipants: 22, percentile: 19, tier: 'top10', label: 'Top 4' },
        },
      },
      allTime: {
        amountDonated: { rank: 2, totalParticipants: 56, percentile: 4, tier: 'top3', label: 'Top 2' },
        eventsAttended: { rank: 6, totalParticipants: 85, percentile: 8, tier: 'top10', label: 'Top 6' },
        spaceVisits: { rank: 11, totalParticipants: 120, percentile: 10, tier: 'top25pct', label: 'Top 10%' },
        clubCheckInsTotal: { rank: 4, totalParticipants: 62, percentile: 7, tier: 'top10', label: 'Top 4' },
        clubs: {
          'electronics club': { rank: 1, totalParticipants: 24, percentile: 5, tier: 'top1', label: '#1' },
          'ttrpg club': { rank: 3, totalParticipants: 28, percentile: 11, tier: 'top3', label: 'Top 3' },
        },
      },
      volunteerHours: { rank: 4, totalParticipants: 19, percentile: 22, tier: 'top10', label: 'Top 4' },
    },
  };
}

/**
 * Sample Top-10 Leaderboard data for Sandbox Demo mode.
 */
export function getSandboxStaffLeaderboard(): StaffStatsLeaderboard {
  const now = new Date();
  const year = now.getFullYear();
  const demoEntries = (vals: number[]) =>
    vals.map((value, idx) => ({
      rank: idx + 1,
      accountId: idx === 0 ? SANDBOX_ACCOUNT_ID : `demo-member-${idx + 1}`,
      name: [
        'Jordan Taylor',
        'Alex River',
        'Sam Spark',
        'Maya Chen',
        'Casey Nova',
        'Devon Brooks',
        'Riley Park',
        'Morgan Vance',
        'Avery Quinn',
        'Skyler Hayes',
      ][idx],
      membershipStatus: idx < 8 ? 'Active' : 'Inactive',
      value,
    }));

  return {
    generatedAt: now.toISOString(),
    year,
    referenceDate: `${year}-11-18`,
    thisYear: {
      amountDonated: { totalParticipants: 42, entries: demoEntries([2500, 1800, 1250, 950, 750, 600, 500, 400, 325, 250]) },
      eventsAttended: { totalParticipants: 64, entries: demoEntries([14, 12, 11, 10, 9, 8, 7, 7, 6, 5]) },
      spaceVisits: { totalParticipants: 92, entries: demoEntries([62, 54, 49, 44, 41, 38, 36, 34, 31, 29]) },
      clubCheckInsTotal: { totalParticipants: 48, entries: demoEntries([36, 31, 27, 24, 22, 19, 17, 15, 14, 12]) },
      clubs: [
        {
          clubId: 'electronics club',
          clubName: 'Electronics Club',
          totalParticipants: 18,
          entries: demoEntries([16, 14, 12, 11, 9, 8, 7, 6, 5, 4]),
        },
        {
          clubId: 'cosplay club',
          clubName: 'Cosplay Club',
          totalParticipants: 22,
          entries: demoEntries([18, 15, 13, 11, 10, 9, 8, 7, 6, 5]),
        },
        {
          clubId: 'ttrpg club',
          clubName: 'TTRPG Club',
          totalParticipants: 20,
          entries: demoEntries([15, 13, 12, 10, 9, 8, 7, 6, 5, 4]),
        },
      ],
    },
    allTime: {
      amountDonated: { totalParticipants: 56, entries: demoEntries([4200, 2950, 1650, 1400, 1100, 950, 825, 700, 600, 500]) },
      eventsAttended: { totalParticipants: 85, entries: demoEntries([22, 19, 17, 15, 14, 12, 11, 10, 9, 8]) },
      spaceVisits: { totalParticipants: 120, entries: demoEntries([98, 86, 77, 71, 64, 58, 52, 46, 43, 39]) },
      clubCheckInsTotal: { totalParticipants: 62, entries: demoEntries([54, 48, 42, 37, 31, 28, 25, 22, 19, 17]) },
      clubs: [
        {
          clubId: 'electronics club',
          clubName: 'Electronics Club',
          totalParticipants: 24,
          entries: demoEntries([25, 21, 18, 15, 13, 12, 10, 9, 8, 7]),
        },
        {
          clubId: 'cosplay club',
          clubName: 'Cosplay Club',
          totalParticipants: 28,
          entries: demoEntries([27, 23, 20, 17, 15, 13, 11, 10, 9, 8]),
        },
        {
          clubId: 'ttrpg club',
          clubName: 'TTRPG Club',
          totalParticipants: 26,
          entries: demoEntries([22, 19, 16, 14, 12, 11, 9, 8, 7, 6]),
        },
      ],
    },
    volunteerHours: { totalParticipants: 19, entries: demoEntries([64, 48, 36, 25, 21, 18, 15, 12, 10, 8]) },
  };
}

/**
 * Pre-populated friendly makers in the Sandbox Buddy Bubble for demonstrations.
 */
export const INITIAL_SANDBOX_BUDDIES: BuddyBubbleMember[] = [
  {
    accountId: 'demo-buddy-sam',
    name: 'Sam Spark',
    preferredName: 'Sam',
    pronouns: 'He/Him',
    tapCard: '20260001',
    level: 4,
    levelBadge: '⚙️',
    levelTitle: 'Tinkerer',
    interests: ['Robotics', 'Electronics', '3D Printing'],
    buddyAvatar: JSON.stringify({
      bodyColor: '#f783ac',
      eyeStyle: 'wink',
      mouthStyle: 'open',
      hat: 'cap',
      accessory: 'soldering_iron',
    }),
    addedAt: '2026-11-10T14:20:00Z',
    lastCheeredAt: '2026-11-16T10:15:00Z',
  },
  {
    accountId: 'demo-buddy-alex',
    name: 'Alex River',
    preferredName: 'Alex',
    pronouns: 'She/Her',
    tapCard: '20260002',
    level: 6,
    levelBadge: '🚀',
    levelTitle: 'Pro Maker',
    interests: ['Woodworking', 'Laser Cutting', 'Tabletop Gaming'],
    buddyAvatar: JSON.stringify({
      bodyColor: '#ffd43b',
      eyeStyle: 'glasses',
      mouthStyle: 'smile',
      hat: 'beanie',
      clothes: 'flannel',
    }),
    addedAt: '2026-11-12T16:45:00Z',
    lastCheeredAt: '2026-11-17T18:30:00Z',
    isFavorite: true,
    bubbleIds: ['demo-bubble-dnd'],
  },
  {
    accountId: 'demo-buddy-maya',
    name: 'Maya Chen',
    preferredName: 'Maya',
    pronouns: 'They/Them',
    tapCard: '20260003',
    level: 2,
    levelBadge: '🌱',
    levelTitle: 'Novice Maker',
    interests: ['Vinyl Cutting', '3D Printing', 'Cosplay'],
    buddyAvatar: JSON.stringify({
      bodyColor: '#69db7c',
      eyeStyle: 'star',
      mouthStyle: 'grin',
      hat: 'wizard_hat',
    }),
    addedAt: '2026-11-15T09:10:00Z',
    bubbleIds: ['demo-bubble-denim'],
  },
];

/**
 * Initial custom maker bubbles for the Sandbox demonstration.
 */
export const INITIAL_SANDBOX_CUSTOM_BUBBLES: CustomBubbleGroup[] = [
  {
    id: 'demo-bubble-dnd',
    name: 'D&D Club',
    description: 'Tabletop RPG makers, miniature painters & dungeon masters!',
    icon: '🐉',
    color: '#ef4444',
    creatorAccountId: SANDBOX_ACCOUNT_ID,
    adminAccountIds: [SANDBOX_ACCOUNT_ID, 'demo-buddy-alex'],
    memberAccountIds: [SANDBOX_ACCOUNT_ID, 'demo-buddy-alex', 'demo-buddy-sam'],
    buddyBucks: 25,
    checkIns: [
      {
        date: '2026-11-18',
        checkedInAccountIds: [SANDBOX_ACCOUNT_ID, 'demo-buddy-alex', 'demo-buddy-sam'],
        fullPartyBonusAwarded: true,
        checkInTimestamps: {
          [SANDBOX_ACCOUNT_ID]: '2026-11-18T14:15:00Z',
          'demo-buddy-alex': '2026-11-18T14:20:00Z',
          'demo-buddy-sam': '2026-11-18T14:25:00Z',
        },
      },
    ],
    createdAt: '2026-11-10T12:00:00Z',
    updatedAt: '2026-11-16T14:00:00Z',
  },
  {
    id: 'demo-bubble-denim',
    name: 'Denim Jacket Squad',
    description: 'Custom embroidered patches, fabric dyeing & wearable tech',
    icon: '🧥',
    color: '#344ea2',
    creatorAccountId: 'demo-buddy-maya',
    adminAccountIds: ['demo-buddy-maya'],
    memberAccountIds: ['demo-buddy-maya', SANDBOX_ACCOUNT_ID],
    buddyBucks: 10,
    checkIns: [],
    createdAt: '2026-11-14T10:00:00Z',
    updatedAt: '2026-11-15T16:00:00Z',
  },
];

/**
 * Initial sample tool certification requests for the Sandbox demonstration.
 */
export const INITIAL_SANDBOX_CERTIFICATION_REQUESTS: CertificationRequest[] = [
  {
    id: 'cert_req_demo_1',
    accountId: 'demo-buddy-alex',
    memberName: 'Alex Rivera',
    memberEmail: 'alex.rivera@demo-maker.com',
    tapCard: '1414309467',
    toolId: 'laser-cutting',
    toolName: 'Laser Cutting',
    category: 'Digital Fabrication',
    level: 'Advanced',
    certificationString: 'Laser Cutting (Advanced)',
    memberNote: 'Completed the rotary attachment and 80W acrylic deep-cut checkout with Ben on Tuesday.',
    requestedAt: '2026-11-20T14:30:00Z',
    status: 'pending',
  },
  {
    id: 'cert_req_demo_2',
    accountId: 'demo-buddy-sam',
    memberName: 'Sam Chen',
    memberEmail: 'sam.chen@demo-maker.com',
    tapCard: '1414309468',
    toolId: 'cnc-routing',
    toolName: 'CNC Routing',
    category: 'Digital Fabrication',
    level: 'Beginner',
    certificationString: 'CNC Routing',
    memberNote: 'Attended the Shapeoko 4 introductory workshop and safety checkout on Saturday.',
    requestedAt: '2026-11-21T10:15:00Z',
    status: 'pending',
  },
  {
    id: 'cert_req_demo_3',
    accountId: SANDBOX_ACCOUNT_ID,
    memberName: 'Jordan Taylor',
    memberEmail: 'jordan.taylor@demo-partner.com',
    tapCard: SANDBOX_TAP_CARD,
    toolId: 'machine-sewing',
    toolName: 'Machine Sewing',
    category: 'Textiles',
    level: 'Beginner',
    certificationString: 'Machine Sewing',
    memberNote: 'Reviewed heavy canvas stitch settings and bobbin winding with Chelsea.',
    requestedAt: '2026-11-19T16:00:00Z',
    status: 'approved',
    reviewedAt: '2026-11-20T09:00:00Z',
    reviewedBy: 'Ilana Jaffe-Lewis',
    adminFeedback: 'Great work! You are all set to use the sewing machines.',
  },
];

const SANDBOX_CERT_REQUEST_IDS = new Set(
  INITIAL_SANDBOX_CERTIFICATION_REQUESTS.map((r) => r.id.toLowerCase())
);

/**
 * Checks whether a certification request is seeded/test data belonging to Sandbox Demo mode.
 */
export function isSandboxCertificationRequest(
  req: Partial<CertificationRequest> | null | undefined
): boolean {
  if (!req) return false;
  const id = String(req.id || '').trim().toLowerCase();
  const accountId = String(req.accountId || '').trim().toLowerCase();
  const email = String(req.memberEmail || '').trim().toLowerCase();

  return (
    SANDBOX_CERT_REQUEST_IDS.has(id) ||
    id.startsWith('cert_req_demo_') ||
    isSandboxAccount(req.accountId) ||
    isSandboxAccount(req.tapCard) ||
    accountId.startsWith('demo-buddy-') ||
    email.endsWith('@demo-maker.com') ||
    email.endsWith('@demo-partner.com')
  );
}

/**
 * Rich pristine member profile for interactive business demonstrations.
 */
export const INITIAL_SANDBOX_MEMBER: MemberProfile = {
  accountId: SANDBOX_ACCOUNT_ID,
  tapCard: SANDBOX_TAP_CARD,
  firstName: 'Jordan',
  lastName: 'Taylor',
  preferredName: 'Jordan',
  gender: 'They/Them',
  genderCode: 'NB',
  pronouns: 'They/Them',
  name: 'Jordan Taylor',
  email: 'jordan.taylor@demo-partner.com',
  phone: '(555) 234-5678',
  membershipTier: 'Community Pro Maker',
  membershipStatus: 'Active',
  certifications: [
    'Laser Cutter (CO2 80W)',
    '3D Printing (FDM / Bambu Lab)',
    'Woodshop Safety & Table Saw',
    'Electronics & Soldering Bench',
    'Vinyl Cutter & Heat Press',
  ],
  interests: [
    '3D Printing',
    'Laser Cutting',
    'Woodworking',
    'Electronics',
    'Tabletop Gaming',
    'Robotics',
  ],
  customInterests: 'Rapid prototyping, smart home gadgets & cosplay prop design',
  storeBalance: 25.0, // $25.00 preloaded credit for trying store checkouts
  buddyBucks: 175, // 175 BB for customizing the Buddy in Buddy Builder
  buddyCount: 3, // 3 friends in the Buddy Bubble
  xp: 420, // 420 XP (Level 3 Apprentice Tinkerer ⚙️)
  level: 3,
  levelTitle: 'Apprentice Tinkerer',
  levelBadge: '⚙️',
  levelReward: '50 Buddy Bucks + Laser Cutter badge',
  portalMedia: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
  isBoardMember: true, // Gives access to explore the Give/Get philanthropic tab under Impact
  isVolunteer: true, // Gives access to Volunteer hours tracking tab under Impact
  isSystemUser: false,
  isAppDeveloper: false,
  hardCreditDonations: 1250,
  softCreditDonations: 500,
  volunteerHours: 25,
  giveGetTotal: 2000,
  buddyAvatar: JSON.stringify({
    bodyColor: '#3bc0cd',
    eyeStyle: 'happy',
    mouthStyle: 'smile',
    clothes: 'apron',
    hat: 'goggles',
    shoes: 'sneakers',
    accessory: 'wrench',
    updatedAt: new Date().toISOString(),
  }),
};

/**
 * Wipes every sandbox-specific key and temporary changes from browser storage.
 */
export function clearSandboxData(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.includes('sandbox-demo') ||
          key.includes('DEMO-2026') ||
          key.includes('sm_sandbox_') ||
          key.includes('sm_is_sandbox'))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    try {
      sessionStorage.clear();
    } catch (_) {}
  } catch (_) {}
}

/**
 * Initializes a fresh pristine sandbox session.
 */
export function initSandboxSession(): MemberProfile {
  if (typeof window !== 'undefined') {
    clearSandboxData();
    try {
      localStorage.setItem('sm_is_sandbox', 'true');
      localStorage.setItem('sm_active_account_id', SANDBOX_ACCOUNT_ID);
      localStorage.setItem('sm_active_tap_card', SANDBOX_TAP_CARD);
      localStorage.setItem(`sm_profile_${SANDBOX_ACCOUNT_ID}`, JSON.stringify(INITIAL_SANDBOX_MEMBER));
      localStorage.setItem(`sm_profile_${SANDBOX_TAP_CARD}`, JSON.stringify(INITIAL_SANDBOX_MEMBER));
      localStorage.setItem(`sm_balance_${SANDBOX_ACCOUNT_ID}`, INITIAL_SANDBOX_MEMBER.storeBalance!.toFixed(2));
      localStorage.setItem(`sm_buddy_bucks_${SANDBOX_ACCOUNT_ID}`, String(INITIAL_SANDBOX_MEMBER.buddyBucks));
      localStorage.setItem(`sm_xp_total_${SANDBOX_ACCOUNT_ID}`, String(INITIAL_SANDBOX_MEMBER.xp));
      if (INITIAL_SANDBOX_MEMBER.buddyAvatar) {
        localStorage.setItem(`sm_buddy_avatar_${SANDBOX_ACCOUNT_ID}`, INITIAL_SANDBOX_MEMBER.buddyAvatar);
      }
      localStorage.setItem(
        `sm_give_get_sessions_${SANDBOX_ACCOUNT_ID}`,
        JSON.stringify(INITIAL_SANDBOX_GIVE_GET_SESSIONS)
      );
      localStorage.setItem(
        `sm_event_registrations_${SANDBOX_ACCOUNT_ID}`,
        JSON.stringify(INITIAL_SANDBOX_REGISTERED_EVENT_IDS)
      );
      localStorage.setItem(
        `sm_custom_bubbles_${SANDBOX_ACCOUNT_ID}`,
        JSON.stringify(INITIAL_SANDBOX_CUSTOM_BUBBLES)
      );
      localStorage.setItem(
        SANDBOX_CERT_REQUESTS_STORAGE_KEY,
        JSON.stringify(INITIAL_SANDBOX_CERTIFICATION_REQUESTS)
      );
    } catch (_) {}
  }
  return { ...INITIAL_SANDBOX_MEMBER };
}

/**
 * Resets sandbox demo back to pristine state without leaving the page.
 */
export function resetSandboxData(): MemberProfile {
  const fresh = initSandboxSession();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sm_balance_updated', { detail: { newBalance: fresh.storeBalance } }));
    window.dispatchEvent(new CustomEvent('sm_buddy_bucks_updated', { detail: fresh.buddyBucks }));
    window.dispatchEvent(new CustomEvent('sm_cert_requests_updated', { detail: INITIAL_SANDBOX_CERTIFICATION_REQUESTS }));
    if (fresh.buddyAvatar) {
      window.dispatchEvent(new CustomEvent('sm_buddy_updated', { detail: fresh.buddyAvatar }));
    }
    window.dispatchEvent(
      new CustomEvent('sm_xp_awarded', {
        detail: {
          accountId: SANDBOX_ACCOUNT_ID,
          ruleId: 'reset',
          activityName: 'Sandbox Reset',
          xpEarned: 0,
          newTotalXp: fresh.xp,
          oldLevel: fresh.level,
          newLevel: fresh.level,
          leveledUp: false,
          levelTitle: fresh.levelTitle,
          levelBadge: fresh.levelBadge,
        },
      })
    );
  }
  return fresh;
}
