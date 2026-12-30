export interface MemberProfile {
  accountId?: string;
  tapCard: string;
  firstName: string;
  lastName: string;
  preferredName?: string;
  gender?: string;          // Neon One Primary Contact Gender description (e.g. "He/Him")
  genderCode?: string;      // Neon One Primary Contact Gender code (e.g. "HH")
  pronouns?: string;        // Display label for Pronouns (mapped from Gender)
  name: string;             // Full name: e.g. "Benyomin Braunstein"
  email: string;
  phone: string;
  membershipTier: string;
  membershipStatus?: string;// e.g. "Active", "Inactive", "None"
  certifications: string[]; // List field in Neon One: "Certifications" (ID 116)
  portalMedia?: string;     // Single-line text field in Neon One: "Portal Media" (ID 117)
  interests?: string[];     // Multi-select field in Neon One: "Interests" (ID 81)
  customInterests?: string; // Single-line text field in Neon One: "Custom Interests" (ID 83)
  isSystemUser?: boolean;   // Active Neon One CRM System User (Staff access)
  isAppDeveloper?: boolean; // Neon One "App Developer" Custom Field 118 (Dev access)
  storeBalance?: number;    // Neon One Store / Wallet Balance (Positive = prepaid credits, Negative = tab)
  xp?: number;              // Experience points (synced with Neon Custom Field "XP" or local storage)
  level?: number;           // Current Level (1-10+)
  levelTitle?: string;      // Current Title (configured via Level Tiers module, e.g. "Level 1", "Level 2")
  levelBadge?: string;      // Current Badge emoji (e.g. "🌱", "⚙️")
  levelReward?: string;     // Reward / Perk unlocked at this level
  buddyAvatar?: string;     // Neon One Buddy Avatar JSON config string
  buddyBucks?: number;      // Neon One Buddy Bucks in-app currency balance
  buddyCount?: number;      // Number of friends in Member's Buddy Bubble
  isBoardMember?: boolean;  // Neon One "Board Member" Custom Field 123 (Give/Get access)
  isVolunteer?: boolean;    // Neon One "Volunteer" Custom Field (Volunteer Hours tracking access)
  hardCreditDonations?: number; // Total direct donations
  softCreditDonations?: number; // Total influenced/soft-credit donations
  volunteerHours?: number;      // Self-reported volunteer/service hours
  giveGetTotal?: number;        // hardCredit + softCredit + (volunteerHours * $10)
  // Retention Funnel & Outreach Custom Fields (Neon One Fields 126–130)
  verified?: VerifiedStatus;
  funnelStage?: FunnelStage;
  leadStatus?: LeadStatus;
  outreachCooldownUntil?: string;
  photoAlbumUrl?: string;
  staffNotes?: string;
  minor?: MinorStatus;
  pointOfContact?: string;
  specialInterests?: string[];
}

export interface VolunteerSession {
  id: string;
  accountId: string;
  date: string;              // YYYY-MM-DD
  hours: number;             // e.g. 2.5
  category: string;          // e.g. "Board Meeting", "Committee Work", "Fundraising", "Space Maintenance"
  notes?: string;
  createdAt: string;
  activityId?: string;       // Synced Neon One CRM Activity ID
}

export interface GiveGetServiceCategory {
  id: string;
  label: string;
  icon?: string;
  isDefault?: boolean;
}

export interface GiveGetSummary {
  accountId: string;
  hardCredit: number;
  softCredit: number;
  volunteerHours: number;
  hourlyRate: number;        // default $10.00 / hr
  volunteerValue: number;    // volunteerHours * hourlyRate
  totalGiveGet: number;      // hardCredit + softCredit + volunteerValue
  currentYearHardCredit?: number;
  currentYearSoftCredit?: number;
  excludedStoreDonationsTotal?: number; // Store purchases / top-ups excluded from philanthropic Give/Get
  sessions: VolunteerSession[];
}

export interface CommunityAnnouncement {
  id: string;
  title: string;
  message: string;
  author?: string;
  updatedAt: string;
  active?: boolean;
}

/**
 * Returns the name to use when addressing the user, prioritizing Preferred Name
 */
export function getGreetingName(member: MemberProfile | null | undefined): string {
  if (!member) return 'Member';
  if (member.preferredName && member.preferredName.trim()) {
    return member.preferredName.trim();
  }
  if (member.firstName && member.firstName.trim()) {
    return member.firstName.trim();
  }
  return member.name || 'Member';
}

export interface TapCardMedia {
  cardId: string;
  title: string;
  type: 'video' | 'image';
  filePath: string;
  updatedAt: string;
}

