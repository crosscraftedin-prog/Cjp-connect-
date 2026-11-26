import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { auth, db, storage } from './config.ts';
import { handleFirestoreError, OperationType } from './errors.ts';
import type {
  AppLanguage,
  AssignmentRecord,
  AttachmentRecord,
  AuditLogRecord,
  CjpRole,
  CjpUser,
  ComplaintRecord,
  ComplaintStatus,
  ComplaintUpdateRecord,
  ComplaintUpdateType,
  ComplaintUrgency,
  HelpdeskCategory,
  HelpdeskNotificationRecord,
  HelpdeskPermission,
  HelpdeskSettings,
  OrgHierarchyNode,
  PrivateContactRecord,
  PublicComplaintDTO,
  TrackingSnapshot,
} from '../shared/types.ts';
import {
  buildPublicPublicationDTO,
  canPerformTransition,
  PUBLIC_ELIGIBLE_STATUSES,
  redactInlinePII,
  validateAttachmentFile,
} from '../shared/workflow.ts';
import {
  DEFAULT_DEPARTMENT_DIRECTORY,
  DEFAULT_HELPDESK_CATEGORIES,
} from '../shared/geography.ts';
import { resolveComplaintLeadershipRouting } from '../services/ComplaintAssignmentService.ts';
import {
  DEMO_PUBLIC_COMPLAINTS,
  getDemoAttachmentsForComplaint,
  getDemoPublicComplaintById,
  getDemoUpdatesForComplaint,
} from '../shared/demoPublicIssues.ts';

function genDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function formatTimestamp(value: unknown, lang: AppLanguage = 'te'): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (value instanceof Timestamp) {
    date = value.toDate();
  } else if (typeof value === 'object' && value !== null && 'seconds' in value) {
    date = new Date(Number((value as { seconds: number }).seconds) * 1000);
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  const locale = lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value) || 0;
  return 0;
}

// ============================================================================
// PUBLIC PORTAL READS (Strict Whitelisted DTOs — Zero PII)
// ============================================================================

export async function fetchHelpdeskCategories(): Promise<HelpdeskCategory[]> {
  const path = 'jh_categories';
  try {
    const q = query(collection(db, path), where('active', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_HELPDESK_CATEGORIES.map((c) => ({ ...c }));
    }
    return snap.docs
      .map((d) => d.data() as HelpdeskCategory)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    console.warn('Falling back to default categories:', err);
    return DEFAULT_HELPDESK_CATEGORIES.map((c) => ({ ...c }));
  }
}

export async function fetchPublicDirectory(options: {
  district?: string;
  categoryId?: string;
  status?: PublicComplaintDTO['status'] | '';
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
}): Promise<{
  items: PublicComplaintDTO[];
  lastDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
}> {
  const path = 'jh_publications';
  const pageSize = options.pageSize ?? 12;

  const matchingDemoItems = options.cursor
    ? []
    : DEMO_PUBLIC_COMPLAINTS.filter((item) => {
        if (options.status && item.status !== options.status) return false;
        if (options.district && item.district !== options.district) return false;
        if (options.categoryId && item.categoryId !== options.categoryId) return false;
        return true;
      });

  try {
    const constraints = [];
    if (options.status) {
      constraints.push(where('status', '==', options.status));
    } else {
      constraints.push(where('status', 'in', [...PUBLIC_ELIGIBLE_STATUSES]));
    }
    if (options.district) {
      constraints.push(where('district', '==', options.district));
    }
    if (options.categoryId) {
      constraints.push(where('categoryId', '==', options.categoryId));
    }
    constraints.push(limit(pageSize + 1));
    if (options.cursor) {
      constraints.push(startAfter(options.cursor));
    }

    const q = query(collection(db, path), ...constraints);
    const snap = await getDocs(q);
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const sliced = hasMore ? docs.slice(0, pageSize) : docs;
    const liveItems = sliced.map((d) => d.data() as PublicComplaintDTO);

    const byId = new Map<string, PublicComplaintDTO>();
    for (const demo of matchingDemoItems) byId.set(demo.complaintId, demo);
    for (const live of liveItems) byId.set(live.complaintId, live);

    const items = Array.from(byId.values())
      .sort((a, b) => toMillis(b.publishedAt) - toMillis(a.publishedAt))
      .slice(0, pageSize);

    return {
      items,
      lastDoc: sliced.length > 0 ? sliced[sliced.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    console.warn('Public directory Firestore read failed; serving showcase records:', err);
    return {
      items: matchingDemoItems
        .sort((a, b) => toMillis(b.publishedAt) - toMillis(a.publishedAt))
        .slice(0, pageSize),
      lastDoc: null,
      hasMore: false,
    };
  }
}

export async function fetchPublicPortalStats(): Promise<{
  totalPublished: number;
  resolvedCount: number;
  inProgressCount: number;
  districtsCovered: number;
}> {
  const path = 'jh_publications';
  let liveItems: PublicComplaintDTO[] = [];
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', [...PUBLIC_ELIGIBLE_STATUSES]),
      limit(300)
    );
    const snap = await getDocs(q);
    liveItems = snap.docs.map((d) => d.data() as PublicComplaintDTO);
  } catch (err) {
    console.warn('Public stats Firestore read failed; falling back to showcase records:', err);
  }

  const byId = new Map<string, PublicComplaintDTO>();
  for (const demo of DEMO_PUBLIC_COMPLAINTS) byId.set(demo.complaintId, demo);
  for (const live of liveItems) byId.set(live.complaintId, live);
  const items = Array.from(byId.values());

  const districts = new Set(items.map((i) => i.district).filter(Boolean));
  const resolvedCount = items.filter(
    (i) => i.status === 'resolved_with_evidence' || i.status === 'resolved' || i.status === 'closed'
  ).length;
  const inProgressCount = items.filter(
    (i) =>
      i.status === 'assigned' ||
      i.status === 'raised_with_authorities' ||
      i.status === 'representation_submitted' ||
      i.status === 'awaiting_official_response' ||
      i.status === 'followup_in_progress' ||
      i.status === 'action_reported_by_authority' ||
      i.status === 'in_progress' ||
      i.status === 'awaiting_authority'
  ).length;

  return {
    totalPublished: items.length,
    resolvedCount,
    inProgressCount,
    districtsCovered: districts.size,
  };
}

export async function fetchPublicComplaintDetail(complaintId: string): Promise<{
  publication: PublicComplaintDTO | null;
  publicUpdates: ComplaintUpdateRecord[];
  approvedAttachments: AttachmentRecord[];
}> {
  const pubPath = `jh_publications/${complaintId}`;
  try {
    const pubSnap = await getDoc(doc(db, 'jh_publications', complaintId));
    if (!pubSnap.exists()) {
      const demoPub = getDemoPublicComplaintById(complaintId);
      if (demoPub) {
        return {
          publication: demoPub,
          publicUpdates: getDemoUpdatesForComplaint(complaintId).sort(
            (a, b) => toMillis(a.createdAt) - toMillis(b.createdAt)
          ),
          approvedAttachments: getDemoAttachmentsForComplaint(complaintId),
        };
      }
      return { publication: null, publicUpdates: [], approvedAttachments: [] };
    }

    const updatesQ = query(
      collection(db, 'jh_complaint_updates'),
      where('complaintId', '==', complaintId),
      where('isPublic', '==', true)
    );
    const attachQ = query(
      collection(db, 'jh_attachments'),
      where('complaintId', '==', complaintId),
      where('isPublicApproved', '==', true)
    );

    const [updatesSnap, attachSnap] = await Promise.all([getDocs(updatesQ), getDocs(attachQ)]);

    return {
      publication: pubSnap.data() as PublicComplaintDTO,
      publicUpdates: updatesSnap.docs
        .map((d) => d.data() as ComplaintUpdateRecord)
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt)),
      approvedAttachments: attachSnap.docs
        .map((d) => d.data() as AttachmentRecord)
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt)),
    };
  } catch (err) {
    const demoPub = getDemoPublicComplaintById(complaintId);
    if (demoPub) {
      return {
        publication: demoPub,
        publicUpdates: getDemoUpdatesForComplaint(complaintId).sort(
          (a, b) => toMillis(a.createdAt) - toMillis(b.createdAt)
        ),
        approvedAttachments: getDemoAttachmentsForComplaint(complaintId),
      };
    }
    handleFirestoreError(err, OperationType.GET, pubPath);
  }
}

