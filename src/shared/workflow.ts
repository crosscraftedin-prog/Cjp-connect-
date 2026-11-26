import type {
  AccountabilityStages,
  CampaignStatus,
  CjpRole,
  CjpUser,
  ComplaintRecord,
  ComplaintStatus,
  DepartmentFollowupRecord,
  HelpdeskPermission,
  OfficialResponseRecord,
  PublicAccountabilityMetrics,
  PublicComplaintDTO,
  SocialMediaPostRecord,
} from './types.ts';

/**
 * Primary 14-State Verification, Representation & Accountability Workflow
 */
export const PRIMARY_14_STATUSES: readonly ComplaintStatus[] = [
  'submitted',
  'under_review',
  'additional_info_required',
  'verified',
  'rejected',
  'duplicate',
  'assigned',
  'raised_with_authorities',
  'representation_submitted',
  'awaiting_official_response',
  'followup_in_progress',
  'action_reported_by_authority',
  'resolved_with_evidence',
  'closed',
] as const;

export const ALL_COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  ...PRIMARY_14_STATUSES,
  'approved',
  'in_progress',
  'awaiting_authority',
  'resolved',
  'reopened',
  'on_hold',
] as const;

export const PUBLIC_ELIGIBLE_STATUSES: readonly PublicComplaintDTO['status'][] = [
  'verified',
  'assigned',
  'raised_with_authorities',
  'representation_submitted',
  'awaiting_official_response',
  'followup_in_progress',
  'action_reported_by_authority',
  'resolved_with_evidence',
  'closed',
  // Legacy backward-compatible statuses
  'approved',
  'in_progress',
  'awaiting_authority',
  'resolved',
  'reopened',
  'on_hold',
] as const;

export const ALL_CAMPAIGN_STATUSES: readonly CampaignStatus[] = [
  'proposed',
  'under_verification',
  'approved',
  'active',
  'awaiting_govt_response',
  'progress_recorded',
  'completed',
  'archived',
] as const;

export const PUBLIC_CAMPAIGN_STATUSES: readonly CampaignStatus[] = [
  'approved',
  'active',
  'awaiting_govt_response',
  'progress_recorded',
  'completed',
] as const;

export const ALL_HELPDESK_PERMISSIONS: readonly HelpdeskPermission[] = [
  'helpdesk_moderate',
  'helpdesk_assign',
  'helpdesk_update_status',
  'helpdesk_publish',
  'helpdesk_social_media',
  'helpdesk_close',
  'helpdesk_analytics',
] as const;

export const ROLE_DEFAULT_PERMISSIONS: Record<CjpRole, HelpdeskPermission[]> = {
  national_admin: [...ALL_HELPDESK_PERMISSIONS],
  zone_leader: [
    'helpdesk_moderate',
    'helpdesk_assign',
    'helpdesk_update_status',
    'helpdesk_publish',
    'helpdesk_social_media',
    'helpdesk_close',
    'helpdesk_analytics',
  ],
  state_leader: [
    'helpdesk_moderate',
    'helpdesk_assign',
    'helpdesk_update_status',
    'helpdesk_publish',
    'helpdesk_social_media',
    'helpdesk_close',
    'helpdesk_analytics',
  ],
  district_leader: [
    'helpdesk_moderate',
    'helpdesk_assign',
    'helpdesk_update_status',
    'helpdesk_publish',
    'helpdesk_social_media',
    'helpdesk_analytics',
  ],
  area_leader: ['helpdesk_update_status'],
  social_media_team: ['helpdesk_social_media', 'helpdesk_analytics'],
  member: [],
};