export interface GameRoomPreset {
  id: string;
  name: string;
  description: string;
  lightingName: string;
  lightingHex: string;
  brightness?: number;
  windowMedia: string;
  windowMediaUrl?: string;
  frameMedia: string;
  frameMediaUrl?: string;
  tableMedia: string;
  tableMediaUrl?: string;
  // Optional per-preset display overlays
  showWindowMullions?: boolean;
  tableGridEnabled?: boolean;
  tableGridShape?: 'square' | 'hex';
  tableGridColor?: string;
  tableWhiteBorder?: boolean | null;
  tag: string;
  cardId?: string;
  uploaderName?: string;
  visibility?: 'public' | 'private';
  isCustom?: boolean;
  createdAt?: string;
}

export interface GameRoomDisplayStatus {
  windowTv: { online: boolean; currentScene: string };
  pictureFrame: { online: boolean; currentScene: string };
  tableProjector: { online: boolean; currentScene: string };
}

export interface GameRoomMediaItem {
  id: string;
  fileId?: string;
  cardId: string;
  uploaderName?: string;
  title: string;
  type: 'map' | 'image' | 'video' | 'portrait';
  targetScreen: 'table' | 'window' | 'frame';
  visibility?: 'private' | 'public';
  url: string;
  downloadUrl?: string;
  timestamp: string;
}

export interface NeonPropertyItem {
  id: string;
  name: string;
  status?: string;
}


export interface NeonSystemUser {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
}

export interface CreateActivityInput {
  subject: string;
  statusId?: string;
  priority?: 'High' | 'Normal' | 'Low';
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  typeId?: string;
  systemUserId?: string;
  systemUserIds?: string[];
  accountId?: string;
  accountIds?: string[];
  note?: string;
}

export interface PortalPhotoRecord {
  id: string;
  cardId: string;
  rawCardId?: string;
  cardIds?: string[];
  url: string;
  fileId?: string;
  downloadUrl?: string;
  timestamp: string;
}

export interface StoreItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description?: string;
  icon?: string;
}

export interface StoreCartItem {
  item: StoreItem;
  quantity: number;
}

export interface StoreTransaction {
  id: string;
  timestamp: string;
  accountId: string;
  memberName: string;
  items: Array<{ id: string; name: string; price: number; quantity: number }>;
  totalAmount: number;
  previousBalance: number;
  newBalance: number;
}

export interface XpLevelTier {
  level: number;
  title: string;
  minXp: number;
  badgeEmoji: string;
  reward: string;
  description?: string;
}

export interface XpActivityRule {
  id: string;
  name: string;
  description: string;
  xpReward: number;
  icon: string;
  category: 'app' | 'space' | 'events' | 'community';
  enabled: boolean;
  cooldown?: 'once' | 'daily' | 'unlimited';
}

export interface XpAuditRecord {
  id: string;
  ruleId: string;
  activityName: string;
  xpEarned: number;
  timestamp: string;
  note?: string;
}

export interface XpAwardEventDetail {
  accountId: string;
  ruleId: string;
  activityName: string;
  xpEarned: number;
  newTotalXp: number;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  levelTitle: string;
  levelBadge: string;
  rewardUnlocked?: string;
  note?: string;
}

export interface PortalDoorSettings {
  contestMode: boolean;
  digitalBackground: boolean;
  sound: boolean;
  photoboothMode: boolean;
  impactMode?: boolean;
  activeProfileCardId?: string;
  updatedAt?: string;
  updatedBy?: string;
}

// ==========================================
// BUDDY BUILDER & BUDDY BUCKS TYPES
// ==========================================

export type BuddyLayerCategory = string;

export interface BuddyItem {
  id: string;
  name: string;
  category: BuddyLayerCategory;
  assetUrl: string;          // Transparent PNG / SVG (relative or data URL)
  thumbnailUrl?: string;     // Small thumbnail icon
  zIndex: number;            // Layer stack order
  price: number;             // In Buddy Bucks (0 = Free Starter item)
  requiredLevel?: number;    // Optional XP rank unlock milestone
  description?: string;
  artist?: string;           // Artist attribution / creator name
  isCustom?: boolean;        // Uploaded via Developer Module or community
  colorPicker?: boolean;     // True if item is a white silhouette/line art that supports dynamic color picking
}

export interface BuddyEquippedLayers {
  [category: string]: string | undefined;
}

export interface BuddyConfig {
  baseColor: string;         // 'cyan' | 'orange' | 'dark-blue' | 'green' | 'purple' | hex
  equipped: BuddyEquippedLayers;
  unlockedItemIds: string[]; // List of unlocked / purchased item IDs
  equippedColors?: Record<string, string>; // Category or Item ID -> custom hex color
  updatedAt?: string;
}