// ============================================================================
// CITIZEN REGISTRATION & ANTI-IDOR TRACKING
// ============================================================================

export async function submitCitizenComplaint(input: {
  title: string;
  categoryId: string;
  subcategoryId: string;
  description: string;
  originalLanguage: AppLanguage;
  urgency: ComplaintUrgency;
  state: string;
  district: string;
  constituency: string;
  mandal: string;
  villageLocality: string;
  locality?: string;
  latitude?: number;
  longitude?: number;
  citizenName: string;
  mobileNumber: string;
  email?: string;
  otpProofToken: string;
  privacyConsent: boolean;
  publicPublicationConsent: boolean;
  honeypot: string;
  formOpenedAtMs: number;
  files: File[];
}): Promise<{ complaintId: string }> {
  // 1. Validate full submission + verify OTP proof + generate trusted Complaint ID on backend
  const prepareRes = await fetch('/api/janata-helpdesk/complaints/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...input,
      attachments: input.files.map((f) => ({ name: f.name, type: f.type, size: f.size })),
    }),
  });

  const prepareData = (await prepareRes.json()) as {
    complaintId?: string;
    trackingCodeHash?: string;
    sanitized?: {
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
      citizenName: string;
      mobileNumber: string;
      email?: string;
      privacyConsent: boolean;
      publicPublicationConsent: boolean;
    };
    error?: string;
  };

  if (!prepareRes.ok || !prepareData.complaintId || !prepareData.trackingCodeHash || !prepareData.sanitized) {
    throw new Error(prepareData.error || 'Server validation failed for complaint submission.');
  }

  const { complaintId, trackingCodeHash, sanitized } = prepareData;

  // 2. Upload validated files to quarantined private Storage prefix
  const uploadedAttachments: Omit<AttachmentRecord, 'createdAt'>[] = [];
  for (const file of input.files) {
    const check = validateAttachmentFile(file);
    if (!check.valid || !check.kind) {
      throw new Error(`${file.name}: ${check.error}`);
    }
    const attId = genDocId('att');
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const storagePath = `jh_attachments/private/${complaintId}/${attId}_${safeName}`;
    let downloadUrl = '';
    try {
      const fileRef = storageRef(storage, storagePath);
      await uploadBytes(fileRef, file, { contentType: file.type });
      downloadUrl = await getDownloadURL(fileRef);
    } catch (storageErr) {
      console.warn('Firebase Storage upload skipped (bucket may need activation):', storageErr);
    }

    uploadedAttachments.push({
      id: attId,
      complaintId,
      fileName: safeName,
      mimeType: file.type,
      sizeBytes: file.size,
      kind: check.kind,
      storagePath,
      ...(downloadUrl ? { downloadUrl } : {}),
      isPublicApproved: false,
      isResolutionEvidence: false,
      uploadedByType: 'citizen',
    });
  }

  // 3. Atomic Firestore batch write enforcing PII isolation & tracking snapshot creation
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const complaintDoc: Record<string, unknown> = {
    complaintId,
    title: sanitized.title,
    categoryId: sanitized.categoryId,
    subcategoryId: sanitized.subcategoryId,
    description: sanitized.description,
    originalLanguage: sanitized.originalLanguage,
    urgency: sanitized.urgency,
    zone: sanitized.zone,
    state: sanitized.state,
    district: sanitized.district,
    constituency: sanitized.constituency,
    mandal: sanitized.mandal,
    villageLocality: sanitized.villageLocality,
    status: 'submitted',
    moderationStatus: 'pending',
    routingStatus: 'unassigned',
    isPublic: false,
    publicPublicationConsent: sanitized.publicPublicationConsent,
    privacyConsent: true,
    trackingCodeHash,
    escalationLevel: 0,
    attachmentCount: uploadedAttachments.length,
    createdAt: now,
    updatedAt: now,
  };
  if (sanitized.locality) complaintDoc.locality = sanitized.locality;
  if (sanitized.latitude !== undefined) complaintDoc.latitude = sanitized.latitude;
  if (sanitized.longitude !== undefined) complaintDoc.longitude = sanitized.longitude;

  batch.set(doc(db, 'jh_complaints', complaintId), complaintDoc);

  const privateContactDoc: Record<string, unknown> = {
    complaintId,
    citizenName: sanitized.citizenName,
    mobileNumber: sanitized.mobileNumber,
    otpVerified: true,
    privacyConsent: true,
    publicPublicationConsent: sanitized.publicPublicationConsent,
    district: sanitized.district,
    state: sanitized.state,
    zone: sanitized.zone,
    createdAt: now,
  };
  if (sanitized.email) privateContactDoc.email = sanitized.email;
  batch.set(doc(db, 'jh_private_contacts', complaintId), privateContactDoc);

  batch.set(doc(db, 'jh_complaints', complaintId, 'tracking', trackingCodeHash), {
    complaintId,
    title: sanitized.title,
    categoryId: sanitized.categoryId,
    district: sanitized.district,
    mandal: sanitized.mandal,
    villageLocality: sanitized.villageLocality,
    status: 'submitted',
    moderationStatus: 'pending',
    isPublic: false,
    urgency: sanitized.urgency,
    latestUpdateMessage: 'ఫిర్యాదు విజయవంతంగా నమోదైంది. పరిశీలన కోసం క్యూలో ఉంది. / Complaint submitted and queued for review.',
    createdAt: now,
    updatedAt: now,
  });

  const updateId = genDocId('upd');
  batch.set(doc(db, 'jh_complaint_updates', updateId), {
    id: updateId,
    complaintId,
    type: 'submission',
    toStatus: 'submitted',
    message: 'పౌర OTP నిర్ధారణతో ఫిర్యాదు నమోదైంది. / Complaint registered with verified citizen OTP.',
    isPublic: true,
    authorName: 'Citizen (OTP Verified)',
    authorRole: 'citizen',
    createdAt: now,
  });

  for (const att of uploadedAttachments) {
    batch.set(doc(db, 'jh_attachments', att.id), {
      ...att,
      createdAt: now,
    });
  }

  const notifId = genDocId('ntf');
  batch.set(doc(db, 'jh_notifications', notifId), {
    id: notifId,
    complaintId,
    eventType: 'submission_ack',
    recipientType: 'citizen',
    channel: 'in_app',
    titleTe: `ఫిర్యాదు నమోదైంది: ${complaintId}`,
    messageTe: 'మీ ఫిర్యాదు CJP జనతా హెల్ప్‌డెస్క్‌లో నమోదైంది. త్వరలోనే పరిశీలన ప్రారంభమవుతుంది.',
    titleEn: `Complaint Submitted: ${complaintId}`,
    messageEn: 'Your complaint has been logged at CJP Janata Helpdesk and queued for moderation.',
    deliveryStatus: 'queued',
    read: false,
    createdAt: now,
  });

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId,
    action: 'complaint_submitted',
    actorRole: 'citizen',
    toState: 'submitted',
    details: `OTP-verified citizen grievance submitted in ${sanitized.district}, ${sanitized.state}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_complaints/${complaintId}`);
  }

  return { complaintId };
}

