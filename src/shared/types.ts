export type AppLanguage = 'te' | 'en' | 'hi';

export type CjpRole =
  | 'national_admin'
  | 'zone_leader'
  | 'state_leader'
  | 'district_leader'
  | 'area_leader'
  | 'social_media_team'
  | 'member';

export type HelpdeskPermission =
  | 'helpdesk_moderate'
  | 'helpdesk_assign'
  | 'helpdesk_update_status'
  | 'helpdesk_publish'
  | 'helpdesk_social_media'
  | 'helpdesk_close'
  | 'helpdesk_analytics';

/**
 * 14-State Public Issue Verification, Representation & Accountability Workflow
 * plus backward-compatible legacy statuses so existing Firestore records never break.
 */
export type ComplaintStatus =
  | 'submitted'
  | 'under_review'
  | 'additional_info_required'
  | 'verified'
  | 'rejected'
  | 'duplicate'
  | 'assigned'
  | 'raised_with_authorities'
  | 'representation_submitted'
  | 'awaiting_official_response'
  | 'followup_in_progress'
  | 'action_reported_by_authority'
  | 'resolved_with_evidence'
  | 'closed'
  // Legacy backward-compatibility aliases
  | 'approved'
  | 'in_progress'
  | 'awaiting_authority'
  | 'resolved'
  | 'reopened'
  | 'on_hold';

export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export type RoutingStatus = 'routed' | 'unassigned' | 'escalated';

export type ComplaintUrgency = 'low' | 'medium' | 'high' | 'critical';

export type ComplaintUpdateType =
  | 'submission'
  | 'status_change'
  | 'verification'
  | 'cjp_followup'
  | 'raised_publicly'
  | 'official_gov_filing'
  | 'official_response'
  | 'info_request'
  | 'escalation'
  | 'resolution'
  | 'reopen'
  | 'correction_takedown'
  | 'internal_note';

export type AttachmentKind = 'photo' | 'document' | 'video' | 'resolution_evidence';

export type NotificationEventType =
  | 'submission_ack'
  | 'publication_approved'
  | 'assigned'
  | 'status_changed'
  | 'info_request'
  | 'raised_with_authorities'
  | 'govt_response'
  | 'resolved'
  | 'reopened'
  | 'escalation_alert'
  | 'deadline_approaching'
  | 'overdue_alert';

export type DepartmentContactMethod =
  | 'telephone'
  | 'in_person'
  | 'official_letter'
  | 'email'
  | 'govt_portal'
  | 'social_media'
  | 'other';

export type CampaignStatus =
  | 'proposed'
  | 'under_verification'
  | 'approved'
  | 'active'
  | 'awaiting_govt_response'
  | 'progress_recorded'
  | 'completed'
  | 'archived';

export type SocialPlatform = 'x' | 'facebook' | 'instagram' | 'whatsapp_channel' | 'youtube' | 'other';

export type SocialPostStatus =
  | 'draft'
  | 'awaiting_approval'
  | 'approved'
  | 'published'
  | 'followup_draft'
  | 'archived';

export type OfficialResponseStage =
  | 'acknowledged'
  | 'action_reported'
  | 'resolved_verified'
  | 'clarification';

export interface DepartmentSocialHandle {
  platform: 'x' | 'facebook' | 'instagram' | 'youtube';
  handle: string;
  url: string;
  verifiedDate: string;
}