// ==========================================
// IMPACT & FUNDRAISING CAMPAIGN TYPES
// ==========================================

export interface ImpactCampaignSettings {
  enabled: boolean;
  campaignId: string;
  campaignName: string;
  goalAmount: number;
  raisedAmount: number;
  pledgedAmount?: number;
  donorCount?: number;
  pledgeCount?: number;
  donationFormUrl: string;
  headline?: string;
  description?: string;
  thermometerColor?: string;
  primaryColor?: string;
  endDate?: string;
  useLiveNeonStats: boolean;
  autoSyncNeon?: boolean;
  buddyBucksRewardRatio?: number; // Ratio of Buddy Bucks awarded per dollar donated (default: 1)
  updatedAt?: string;
}

export interface GivingTuesdayCreditResult {
  newCreditedBucks: number;
  totalDonated: number;
  newDonationIds: string[];
  alreadyCreditedDonationIds: string[];
}

export interface NeonCampaignSummary {
  id: string;
  name: string;
  status: string;
  code?: string;
  isDefault?: boolean | null;
}

export interface NeonCampaignDetail {
  id: string;
  name: string;
  code?: string;
  goal?: number | null;
  donationFormUrl?: string;
  campaignPageUrl?: string;
  statistics?: {
    donationCount?: number;
    donationAmount?: number;
    pledgeCount?: number;
    pledgeAmount?: number;
    grandTotal?: number;
  };
  startDate?: string;
  endDate?: string;
  status?: string;
}

// ==========================================
// BUDDY BUBBLE (PROXIMITY FRIEND PAIRING)
// ==========================================

export interface BuddyBubbleMember {
  accountId: string;
  name: string;
  preferredName?: string;
  pronouns?: string;
  tapCard?: string;
  buddyAvatar?: string;       // JSON string config for BuddyCanvas mascot
  level?: number;
  levelBadge?: string;        // e.g. "🌱", "⚙️", "🚀"
  levelTitle?: string;        // e.g. "Tinkerer", "Pro Maker"
  interests?: string[];       // Member maker interests
  addedAt: string;            // ISO timestamp
  lastCheeredAt?: string;     // ISO timestamp of last bubble blow / high-five
  isFavorite?: boolean;
  bubbleIds?: string[];       // IDs of custom bubbles this buddy is assigned to
}

export interface BuddyBubbleState {
  accountId: string;
  buddies: BuddyBubbleMember[];
  updatedAt: string;
}

export type BuiltInBubbleId = 'big-bubble' | 'best-buddies';

export interface BubbleDailyCheckInRecord {
  date: string;                       // "YYYY-MM-DD" local calendar date
  checkedInAccountIds: string[];      // Members who checked in on this date
  fullPartyBonusAwarded: boolean;     // Whether 100% full-party bonus was already granted today
  checkInTimestamps?: Record<string, string>; // accountId -> ISO timestamp
}

export interface CustomBubbleGroup {
  id: string;                 // Unique identifier: "bubble_grp_<timestamp>_<rand>"
  name: string;               // e.g. "D&D Club", "Denim Jacket Squad"
  description?: string;       // e.g. "Roll for initiative every Thursday!"
  icon: string;               // Emoji icon: "🐉", "🧥", "🤖", "🧶", "🎨", "🚀"
  color?: string;             // Accent theme color
  creatorAccountId: string;   // Account ID of bubble creator
  adminAccountIds: string[];  // Account IDs with admin privileges
  memberAccountIds: string[]; // Account IDs of all members in this bubble
  buddyBucks?: number;        // Shared Bubble Wallet treasury balance (starts at 0)
  checkIns?: BubbleDailyCheckInRecord[]; // In-person daily attendance history
  createdAt: string;          // ISO timestamp
  updatedAt: string;          // ISO timestamp
}

export interface BubbleJoinInvite {
  bubbleId: string;
  name: string;
  icon: string;
  description?: string;
  inviterName: string;
  inviterAccountId: string;
}

// ==========================================
// TOOL CERTIFICATION REQUESTS
// ==========================================

export type CertificationRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CertificationRequest {
  id: string;                      // "cert_req_<timestamp>_<random>"
  accountId: string;               // Constituent Account ID
  memberName: string;              // Member Name (e.g. "Jordan Taylor")
  memberEmail?: string;
  tapCard?: string;                // 10-digit NFC Tap Card
  
  // Tool & Certification Details
  toolId: string;                  // Canonical tool slug (e.g. "laser-cutting")
  toolName: string;                // e.g. "Laser Cutting"
  category: string;                // e.g. "Digital Fabrication"
  level: 'Beginner' | 'Advanced';  // Beginner (base tool) or Advanced (+)
  certificationString: string;     // Exact string added to profile: e.g. "Laser Cutting" or "Laser Cutting (Advanced)"
  
  // Justification & Audit
  memberNote?: string;             // Member's training evidence or workshop note
  requestedAt: string;             // ISO timestamp
  
  // Review Details
  status: CertificationRequestStatus;
  reviewedAt?: string;             // ISO timestamp
  reviewedBy?: string;             // Admin name / ID
  adminFeedback?: string;          // Staff notes / decline explanation
}