export async function trackCitizenComplaint(
  complaintIdInput: string,
  mobileNumber: string
): Promise<{
  snapshot: TrackingSnapshot | null;
  publicUpdates: ComplaintUpdateRecord[];
}> {
  const res = await fetch('/api/janata-helpdesk/track/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      complaintId: complaintIdInput.trim().toUpperCase(),
      mobileNumber,
    }),
  });
  const data = (await res.json()) as { complaintId?: string; trackingHash?: string; error?: string };
  if (!res.ok || !data.complaintId || !data.trackingHash) {
    throw new Error(data.error || 'Invalid complaint ID or mobile number.');
  }

  const trackPath = `jh_complaints/${data.complaintId}/tracking/${data.trackingHash}`;
  try {
    const snap = await getDoc(
      doc(db, 'jh_complaints', data.complaintId, 'tracking', data.trackingHash)
    );
    if (!snap.exists()) {
      return { snapshot: null, publicUpdates: [] };
    }

    const updatesQ = query(
      collection(db, 'jh_complaint_updates'),
      where('complaintId', '==', data.complaintId),
      where('isPublic', '==', true)
    );
    const updatesSnap = await getDocs(updatesQ);

    return {
      snapshot: snap.data() as TrackingSnapshot,
      publicUpdates: updatesSnap.docs
        .map((d) => d.data() as ComplaintUpdateRecord)
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt)),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, trackPath);
  }
}

// ============================================================================
// ADMIN PANEL OPERATIONS (RBAC + GEOGRAPHY SCOPED)
// ============================================================================

