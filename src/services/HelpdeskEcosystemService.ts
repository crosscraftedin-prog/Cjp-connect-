import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config.ts';
import { handleFirestoreError, OperationType } from '../firebase/errors.ts';
import { toMillis } from '../firebase/helpdeskService.ts';
import { DEFAULT_DEPARTMENT_DIRECTORY } from '../shared/geography.ts';
import type {
  CampaignComplaintLink,
  CampaignRecord,
  CampaignStatus,
  CjpUser,
  ComplaintRecord,
  DepartmentContactMethod,
  DepartmentDirectoryEntry,
  DepartmentFollowupRecord,
  HelpdeskCategory,
  WeeklyReportRecord,
} from '../shared/types.ts';
import { PUBLIC_CAMPAIGN_STATUSES } from '../shared/workflow.ts';
import {
  DEMO_PUBLIC_CAMPAIGNS,
  DEMO_PUBLIC_FOLLOWUPS,
  DEMO_WEEKLY_REPORTS,
  getDemoFollowupsForComplaint,
} from '../shared/demoPublicIssues.ts';

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================================================
// 1. DEPARTMENT GUIDANCE SERVICE ("Where Should I Go?" / నా సమస్య ఎవరికి చెప్పాలి?)
// ============================================================================

export const DepartmentGuidanceService = {
  async listPublicEntries(): Promise<DepartmentDirectoryEntry[]> {
    const path = 'jh_department_directory';
    try {
      const q = query(collection(db, path), where('active', '==', true));
      const snap = await getDocs(q);
      if (snap.empty) {
        return DEFAULT_DEPARTMENT_DIRECTORY.map((e) => ({ ...e }));
      }
      return snap.docs.map((d) => d.data() as DepartmentDirectoryEntry);
    } catch (err) {
      console.warn('Department directory fallback to verified reference seed:', err);
      return DEFAULT_DEPARTMENT_DIRECTORY.map((e) => ({ ...e }));
    }
  },

  async listAllAdminEntries(): Promise<DepartmentDirectoryEntry[]> {
    const path = 'jh_department_directory';
    try {
      const q = query(collection(db, path), where('active', 'in', [true, false]));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as DepartmentDirectoryEntry);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async upsertEntry(entry: Omit<DepartmentDirectoryEntry, 'updatedAt'>): Promise<void> {
    const path = `jh_department_directory/${entry.id}`;
    try {
      const payload: Record<string, unknown> = {
        id: entry.id,
        categoryId: entry.categoryId,
        state: entry.state.trim(),
        departmentNameEn: entry.departmentNameEn.trim(),
        departmentNameTe: entry.departmentNameTe.trim(),
        authorityTitleEn: entry.authorityTitleEn.trim(),
        authorityTitleTe: entry.authorityTitleTe.trim(),
        grievanceScopeEn: entry.grievanceScopeEn.trim(),
        grievanceScopeTe: entry.grievanceScopeTe.trim(),
        requiredDocuments: entry.requiredDocuments.filter(Boolean).slice(0, 10),
        instructionsTe: entry.instructionsTe.trim(),
        instructionsEn: entry.instructionsEn.trim(),
        verifiedDate: entry.verifiedDate.trim(),
        active: entry.active,
        updatedAt: serverTimestamp(),
      };
      if (entry.subcategoryId?.trim()) payload.subcategoryId = entry.subcategoryId.trim();
      if (entry.officialPortalUrl?.trim()) payload.officialPortalUrl = entry.officialPortalUrl.trim();
      if (entry.officialHelpline?.trim()) payload.officialHelpline = entry.officialHelpline.trim();
      if (entry.officialEmail?.trim()) payload.officialEmail = entry.officialEmail.trim();
      if (entry.officialSocialHandles && entry.officialSocialHandles.length > 0) {
        payload.officialSocialHandles = entry.officialSocialHandles
          .filter((h) => h.handle.trim() && h.url.trim().startsWith('https://'))
          .slice(0, 8);
      }

      await setDoc(doc(db, 'jh_department_directory', entry.id), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async deleteEntry(entryId: string): Promise<void> {
    const path = `jh_department_directory/${entryId}`;
    try {
      await deleteDoc(doc(db, 'jh_department_directory', entryId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },
};

// ============================================================================
// 2. DEPARTMENT FOLLOW-UP SERVICE (Never Auto-Resolves Complaints)
// ============================================================================

export const DepartmentFollowupService = {
  async recordFollowup(params: {
    actor: CjpUser;
    complaint: ComplaintRecord;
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
  }): Promise<string> {
    const { actor, complaint } = params;
    const followupId = genId('dfu');
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const record: Record<string, unknown> = {
      id: followupId,
      complaintId: complaint.complaintId,
      departmentName: params.departmentName.trim().slice(0, 160),
      officeName: params.officeName.trim().slice(0, 160),
      contactDate: params.contactDate.trim().slice(0, 32),
      contactMethod: params.contactMethod,
      representationDetails: params.representationDetails.trim().slice(0, 2000),
      isPublic: params.isPublic,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      recordedByRole: actor.role,
      zone: complaint.zone,
      state: complaint.state,
      district: complaint.district,
      createdAt: now,
    };
    if (params.officerDesignation?.trim()) {
      record.officerDesignation = params.officerDesignation.trim().slice(0, 120);
    }
    if (params.officialReferenceNumber?.trim()) {
      record.officialReferenceNumber = params.officialReferenceNumber.trim().slice(0, 120);
    }
    if (params.responseReceived?.trim()) {
      record.responseReceived = params.responseReceived.trim().slice(0, 2000);
    }
    if (params.nextFollowUpDate?.trim()) {
      record.nextFollowUpDate = params.nextFollowUpDate.trim().slice(0, 32);
    }

    batch.set(doc(db, 'jh_department_followups', followupId), record);

    // IMPORTANT: Recording a follow-up NEVER auto-marks a complaint as resolved.
    // Record representationSubmittedAt (Stage B) and optional authorityAcknowledgedAt (Stage C).
    const complaintPatch: Record<string, unknown> = {
      representationSubmittedAt: now,
      updatedAt: now,
    };
    if (params.responseReceived?.trim()) {
      complaintPatch.authorityAcknowledgedAt = now;
    }
    if (params.officialReferenceNumber?.trim()) {
      complaintPatch.officialGovTrackRef = params.officialReferenceNumber.trim().slice(0, 120);
    }
    if (params.departmentName.trim()) {
      complaintPatch.officialGovDepartment = params.departmentName.trim().slice(0, 160);
    }
    if (params.nextFollowUpDate?.trim()) {
      complaintPatch.nextFollowUpDate = params.nextFollowUpDate.trim().slice(0, 32);
    }
    batch.update(doc(db, 'jh_complaints', complaint.complaintId), complaintPatch);
    const trackPatch: Record<string, unknown> = {
      updatedAt: now,
      latestUpdateMessage: `${params.departmentName.trim()} (${params.contactDate}): ${params.representationDetails.trim().slice(0, 300)}`,
    };
    if (params.officialReferenceNumber?.trim()) {
      trackPatch.officialGovTrackRef = params.officialReferenceNumber.trim().slice(0, 120);
    }
    if (params.departmentName.trim()) {
      trackPatch.officialGovDepartment = params.departmentName.trim().slice(0, 160);
    }
    batch.update(
      doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
      trackPatch
    );
    if (complaint.isPublic && params.isPublic) {
      const pubRef = doc(db, 'jh_publications', complaint.complaintId);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        const pubPatch: Record<string, unknown> = {
          representationSubmittedAt: now,
          updatedAt: now,
          latestPublicUpdate: `${params.departmentName.trim()} (${params.contactDate}): ${params.representationDetails.trim().slice(0, 300)}`,
        };
        if (params.responseReceived?.trim()) {
          pubPatch.authorityAcknowledgedAt = now;
        }
        if (params.officialReferenceNumber?.trim()) {
          pubPatch.officialGovTrackRef = params.officialReferenceNumber.trim().slice(0, 120);
        }
        if (params.departmentName.trim()) {
          pubPatch.officialGovDepartment = params.departmentName.trim().slice(0, 160);
        }
        batch.update(pubRef, pubPatch);
      }
    }

    if (params.responseReceived?.trim()) {
      const ntfId = genId('ntf');
      batch.set(doc(db, 'jh_notifications', ntfId), {
        id: ntfId,
        complaintId: complaint.complaintId,
        eventType: 'govt_response',
        recipientType: 'citizen',
        channel: 'in_app',
        titleTe: `ప్రభుత్వ శాఖ స్పందన నమోదైంది: ${complaint.complaintId}`,
        messageTe: `${params.departmentName.trim()}: ${params.responseReceived.trim().slice(0, 350)}`,
        titleEn: `Government Department Response Logged: ${complaint.complaintId}`,
        messageEn: `${params.departmentName.trim()}: ${params.responseReceived.trim().slice(0, 350)}`,
        deliveryStatus: 'queued',
        read: false,
        createdAt: now,
      });
    }

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: complaint.complaintId,
      action: 'department_followup_logged',
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      details: `${params.departmentName.trim()} (${params.contactMethod}) via ${params.officeName.trim()}: ${params.representationDetails.trim().slice(0, 300)}`,
      createdAt: now,
    });

    try {
      await batch.commit();
      return followupId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_department_followups/${followupId}`);
    }
  },

  async listByComplaint(complaintId: string, publicOnly: boolean): Promise<DepartmentFollowupRecord[]> {
    const path = 'jh_department_followups';
    const demoItems = publicOnly ? getDemoFollowupsForComplaint(complaintId) : [];
    try {
      const constraints = [where('complaintId', '==', complaintId)];
      if (publicOnly) constraints.push(where('isPublic', '==', true));
      const snap = await getDocs(query(collection(db, path), ...constraints));
      const liveItems = snap.docs.map((d) => d.data() as DepartmentFollowupRecord);
      const byId = new Map<string, DepartmentFollowupRecord>();
      for (const d of demoItems) byId.set(d.id, d);
      for (const l of liveItems) byId.set(l.id, l);
      return Array.from(byId.values()).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (err) {
      if (demoItems.length > 0) return demoItems;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async listRecentPublicFollowups(maxCount = 20): Promise<DepartmentFollowupRecord[]> {
    const path = 'jh_department_followups';
    try {
      const q = query(collection(db, path), where('isPublic', '==', true), limit(maxCount));
      const snap = await getDocs(q);
      const liveItems = snap.docs.map((d) => d.data() as DepartmentFollowupRecord);
      const byId = new Map<string, DepartmentFollowupRecord>();
      for (const d of DEMO_PUBLIC_FOLLOWUPS) byId.set(d.id, d);
      for (const l of liveItems) byId.set(l.id, l);
      return Array.from(byId.values())
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        .slice(0, maxCount);
    } catch (err) {
      console.warn('Public follow-ups read fallback to showcase records:', err);
      return DEMO_PUBLIC_FOLLOWUPS.slice(0, maxCount);
    }
  },

  async listAllAdminFollowups(maxCount = 150): Promise<DepartmentFollowupRecord[]> {
    const path = 'jh_department_followups';
    try {
      const q = query(collection(db, path), limit(maxCount));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as DepartmentFollowupRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },
};

// ============================================================================
// 3. CAMPAIGN SERVICE (CJP Public Campaigns – ప్రజల గొంతుక)
// ============================================================================

export const CampaignService = {
  async listPublicApprovedCampaigns(): Promise<CampaignRecord[]> {
    const path = 'jh_campaigns';
    try {
      const q = query(
        collection(db, path),
        where('moderatorApproved', '==', true),
        where('status', 'in', [...PUBLIC_CAMPAIGN_STATUSES])
      );
      const snap = await getDocs(q);
      const liveItems = snap.docs.map((d) => d.data() as CampaignRecord);
      const byId = new Map<string, CampaignRecord>();
      for (const d of DEMO_PUBLIC_CAMPAIGNS) byId.set(d.id, d);
      for (const l of liveItems) byId.set(l.id, l);
      return Array.from(byId.values()).sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
    } catch (err) {
      console.warn('Public campaigns read fallback to showcase records:', err);
      return DEMO_PUBLIC_CAMPAIGNS;
    }
  },

  async listAllAdminCampaigns(): Promise<CampaignRecord[]> {
    const path = 'jh_campaigns';
    try {
      const snap = await getDocs(query(collection(db, path), limit(100)));
      return snap.docs
        .map((d) => d.data() as CampaignRecord)
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async proposeCampaign(params: {
    actor: CjpUser;
    titleTe: string;
    titleEn: string;
    descriptionTe: string;
    descriptionEn: string;
    categoryId: string;
    affectedStates: string[];
    affectedDistricts: string[];
    responsibleLeaderName: string;
    approveImmediately?: boolean;
  }): Promise<string> {
    const id = genId('cmp');
    const canApproveDirectly =
      Boolean(params.approveImmediately) &&
      (params.actor.role === 'national_admin' ||
        (params.actor.helpdeskPermissions.includes('helpdesk_moderate') &&
          params.actor.helpdeskPermissions.includes('helpdesk_publish')));

    const now = serverTimestamp();
    const batch = writeBatch(db);

    const payload: Record<string, unknown> = {
      id,
      titleTe: params.titleTe.trim().slice(0, 180),
      titleEn: params.titleEn.trim().slice(0, 180),
      descriptionTe: params.descriptionTe.trim().slice(0, 2500),
      descriptionEn: params.descriptionEn.trim().slice(0, 2500),
      categoryId: params.categoryId,
      affectedStates: params.affectedStates.filter(Boolean).slice(0, 10),
      affectedDistricts: params.affectedDistricts.filter(Boolean).slice(0, 25),
      relatedComplaintCount: 0,
      responsibleLeaderUid: params.actor.uid,
      responsibleLeaderName: params.responsibleLeaderName.trim().slice(0, 120),
      responsibleRole: params.actor.role,
      representationsCount: 0,
      status: canApproveDirectly ? 'active' : 'proposed',
      moderatorApproved: canApproveDirectly,
      createdByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };
    if (canApproveDirectly) {
      payload.approvedByUid = params.actor.uid;
    }

    batch.set(doc(db, 'jh_campaigns', id), payload);

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: id,
      action: canApproveDirectly ? 'campaign_created_approved' : 'campaign_proposed',
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      toState: canApproveDirectly ? 'active' : 'proposed',
      details: `Campaign: ${params.titleEn.trim().slice(0, 200)}`,
      createdAt: now,
    });

    try {
      await batch.commit();
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_campaigns/${id}`);
    }
  },

  async moderateCampaign(params: {
    actor: CjpUser;
    campaign: CampaignRecord;
    approve: boolean;
    nextStatus: CampaignStatus;
    latestPublicUpdate?: string;
  }): Promise<void> {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const patch: Record<string, unknown> = {
      moderatorApproved: params.approve,
      status: params.nextStatus,
      approvedByUid: params.actor.uid,
      updatedAt: now,
    };
    if (params.latestPublicUpdate?.trim()) {
      patch.latestPublicUpdate = params.latestPublicUpdate.trim().slice(0, 1000);
    }

    batch.update(doc(db, 'jh_campaigns', params.campaign.id), patch);

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: params.campaign.id,
      action: params.approve ? 'campaign_approved' : 'campaign_unapproved',
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      fromState: params.campaign.status,
      toState: params.nextStatus,
      details: `Campaign moderation: approved=${params.approve}`,
      createdAt: now,
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jh_campaigns/${params.campaign.id}`);
    }
  },

  async updateCampaignProgress(params: {
    actor: CjpUser;
    campaign: CampaignRecord;
    status: CampaignStatus;
    representationsCount: number;
    governmentResponseSummary?: string;
    latestPublicUpdate?: string;
  }): Promise<void> {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const patch: Record<string, unknown> = {
      status: params.status,
      representationsCount: Math.max(0, Math.min(1000, Math.floor(params.representationsCount))),
      updatedAt: now,
    };
    if (params.governmentResponseSummary !== undefined) {
      patch.governmentResponseSummary = params.governmentResponseSummary.trim().slice(0, 1500);
    }
    if (params.latestPublicUpdate !== undefined) {
      patch.latestPublicUpdate = params.latestPublicUpdate.trim().slice(0, 1000);
    }

    batch.update(doc(db, 'jh_campaigns', params.campaign.id), patch);

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: params.campaign.id,
      action: 'campaign_progress_updated',
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      fromState: params.campaign.status,
      toState: params.status,
      details: `Representations=${params.representationsCount}. ${(params.latestPublicUpdate || '').slice(0, 200)}`,
      createdAt: now,
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jh_campaigns/${params.campaign.id}`);
    }
  },

  async linkVerifiedComplaint(params: {
    actor: CjpUser;
    campaign: CampaignRecord;
    complaintId: string;
    verificationNote?: string;
  }): Promise<void> {
    const linkId = genId('clnk');
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const linkPayload: Record<string, unknown> = {
      id: linkId,
      campaignId: params.campaign.id,
      complaintId: params.complaintId.trim().toUpperCase(),
      addedByUid: params.actor.uid,
      createdAt: now,
    };
    if (params.verificationNote?.trim()) {
      linkPayload.verificationNote = params.verificationNote.trim().slice(0, 400);
    }

    batch.set(doc(db, 'jh_campaign_complaints', linkId), linkPayload);
    batch.update(doc(db, 'jh_campaigns', params.campaign.id), {
      relatedComplaintCount: (params.campaign.relatedComplaintCount || 0) + 1,
      updatedAt: now,
    });

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: params.complaintId.trim().toUpperCase(),
      action: 'campaign_complaint_linked',
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      details: `Linked complaint to campaign ${params.campaign.id}`,
      createdAt: now,
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_campaign_complaints/${linkId}`);
    }
  },

  async listCampaignLinks(campaignId: string): Promise<CampaignComplaintLink[]> {
    const path = 'jh_campaign_complaints';
    try {
      const q = query(collection(db, path), where('campaignId', '==', campaignId));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as CampaignComplaintLink);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },
};

// ============================================================================
// 4. WEEKLY REPORT SERVICE (Sunday Public Report — Verified Live Metrics Only)
// ============================================================================

export function computeVerifiedWeeklyMetrics(
  complaints: ComplaintRecord[],
  followups: DepartmentFollowupRecord[],
  periodStartIso: string,
  periodEndIso: string,
  scopeState?: string,
  scopeDistrict?: string
): {
  issuesReceived: number;
  issuesVerified: number;
  issuesAssigned: number;
  representationsSubmitted: number;
  officialResponsesReceived: number;
  issuesResolvedWithEvidence: number;
  issuesAwaitingAction: number;
} {
  const startMs = Date.parse(`${periodStartIso}T00:00:00Z`) || 0;
  const endMs = Date.parse(`${periodEndIso}T23:59:59Z`) || Date.now();

  const scopedComplaints = complaints.filter((c) => {
    if (scopeState && c.state !== scopeState) return false;
    if (scopeDistrict && c.district !== scopeDistrict) return false;
    const createdMs = toMillis(c.createdAt);
    return createdMs === 0 || (createdMs >= startMs && createdMs <= endMs);
  });

  const scopedFollowups = followups.filter((f) => {
    if (scopeState && f.state !== scopeState) return false;
    if (scopeDistrict && f.district !== scopeDistrict) return false;
    const ms = toMillis(f.createdAt) || Date.parse(f.contactDate) || 0;
    return ms === 0 || (ms >= startMs && ms <= endMs);
  });

  const issuesReceived = scopedComplaints.length;
  const issuesVerified = scopedComplaints.filter((c) => c.moderationStatus === 'approved').length;
  const issuesAssigned = scopedComplaints.filter((c) => Boolean(c.assignedToUid)).length;
  const representationsSubmitted = scopedFollowups.length;
  const officialResponsesReceived = scopedFollowups.filter(
    (f) => typeof f.responseReceived === 'string' && f.responseReceived.trim().length > 0
  ).length;
  const issuesResolvedWithEvidence = scopedComplaints.filter(
    (c) =>
      (c.status === 'resolved_with_evidence' || c.status === 'resolved' || c.status === 'closed') &&
      Boolean(c.resolutionSummary && c.resolutionSummary.trim().length > 0)
  ).length;
  const issuesAwaitingAction = scopedComplaints.filter(
    (c) =>
      c.status !== 'resolved_with_evidence' &&
      c.status !== 'resolved' &&
      c.status !== 'closed' &&
      c.status !== 'rejected' &&
      c.status !== 'duplicate'
  ).length;

  return {
    issuesReceived,
    issuesVerified,
    issuesAssigned,
    representationsSubmitted,
    officialResponsesReceived,
    issuesResolvedWithEvidence,
    issuesAwaitingAction,
  };
}

export const WeeklyReportService = {
  async listPublishedReports(): Promise<WeeklyReportRecord[]> {
    const path = 'jh_weekly_reports';
    try {
      const q = query(collection(db, path), where('published', '==', true), limit(52));
      const snap = await getDocs(q);
      const liveItems = snap.docs.map((d) => d.data() as WeeklyReportRecord);
      const byId = new Map<string, WeeklyReportRecord>();
      for (const d of DEMO_WEEKLY_REPORTS) byId.set(d.id, d);
      for (const l of liveItems) byId.set(l.id, l);
      return Array.from(byId.values()).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (err) {
      console.warn('Weekly reports read fallback to showcase records:', err);
      return DEMO_WEEKLY_REPORTS;
    }
  },

  async listAllAdminReports(): Promise<WeeklyReportRecord[]> {
    const path = 'jh_weekly_reports';
    try {
      const snap = await getDocs(query(collection(db, path), limit(52)));
      return snap.docs
        .map((d) => d.data() as WeeklyReportRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async createVerifiedReport(params: {
    actor: CjpUser;
    weekLabel: string;
    periodStart: string;
    periodEnd: string;
    scopeState?: string;
    scopeDistrict?: string;
    complaints: ComplaintRecord[];
    followups: DepartmentFollowupRecord[];
    summaryTe: string;
    summaryEn: string;
    published: boolean;
  }): Promise<string> {
    const id = genId('wkr');
    const metrics = computeVerifiedWeeklyMetrics(
      params.complaints,
      params.followups,
      params.periodStart,
      params.periodEnd,
      params.scopeState,
      params.scopeDistrict
    );
    const now = serverTimestamp();

    const payload: Record<string, unknown> = {
      id,
      weekLabel: params.weekLabel.trim().slice(0, 80),
      periodStart: params.periodStart.trim().slice(0, 32),
      periodEnd: params.periodEnd.trim().slice(0, 32),
      ...metrics,
      summaryTe: params.summaryTe.trim().slice(0, 2000),
      summaryEn: params.summaryEn.trim().slice(0, 2000),
      published: params.published,
      publishedByUid: params.actor.uid,
      publishedByName: params.actor.displayName,
      createdAt: now,
      updatedAt: now,
    };
    if (params.scopeState?.trim()) payload.scopeState = params.scopeState.trim();
    if (params.scopeDistrict?.trim()) payload.scopeDistrict = params.scopeDistrict.trim();

    try {
      await setDoc(doc(db, 'jh_weekly_reports', id), payload);
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_weekly_reports/${id}`);
    }
  },

  async togglePublishReport(reportId: string, published: boolean): Promise<void> {
    const path = `jh_weekly_reports/${reportId}`;
    try {
      await updateDoc(doc(db, 'jh_weekly_reports', reportId), {
        published,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
};

// ============================================================================
// 5. CATEGORY MANAGEMENT SERVICE (Configurable Public Issue Departments)
// ============================================================================

export const CategoryManagementService = {
  async listAllAdminCategories(): Promise<HelpdeskCategory[]> {
    const path = 'jh_categories';
    try {
      const q = query(collection(db, path), where('active', 'in', [true, false]));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as HelpdeskCategory)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async upsertCategory(category: Omit<HelpdeskCategory, 'updatedAt'>): Promise<void> {
    const path = `jh_categories/${category.id}`;
    try {
      await setDoc(doc(db, 'jh_categories', category.id), {
        id: category.id,
        nameTe: category.nameTe.trim(),
        nameEn: category.nameEn.trim(),
        nameHi: category.nameHi.trim(),
        subcategories: category.subcategories,
        active: category.active,
        sortOrder: category.sortOrder,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async toggleCategoryActive(categoryId: string, active: boolean): Promise<void> {
    const path = `jh_categories/${categoryId}`;
    try {
      await updateDoc(doc(db, 'jh_categories', categoryId), {
        active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
};