// ==========================================
// DUAL-MONITOR KIOSK & AMBIENT DISPLAY
// ==========================================

export interface KioskDisplaySettings {
  enabled: boolean;
  googlePhotosAlbumUrl: string;          // Shared public album URL: e.g. "https://photos.app.goo.gl/..."
  albumTitle?: string;                   // Display title: e.g. "Social Medium Community Moments"
  slideshowIntervalSeconds: number;      // 5, 8, 10, 15, 20, 30
  transitionEffect: 'ken-burns' | 'fade' | 'slide' | 'none';
  displayMode: 'slideshow' | 'direct-link';
  showMakerspaceLogo: boolean;
  showTimeAndDate: boolean;
  showCompanionAppQr: boolean;           // Visitor onboarding QR code in corner
  photoUrls?: string[];                  // Direct or parsed photo image URLs
  updatedAt?: string;
}

// ==========================================
// ATTENDANCE REPORTS & MEMBER RETENTION FUNNEL
// ==========================================

export type VerifiedStatus = 'Known' | 'Unknown';

export type MinorStatus = '' | 'Yes' | 'No' | 'Unknown';

export interface SpecialInterestOption {
  id: string;
  name: string;
}

export type FunnelStage =
  | ''
  | 'Nope'
  | 'Lead'
  | 'Special Interests'
  | 'Participant'
  | 'Active'
  | 'Leader';

export type LeadStatus = '' | 'Hot' | 'Cold';

export type RetentionReportBucket =
  | 'hot'
  | 'new'
  | 'lmbnt'
  | 'lqbnt'
  | 'atbnty'
  | 'snoozed'
  | 'nope'
  | 'active';

export interface RetentionCheckInRecord {
  activityId?: string;
  date: string;             // YYYY-MM-DD
  dateFormatted: string;    // MM-DD-YY
  subject: string;
  type: 'space' | 'club';
}

export interface RetentionOutreachRecord {
  activityId?: string;
  date: string;             // YYYY-MM-DD
  dateFormatted: string;    // MM-DD-YY
  subject: string;
  note: string;
  channel: string;
  staffName?: string;
}

export interface RetentionGeneralActivityRecord {
  activityId?: string;
  date: string;             // YYYY-MM-DD
  dateFormatted: string;    // MM-DD-YY
  subject: string;
  note: string;
  method: string;
  status?: string;
  staffName?: string;
}

export interface RetentionMessageTemplate {
  id: string;
  label: string;
  body: string;
  buckets?: string[];
}

export interface BuddyBubbleSummaryItem {
  accountId: string;
  name: string;
  preferredName?: string;
  isFavorite?: boolean;
  bubbleIds?: string[];
  addedAt?: string;
}

export interface CustomBubbleSummaryItem {
  id: string;
  name: string;
  icon: string;
  memberCount?: number;
}

export interface ParticipantBuddyBubble {
  buddies: BuddyBubbleSummaryItem[];
  customBubbles: CustomBubbleSummaryItem[];
}

export interface SecretBubbleConnection {
  accountId: string;
  name: string;
  label: string;
  note?: string;
  addedBy?: string;
  addedAt?: string;
}

export interface SecretBubbleConnectInput {
  accountIdA: string;
  accountIdB: string;
  label: string;
  reciprocalLabel?: string;
  note?: string;
  staffName?: string;
}

export interface SecretBubbleMutationResponse {
  success: boolean;
  accountIdA?: string;
  accountIdB?: string;
  label?: string;
  reciprocalLabel?: string;
  secretBubbleA?: SecretBubbleConnection[];
  secretBubbleB?: SecretBubbleConnection[];
  participantA?: RetentionParticipant | null;
  participantB?: RetentionParticipant | null;
  error?: string;
}

export interface OutreachEventOption {
  id: string;
  name: string;
  startDate: string | null;
  startDateFormatted: string;
  endDate: string | null;
  archived: boolean;
  publishEvent: boolean;
  category?: string;
}

export interface OutreachEventRegistrant {
  accountId: string;
  attended: boolean;
  registrationDate: string | null;
  registrationDateFormatted: string;
  status: string;
}