export async function fetchScopedComplaints(profile: CjpUser): Promise<ComplaintRecord[]> {
  const path = 'jh_complaints';
  try {
    let q;
    if (profile.role === 'national_admin') {
      q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    } else if (profile.role === 'social_media_team') {
      if (profile.district) {
        q = query(collection(db, path), where('district', '==', profile.district), limit(250));
      } else if (profile.state) {
        q = query(collection(db, path), where('state', '==', profile.state), limit(250));
      } else {
        q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
      }
    } else if (profile.role === 'zone_leader' && profile.zone) {
      q = query(collection(db, path), where('zone', '==', profile.zone), limit(250));
    } else if (profile.role === 'state_leader' && profile.state) {
      q = query(collection(db, path), where('state', '==', profile.state), limit(250));
    } else if ((profile.role === 'district_leader' || profile.role === 'area_leader') && profile.district) {
      q = query(collection(db, path), where('district', '==', profile.district), limit(250));
    } else {
      return [];
    }

    const snap = await getDocs(q);
    let rows = snap.docs
      .map((d) => d.data() as ComplaintRecord)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));

    if (profile.role === 'area_leader' && profile.area) {
      const areaLower = profile.area.trim().toLowerCase();
      rows = rows.filter(
        (c) =>
          c.mandal.toLowerCase() === areaLower ||
          c.villageLocality.toLowerCase() === areaLower
      );
    }

    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAdminComplaintBundle(
  complaintId: string,
  includePrivateContact = true
): Promise<{
  privateContact: PrivateContactRecord | null;
  updates: ComplaintUpdateRecord[];
  assignments: AssignmentRecord[];
  attachments: AttachmentRecord[];
  auditLogs: AuditLogRecord[];
}> {
  try {
    const contactPromise = includePrivateContact
      ? getDoc(doc(db, 'jh_private_contacts', complaintId)).catch(() => null)
      : Promise.resolve(null);

    const [contactSnap, updatesSnap, assignSnap, attachSnap, auditSnap] = await Promise.all([
      contactPromise,
      getDocs(query(collection(db, 'jh_complaint_updates'), where('complaintId', '==', complaintId))),
      getDocs(
        query(
          collection(db, 'jh_assignments'),
          where('complaintId', '==', complaintId),
          where('assignedRole', 'in', [
            'national_admin',
            'zone_leader',
            'state_leader',
            'district_leader',
            'area_leader',
            'social_media_team',
          ])
        )
      ),
      getDocs(query(collection(db, 'jh_attachments'), where('complaintId', '==', complaintId))),
      getDocs(
        query(
          collection(db, 'jh_audit_logs'),
          where('complaintId', '==', complaintId),
          where('actorRole', 'in', [
            'citizen',
            'national_admin',
            'zone_leader',
            'state_leader',
            'district_leader',
            'area_leader',
            'social_media_team',
          ])
        )
      ),
    ]);

    return {
      privateContact: contactSnap && contactSnap.exists() ? (contactSnap.data() as PrivateContactRecord) : null,
      updates: updatesSnap.docs
        .map((d) => d.data() as ComplaintUpdateRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
      assignments: assignSnap.docs
        .map((d) => d.data() as AssignmentRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
      attachments: attachSnap.docs
        .map((d) => d.data() as AttachmentRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
      auditLogs: auditSnap.docs
        .map((d) => d.data() as AuditLogRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `jh_complaints/${complaintId}`);
  }
}

async function verifyTransitionOnServer(
  actor: CjpUser,
  complaint: ComplaintRecord,
  targetStatus: ComplaintStatus
): Promise<void> {
  const localCheck = canPerformTransition(actor, complaint, targetStatus);
  if (!localCheck.allowed) {
    throw new Error(localCheck.reason || 'Transition not permitted.');
  }
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Authentication session expired.');

  const res = await fetch('/api/janata-helpdesk/workflow/validate-transition', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      actor,
      complaint: {
        status: complaint.status,
        zone: complaint.zone,
        state: complaint.state,
        district: complaint.district,
        mandal: complaint.mandal,
        villageLocality: complaint.villageLocality,
      },
      targetStatus,
    }),
  });
  if (!res.ok) {
    const err = (await res.json()) as { error?: string };
    throw new Error(err.error || 'Server rejected workflow transition.');
  }
}

async function triggerOptionalExternalNotification(
  mobile: string | undefined,
  channel: 'sms' | 'whatsapp',
  message: string
): Promise<'sent' | 'skipped_unconfigured' | 'failed'> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token || !mobile) return 'skipped_unconfigured';
    const res = await fetch('/api/janata-helpdesk/notifications/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mobile, channel, message }),
    });
    if (!res.ok) return 'failed';
    const data = (await res.json()) as { deliveryStatus?: 'sent' | 'skipped_unconfigured' | 'failed' };
    return data.deliveryStatus ?? 'skipped_unconfigured';
  } catch {
    return 'failed';
  }
}

