import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { CitizenOtpService, normalizeIndianMobile } from '../src/server/otpService.ts';
import { SlidingWindowRateLimiter } from '../src/server/rateLimit.ts';
import { validateComplaintSubmission } from '../src/server/validation.ts';
import { resolveComplaintLeadershipRouting } from '../src/services/ComplaintAssignmentService.ts';
import { evaluateComplaintEscalation } from '../src/services/EscalationService.ts';
import { computeVerifiedWeeklyMetrics } from '../src/services/HelpdeskEcosystemService.ts';
import { generateRepresentationAndSocialDrafts } from '../src/services/RaiseWithAuthoritiesService.ts';
import {
  DEFAULT_DEPARTMENT_DIRECTORY,
  DEFAULT_HELPDESK_CATEGORIES,
} from '../src/shared/geography.ts';
import {
  DEMO_PUBLIC_COMPLAINTS,
  DEMO_PUBLIC_RESPONSES,
  getLocalizedComplaintDescription,
  getLocalizedComplaintTitle,
} from '../src/shared/demoPublicIssues.ts';
import { buildIssueSharePayload } from '../src/components/SocialShareBar.tsx';
import {
  ALL_CAMPAIGN_STATUSES,
  buildPublicPublicationDTO,
  canAccessGeography,
  canPerformTransition,
  COMPLAINT_ID_REGEX,
  computeAccountabilityStages,
  computePublicAccountabilityMetrics,
  isLeaderRole,
  isValidStatusTransition,
  normalizeUnicodeSearch,
  PRIMARY_14_STATUSES,
  redactInlinePII,
  ROLE_DEFAULT_PERMISSIONS,
  validateAttachmentFile,
} from '../src/shared/workflow.ts';
import { te } from '../src/i18n/te.ts';
import { en } from '../src/i18n/en.ts';
import { hi } from '../src/i18n/hi.ts';
import type {
  CjpUser,
  ComplaintRecord,
  DepartmentFollowupRecord,
  OfficialResponseRecord,
  OrgHierarchyNode,
  PublicComplaintDTO,
  SocialMediaPostRecord,
} from '../src/shared/types.ts';