export interface OutreachEventRegistrationsBucket {
  eventId: string;
  totalRegistrants: number;
  attendedCount: number;
  registrants: OutreachEventRegistrant[];
}

export type OutreachClubGroupKey = 'checked_in_this_week' | 'club_member' | 'last_month' | 'ever';

export interface OutreachClubAccountRecord {
  accountId: string;
  checkedInToday: boolean;
  checkedInThisWeek?: boolean;
  isActiveClubMember: boolean;
  membershipLevelId: string | null;
  membershipLevelName: string;
  membershipTermStart: string | null;
  membershipTermEnd: string | null;
  membershipTermEndFormatted: string;
  clubCheckInCount: number;
  lastClubCheckInDate: string | null;
  lastClubCheckInDateFormatted: string;
  daysSinceLastClubCheckIn: number | null;
  group: OutreachClubGroupKey | 'checked_in_today';
}

export interface OutreachClubMembershipLevelRef {
  id: string;
  name: string;
}

export interface OutreachClubBucket {
  id: string;
  name: string;
  checkInSubjects: string[];
  membershipLevels: OutreachClubMembershipLevelRef[];
  thisWeekCount?: number;
  todayCount: number;
  activeMemberCount: number;
  memberNotThisWeekCount?: number;
  memberNotTodayCount: number;
  lastMonthCount: number;
  everCount: number;
  totalUniqueAccounts: number;
  records: OutreachClubAccountRecord[];
}

export interface RetentionParticipant {
  accountId: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  name: string;
  email: string;
  phone: string;
  membershipStatus: string;
  verified: VerifiedStatus;
  verifiedRaw: VerifiedStatus | '';
  funnelStage: FunnelStage;
  leadStatus: LeadStatus;
  outreachCooldownUntil: string | null;
  outreachCooldownFormatted: string;
  photoAlbumUrl: string;
  staffNotes: string;
  pinnedNote: string;
  minor: MinorStatus;
  isMinor: boolean;
  pointOfContact?: string;
  specialInterests: string[];
  interests: string[];
  customInterests?: string;
  tapCard?: string;
  buddyBucks?: number | null;
  buddyBubble?: ParticipantBuddyBubble;
  secretBubble?: SecretBubbleConnection[];
  totalCheckIns: number;
  firstCheckInDate?: string | null;
  firstCheckInDateFormatted?: string;
  daysSinceFirstCheckIn?: number | null;
  lastCheckInDate: string | null;
  lastCheckInDateFormatted: string;
  lastCheckInSubject: string;
  lastCheckInType: 'space' | 'club' | null;
  recentCheckIns: RetentionCheckInRecord[];
  daysSinceLastCheckIn: number | null;
  totalActivitiesCount: number;
  lastActivityDate: string | null;
  lastActivityDateFormatted: string;
  lastActivitySubject: string;
  recentActivities: RetentionGeneralActivityRecord[];
  outreachAttemptsCount: number;
  lastOutreachDate: string | null;
  lastOutreachDateFormatted: string;
  lastOutreachSubject: string;
  lastOutreachNote: string;
  lastOutreachChannel: string;
  recentOutreach: RetentionOutreachRecord[];
  daysSinceLastOutreach: number | null;
  returnedSinceOutreach: boolean;
  needsFollowUp: boolean;
  cooldownActive: boolean;
  cooldownExpired: boolean;
  recommendedCooldownDays: number;
  rollingBucket: RetentionReportBucket;
  bucket: RetentionReportBucket;
}

export interface RetentionReportsSummary {
  totalAccounts?: number;
  totalTracked: number;
  actionableTotal: number;
  counts: {
    hot: number;
    new?: number;
    lmbnt: number;
    lqbnt: number;
    atbnty: number;
    snoozed: number;
    nope: number;
    active: number;
    neverCheckedIn?: number;
    returnedHot: number;
    needsFollowUpHot: number;
    knownInQueues: number;
    unknownInQueues: number;
  };
}

export interface RetentionReportsResponse {
  success: boolean;
  cached?: boolean;
  generatedAt?: string;
  referenceDate?: string;
  missingFields?: string[];
  fieldMeta?: Record<string, any>;
  summary?: RetentionReportsSummary;
  participants: RetentionParticipant[];
  error?: string;
}

export interface RetentionUpdateInput {
  accountId: string;
  verified?: VerifiedStatus | '';
  funnelStage?: FunnelStage;
  leadStatus?: LeadStatus;
  cooldownDays?: number;
  clearCooldown?: boolean;
  photoAlbumUrl?: string;
  staffNotes?: string;
  minor?: MinorStatus;
  pointOfContact?: string;
  specialInterests?: string[];
  logOutreach?: boolean;
  outreachChannel?: 'text' | 'call' | 'email' | 'in_person' | 'other';
  outreachNote?: string;
  outcomeLabel?: string;
  staffName?: string;
  staffSystemUserId?: string;
  reportSource?: RetentionReportBucket | string;
}