export async function performWorkflowTransition(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  targetStatus: ComplaintStatus;
  updateType: ComplaintUpdateType;
  message: string;
  isPublicUpdate: boolean;
  officialGovTrackRef?: string;
  officialGovDepartment?: string;
  verificationNotes?: string;
  correctionOrTakedownNote?: string;
  resolutionSummary?: string;
  duplicateOfComplaintId?: string;
  publishToDirectory?: boolean;
  citizenMobile?: string;
}): Promise<void> {
  const { actor, complaint, targetStatus, updateType, message, isPublicUpdate } = params;

  await verifyTransitionOnServer(actor, complaint, targetStatus);

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const nextModerationStatus =
    targetStatus === 'verified' || targetStatus === 'approved'
      ? 'approved'
      : targetStatus === 'rejected'
      ? 'rejected'
      : complaint.moderationStatus;

  const shouldBePublic =
    params.publishToDirectory === true &&
    nextModerationStatus === 'approved' &&
    complaint.publicPublicationConsent &&
    PUBLIC_ELIGIBLE_STATUSES.includes(targetStatus as PublicComplaintDTO['status'])
      ? true
      : params.publishToDirectory === false
      ? false
      : complaint.isPublic && PUBLIC_ELIGIBLE_STATUSES.includes(targetStatus as PublicComplaintDTO['status']);

  const complaintUpdates: Record<string, unknown> = {
    status: targetStatus,
    updatedAt: now,
  };
  if (nextModerationStatus !== complaint.moderationStatus) {
    complaintUpdates.moderationStatus = nextModerationStatus;
  }
  if (shouldBePublic !== complaint.isPublic) {
    complaintUpdates.isPublic = shouldBePublic;
  }
  if (targetStatus === 'verified' || targetStatus === 'approved') {
    complaintUpdates.verifiedAt = now;
    complaintUpdates.verifiedByUid = actor.uid;
    if (params.verificationNotes?.trim()) {
      complaintUpdates.verificationNotes = params.verificationNotes.trim().slice(0, 1500);
    }
  }
  if (targetStatus === 'raised_with_authorities') {
    complaintUpdates.raisedWithAuthoritiesAt = now;
  }
  if (targetStatus === 'representation_submitted') {
    complaintUpdates.representationSubmittedAt = now;
  }
  if (targetStatus === 'action_reported_by_authority') {
    complaintUpdates.authorityAcknowledgedAt = now;
    complaintUpdates.authorityActionReportedAt = now;
  }
  if (params.officialGovTrackRef !== undefined && params.officialGovTrackRef.trim()) {
    complaintUpdates.officialGovTrackRef = params.officialGovTrackRef.trim();
  }
  if (params.officialGovDepartment !== undefined && params.officialGovDepartment.trim()) {
    complaintUpdates.officialGovDepartment = params.officialGovDepartment.trim();
  }
  if (params.resolutionSummary !== undefined && params.resolutionSummary.trim()) {
    complaintUpdates.resolutionSummary = params.resolutionSummary.trim();
  }
  if (params.correctionOrTakedownNote !== undefined && params.correctionOrTakedownNote.trim()) {
    complaintUpdates.correctionOrTakedownNote = redactInlinePII(params.correctionOrTakedownNote.trim()).slice(0, 1000);
  }
  if (params.duplicateOfComplaintId !== undefined && params.duplicateOfComplaintId.trim()) {
    complaintUpdates.duplicateOfComplaintId = params.duplicateOfComplaintId.trim();
  }

  batch.update(doc(db, 'jh_complaints', complaint.complaintId), complaintUpdates);

  // Keep HMAC citizen tracking snapshot in sync
  const trackingUpdates: Record<string, unknown> = {
    status: targetStatus,
    moderationStatus: nextModerationStatus,
    isPublic: shouldBePublic,
    updatedAt: now,
  };
  if (isPublicUpdate && message.trim()) {
    trackingUpdates.latestUpdateMessage = message.trim().slice(0, 1000);
  }
  if (params.officialGovTrackRef?.trim()) {
    trackingUpdates.officialGovTrackRef = params.officialGovTrackRef.trim();
  }
  if (params.officialGovDepartment?.trim()) {
    trackingUpdates.officialGovDepartment = params.officialGovDepartment.trim();
  }
  if (params.resolutionSummary?.trim()) {
    trackingUpdates.resolutionSummary = params.resolutionSummary.trim();
  }
  batch.update(
    doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
    trackingUpdates
  );

  // Sync Public Publication DTO (`jh_publications`) — explicit whitelist only (NEVER includes verificationNotes or PII)
  const mergedComplaint: ComplaintRecord = {
    ...complaint,
    status: targetStatus,
    moderationStatus: nextModerationStatus,
    isPublic: shouldBePublic,
    ...(params.officialGovTrackRef?.trim() ? { officialGovTrackRef: params.officialGovTrackRef.trim() } : {}),
    ...(params.officialGovDepartment?.trim() ? { officialGovDepartment: params.officialGovDepartment.trim() } : {}),
    ...(params.resolutionSummary?.trim() ? { resolutionSummary: params.resolutionSummary.trim() } : {}),
    ...(params.correctionOrTakedownNote?.trim()
      ? { correctionOrTakedownNote: redactInlinePII(params.correctionOrTakedownNote.trim()).slice(0, 1000) }
      : {}),
  };

  const pubRef = doc(db, 'jh_publications', complaint.complaintId);
  if (shouldBePublic) {
    const existingPub = await getDoc(pubRef);
    if (existingPub.exists()) {
      const pubPatch: Record<string, unknown> = {
        status: targetStatus,
        updatedAt: now,
      };
      if (targetStatus === 'verified' || targetStatus === 'approved') pubPatch.verifiedAt = now;
      if (targetStatus === 'raised_with_authorities') pubPatch.raisedWithAuthoritiesAt = now;
      if (targetStatus === 'representation_submitted') pubPatch.representationSubmittedAt = now;
      if (targetStatus === 'action_reported_by_authority') {
        pubPatch.authorityAcknowledgedAt = now;
        pubPatch.authorityActionReportedAt = now;
      }
      if (isPublicUpdate && message.trim()) pubPatch.latestPublicUpdate = message.trim().slice(0, 1000);
      if (params.officialGovTrackRef?.trim()) pubPatch.officialGovTrackRef = params.officialGovTrackRef.trim();
      if (params.officialGovDepartment?.trim()) pubPatch.officialGovDepartment = params.officialGovDepartment.trim();
      if (params.resolutionSummary?.trim()) pubPatch.resolutionSummary = params.resolutionSummary.trim();
      if (params.correctionOrTakedownNote?.trim()) {
        pubPatch.correctionOrTakedownNote = redactInlinePII(params.correctionOrTakedownNote.trim()).slice(0, 1000);
      }
      batch.update(pubRef, pubPatch);
    } else {
      const dto = buildPublicPublicationDTO(
        mergedComplaint,
        actor.uid,
        isPublicUpdate ? message.trim() : undefined
      );
      batch.set(pubRef, {
        ...dto,
        ...(targetStatus === 'verified' || targetStatus === 'approved' ? { verifiedAt: now } : {}),
        publishedAt: now,
        updatedAt: now,
      });
    }
  } else if (complaint.isPublic && !shouldBePublic) {
    batch.delete(pubRef);
  }

  // Record timeline update
  const updId = genDocId('upd');
  const updateDocData: Record<string, unknown> = {
    id: updId,
    complaintId: complaint.complaintId,
    type: updateType,
    fromStatus: complaint.status,
    toStatus: targetStatus,
    message: message.trim().slice(0, 2000),
    isPublic: isPublicUpdate,
    authorUid: actor.uid,
    authorName: actor.displayName,
    authorRole: actor.role,
    createdAt: now,
  };
  if (params.officialGovTrackRef?.trim()) {
    updateDocData.officialRefNumber = params.officialGovTrackRef.trim();
  }
  if (params.officialGovDepartment?.trim()) {
    updateDocData.officialDepartment = params.officialGovDepartment.trim();
  }
  batch.set(doc(db, 'jh_complaint_updates', updId), updateDocData);

  // Trigger optional external SMS notification if configured
  const deliveryStatus = await triggerOptionalExternalNotification(
    params.citizenMobile,
    'sms',
    `CJP Janata Helpdesk (${complaint.complaintId}): Status updated to ${targetStatus}. ${message.slice(0, 120)}`
  );

  // Record helpdesk notification
  const notifId = genDocId('ntf');
  const eventType =
    targetStatus === 'resolved_with_evidence' || targetStatus === 'resolved'
      ? 'resolved'
      : targetStatus === 'raised_with_authorities'
      ? 'raised_with_authorities'
      : targetStatus === 'reopened'
      ? 'reopened'
      : shouldBePublic && !complaint.isPublic
      ? 'publication_approved'
      : 'status_changed';

  batch.set(doc(db, 'jh_notifications', notifId), {
    id: notifId,
    complaintId: complaint.complaintId,
    eventType,
    recipientType: 'citizen',
    channel: 'sms',
    titleTe: `ఫిర్యాదు స్థితి అప్‌డేట్: ${complaint.complaintId}`,
    messageTe: message.trim().slice(0, 480),
    titleEn: `Complaint Status Update: ${complaint.complaintId}`,
    messageEn: `Status changed from ${complaint.status} to ${targetStatus}: ${message.trim().slice(0, 380)}`,
    deliveryStatus,
    read: false,
    createdAt: now,
  });

  // Append-only Audit Log
  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: `status_${targetStatus}`,
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    fromState: complaint.status,
    toState: targetStatus,
    details: `${updateType}: ${message.trim().slice(0, 600)}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_complaints/${complaint.complaintId}`);
  }
}