export interface CjpUser {
  uid: string;
  email: string;
  displayName: string;
  role: CjpRole;
  helpdeskPermissions: HelpdeskPermission[];
  zone?: string;
  state?: string;
  district?: string;
  area?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrgHierarchyNode {
  id: string;
  level: 'national' | 'zone' | 'state' | 'district' | 'area';
  name: string;
  nameTe: string;
  parentId?: string;
  state?: string;
  district?: string;
  leaderUid?: string;
  leaderName?: string;
  leaderRole?: Exclude<CjpRole, 'member'>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CjpNotification {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  module: 'cjp_connect' | 'janata_helpdesk';
  referenceId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface SubcategoryItem {
  id: string;
  nameTe: string;
  nameEn: string;
  nameHi: string;
}

export interface HelpdeskCategory {
  id: string;
  nameTe: string;
  nameEn: string;
  nameHi: string;
  subcategories: SubcategoryItem[];
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface ComplaintRecord {
  complaintId: string;
  title: string;
  categoryId: string;
  subcategoryId: string;
  description: string;
  originalLanguage: AppLanguage;
  urgency: ComplaintUrgency;
  zone: string;
  state: string;
  district: string;
  constituency: string;
  mandal: string;
  villageLocality: string;
  locality?: string;
  latitude?: number;
  longitude?: number;
  status: ComplaintStatus;
  moderationStatus: ModerationStatus;
  routingStatus?: RoutingStatus;
  isPublic: boolean;
  publicPublicationConsent: boolean;
  privacyConsent: boolean;
  trackingCodeHash: string;
  assignedToUid?: string;
  assignedLeaderName?: string;
  assignedRole?: string;
  stateLeaderUid?: string;
  districtLeaderUid?: string;
  areaLeaderUid?: string;
  officialGovTrackRef?: string;
  officialGovDepartment?: string;
  verifiedAt?: unknown;
  verifiedByUid?: string;
  verificationNotes?: string;
  raisedWithAuthoritiesAt?: unknown;
  representationSubmittedAt?: unknown;
  authorityAcknowledgedAt?: unknown;
  authorityActionReportedAt?: unknown;
  socialPublicationUrl?: string;
  correctionOrTakedownNote?: string;
  escalationLevel: number;
  nextFollowUpDate?: string;
  overdueFollowUpAt?: unknown;
  resolutionSummary?: string;
  duplicateOfComplaintId?: string;
  attachmentCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrackingSnapshot {
  complaintId: string;
  title: string;
  categoryId: string;
  district: string;
  mandal: string;
  villageLocality: string;
  status: ComplaintStatus;
  moderationStatus: ModerationStatus;
  isPublic: boolean;
  urgency: ComplaintUrgency;
  assignedLeaderName?: string;
  officialGovTrackRef?: string;
  officialGovDepartment?: string;
  socialPublicationUrl?: string;
  latestUpdateMessage?: string;
  resolutionSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateContactRecord {
  complaintId: string;
  citizenName: string;
  mobileNumber: string;
  email?: string;
  otpVerified: boolean;
  privacyConsent: boolean;
  publicPublicationConsent: boolean;
  district: string;
  state: string;
  zone: string;
  createdAt?: unknown;
}

export interface PublicComplaintDTO {
  complaintId: string;
  title: string;
  titleEn?: string;
  titleHi?: string;
  categoryId: string;
  subcategoryId: string;
  publicDescription: string;
  publicDescriptionEn?: string;
  publicDescriptionHi?: string;
  state: string;
  district: string;
  mandal: string;
  villageLocality: string;
  urgency: ComplaintUrgency;
  status: Exclude<ComplaintStatus, 'submitted' | 'under_review' | 'additional_info_required' | 'rejected' | 'duplicate'>;
  officialGovTrackRef?: string;
  officialGovDepartment?: string;
  verifiedAt?: unknown;
  raisedWithAuthoritiesAt?: unknown;
  representationSubmittedAt?: unknown;
  authorityAcknowledgedAt?: unknown;
  authorityActionReportedAt?: unknown;
  socialPublicationUrl?: string;
  correctionOrTakedownNote?: string;
  latestPublicUpdate?: string;
  latestPublicUpdateEn?: string;
  latestPublicUpdateHi?: string;
  resolutionSummary?: string;
  resolutionSummaryEn?: string;
  resolutionSummaryHi?: string;
  publishedByUid: string;
  submittedAt?: unknown;
  publishedAt?: unknown;
  updatedAt?: unknown;
}

export interface ComplaintUpdateRecord {
  id: string;
  complaintId: string;
  type: ComplaintUpdateType;
  fromStatus?: ComplaintStatus;
  toStatus?: ComplaintStatus;
  message: string;
  messageEn?: string;
  messageHi?: string;
  isPublic: boolean;
  officialRefNumber?: string;
  officialDepartment?: string;
  authorUid?: string;
  authorName: string;
  authorRole: string;
  createdAt?: unknown;
}

export interface AssignmentRecord {
  id: string;
  complaintId: string;
  assignedToUid: string;
  assignedToName: string;
  assignedRole: Exclude<CjpRole, 'member'>;
  assignedByUid: string;
  assignedByName: string;
  state: string;
  district: string;
  note?: string;
  createdAt?: unknown;
}

export interface AttachmentRecord {
  id: string;
  complaintId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: AttachmentKind;
  storagePath: string;
  downloadUrl?: string;
  isPublicApproved: boolean;
  isResolutionEvidence: boolean;
  uploadedByType: 'citizen' | 'leader';
  uploadedByUid?: string;
  createdAt?: unknown;
}

export interface HelpdeskNotificationRecord {
  id: string;
  complaintId: string;
  eventType: NotificationEventType;
  recipientType: 'citizen' | 'leader';
  recipientUid?: string;
  channel: 'in_app' | 'sms' | 'whatsapp';
  titleTe: string;
  messageTe: string;
  titleEn: string;
  messageEn: string;
  deliveryStatus: 'queued' | 'sent' | 'skipped_unconfigured' | 'failed';
  read: boolean;
  createdAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  complaintId: string;
  action: string;
  actorUid?: string;
  actorEmail?: string;
  actorRole: string;
  fromState?: string;
  toState?: string;
  details: string;
  createdAt?: unknown;
}

export interface HelpdeskSettings {
  id: string;
  defaultLanguage: AppLanguage;
  autoModerationRequired: boolean;
  maxAttachmentsPerComplaint: number;
  slaHoursLow: number;
  slaHoursMedium: number;
  slaHoursHigh: number;
  slaHoursCritical: number;
  unacceptedEscalationHours?: number;
  localFollowUpOverdueHours?: number;
  districtFollowUpOverdueHours?: number;
  updatedByUid: string;
  updatedAt?: unknown;
}

export interface DepartmentDirectoryEntry {
  id: string;
  categoryId: string;
  subcategoryId?: string;
  state: string;
  departmentNameEn: string;
  departmentNameTe: string;
  authorityTitleEn: string;
  authorityTitleTe: string;
  grievanceScopeEn: string;
  grievanceScopeTe: string;
  officialPortalUrl?: string;
  officialHelpline?: string;
  officialEmail?: string;
  officialSocialHandles?: DepartmentSocialHandle[];
  requiredDocuments: string[];
  instructionsTe: string;
  instructionsEn: string;
  verifiedDate: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface DepartmentFollowupRecord {
  id: string;
  complaintId: string;
  departmentName: string;
  officeName: string;
  officerDesignation?: string;
  contactDate: string;
  contactMethod: DepartmentContactMethod;
  officialReferenceNumber?: string;
  representationDetails: string;
  responseReceived?: string;
  nextFollowUpDate?: string;
  isPublic: boolean;
  recordedByUid: string;
  recordedByName: string;
  recordedByRole: string;
  zone: string;
  state: string;
  district: string;
  createdAt?: unknown;
}

export interface SocialMediaPostRecord {
  id: string;
  complaintId: string;
  categoryId: string;
  templateType: string;
  platform: SocialPlatform;
  contentTe: string;
  contentEn: string;
  officialLetterDraft?: string;
  taggedDepartmentName: string;
  taggedAccounts: string[];
  approvedPhotoUrls: string[];
  status: SocialPostStatus;
  isFollowUp: boolean;
  approvalRequired: boolean;
  approvedByUid?: string;
  approvedByName?: string;
  publicationUrl?: string;
  publishedChannel?: string;
  submissionReference?: string;
  publishedAt?: unknown;
  zone: string;
  state: string;
  district: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OfficialResponseRecord {
  id: string;
  complaintId: string;
  departmentName: string;
  authorityName: string;
  responseStage: OfficialResponseStage;
  responseDate: string;
  responseSummaryTe: string;
  responseSummaryEn: string;
  officialReferenceNumber?: string;
  sourceUrl?: string;
  isPublic: boolean;
  independentlyVerified: boolean;
  verifiedByUid?: string;
  recordedByUid: string;
  recordedByName: string;
  zone: string;
  state: string;
  district: string;
  createdAt?: unknown;
}

export interface AccountabilityStages {
  stageA_raisedByCjp: boolean;
  stageB_representationSubmitted: boolean;
  stageC_authorityAcknowledged: boolean;
  stageD_authorityReportedAction: boolean;
  stageE_independentlyVerifiedResolved: boolean;
}

export interface PublicAccountabilityMetrics {
  issuesReceived: number;
  issuesVerified: number;
  issuesRaisedByCjp: number;
  officialRepresentationsSubmitted: number;
  officialAcknowledgementsReceived: number;
  governmentResponsesRecorded: number;
  issuesWithReportedAction: number;
  issuesIndependentlyVerifiedResolved: number;
  issuesAwaitingFollowUp: number;
}

export interface CampaignRecord {
  id: string;
  titleTe: string;
  titleEn: string;
  descriptionTe: string;
  descriptionEn: string;
  categoryId: string;
  affectedStates: string[];
  affectedDistricts: string[];
  relatedComplaintCount: number;
  responsibleLeaderUid?: string;
  responsibleLeaderName: string;
  responsibleRole?: string;
  representationsCount: number;
  governmentResponseSummary?: string;
  latestPublicUpdate?: string;
  status: CampaignStatus;
  moderatorApproved: boolean;
  approvedByUid?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampaignComplaintLink {
  id: string;
  campaignId: string;
  complaintId: string;
  addedByUid: string;
  verificationNote?: string;
  createdAt?: unknown;
}

export interface WeeklyReportRecord {
  id: string;
  weekLabel: string;
  periodStart: string;
  periodEnd: string;
  scopeState?: string;
  scopeDistrict?: string;
  issuesReceived: number;
  issuesVerified: number;
  issuesAssigned: number;
  representationsSubmitted: number;
  officialResponsesReceived: number;
  issuesResolvedWithEvidence: number;
  issuesAwaitingAction: number;
  summaryTe: string;
  summaryEn: string;
  published: boolean;
  publishedByUid: string;
  publishedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