export interface RetentionUpdateResponse {
  success: boolean;
  accountId?: string;
  updatedFields?: Record<string, any>;
  outreachCooldownUntil?: string | null;
  activityId?: string | null;
  participant?: RetentionParticipant | null;
  summary?: RetentionReportsSummary | null;
  error?: string;
}

export interface RetentionBulkUpdateInput {
  accountIds: string[];
  verified?: VerifiedStatus | '';
  funnelStage?: FunnelStage;
  minor?: MinorStatus;
  pointOfContact?: string;
  leadStatus?: LeadStatus;
  cooldownDays?: number;
  clearCooldown?: boolean;
  specialInterests?: string[];
  specialInterestsAction?: 'add' | 'remove' | 'replace';
  appendStaffNote?: string;
  staffName?: string;
  staffSystemUserId?: string;
}

export interface RetentionBulkUpdateResponse {
  success: boolean;
  totalRequested?: number;
  updatedCount?: number;
  failedCount?: number;
  errors?: Array<{ accountId: string; error: string }>;
  participants?: RetentionParticipant[];
  summary?: RetentionReportsSummary | null;
  error?: string;
}

// ==========================================
// APP FEEDBACK (BUG REPORTS & FEATURE IDEAS)
// ==========================================

export type AppFeedbackType = 'bug' | 'idea';
export type AppFeedbackStatus = 'open' | 'in_progress' | 'resolved' | 'wont_fix';