export async function assignComplaintToLeader(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  assignee: CjpUser;
  note: string;
  escalate?: boolean;
  dueHours?: number;
}): Promise<void> {
  const { actor, complaint, assignee, note, escalate, dueHours } = params;
  if (assignee.role === 'member') {
    throw new Error('Complaints can only be assigned to active CJP leaders.');
  }
  if (complaint.assignedToUid && complaint.assignedToUid !== assignee.uid && note.trim().length < 5) {
    throw new Error('A clear reassignment reason (minimum 5 characters) is required when reassigning a complaint.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();
  const nextStatus: ComplaintStatus =
    complaint.status === 'verified' ||
    complaint.status === 'approved' ||
    complaint.status === 'reopened' ||
    complaint.status === 'on_hold'
      ? 'assigned'
      : complaint.status;

  const dueAt = Timestamp.fromMillis(Date.now() + (dueHours ?? 72) * 3600 * 1000);
  const nextEscalation = escalate ? Math.min(5, (complaint.escalationLevel ?? 0) + 1) : complaint.escalationLevel ?? 0;

  batch.update(doc(db, 'jh_complaints', complaint.complaintId), {
    status: nextStatus,
    routingStatus: 'routed',
    assignedToUid: assignee.uid,
    assignedLeaderName: assignee.displayName,
    assignedRole: assignee.role,
    escalationLevel: nextEscalation,
    overdueFollowUpAt: dueAt,
    updatedAt: now,
  });

  batch.update(
    doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
    {
      status: nextStatus,
      assignedLeaderName: assignee.displayName,
      latestUpdateMessage: escalate
        ? `పై స్థాయి నాయకునికి (${assignee.displayName}) ఎస్కలేట్ చేయబడింది.`
        : `బాధ్యత కేటాయింపు: ${assignee.displayName}`,
      updatedAt: now,
    }
  );

  if (complaint.isPublic) {
    const pubRef = doc(db, 'jh_publications', complaint.complaintId);
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) {
      batch.update(pubRef, {
        status: nextStatus,
        latestPublicUpdate: `Assigned to regional CJP coordinator (${assignee.role.replace('_', ' ')}).`,
        updatedAt: now,
      });
    }
  }

  const assignId = genDocId('asg');
  batch.set(doc(db, 'jh_assignments', assignId), {
    id: assignId,
    complaintId: complaint.complaintId,
    assignedToUid: assignee.uid,
    assignedToName: assignee.displayName,
    assignedRole: assignee.role,
    assignedByUid: actor.uid,
    assignedByName: actor.displayName,
    state: complaint.state,
    district: complaint.district,
    note: note.trim().slice(0, 500),
    createdAt: now,
  });

  const updId = genDocId('upd');
  batch.set(doc(db, 'jh_complaint_updates', updId), {
    id: updId,
    complaintId: complaint.complaintId,
    type: escalate ? 'escalation' : 'cjp_followup',
    fromStatus: complaint.status,
    toStatus: nextStatus,
    message: note.trim() || `Assigned to ${assignee.displayName} (${assignee.role}).`,
    isPublic: true,
    authorUid: actor.uid,
    authorName: actor.displayName,
    authorRole: actor.role,
    createdAt: now,
  });

  // Notify leader in existing CJP Connect `notifications` collection AND `jh_notifications`
  const cjpNotifId = genDocId('cjpn');
  batch.set(doc(db, 'notifications', cjpNotifId), {
    id: cjpNotifId,
    recipientUid: assignee.uid,
    title: `Janata Helpdesk Assignment: ${complaint.complaintId}`,
    body: `${complaint.title} (${complaint.district}) — ${note.trim() || 'Follow-up required.'}`.slice(0, 480),
    module: 'janata_helpdesk',
    referenceId: complaint.complaintId,
    read: false,
    createdAt: now,
  });

  const jhNotifId = genDocId('ntf');
  batch.set(doc(db, 'jh_notifications', jhNotifId), {
    id: jhNotifId,
    complaintId: complaint.complaintId,
    eventType: 'assigned',
    recipientType: 'leader',
    recipientUid: assignee.uid,
    channel: 'in_app',
    titleTe: `ఫిర్యాదు కేటాయింపు: ${complaint.complaintId}`,
    messageTe: `${complaint.district} లోని ఫిర్యాదు మీకు కేటాయించబడింది.`,
    titleEn: `Complaint Assigned: ${complaint.complaintId}`,
    messageEn: `Complaint in ${complaint.district} assigned to ${assignee.displayName}.`,
    deliveryStatus: 'sent',
    read: false,
    createdAt: now,
  });

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: escalate ? 'complaint_escalated' : 'complaint_assigned',
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    fromState: complaint.status,
    toState: nextStatus,
    details: `Assigned to ${assignee.displayName} (${assignee.role}). ${note.trim()}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_complaints/${complaint.complaintId}`);
  }
}

export async function addFollowUpOrNote(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  type: 'cjp_followup' | 'official_gov_filing' | 'info_request' | 'internal_note';
  message: string;
  isPublic: boolean;
  officialRefNumber?: string;
  officialDepartment?: string;
}): Promise<void> {
  const { actor, complaint, type, message, isPublic, officialRefNumber, officialDepartment } = params;
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const updId = genDocId('upd');
  const updateData: Record<string, unknown> = {
    id: updId,
    complaintId: complaint.complaintId,
    type,
    message: message.trim().slice(0, 2000),
    isPublic: type === 'internal_note' ? false : isPublic,
    authorUid: actor.uid,
    authorName: actor.displayName,
    authorRole: actor.role,
    createdAt: now,
  };
  if (officialRefNumber?.trim()) updateData.officialRefNumber = officialRefNumber.trim();
  if (officialDepartment?.trim()) updateData.officialDepartment = officialDepartment.trim();
  batch.set(doc(db, 'jh_complaint_updates', updId), updateData);

  if (type === 'official_gov_filing' && officialRefNumber?.trim()) {
    const patch: Record<string, unknown> = {
      officialGovTrackRef: officialRefNumber.trim(),
      updatedAt: now,
    };
    if (officialDepartment?.trim()) patch.officialGovDepartment = officialDepartment.trim();
    batch.update(doc(db, 'jh_complaints', complaint.complaintId), patch);
    batch.update(
      doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
      {
        ...patch,
        latestUpdateMessage: `Official Government Filing logged: ${officialRefNumber.trim()}`,
      }
    );
    if (complaint.isPublic) {
      const pubRef = doc(db, 'jh_publications', complaint.complaintId);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        batch.update(pubRef, {
          ...patch,
          latestPublicUpdate: `Official Government Reference: ${officialRefNumber.trim()}`,
        });
      }
    }
  } else if (isPublic && type !== 'internal_note') {
    batch.update(
      doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
      {
        latestUpdateMessage: message.trim().slice(0, 1000),
        updatedAt: now,
      }
    );
  }

  if (type === 'info_request') {
    const notifId = genDocId('ntf');
    batch.set(doc(db, 'jh_notifications', notifId), {
      id: notifId,
      complaintId: complaint.complaintId,
      eventType: 'info_request',
      recipientType: 'citizen',
      channel: 'in_app',
      titleTe: `అదనపు సమాచారం అవసరం: ${complaint.complaintId}`,
      messageTe: message.trim().slice(0, 480),
      titleEn: `Information Requested: ${complaint.complaintId}`,
      messageEn: message.trim().slice(0, 480),
      deliveryStatus: 'queued',
      read: false,
      createdAt: now,
    });
  }

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: `log_${type}`,
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    details: `${type} (${isPublic && type !== 'internal_note' ? 'public' : 'internal'}): ${message.trim().slice(0, 400)}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_complaint_updates/${updId}`);
  }
}