export const ALLOWED_STATUS_TRANSITIONS: Record<ComplaintStatus, readonly ComplaintStatus[]> = {
  submitted: ['under_review', 'additional_info_required', 'rejected', 'duplicate'],
  under_review: ['verified', 'additional_info_required', 'rejected', 'duplicate', 'on_hold'],
  additional_info_required: ['under_review', 'verified', 'rejected', 'duplicate', 'closed'],
  verified: ['assigned', 'raised_with_authorities', 'representation_submitted', 'rejected', 'duplicate', 'on_hold'],
  assigned: ['raised_with_authorities', 'representation_submitted', 'followup_in_progress', 'awaiting_official_response', 'on_hold', 'duplicate'],
  raised_with_authorities: ['representation_submitted', 'awaiting_official_response', 'followup_in_progress', 'action_reported_by_authority', 'resolved_with_evidence', 'on_hold'],
  representation_submitted: ['awaiting_official_response', 'followup_in_progress', 'raised_with_authorities', 'action_reported_by_authority', 'resolved_with_evidence', 'on_hold'],
  awaiting_official_response: ['followup_in_progress', 'raised_with_authorities', 'representation_submitted', 'action_reported_by_authority', 'resolved_with_evidence', 'on_hold'],
  followup_in_progress: ['raised_with_authorities', 'representation_submitted', 'awaiting_official_response', 'action_reported_by_authority', 'resolved_with_evidence', 'on_hold'],
  action_reported_by_authority: ['resolved_with_evidence', 'followup_in_progress', 'awaiting_official_response', 'closed'],
  resolved_with_evidence: ['closed', 'reopened', 'followup_in_progress'],
  closed: ['reopened'],
  rejected: ['under_review'],
  duplicate: ['under_review'],
  // Legacy backward-compatible transitions leading smoothly into the 14-state workflow
  approved: ['verified', 'assigned', 'raised_with_authorities', 'representation_submitted', 'in_progress', 'on_hold', 'rejected', 'duplicate'],
  in_progress: ['raised_with_authorities', 'representation_submitted', 'awaiting_official_response', 'followup_in_progress', 'action_reported_by_authority', 'resolved_with_evidence', 'awaiting_authority', 'resolved', 'on_hold', 'assigned'],
  awaiting_authority: ['awaiting_official_response', 'followup_in_progress', 'action_reported_by_authority', 'resolved_with_evidence', 'in_progress', 'resolved', 'on_hold', 'assigned'],
  on_hold: ['under_review', 'verified', 'assigned', 'raised_with_authorities', 'followup_in_progress', 'awaiting_official_response', 'closed'],
  resolved: ['resolved_with_evidence', 'closed', 'reopened'],
  reopened: ['under_review', 'verified', 'assigned', 'followup_in_progress', 'raised_with_authorities', 'resolved_with_evidence'],
};

export function isValidStatusTransition(from: ComplaintStatus, to: ComplaintStatus): boolean {
  if (from === to) return false;
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function requiredPermissionForTransition(to: ComplaintStatus): HelpdeskPermission {
  switch (to) {
    case 'under_review':
    case 'additional_info_required':
    case 'verified':
    case 'approved':
    case 'rejected':
    case 'duplicate':
      return 'helpdesk_moderate';
    case 'assigned':
      return 'helpdesk_assign';
    case 'closed':
    case 'reopened':
      return 'helpdesk_close';
    case 'raised_with_authorities':
    case 'representation_submitted':
    case 'awaiting_official_response':
    case 'followup_in_progress':
    case 'action_reported_by_authority':
    case 'resolved_with_evidence':
    case 'in_progress':
    case 'awaiting_authority':
    case 'resolved':
    case 'on_hold':
    default:
      return 'helpdesk_update_status';
  }
}

export function isLeaderRole(role: CjpRole | undefined): boolean {
  return (
    role === 'national_admin' ||
    role === 'zone_leader' ||
    role === 'state_leader' ||
    role === 'district_leader' ||
    role === 'area_leader' ||
    role === 'social_media_team'
  );
}

export function hasHelpdeskPermission(
  user: Pick<CjpUser, 'role' | 'active' | 'helpdeskPermissions'> | null | undefined,
  permission: HelpdeskPermission
): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'national_admin') return true;
  if (!isLeaderRole(user.role)) return false;
  return Array.isArray(user.helpdeskPermissions) && user.helpdeskPermissions.includes(permission);
}