export interface AppFeedbackItem {
  id: string;
  source?: 'neon' | 'local';
  type: AppFeedbackType;
  status: AppFeedbackStatus;
  title: string;
  description: string;
  pageUrl?: string;
  appVersion?: string;
  submitterAccountId?: string;
  submitterName?: string;
  submitterEmail?: string;
  userAgent?: string;
  devNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppFeedbackInput {
  type: AppFeedbackType;
  title: string;
  description: string;
  pageUrl?: string;
  appVersion?: string;
  submitterAccountId?: string;
  submitterName?: string;
  submitterEmail?: string;
  userAgent?: string;
}

// ==========================================
// STAFF ACCOUNT CREATION & BUDDY BUCKS REWARDS
// ==========================================

export interface CreateStaffParticipantInput {
  firstName: string;
  lastName: string;
  preferredName?: string;
  genderCode?: string;
  email?: string;
  phone?: string;
  verified?: VerifiedStatus | '';
  minor?: MinorStatus;
  pointOfContact?: string;
  funnelStage?: FunnelStage;
  interests?: string[];
  specialInterests?: string[];
  tapCard?: string;
  staffNotes?: string;
  initialBuddyBucks?: number;
  logTourActivity?: boolean;
  tourActivitySubject?: string;
  tourActivityNote?: string;
  staffName?: string;
  staffSystemUserId?: string;
}

export interface CreateStaffParticipantResponse {
  success: boolean;
  accountId?: string;
  activityId?: string | null;
  participant?: RetentionParticipant | null;
  summary?: RetentionReportsSummary | null;
  error?: string;
}

export interface RewardBuddyBucksInput {
  accountId: string;
  amount: number;
  eventCategory?: string;
  reason?: string;
  staffName?: string;
  staffSystemUserId?: string;
}

export interface RewardBuddyBucksResponse {
  success: boolean;
  accountId?: string;
  amountAwarded?: number;
  previousBalance?: number;
  newBalance?: number;
  usedStarterBalance?: boolean;
  activityId?: string | null;
  activityLogged?: boolean;
  activitySubject?: string;
  participant?: RetentionParticipant | null;
  summary?: RetentionReportsSummary | null;
  error?: string;
}

// ==========================================
// PRIVATE MEMBER STATS BREAKDOWN
// ==========================================

export type StatsTimeframe = 'thisYear' | 'allTime';

export interface ClubCheckInStat {
  clubId: string;
  clubName: string;
  count: number;
  lastDate: string | null;
  lastDateFormatted: string;
}

export interface MemberStatsPeriodMetrics {
  amountDonated: number;
  donationCount: number;
  eventsAttended: number;
  spaceVisits: number;
  clubCheckInsTotal: number;
  clubBreakdown: ClubCheckInStat[];
  favoriteClub: { clubName: string; count: number } | null;
  mostActiveDayOfWeek: { dayName: string; shortLabel: string; count: number } | null;
  avgVisitsPerMonth: number;
  monthsInAverageDenominator: number;
}

export interface MemberMembershipTenure {
  activeMonthsAllTime: number;
  activeMonthsThisYear: number;
  displayLabel: string;
  totalActiveDaysAllTime: number;
  isCurrentlyActive: boolean;
  currentTierName: string | null;
  memberSinceDate: string | null;
  memberSinceFormatted: string;
  termCount: number;
}

export type StatRankingTier = 'top1' | 'top3' | 'top10' | 'top25pct';

export interface StatRankingBadge {
  rank: number;
  totalParticipants: number;
  percentile: number;
  tier: StatRankingTier;
  label: string;
}

export interface MemberStatsPeriodRankings {
  amountDonated: StatRankingBadge | null;
  eventsAttended: StatRankingBadge | null;
  spaceVisits: StatRankingBadge | null;
  clubCheckInsTotal: StatRankingBadge | null;
  clubs: Record<string, StatRankingBadge>;
}

export interface MemberStatsRankings {
  thisYear: MemberStatsPeriodRankings;
  allTime: MemberStatsPeriodRankings;
  volunteerHours: StatRankingBadge | null;
}

export interface MemberStatsBreakdown {
  accountId: string;
  year: number;
  fetchedAt: string;
  thisYear: MemberStatsPeriodMetrics;
  allTime: MemberStatsPeriodMetrics;
  membership: MemberMembershipTenure;
  lastVisitDate: string | null;
  lastVisitFormatted: string;
  daysSinceLastVisit: number | null;
  firstVisitDate: string | null;
  upcomingEventsCount: number;
  volunteerHours: number;
  volunteerHoursThisYear: number | null;
  certifications: string[];
  certifiedToolCount: number;
  rankings?: MemberStatsRankings;
  partialWarnings?: string[];
}

// ==========================================
// STAFF-ONLY SM STATS LEADERBOARD
// ==========================================

export interface StaffLeaderboardEntry {
  rank: number;
  accountId: string;
  name: string;
  membershipStatus?: string;
  tapCard?: string;
  value: number;
}

export interface StaffLeaderboardCategory {
  totalParticipants: number;
  entries: StaffLeaderboardEntry[];
}

export interface StaffClubLeaderboardCategory extends StaffLeaderboardCategory {
  clubId: string;
  clubName: string;
}

export interface StaffPeriodLeaderboard {
  amountDonated: StaffLeaderboardCategory;
  eventsAttended: StaffLeaderboardCategory;
  spaceVisits: StaffLeaderboardCategory;
  clubCheckInsTotal: StaffLeaderboardCategory;
  clubs: StaffClubLeaderboardCategory[];
}

export interface StaffStatsLeaderboard {
  generatedAt: string;
  year: number;
  referenceDate: string;
  thisYear: StaffPeriodLeaderboard;
  allTime: StaffPeriodLeaderboard;
  volunteerHours: StaffLeaderboardCategory;
}

// ==========================================
// STAFF OPERATIONS "HIGHLIGHTS" TAB
// ==========================================

export type MembershipChangeType =
  | 'new_member'
  | 'upgrade_to_full'
  | 'downgrade_to_club'
  | 'tier_change'
  | 'rejoined'
  | 'canceled';

export interface MembershipChangeHighlight {
  id: string;
  changeType: MembershipChangeType;
  changeLabel: string;
  accountId: string;
  memberName: string;
  email: string;
  phone: string;
  date: string;
  dateFormatted: string;
  fromLevel: string | null;
  toLevel: string | null;
  fromTier: 'full' | 'club' | null;
  toTier: 'full' | 'club' | null;
  amount: number;
  currentStatus: string;
  detail: string;
}

export interface FunnelStageChangeHighlight {
  id: string;
  activityId: string;
  accountId: string;
  memberName: string;
  date: string;
  dateFormatted: string;
  fromStage: FunnelStage | string;
  toStage: FunnelStage | string;
  fromLabel: string;
  toLabel: string;
  changedBy: string;
  source: string;
  note: string;
}

export interface FunnelBreakdownSummary {
  Lead: number;
  'Special Interests': number;
  Participant: number;
  Active: number;
  Leader: number;
  Nope: number;
  Untagged: number;
  total: number;
}

export type FailedTransactionCategory = 'membership' | 'store' | 'event' | 'donation' | 'other';

export interface FailedTransactionHighlight {
  id: string;
  accountId: string;
  memberName: string;
  email: string;
  phone: string;
  accountMembershipStatus: string;
  date: string;
  dateFormatted: string;
  amount: number;
  category: FailedTransactionCategory;
  itemDescription: string;
  membershipLevel: string | null;
  originCategory: string;
  originDetail: string;
  tenderType: string;
  cardType: string | null;
  cardLast4: string | null;
  cardExpiration: string | null;
  paymentNote: string;
  resolved: boolean;
  resolvedDate: string | null;
  resolvedDateFormatted: string;
}

export interface StaffHighlightsData {
  success: boolean;
  generatedAt: string;
  cached?: boolean;
  todayISO: string;
  membershipChanges: MembershipChangeHighlight[];
  funnelStageChanges: FunnelStageChangeHighlight[];
  funnelBreakdown: FunnelBreakdownSummary;
  failedTransactions: FailedTransactionHighlight[];
  summary: {
    totalMembershipChanges: number;
    totalFunnelStageChanges: number;
    totalFailedTransactions: number;
    unresolvedFailedTransactions: number;
  };
  error?: string;
}

// ==========================================
// STAFF INVOICES & MULTI-MONTH MEMBERSHIP PAY LINKS
// ==========================================

export type InvoiceStatus = 'unpaid' | 'paid' | 'void';

export type InvoiceCheckoutMode = 'neonpay' | 'hosted_fallback';

export interface InvoicePaymentConfig {
  checkoutMode: InvoiceCheckoutMode;
  merchantId: string;
  publicKey: string;
  fallbackFormUrl: string;
}

export interface InvoiceMembershipTierOption {
  key: string;
  levelId: string;
  levelName: string;
  displayName: string;
  joinTermId: string;
  renewTermId: string;
  defaultMonthlyPriceCents: number;
  duration: number;
  unit: string;
}

export interface InvoiceMemberContext {
  accountId: string;
  fullName: string;
  email: string;
  currentStatus: string;
  activeLevelId: string | null;
  activeLevelName: string | null;
  activeTermEnd: string | null;
  hasPriorMembership: boolean;
  recommendedStartDate: string;
  recommendedEnrollType: 'JOIN' | 'RENEW';
}

export interface StaffInvoiceRecord {
  id: string;
  source?: 'neon' | 'local';
  invoiceNumber: string;
  publicToken: string;
  status: InvoiceStatus;
  memberAccountId: string;
  memberName: string;
  memberEmail: string;
  payerIsMember: boolean;
  payerName: string;
  payerEmail: string;
  payerPhone: string;
  membershipLevelId: string;
  membershipLevelName: string;
  membershipTermId: string;
  enrollType: 'JOIN' | 'RENEW';
  months: number;
  unitPriceCents: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  coverageStartDate: string;
  coverageEndDate: string;
  dueDate: string;
  payerMemo: string;
  staffNotes: string;
  createdByName: string;
  createdByAccountId: string;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  paidByName: string | null;
  paidByEmail: string | null;
  paymentMethod: string | null;
  paymentTransactionNumber: string | null;
  paymentLast4: string | null;
  neonMembershipId: string | null;
  voidedAt: string | null;
  voidReason: string | null;
}

export interface StaffInvoicesSummary {
  totalCount: number;
  unpaidCount: number;
  unpaidTotalCents: number;
  paidCount: number;
  paidTotalCents: number;
  voidCount: number;
}

export interface PublicInvoiceRecord {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  memberName: string;
  payerIsMember: boolean;
  payerName: string;
  payerEmail: string;
  membershipLevelName: string;
  months: number;
  unitPriceCents: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  coverageStartDate: string;
  coverageEndDate: string;
  dueDate: string;
  payerMemo: string;
  createdAt: string;
  paidAt: string | null;
  paidByName: string | null;
  paymentMethod: string | null;
  paymentTransactionNumber: string | null;
  paymentLast4: string | null;
  voidedAt: string | null;
  paymentConfig: InvoicePaymentConfig;
}

export interface CreateStaffInvoiceInput {
  memberAccountId: string;
  memberName: string;
  memberEmail?: string;
  payerIsMember: boolean;
  payerName: string;
  payerEmail?: string;
  payerPhone?: string;
  membershipLevelId: string;
  membershipLevelName: string;
  membershipTermId: string;
  enrollType: 'JOIN' | 'RENEW';
  months: number;
  unitPriceCents: number;
  discountCents?: number;
  coverageStartDate: string;
  dueDate?: string;
  payerMemo?: string;
  staffNotes?: string;
  createdByName?: string;
  createdByAccountId?: string;
}

export interface PayPublicInvoiceInput {
  k: string;
  token: string;
  firstName: string;
  lastName: string;
  email?: string;
  cardLast4?: string;
  billingAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    stateProvinceCode: string;
    zipCode: string;
  };
}

export interface ActivateStaffInvoiceInput {
  tenderType: number;
  paymentMethodLabel?: string;
  referenceNumber?: string;
  paidByName?: string;
  staffName?: string;
}