export async function toggleComplaintPublication(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  publish: boolean;
}): Promise<void> {
  const { actor, complaint, publish } = params;
  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.update(doc(db, 'jh_complaints', complaint.complaintId), {
    isPublic: publish,
    updatedAt: now,
  });

  batch.update(
    doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
    {
      isPublic: publish,
      updatedAt: now,
    }
  );

  const pubRef = doc(db, 'jh_publications', complaint.complaintId);
  if (publish) {
    const dto = buildPublicPublicationDTO(complaint, actor.uid);
    batch.set(pubRef, { ...dto, publishedAt: now, updatedAt: now });
  } else {
    batch.delete(pubRef);
  }

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: publish ? 'publication_approved' : 'publication_revoked',
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    details: publish ? 'Whitelisted Public DTO published to directory' : 'Removed from public directory',
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_publications/${complaint.complaintId}`);
  }
}

export async function autoRouteComplaint(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  users: CjpUser[];
  hierarchyNodes: OrgHierarchyNode[];
}): Promise<{ routingStatus: string; reason: string; assignedLeaderName?: string }> {
  const { actor, complaint, users, hierarchyNodes } = params;
  const resolution = resolveComplaintLeadershipRouting(complaint, users, hierarchyNodes);
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const patch: Record<string, unknown> = {
    routingStatus: resolution.routingStatus,
    updatedAt: now,
  };
  if (resolution.stateLeader) patch.stateLeaderUid = resolution.stateLeader.uid;
  if (resolution.districtLeader) patch.districtLeaderUid = resolution.districtLeader.uid;
  if (resolution.areaLeader) patch.areaLeaderUid = resolution.areaLeader.uid;

  let nextStatus = complaint.status;
  if (resolution.primaryAssignee) {
    patch.assignedToUid = resolution.primaryAssignee.uid;
    patch.assignedLeaderName = resolution.primaryAssignee.displayName;
    patch.assignedRole = resolution.primaryAssignee.role;
    patch.overdueFollowUpAt = Timestamp.fromMillis(Date.now() + 72 * 3600 * 1000);
    if (
      complaint.status === 'verified' ||
      complaint.status === 'approved' ||
      complaint.status === 'reopened' ||
      complaint.status === 'on_hold'
    ) {
      nextStatus = 'assigned';
      patch.status = nextStatus;
    }

    const assignId = genDocId('asg');
    batch.set(doc(db, 'jh_assignments', assignId), {
      id: assignId,
      complaintId: complaint.complaintId,
      assignedToUid: resolution.primaryAssignee.uid,
      assignedToName: resolution.primaryAssignee.displayName,
      assignedRole: resolution.primaryAssignee.role,
      assignedByUid: actor.uid,
      assignedByName: actor.displayName,
      state: complaint.state,
      district: complaint.district,
      note: resolution.reason.slice(0, 500),
      createdAt: now,
    });
  }

  batch.update(doc(db, 'jh_complaints', complaint.complaintId), patch);

  if (resolution.primaryAssignee) {
    batch.update(
      doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
      {
        status: nextStatus,
        assignedLeaderName: resolution.primaryAssignee.displayName,
        latestUpdateMessage: `స్వయంచాలక నాయకత్వ కేటాయింపు: ${resolution.primaryAssignee.displayName}`,
        updatedAt: now,
      }
    );
  }

  // Notify State, District, Local (or National Admin if unassigned) via existing CJP `notifications`
  for (const uid of resolution.notificationRecipientUids) {
    const cjpNotifId = genDocId('cjpn');
    batch.set(doc(db, 'notifications', cjpNotifId), {
      id: cjpNotifId,
      recipientUid: uid,
      title: resolution.escalationNeeded
        ? `Escalated Routing Alert: ${complaint.complaintId}`
        : `New Routed Issue: ${complaint.complaintId}`,
      body: `${complaint.title} (${complaint.district}, ${complaint.state}) — ${resolution.reason}`.slice(0, 480),
      module: 'janata_helpdesk',
      referenceId: complaint.complaintId,
      read: false,
      createdAt: now,
    });
  }

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: resolution.escalationNeeded ? 'auto_routed_fallback' : 'auto_routed_hierarchy',
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    fromState: complaint.status,
    toState: nextStatus,
    details: resolution.reason.slice(0, 900),
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_complaints/${complaint.complaintId}`);
  }

  return {
    routingStatus: resolution.routingStatus,
    reason: resolution.reason,
    assignedLeaderName: resolution.primaryAssignee?.displayName,
  };
}

export async function updatePublicationRedaction(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  redactedDescription: string;
  reason: string;
}): Promise<void> {
  const { actor, complaint, redactedDescription, reason } = params;
  const cleaned = redactInlinePII(redactedDescription.trim()).slice(0, 2000);
  if (cleaned.length < 10) {
    throw new Error('Redacted public description must be at least 10 characters.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.update(doc(db, 'jh_publications', complaint.complaintId), {
    publicDescription: cleaned,
    updatedAt: now,
  });

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: 'publication_pii_redacted',
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    details: `Moderator redacted public text. Reason: ${reason.trim().slice(0, 400)}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jh_publications/${complaint.complaintId}`);
  }
}