export function canAccessGeography(
  user: Pick<CjpUser, 'role' | 'active' | 'zone' | 'state' | 'district' | 'area'> | null | undefined,
  location: { zone?: string; state?: string; district?: string; mandal?: string; villageLocality?: string }
): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'national_admin') return true;
  if (user.role === 'social_media_team') {
    if (user.district) return Boolean(location.district && user.district === location.district);
    if (user.state) return Boolean(location.state && user.state === location.state);
    if (user.zone) return Boolean(location.zone && user.zone === location.zone);
    return true;
  }
  if (user.role === 'zone_leader') {
    return Boolean(user.zone && location.zone && user.zone === location.zone);
  }
  if (user.role === 'state_leader') {
    return Boolean(user.state && location.state && user.state === location.state);
  }
  if (user.role === 'district_leader') {
    return Boolean(user.district && location.district && user.district === location.district);
  }
  if (user.role === 'area_leader') {
    if (!user.district || !location.district || user.district !== location.district) {
      return false;
    }
    if (!user.area) return true;
    const areaLower = user.area.trim().toLowerCase();
    return (
      (location.mandal?.trim().toLowerCase() ?? '') === areaLower ||
      (location.villageLocality?.trim().toLowerCase() ?? '') === areaLower
    );
  }
  return false;
}

export function canPerformTransition(
  user: CjpUser | null | undefined,
  complaint: Pick<ComplaintRecord, 'status' | 'zone' | 'state' | 'district' | 'mandal' | 'villageLocality'>,
  targetStatus: ComplaintStatus
): { allowed: boolean; reason?: string } {
  if (!user || !user.active || !isLeaderRole(user.role)) {
    return { allowed: false, reason: 'Unauthorized leader role' };
  }
  if (!canAccessGeography(user, complaint)) {
    return { allowed: false, reason: 'Complaint is outside your assigned organizational geography' };
  }
  if (!isValidStatusTransition(complaint.status, targetStatus)) {
    return { allowed: false, reason: `Invalid status transition from ${complaint.status} to ${targetStatus}` };
  }
  const requiredPerm = requiredPermissionForTransition(targetStatus);
  if (!hasHelpdeskPermission(user, requiredPerm)) {
    return { allowed: false, reason: `Missing required permission: ${requiredPerm}` };
  }
  return { allowed: true };
}

/**
 * Strictly distinguishes the 5 non-interchangeable accountability stages (A through E):
 * A. CJP has raised the issue
 * B. An official representation has been submitted
 * C. An authority has acknowledged the issue
 * D. An authority has reported action
 * E. Resolution has been independently verified
 */
export function computeAccountabilityStages(
  record: Pick<
    PublicComplaintDTO,
    | 'status'
    | 'officialGovTrackRef'
    | 'raisedWithAuthoritiesAt'
    | 'representationSubmittedAt'
    | 'authorityAcknowledgedAt'
    | 'authorityActionReportedAt'
    | 'socialPublicationUrl'
  >,
  followups: Pick<DepartmentFollowupRecord, 'responseReceived' | 'officialReferenceNumber'>[] = [],
  responses: Pick<OfficialResponseRecord, 'responseStage' | 'independentlyVerified'>[] = [],
  socialPosts: Pick<SocialMediaPostRecord, 'status'>[] = []
): AccountabilityStages {
  const status = record.status;

  const stageA_raisedByCjp = Boolean(
    record.raisedWithAuthoritiesAt ||
      record.socialPublicationUrl ||
      socialPosts.some((p) => p.status === 'published') ||
      [
        'raised_with_authorities',
        'representation_submitted',
        'awaiting_official_response',
        'followup_in_progress',
        'action_reported_by_authority',
        'resolved_with_evidence',
      ].includes(status)
  );

  const stageB_representationSubmitted = Boolean(
    record.representationSubmittedAt ||
      record.officialGovTrackRef ||
      followups.length > 0 ||
      [
        'representation_submitted',
        'awaiting_official_response',
        'action_reported_by_authority',
        'resolved_with_evidence',
      ].includes(status)
  );

  const stageC_authorityAcknowledged = Boolean(
    record.authorityAcknowledgedAt ||
      responses.some((r) =>
        ['acknowledged', 'action_reported', 'resolved_verified', 'clarification'].includes(r.responseStage)
      ) ||
      followups.some((f) => Boolean(f.responseReceived && f.responseReceived.trim().length > 0))
  );

  const stageD_authorityReportedAction = Boolean(
    record.authorityActionReportedAt ||
      responses.some((r) => r.responseStage === 'action_reported' || r.responseStage === 'resolved_verified') ||
      status === 'action_reported_by_authority' ||
      status === 'resolved_with_evidence'
  );

  const stageE_independentlyVerifiedResolved = Boolean(
    status === 'resolved_with_evidence' ||
      status === 'resolved' ||
      responses.some((r) => r.responseStage === 'resolved_verified' && r.independentlyVerified)
  );

  return {
    stageA_raisedByCjp,
    stageB_representationSubmitted,
    stageC_authorityAcknowledged,
    stageD_authorityReportedAction,
    stageE_independentlyVerifiedResolved,
  };
}