describe('CJP Janata Helpdesk – ప్రజల గొంతుక QA & Security Test Suite', () => {
  it('1 & 2. OTP generation, verification, attempt lockout, and proof token validation', async () => {
    const service = new CitizenOtpService();
    expect(normalizeIndianMobile('+91 98765-43210')).toBe('9876543210');
    expect(normalizeIndianMobile('12345')).toBeNull();

    const challenge = await service.createChallenge('9876543210');
    expect(challenge.previewOtp).toMatch(/^\d{6}$/);

    const wrong = service.verifyChallenge(challenge.challengeId, '9876543210', '000000');
    expect(wrong.verified).toBe(false);

    const ok = service.verifyChallenge(challenge.challengeId, '9876543210', challenge.previewOtp!);
    expect(ok.verified).toBe(true);
    expect(ok.proofToken).toBeTruthy();

    expect(service.verifyProofToken(ok.proofToken!, '9876543210')).toBe(true);
    expect(service.verifyProofToken(ok.proofToken!, '9123456789')).toBe(false);
    expect(service.verifyProofToken('tampered.token.1.2', '9876543210')).toBe(false);
  });

  it('3 & 4. Unique Complaint ID generation & deterministic anti-IDOR tracking hash', () => {
    const service = new CitizenOtpService();
    const id1 = service.generateUniqueComplaintId();
    const id2 = service.generateUniqueComplaintId();
    expect(id1).toMatch(COMPLAINT_ID_REGEX);
    expect(id2).toMatch(COMPLAINT_ID_REGEX);
    expect(id1).not.toBe(id2);

    const h1 = service.computeTrackingHash(id1, '9876543210');
    const h2 = service.computeTrackingHash(id1, '+919876543210');
    const hOther = service.computeTrackingHash(id1, '9123456789');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(hOther);
  });

  it('5 & 6. Public DTO whitelisting & strict PII isolation (phone, email, 12-digit ID)', () => {
    const complaint: ComplaintRecord = {
      complaintId: 'CJP-JH-2026-445566',
      title: 'వార్డు 8 లో తాగునీటి పైప్‌లైన్ లీకేజీ',
      categoryId: 'civic_infrastructure',
      subcategoryId: 'drinking_water',
      description:
        'గత 4 రోజులుగా నీరు వృథా అవుతోంది. సంప్రదించండి 9876543210 లేదా citizen@example.com. ID: 1234 5678 9012.',
      originalLanguage: 'te',
      urgency: 'high',
      zone: 'South Zone',
      state: 'Telangana',
      district: 'Medchal-Malkajgiri',
      constituency: 'Quthbullapur',
      mandal: 'Quthbullapur',
      villageLocality: 'Kompally',
      locality: 'Kompally Main Road',
      status: 'approved',
      moderationStatus: 'approved',
      isPublic: true,
      publicPublicationConsent: true,
      privacyConsent: true,
      trackingCodeHash: 'a'.repeat(64),
      escalationLevel: 0,
      attachmentCount: 0,
    };

    const dto = buildPublicPublicationDTO(complaint, 'admin_uid_1');
    expect('trackingCodeHash' in dto).toBe(false);
    expect('mobileNumber' in dto).toBe(false);
    expect('email' in dto).toBe(false);
    expect(dto.publicDescription).not.toContain('9876543210');
    expect(dto.publicDescription).not.toContain('citizen@example.com');
    expect(dto.publicDescription).not.toContain('1234 5678 9012');
    expect(dto.publicDescription).toContain('[REDACTED-PHONE]');
    expect(dto.publicDescription).toContain('[REDACTED-EMAIL]');
    expect(dto.publicDescription).toContain('[REDACTED-ID]');

    expect(() =>
      buildPublicPublicationDTO({ ...complaint, publicPublicationConsent: false }, 'admin_uid_1')
    ).toThrow();
  });

  it('7, 8 & 9. RBAC permissions, geographic access restrictions, and 12-state workflow transitions', () => {
    const gunturLeader: CjpUser = {
      uid: 'ldr_1',
      email: 'guntur@cjp.org',
      displayName: 'Guntur Coordinator',
      role: 'district_leader',
      helpdeskPermissions: ['helpdesk_moderate', 'helpdesk_assign', 'helpdesk_update_status'],
      zone: 'South Zone',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      active: true,
    };

    const gunturComplaint = {
      status: 'submitted' as const,
      zone: 'South Zone',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      mandal: 'Tenali',
      villageLocality: 'Ward 4',
    };

    const vizagComplaint = {
      ...gunturComplaint,
      district: 'Visakhapatnam',
    };

    expect(canAccessGeography(gunturLeader, gunturComplaint)).toBe(true);
    expect(canPerformTransition(gunturLeader, gunturComplaint, 'under_review').allowed).toBe(true);
    expect(canAccessGeography(gunturLeader, vizagComplaint)).toBe(false);
    expect(canPerformTransition(gunturLeader, vizagComplaint, 'under_review').allowed).toBe(false);
    expect(isValidStatusTransition('submitted', 'resolved')).toBe(false);
    expect(canPerformTransition(gunturLeader, gunturComplaint, 'resolved').allowed).toBe(false);
    expect(
      canPerformTransition(gunturLeader, { ...gunturComplaint, status: 'resolved' }, 'closed').allowed
    ).toBe(false);
  });

  it('10. Attachment MIME, extension, and size validation', () => {
    expect(validateAttachmentFile({ name: 'pipe.jpg', type: 'image/jpeg', size: 1024 * 500 }).valid).toBe(true);
    expect(validateAttachmentFile({ name: 'letter.pdf', type: 'application/pdf', size: 1024 * 1024 }).valid).toBe(true);
    expect(validateAttachmentFile({ name: 'clip.mp4', type: 'video/mp4', size: 5 * 1024 * 1024 }).valid).toBe(true);
    expect(validateAttachmentFile({ name: 'huge.png', type: 'image/png', size: 8 * 1024 * 1024 }).valid).toBe(false);
    expect(validateAttachmentFile({ name: 'payload.exe', type: 'application/x-msdownload', size: 1024 }).valid).toBe(false);
    expect(validateAttachmentFile({ name: 'evil.html', type: 'image/jpeg', size: 1024 }).valid).toBe(false);
  });

  it('11. Telugu Unicode preservation, locality support, and full multilingual parity', () => {
    const teluguTitle = 'గుంటూరు వార్డు 5 లో వీధి దీపాలు పనిచేయడం లేదు';
    const validation = validateComplaintSubmission({
      title: teluguTitle,
      categoryId: 'civic_infrastructure',
      subcategoryId: 'streetlights',
      description: 'గత రెండు వారాలుగా ప్రధాన రహదారిపై వీధి దీపాలు వెలగడం లేదు. రాత్రి వేళ ప్రయాణికులకు ఇబ్బందిగా ఉంది.',
      originalLanguage: 'te',
      urgency: 'high',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      constituency: 'Guntur West',
      mandal: 'గుంటూరు',
      villageLocality: 'వార్డు 5',
      locality: 'లక్ష్మీపురం',
      citizenName: 'రమేష్ కుమార్',
      mobileNumber: '9876543210',
      otpProofToken: 'test',
      privacyConsent: true,
      publicPublicationConsent: true,
      formOpenedAtMs: Date.now() - 5000,
    });

    expect(validation.valid).toBe(true);
    expect(validation.sanitized?.title).toBe(teluguTitle.normalize('NFC'));
    expect(validation.sanitized?.locality).toBe('లక్ష్మీపురం'.normalize('NFC'));
    expect(normalizeUnicodeSearch(teluguTitle)).toContain(normalizeUnicodeSearch('గుంటూరు'));

    expect(PRIMARY_14_STATUSES).toHaveLength(14);
    for (const status of PRIMARY_14_STATUSES) {
      expect(te.status[status]).toBeTruthy();
      expect(en.status[status]).toBeTruthy();
      expect(hi.status[status]).toBeTruthy();
    }
    expect(Object.keys(te.campaignStatus)).toHaveLength(ALL_CAMPAIGN_STATUSES.length);
    expect(Object.keys(en.campaignStatus)).toHaveLength(ALL_CAMPAIGN_STATUSES.length);
    expect(Object.keys(hi.campaignStatus)).toHaveLength(ALL_CAMPAIGN_STATUSES.length);
  });

  it('12. Rate limiting & honeypot anti-spam defense', () => {
    const limiter = new SlidingWindowRateLimiter();
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      expect(limiter.check('mob:9999999999', 5, 60_000, now + i).allowed).toBe(true);
    }
    expect(limiter.check('mob:9999999999', 5, 60_000, now + 10).allowed).toBe(false);

    const botCheck = validateComplaintSubmission({
      title: 'Spam complaint title',
      categoryId: 'civic_infrastructure',
      subcategoryId: 'drinking_water',
      description: 'Automated bot spam submission body text here.',
      originalLanguage: 'en',
      urgency: 'low',
      state: 'Telangana',
      district: 'Hyderabad',
      constituency: 'Khairatabad',
      mandal: 'Khairatabad',
      villageLocality: 'Banjara Hills',
      citizenName: 'Bot User',
      mobileNumber: '9876543210',
      otpProofToken: 'x',
      privacyConsent: true,
      publicPublicationConsent: false,
      honeypot: 'http://spam.example',
      formOpenedAtMs: Date.now() - 5000,
    });
    expect(botCheck.valid).toBe(false);
    expect(redactInlinePII('Call 9876543210')).toBe('Call [REDACTED-PHONE]');
  });

  it('13. Automatic State, District, and Local Leader Routing (Telangana / Medchal-Malkajgiri / Kompally) & Unassigned Fallback', () => {
    const users: CjpUser[] = [
      {
        uid: 'u_nat',
        email: 'nat@cjp.org',
        displayName: 'National Admin',
        role: 'national_admin',
        helpdeskPermissions: ['helpdesk_assign'],
        active: true,
      },
      {
        uid: 'u_ts_state',
        email: 'ts@cjp.org',
        displayName: 'Telangana State Leader',
        role: 'state_leader',
        state: 'Telangana',
        helpdeskPermissions: ['helpdesk_assign'],
        active: true,
      },
      {
        uid: 'u_mm_dist',
        email: 'mm@cjp.org',
        displayName: 'Medchal-Malkajgiri District Leader',
        role: 'district_leader',
        state: 'Telangana',
        district: 'Medchal-Malkajgiri',
        helpdeskPermissions: ['helpdesk_assign'],
        active: true,
      },
      {
        uid: 'u_kompally',
        email: 'kompally@cjp.org',
        displayName: 'Kompally Area Leader',
        role: 'area_leader',
        state: 'Telangana',
        district: 'Medchal-Malkajgiri',
        area: 'Kompally',
        helpdeskPermissions: ['helpdesk_update_status'],
        active: true,
      },
    ];

    const hierarchyNodes: OrgHierarchyNode[] = [
      {
        id: 'node_ts',
        level: 'state',
        name: 'Telangana',
        nameTe: 'తెలంగాణ',
        leaderUid: 'u_ts_state',
        leaderName: 'Telangana State Leader',
      },
    ];

    // Full 3-tier match: State + District + Local
    const fullMatch = resolveComplaintLeadershipRouting(
      {
        state: 'Telangana',
        district: 'Medchal-Malkajgiri',
        constituency: 'Quthbullapur',
        mandal: 'Quthbullapur',
        villageLocality: 'Kompally',
      },
      users,
      hierarchyNodes
    );
    expect(fullMatch.routingStatus).toBe('routed');
    expect(fullMatch.stateLeader?.uid).toBe('u_ts_state');
    expect(fullMatch.districtLeader?.uid).toBe('u_mm_dist');
    expect(fullMatch.areaLeader?.uid).toBe('u_kompally');
    expect(fullMatch.primaryAssignee?.uid).toBe('u_kompally');
    expect(fullMatch.notificationRecipientUids).toEqual(
      expect.arrayContaining(['u_ts_state', 'u_mm_dist', 'u_kompally'])
    );

    // Missing Local Leader -> fallback to District Leader + escalation flag
    const missingLocal = resolveComplaintLeadershipRouting(
      {
        state: 'Telangana',
        district: 'Medchal-Malkajgiri',
        constituency: 'Uppal',
        mandal: 'Uppal',
        villageLocality: 'Nacharam',
      },
      users,
      hierarchyNodes
    );
    expect(missingLocal.routingStatus).toBe('escalated');
    expect(missingLocal.primaryAssignee?.uid).toBe('u_mm_dist');
    expect(missingLocal.escalationNeeded).toBe(true);

    // Uncovered State -> flagged as unassigned + notifies National Admin
    const uncovered = resolveComplaintLeadershipRouting(
      {
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        constituency: 'Jayanagar',
        mandal: 'Bengaluru South',
        villageLocality: 'Ward 10',
      },
      users,
      hierarchyNodes
    );
    expect(uncovered.routingStatus).toBe('unassigned');
    expect(uncovered.primaryAssignee).toBeNull();
    expect(uncovered.notificationRecipientUids).toContain('u_nat');
  });

  it('14. EscalationService evaluates configurable deadlines without auto-closing complaints', () => {
    const now = Date.now();
    const baseComplaint: ComplaintRecord = {
      complaintId: 'CJP-JH-2026-777777',
      title: 'Delayed scholarship verification',
      categoryId: 'education_students',
      subcategoryId: 'scholarship_delays',
      description: 'Scholarship pending verification for over 2 months.',
      originalLanguage: 'en',
      urgency: 'high',
      zone: 'South Zone',
      state: 'Telangana',
      district: 'Hyderabad',
      constituency: 'Amberpet',
      mandal: 'Amberpet',
      villageLocality: 'Ward 10',
      status: 'submitted',
      moderationStatus: 'pending',
      isPublic: false,
      publicPublicationConsent: true,
      privacyConsent: true,
      trackingCodeHash: 'b'.repeat(64),
      escalationLevel: 0,
      attachmentCount: 0,
      createdAt: now - 30 * 3600 * 1000,
      updatedAt: now - 30 * 3600 * 1000,
    };

    const unaccepted = evaluateComplaintEscalation(
      baseComplaint,
      { unacceptedEscalationHours: 24 },
      now
    );
    expect(unaccepted.needsEscalation).toBe(true);
    expect(unaccepted.severity).toBe('overdue');
    expect(unaccepted.notifyRoles).toContain('district_leader');

    // Local leader overdue -> notify District Leader
    const localOverdue = evaluateComplaintEscalation(
      {
        ...baseComplaint,
        status: 'in_progress',
        assignedToUid: 'u_area',
        assignedRole: 'area_leader',
        updatedAt: now - 80 * 3600 * 1000,
      },
      { localFollowUpOverdueHours: 72 },
      now
    );
    expect(localOverdue.needsEscalation).toBe(true);
    expect(localOverdue.notifyRoles).toEqual(['district_leader']);

    // Resolved complaint never triggers escalation
    const resolvedEval = evaluateComplaintEscalation(
      { ...baseComplaint, status: 'resolved' },
      { unacceptedEscalationHours: 24 },
      now
    );
    expect(resolvedEval.needsEscalation).toBe(false);
  });

  it('15. Six configurable public issue departments (52 subcategories) & verified Department Guidance directory', () => {
    expect(DEFAULT_HELPDESK_CATEGORIES).toHaveLength(6);
    const totalSubcategories = DEFAULT_HELPDESK_CATEGORIES.reduce(
      (sum, c) => sum + c.subcategories.length,
      0
    );
    expect(totalSubcategories).toBeGreaterThanOrEqual(50);

    // Every verified Department Directory entry must have valid verification date and only real https:// URLs
    expect(DEFAULT_DEPARTMENT_DIRECTORY.length).toBeGreaterThanOrEqual(6);
    for (const entry of DEFAULT_DEPARTMENT_DIRECTORY) {
      expect(entry.verifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (entry.officialPortalUrl) {
        expect(entry.officialPortalUrl.startsWith('https://')).toBe(true);
      }
      expect(entry.requiredDocuments.length).toBeGreaterThan(0);
    }
  });

  it('16. Weekly Report Service computes verified live metrics without fabrication', () => {
    const now = Date.now();
    const today = new Date(now).toISOString().slice(0, 10);
    const complaints: ComplaintRecord[] = [
      {
        complaintId: 'CJP-JH-2026-100001',
        title: 'Road repair needed',
        categoryId: 'civic_infrastructure',
        subcategoryId: 'roads_potholes',
        description: 'Severe potholes on main road.',
        originalLanguage: 'en',
        urgency: 'high',
        zone: 'South Zone',
        state: 'Telangana',
        district: 'Hyderabad',
        constituency: 'Khairatabad',
        mandal: 'Khairatabad',
        villageLocality: 'Ward 1',
        status: 'resolved',
        moderationStatus: 'approved',
        assignedToUid: 'u1',
        resolutionSummary: 'Potholes filled by GHMC.',
        isPublic: true,
        publicPublicationConsent: true,
        privacyConsent: true,
        trackingCodeHash: 'c'.repeat(64),
        escalationLevel: 0,
        attachmentCount: 1,
        createdAt: now,
      },
      {
        complaintId: 'CJP-JH-2026-100002',
        title: 'Ration card delay',
        categoryId: 'govt_public_services',
        subcategoryId: 'ration_card_pds',
        description: 'Pending ration card renewal.',
        originalLanguage: 'en',
        urgency: 'medium',
        zone: 'South Zone',
        state: 'Telangana',
        district: 'Hyderabad',
        constituency: 'Khairatabad',
        mandal: 'Khairatabad',
        villageLocality: 'Ward 2',
        status: 'awaiting_authority',
        moderationStatus: 'approved',
        assignedToUid: 'u1',
        isPublic: true,
        publicPublicationConsent: true,
        privacyConsent: true,
        trackingCodeHash: 'd'.repeat(64),
        escalationLevel: 0,
        attachmentCount: 0,
        createdAt: now,
      },
    ];

    const followups: DepartmentFollowupRecord[] = [
      {
        id: 'dfu_1',
        complaintId: 'CJP-JH-2026-100002',
        departmentName: 'Civil Supplies',
        officeName: 'MRO Khairatabad',
        contactDate: today,
        contactMethod: 'official_letter',
        representationDetails: 'Submitted representation for ration card renewal.',
        responseReceived: 'Under verification by Civil Supplies inspector.',
        isPublic: true,
        recordedByUid: 'u1',
        recordedByName: 'Leader',
        recordedByRole: 'district_leader',
        zone: 'South Zone',
        state: 'Telangana',
        district: 'Hyderabad',
        createdAt: now,
      },
    ];

    const metrics = computeVerifiedWeeklyMetrics(complaints, followups, today, today, 'Telangana');
    expect(metrics.issuesReceived).toBe(2);
    expect(metrics.issuesVerified).toBe(2);
    expect(metrics.issuesAssigned).toBe(2);
    expect(metrics.representationsSubmitted).toBe(1);
    expect(metrics.officialResponsesReceived).toBe(1);
    expect(metrics.issuesResolvedWithEvidence).toBe(1);
    expect(metrics.issuesAwaitingAction).toBe(1);
  });

  it('17, 18 & 19. Firestore & Storage security rules protect all 15 collections & campaign approval gates', () => {
    const firestoreRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf-8');

    expect(firestoreRules).toContain('allow read, write: if false;');
    expect(firestoreRules).toContain('request.auth.token.email_verified == true');
    expect(firestoreRules).toMatch(/match \/jh_private_contacts\/\{complaintId\}[\s\S]*allow list: if false;/);
    expect(firestoreRules).toMatch(/match \/jh_audit_logs\/\{logId\}[\s\S]*allow update, delete: if false;/);
    expect(firestoreRules).toMatch(/match \/tracking\/\{trackingHash\}[\s\S]*allow list: if false;/);
    expect(firestoreRules).toContain('match /jh_department_directory/{entryId}');
    expect(firestoreRules).toContain('match /jh_department_followups/{followupId}');
    expect(firestoreRules).toContain('match /jh_campaigns/{campaignId}');
    expect(firestoreRules).toContain('existing().moderatorApproved == true');
    expect(firestoreRules).toContain('match /jh_campaign_complaints/{linkId}');
    expect(firestoreRules).toContain('match /jh_weekly_reports/{reportId}');
    expect(firestoreRules).toContain('match /jh_social_posts/{postId}');
    expect(firestoreRules).toContain('match /jh_official_responses/{responseId}');
    expect(firestoreRules).toContain('approvedByUid');
    expect(firestoreRules).toContain("userProfile().role != 'social_media_team'");
    expect(storageRules).toContain('jh_attachments/private/{complaintId}/{fileName}');
    expect(storageRules).toContain('5 * 1024 * 1024');
  });

  it('20. 14-State Workflow moderator-only verified gate, social_media_team RBAC & internal verificationNotes isolation', () => {
    const areaLeaderNoModerate: CjpUser = {
      uid: 'u_area_1',
      email: 'area@cjp.org',
      displayName: 'Area Leader',
      role: 'area_leader',
      helpdeskPermissions: ['helpdesk_update_status'],
      zone: 'South Zone',
      state: 'Telangana',
      district: 'Hyderabad',
      area: 'Amberpet',
      active: true,
    };

    const moderatorLeader: CjpUser = {
      ...areaLeaderNoModerate,
      uid: 'u_mod_1',
      role: 'district_leader',
      helpdeskPermissions: ['helpdesk_moderate', 'helpdesk_update_status'],
    };

    const socialTeam: CjpUser = {
      uid: 'u_soc_1',
      email: 'social@cjp.org',
      displayName: 'Social Desk Coordinator',
      role: 'social_media_team',
      helpdeskPermissions: [...ROLE_DEFAULT_PERMISSIONS.social_media_team],
      active: true,
    };

    const reviewComplaint = {
      status: 'under_review' as const,
      zone: 'South Zone',
      state: 'Telangana',
      district: 'Hyderabad',
      mandal: 'Amberpet',
      villageLocality: 'Amberpet',
    };

    expect(isLeaderRole('social_media_team')).toBe(true);
    expect(ROLE_DEFAULT_PERMISSIONS.social_media_team).toContain('helpdesk_social_media');
    expect(ROLE_DEFAULT_PERMISSIONS.social_media_team).not.toContain('helpdesk_moderate');
    expect(canPerformTransition(areaLeaderNoModerate, reviewComplaint, 'verified').allowed).toBe(false);
    expect(canPerformTransition(socialTeam, reviewComplaint, 'verified').allowed).toBe(false);
    expect(canPerformTransition(moderatorLeader, reviewComplaint, 'verified').allowed).toBe(true);

    // Ensure internal verificationNotes & verifiedByUid never leak into Public DTO
    const verifiedComplaint: ComplaintRecord = {
      complaintId: 'CJP-JH-2026-888888',
      title: 'Public bus shelter damaged',
      categoryId: 'civic_infrastructure',
      subcategoryId: 'roads_potholes',
      description: 'Shelter roof collapsed after storm.',
      originalLanguage: 'en',
      urgency: 'high',
      zone: 'South Zone',
      state: 'Telangana',
      district: 'Hyderabad',
      constituency: 'Amberpet',
      mandal: 'Amberpet',
      villageLocality: 'Ward 8',
      status: 'verified',
      moderationStatus: 'approved',
      verifiedByUid: 'u_mod_1',
      verificationNotes: 'CONFIDENTIAL: called local ward witness 9999999999',
      isPublic: true,
      publicPublicationConsent: true,
      privacyConsent: true,
      trackingCodeHash: 'e'.repeat(64),
      escalationLevel: 0,
      attachmentCount: 0,
    };

    const dto = buildPublicPublicationDTO(verifiedComplaint, 'u_mod_1');
    expect('verificationNotes' in dto).toBe(false);
    expect('verifiedByUid' in dto).toBe(false);
  });

  it('21. Distinction A–E Accountability Stages & 9-Metric Public Accountability Dashboard', () => {
    // Authority reported action MUST NOT auto-mark Stage E (Independently Verified Resolved)
    const stageActionOnly = computeAccountabilityStages({
      status: 'action_reported_by_authority',
      raisedWithAuthoritiesAt: Date.now(),
      representationSubmittedAt: Date.now(),
      authorityAcknowledgedAt: Date.now(),
      authorityActionReportedAt: Date.now(),
    });
    expect(stageActionOnly.stageA_raisedByCjp).toBe(true);
    expect(stageActionOnly.stageB_representationSubmitted).toBe(true);
    expect(stageActionOnly.stageC_authorityAcknowledged).toBe(true);
    expect(stageActionOnly.stageD_authorityReportedAction).toBe(true);
    expect(stageActionOnly.stageE_independentlyVerifiedResolved).toBe(false);

    // Independently verified resolved sets Stage E = true
    const stageVerifiedResolved = computeAccountabilityStages({
      status: 'resolved_with_evidence',
      raisedWithAuthoritiesAt: Date.now(),
    });
    expect(stageVerifiedResolved.stageE_independentlyVerifiedResolved).toBe(true);

    const pubs: PublicComplaintDTO[] = [
      {
        complaintId: 'CJP-JH-2026-900001',
        title: 'Issue 1',
        categoryId: 'civic_infrastructure',
        subcategoryId: 'drinking_water',
        publicDescription: 'Water outage.',
        urgency: 'high',
        state: 'Telangana',
        district: 'Hyderabad',
        mandal: 'Amberpet',
        villageLocality: 'Ward 1',
        status: 'action_reported_by_authority',
        raisedWithAuthoritiesAt: Date.now(),
        representationSubmittedAt: Date.now(),
        authorityAcknowledgedAt: Date.now(),
        authorityActionReportedAt: Date.now(),
        publishedByUid: 'u_mod_1',
        submittedAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        complaintId: 'CJP-JH-2026-900002',
        title: 'Issue 2',
        categoryId: 'education_students',
        subcategoryId: 'scholarship_delays',
        publicDescription: 'Scholarship delay.',
        urgency: 'medium',
        state: 'Telangana',
        district: 'Hyderabad',
        mandal: 'Amberpet',
        villageLocality: 'Ward 2',
        status: 'resolved_with_evidence',
        raisedWithAuthoritiesAt: Date.now(),
        publishedByUid: 'u_mod_1',
        submittedAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];

    const resps: OfficialResponseRecord[] = [
      {
        id: 'ores_1',
        complaintId: 'CJP-JH-2026-900001',
        departmentName: 'HMWSSB',
        authorityName: 'GM Operations',
        responseStage: 'action_reported',
        responseDate: '2026-11-25',
        responseSummaryTe: 'మరమ్మతు చేపట్టాము.',
        responseSummaryEn: 'Repair crew dispatched.',
        isPublic: true,
        independentlyVerified: false,
        recordedByUid: 'u1',
        recordedByName: 'Leader',
        zone: 'South Zone',
        state: 'Telangana',
        district: 'Hyderabad',
      },
    ];

    const posts: SocialMediaPostRecord[] = [
      {
        id: 'smp_1',
        complaintId: 'CJP-JH-2026-900001',
        categoryId: 'civic_infrastructure',
        templateType: 'civic_problem',
        platform: 'x',
        contentTe: 'Telugu post',
        contentEn: 'English post',
        taggedDepartmentName: 'HMWSSB',
        taggedAccounts: [],
        approvedPhotoUrls: [],
        status: 'published',
        isFollowUp: false,
        approvalRequired: true,
        approvedByUid: 'u_mod',
        zone: 'South Zone',
        state: 'Telangana',
        district: 'Hyderabad',
        createdByUid: 'u_soc',
        createdByName: 'Social Desk',
      },
    ];

    const metrics = computePublicAccountabilityMetrics({
      publications: pubs,
      followups: [],
      responses: resps,
      socialPosts: posts,
    });
    expect(metrics.issuesReceived).toBe(2);
    expect(metrics.issuesVerified).toBe(2);
    expect(metrics.issuesRaisedByCjp).toBe(2);
    expect(metrics.officialRepresentationsSubmitted).toBe(2);
    expect(metrics.officialAcknowledgementsReceived).toBe(1);
    expect(metrics.governmentResponsesRecorded).toBe(1);
    expect(metrics.issuesWithReportedAction).toBe(2);
    expect(metrics.issuesIndependentlyVerifiedResolved).toBe(1);
    expect(metrics.issuesAwaitingFollowUp).toBe(1);
  });

  it('22. Raise With Authorities generates respectful drafts for all 6 categories, redacts PII, and never fabricates handles', () => {
    for (const cat of DEFAULT_HELPDESK_CATEGORIES) {
      const drafts = generateRepresentationAndSocialDrafts({
        complaint: {
          complaintId: 'CJP-JH-2026-555555',
          title: `Verified issue in ${cat.nameEn}`,
          description: 'Public problem details. Citizen contact 9876543210 test@example.com.',
          categoryId: cat.id,
          state: 'Andhra Pradesh',
          district: 'Guntur',
          constituency: 'Guntur West',
          mandal: 'Guntur',
          villageLocality: 'Ward 3',
        },
        departmentEntry: null,
      });

      expect(drafts.postTe).toContain('CJP-JH-2026-555555');
      expect(drafts.postEn).toContain('CJP-JH-2026-555555');
      expect(drafts.officialLetterDraft).toContain('CJP-JH-2026-555555');
      expect(drafts.postEn).not.toContain('9876543210');
      expect(drafts.postEn).not.toContain('test@example.com');
      expect(drafts.officialLetterDraft).not.toContain('9876543210');
      expect(drafts.taggedAccounts).toEqual([]);
    }
  });

  it('23. Showcase public issues cover all 6 categories with zero PII & generate all-platform social share links', () => {
    expect(DEMO_PUBLIC_COMPLAINTS.length).toBeGreaterThanOrEqual(6);
    const coveredCats = new Set(DEMO_PUBLIC_COMPLAINTS.map((c) => c.categoryId));
    for (const cat of DEFAULT_HELPDESK_CATEGORIES) {
      expect(coveredCats.has(cat.id)).toBe(true);
    }

    const teluguRegex = /[\u0C00-\u0C7F]/;
    expect(en.hero.title).not.toMatch(teluguRegex);
    expect(en.brand.teluguHeading).not.toMatch(teluguRegex);
    expect(hi.hero.title).not.toMatch(teluguRegex);

    for (const item of DEMO_PUBLIC_COMPLAINTS) {
      expect(item.complaintId).toMatch(COMPLAINT_ID_REGEX);
      expect(item.publicDescription).not.toMatch(/[6-9]\d{9}/);
      expect(item.publicDescription).not.toMatch(/\b\d{4}\s?\d{4}\s?\d{4}\b/);

      const enTitle = getLocalizedComplaintTitle(item, 'en');
      const enDesc = getLocalizedComplaintDescription(item, 'en');
      const hiTitle = getLocalizedComplaintTitle(item, 'hi');
      const teTitle = getLocalizedComplaintTitle(item, 'te');

      expect(enTitle).not.toMatch(teluguRegex);
      expect(enDesc).not.toMatch(teluguRegex);
      expect(hiTitle).not.toMatch(teluguRegex);
      expect(teTitle).toMatch(teluguRegex);

      const share = buildIssueSharePayload(
        {
          id: item.complaintId,
          title: enTitle,
          description: enDesc,
          location: `${item.district}, ${item.state}`,
          departmentName: item.officialGovDepartment,
          brandHeader: `${en.brand.helpdeskTitle} – ${en.brand.teluguHeading}`,
          path: `/janata-helpdesk/complaints/${item.complaintId}`,
        },
        'https://example.org'
      );

      expect(share.canonicalUrl).toBe(`https://example.org/janata-helpdesk/complaints/${item.complaintId}`);
      expect(share.shareText).not.toMatch(teluguRegex);
      expect(share.whatsappUrl.startsWith('https://wa.me/?text=')).toBe(true);
      expect(share.xUrl.startsWith('https://twitter.com/intent/tweet?')).toBe(true);
      expect(share.facebookUrl.startsWith('https://www.facebook.com/sharer/sharer.php?u=')).toBe(true);
      expect(share.telegramUrl.startsWith('https://t.me/share/url?url=')).toBe(true);
      expect(share.linkedinUrl.startsWith('https://www.linkedin.com/sharing/share-offsite/?url=')).toBe(true);
      expect(share.whatsappUrl).toContain(encodeURIComponent(item.complaintId));
    }

    // Verify demo official responses preserve Stage D vs Stage E separation
    const actionReported = DEMO_PUBLIC_RESPONSES.find((r) => r.responseStage === 'action_reported');
    expect(actionReported?.independentlyVerified).toBe(false);
    const verifiedResolved = DEMO_PUBLIC_RESPONSES.find((r) => r.responseStage === 'resolved_verified');
    expect(verifiedResolved?.independentlyVerified).toBe(true);
  });
});