export async function moderateAttachment(
  attachmentId: string,
  isPublicApproved: boolean,
  isResolutionEvidence: boolean
): Promise<void> {
  const path = `jh_attachments/${attachmentId}`;
  try {
    await updateDoc(doc(db, 'jh_attachments', attachmentId), {
      isPublicApproved,
      isResolutionEvidence,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function uploadResolutionEvidence(params: {
  actor: CjpUser;
  complaint: ComplaintRecord;
  file: File;
  approvePublic: boolean;
}): Promise<void> {
  const { actor, complaint, file, approvePublic } = params;
  const check = validateAttachmentFile(file);
  if (!check.valid) throw new Error(check.error || 'Invalid file.');

  const attId = genDocId('res');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const storagePath = `jh_attachments/public/${complaint.complaintId}/${attId}_${safeName}`;
  let downloadUrl = '';
  try {
    const fileRef = storageRef(storage, storagePath);
    await uploadBytes(fileRef, file, { contentType: file.type });
    downloadUrl = await getDownloadURL(fileRef);
  } catch (err) {
    console.warn('Storage upload warning:', err);
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'jh_attachments', attId), {
    id: attId,
    complaintId: complaint.complaintId,
    fileName: safeName,
    mimeType: file.type,
    sizeBytes: file.size,
    kind: 'resolution_evidence',
    storagePath,
    ...(downloadUrl ? { downloadUrl } : {}),
    isPublicApproved: approvePublic,
    isResolutionEvidence: true,
    uploadedByType: 'leader',
    uploadedByUid: actor.uid,
    createdAt: now,
  });

  batch.update(doc(db, 'jh_complaints', complaint.complaintId), {
    attachmentCount: (complaint.attachmentCount ?? 0) + 1,
    updatedAt: now,
  });

  const logId = genDocId('aud');
  batch.set(doc(db, 'jh_audit_logs', logId), {
    id: logId,
    complaintId: complaint.complaintId,
    action: 'resolution_evidence_uploaded',
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    details: `Uploaded verified resolution evidence: ${safeName}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jh_attachments/${attId}`);
  }
}

// ============================================================================
// EXISTING CJP CONNECT RBAC, ORG HIERARCHY, AUDIT LOGS & SETTINGS
// ============================================================================

export async function fetchAllCjpUsers(): Promise<CjpUser[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), where('active', 'in', [true, false])));
    return snap.docs.map((d) => d.data() as CjpUser);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateCjpUserRbac(
  targetUid: string,
  updates: {
    role: CjpRole;
    helpdeskPermissions: HelpdeskPermission[];
    zone?: string;
    state?: string;
    district?: string;
    area?: string;
    active: boolean;
  }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: updates.role,
      helpdeskPermissions: updates.helpdeskPermissions,
      zone: updates.zone || '',
      state: updates.state || '',
      district: updates.district || '',
      area: updates.area || '',
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchOrgHierarchy(): Promise<OrgHierarchyNode[]> {
  const path = 'org_hierarchy';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('level', 'in', ['national', 'zone', 'state', 'district', 'area']))
    );
    return snap.docs.map((d) => d.data() as OrgHierarchyNode);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertOrgHierarchyNode(node: Omit<OrgHierarchyNode, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `org_hierarchy/${node.id}`;
  try {
    const ref = doc(db, 'org_hierarchy', node.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: node.name,
        nameTe: node.nameTe,
        leaderUid: node.leaderUid || '',
        leaderName: node.leaderName || '',
        ...(node.leaderRole ? { leaderRole: node.leaderRole } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...node,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteOrgHierarchyNode(nodeId: string): Promise<void> {
  const path = `org_hierarchy/${nodeId}`;
  try {
    await deleteDoc(doc(db, 'org_hierarchy', nodeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchRecentAuditLogs(): Promise<AuditLogRecord[]> {
  const path = 'jh_audit_logs';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('actorRole', 'in', [
          'citizen',
          'national_admin',
          'zone_leader',
          'state_leader',
          'district_leader',
          'area_leader',
        ]),
        limit(120)
      )
    );
    return snap.docs
      .map((d) => d.data() as AuditLogRecord)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchHelpdeskSettings(): Promise<HelpdeskSettings | null> {
  const path = 'jh_settings/default';
  try {
    const snap = await getDoc(doc(db, 'jh_settings', 'default'));
    return snap.exists() ? (snap.data() as HelpdeskSettings) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveHelpdeskSettings(
  actorUid: string,
  settings: Omit<HelpdeskSettings, 'id' | 'updatedByUid' | 'updatedAt'>
): Promise<void> {
  const path = 'jh_settings/default';
  try {
    await setDoc(doc(db, 'jh_settings', 'default'), {
      id: 'default',
      ...settings,
      updatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Additive, idempotent setup migration to initialize `jh_categories` and `jh_settings`
 * without creating any mock complaints or overwriting existing data.
 */
export async function runIncrementalTaxonomyMigration(actorUid: string): Promise<{
  categoriesSeeded: number;
  departmentsSeeded: number;
  settingsInitialized: boolean;
}> {
  let categoriesSeeded = 0;
  let departmentsSeeded = 0;
  let settingsInitialized = false;

  const batch = writeBatch(db);
  const now = serverTimestamp();

  for (const cat of DEFAULT_HELPDESK_CATEGORIES) {
    const ref = doc(db, 'jh_categories', cat.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, { ...cat, updatedAt: now });
      categoriesSeeded += 1;
    }
  }

  for (const entry of DEFAULT_DEPARTMENT_DIRECTORY) {
    const ref = doc(db, 'jh_department_directory', entry.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, { ...entry, updatedAt: now });
      departmentsSeeded += 1;
    }
  }

  const settingsRef = doc(db, 'jh_settings', 'default');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    batch.set(settingsRef, {
      id: 'default',
      defaultLanguage: 'te',
      autoModerationRequired: true,
      maxAttachmentsPerComplaint: 5,
      slaHoursLow: 168,
      slaHoursMedium: 72,
      slaHoursHigh: 36,
      slaHoursCritical: 12,
      unacceptedEscalationHours: 24,
      localFollowUpOverdueHours: 72,
      districtFollowUpOverdueHours: 120,
      updatedByUid: actorUid,
      updatedAt: now,
    });
    settingsInitialized = true;
  }

  if (categoriesSeeded > 0 || departmentsSeeded > 0 || settingsInitialized) {
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'jh_categories');
    }
  }

  return { categoriesSeeded, departmentsSeeded, settingsInitialized };
}