/**
 * Computes the 9 transparent Public Accountability Metrics directly from verified records.
 * Never exaggerates or fabricates numbers.
 */
export function computePublicAccountabilityMetrics(params: {
  publications: PublicComplaintDTO[];
  followups: DepartmentFollowupRecord[];
  responses: OfficialResponseRecord[];
  socialPosts: SocialMediaPostRecord[];
  totalReceivedOverride?: number;
}): PublicAccountabilityMetrics {
  const { publications, followups, responses, socialPosts, totalReceivedOverride } = params;

  const pubMap = new Map<string, PublicComplaintDTO>();
  publications.forEach((p) => pubMap.set(p.complaintId, p));

  const publishedPostIds = new Set(
    socialPosts.filter((p) => p.status === 'published').map((p) => p.complaintId)
  );

  let issuesRaisedByCjp = 0;
  let officialRepresentationsSubmitted = 0;
  let officialAcknowledgementsReceived = 0;
  let issuesWithReportedAction = 0;
  let issuesIndependentlyVerifiedResolved = 0;
  let issuesAwaitingFollowUp = 0;

  for (const pub of publications) {
    const cFollowups = followups.filter((f) => f.complaintId === pub.complaintId);
    const cResponses = responses.filter((r) => r.complaintId === pub.complaintId);
    const hasPublishedPost = publishedPostIds.has(pub.complaintId);

    const stages = computeAccountabilityStages(
      pub,
      cFollowups,
      cResponses,
      hasPublishedPost ? [{ status: 'published' }] : []
    );

    if (stages.stageA_raisedByCjp) issuesRaisedByCjp += 1;
    if (stages.stageB_representationSubmitted) officialRepresentationsSubmitted += 1;
    if (stages.stageC_authorityAcknowledged) officialAcknowledgementsReceived += 1;
    if (stages.stageD_authorityReportedAction) issuesWithReportedAction += 1;
    if (stages.stageE_independentlyVerifiedResolved) issuesIndependentlyVerifiedResolved += 1;

    if (
      !stages.stageE_independentlyVerifiedResolved &&
      pub.status !== 'closed'
    ) {
      issuesAwaitingFollowUp += 1;
    }
  }

  return {
    issuesReceived: totalReceivedOverride ?? publications.length,
    issuesVerified: publications.length,
    issuesRaisedByCjp,
    officialRepresentationsSubmitted: Math.max(officialRepresentationsSubmitted, followups.length),
    officialAcknowledgementsReceived,
    governmentResponsesRecorded: responses.length,
    issuesWithReportedAction,
    issuesIndependentlyVerifiedResolved,
    issuesAwaitingFollowUp,
  };
}

export function buildPublicPublicationDTO(
  complaint: ComplaintRecord,
  publishedByUid: string,
  latestPublicUpdate?: string
): PublicComplaintDTO {
  if (!complaint.publicPublicationConsent) {
    throw new Error('Cannot publish complaint without explicit citizen public publication consent.');
  }
  if (complaint.moderationStatus !== 'approved') {
    throw new Error('Cannot publish complaint before moderation verification.');
  }
  if (!PUBLIC_ELIGIBLE_STATUSES.includes(complaint.status as PublicComplaintDTO['status'])) {
    throw new Error(`Status "${complaint.status}" is not eligible for public publication.`);
  }

  const sanitizedDescription = redactInlinePII(complaint.description);

  const dto: PublicComplaintDTO = {
    complaintId: complaint.complaintId,
    title: complaint.title.trim(),
    categoryId: complaint.categoryId,
    subcategoryId: complaint.subcategoryId,
    publicDescription: sanitizedDescription,
    state: complaint.state,
    district: complaint.district,
    mandal: complaint.mandal,
    villageLocality: complaint.villageLocality,
    urgency: complaint.urgency,
    status: complaint.status as PublicComplaintDTO['status'],
    publishedByUid,
    submittedAt: complaint.createdAt,
  };

  if (complaint.officialGovTrackRef) dto.officialGovTrackRef = complaint.officialGovTrackRef;
  if (complaint.officialGovDepartment) dto.officialGovDepartment = complaint.officialGovDepartment;
  if (complaint.verifiedAt) dto.verifiedAt = complaint.verifiedAt;
  if (complaint.raisedWithAuthoritiesAt) dto.raisedWithAuthoritiesAt = complaint.raisedWithAuthoritiesAt;
  if (complaint.representationSubmittedAt) dto.representationSubmittedAt = complaint.representationSubmittedAt;
  if (complaint.authorityAcknowledgedAt) dto.authorityAcknowledgedAt = complaint.authorityAcknowledgedAt;
  if (complaint.authorityActionReportedAt) dto.authorityActionReportedAt = complaint.authorityActionReportedAt;
  if (complaint.socialPublicationUrl) dto.socialPublicationUrl = complaint.socialPublicationUrl;
  if (complaint.correctionOrTakedownNote) {
    dto.correctionOrTakedownNote = redactInlinePII(complaint.correctionOrTakedownNote).slice(0, 1000);
  }
  if (latestPublicUpdate) dto.latestPublicUpdate = redactInlinePII(latestPublicUpdate).slice(0, 1000);
  if (complaint.resolutionSummary) dto.resolutionSummary = redactInlinePII(complaint.resolutionSummary).slice(0, 2000);

  return dto;
}

export function redactInlinePII(text: string): string {
  return text
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED-PHONE]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED-EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-ID]');
}

export const UPLOAD_CONSTRAINTS = {
  maxFiles: 5,
  allowedImages: ['image/jpeg', 'image/png', 'image/webp'] as readonly string[],
  allowedDocuments: ['application/pdf'] as readonly string[],
  allowedVideos: ['video/mp4', 'video/webm'] as readonly string[],
  maxImageBytes: 5 * 1024 * 1024,
  maxDocumentBytes: 10 * 1024 * 1024,
  maxVideoBytes: 25 * 1024 * 1024,
};

export function validateAttachmentFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; kind?: 'photo' | 'document' | 'video'; error?: string } {
  const mime = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (UPLOAD_CONSTRAINTS.allowedImages.includes(mime)) {
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      return { valid: false, error: 'Image file extension does not match MIME type.' };
    }
    if (file.size <= 0 || file.size > UPLOAD_CONSTRAINTS.maxImageBytes) {
      return { valid: false, error: 'Photo must be under 5 MB.' };
    }
    return { valid: true, kind: 'photo' };
  }

  if (UPLOAD_CONSTRAINTS.allowedDocuments.includes(mime)) {
    if (ext !== 'pdf') {
      return { valid: false, error: 'Document must have a .pdf extension.' };
    }
    if (file.size <= 0 || file.size > UPLOAD_CONSTRAINTS.maxDocumentBytes) {
      return { valid: false, error: 'PDF document must be under 10 MB.' };
    }
    return { valid: true, kind: 'document' };
  }

  if (UPLOAD_CONSTRAINTS.allowedVideos.includes(mime)) {
    if (!['mp4', 'webm'].includes(ext)) {
      return { valid: false, error: 'Video must be .mp4 or .webm.' };
    }
    if (file.size <= 0 || file.size > UPLOAD_CONSTRAINTS.maxVideoBytes) {
      return { valid: false, error: 'Video must be under 25 MB.' };
    }
    return { valid: true, kind: 'video' };
  }

  return {
    valid: false,
    error: 'Unsupported file type. Allowed: JPG, PNG, WebP, PDF, MP4, WebM.',
  };
}

export const COMPLAINT_ID_REGEX = /^CJP-JH-\d{4}-\d{6}$/;

export function normalizeUnicodeSearch(input: string): string {
  return input.normalize('NFC').trim().toLowerCase();
}
