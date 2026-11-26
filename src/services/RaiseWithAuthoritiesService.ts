import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config.ts';
import { handleFirestoreError, OperationType } from '../firebase/errors.ts';
import { toMillis } from '../firebase/helpdeskService.ts';
import type {
  CjpUser,
  ComplaintRecord,
  DepartmentDirectoryEntry,
  OfficialResponseRecord,
  OfficialResponseStage,
  SocialMediaPostRecord,
  SocialPlatform,
  SocialPostStatus,
} from '../shared/types.ts';
import { hasHelpdeskPermission, redactInlinePII } from '../shared/workflow.ts';
import {
  DEMO_PUBLIC_RESPONSES,
  DEMO_PUBLIC_SOCIAL_POSTS,
  getDemoResponsesForComplaint,
  getDemoSocialPostsForComplaint,
} from '../shared/demoPublicIssues.ts';

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function isSafeHttpsUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface GeneratedRaiseDrafts {
  templateType: string;
  departmentName: string;
  taggedAccounts: string[];
  postTe: string;
  postEn: string;
  officialLetterDraft: string;
}

interface CategoryTemplateMeta {
  key: string;
  headingTe: string;
  headingEn: string;
  requestTe: string;
  requestEn: string;
  hashtags: string;
}

const CATEGORY_TEMPLATES: Record<string, CategoryTemplateMeta> = {
  civic_infrastructure: {
    key: 'civic_problem',
    headingTe: 'ప్రజా మౌలిక వసతుల సమస్య',
    headingEn: 'Public Civic Infrastructure Issue',
    requestTe: 'ప్రజల భద్రత మరియు సౌకర్యం దృష్ట్యా సంబంధిత శాఖ తక్షణమే పరిశీలించి తగిన చర్యలు తీసుకోవాలని కోరుతున్నాము.',
    requestEn: 'We respectfully request the concerned authority to inspect this verified civic issue and initiate appropriate remedial action.',
    hashtags: '#CJPJanataHelpdesk #PublicAccountability #CivicIssue',
  },
  education_students: {
    key: 'student_issue',
    headingTe: 'విద్యార్థుల మరియు విద్యా సమస్య',
    headingEn: 'Verified Student & Education Issue',
    requestTe: 'విద్యార్థుల భవిష్యత్తును దృష్టిలో ఉంచుకుని విద్యా/సంక్షేమ శాఖ స్పష్టమైన చర్యలు మరియు సమాచారం అందించాలని విజ్ఞప్తి చేస్తున్నాము.',
    requestEn: 'In the interest of affected students, we request the Education / Welfare authorities to review this matter and issue timely clarification.',
    hashtags: '#CJPJanataHelpdesk #StudentVoice #EducationAccountability',
  },
  youth_employment: {
    key: 'employment_problem',
    headingTe: 'యువత & ఉపాధి సంబంధిత సమస్య',
    headingEn: 'Verified Youth & Employment Issue',
    requestTe: 'నియామక ప్రక్రియలో పారదర్శకత మరియు త్వరితగతిన స్పష్టత కోసం సంబంధిత నియామక బోర్డు / శాఖ దృష్టికి ఈ అంశాన్ని తీసుకువస్తున్నాము.',
    requestEn: 'We bring this verified youth and employment concern to the attention of the concerned Recruitment Board / Labour authority for transparent review.',
    hashtags: '#CJPJanataHelpdesk #YouthEmployment #FairRecruitment',
  },
  healthcare_public_health: {
    key: 'public_hospital_issue',
    headingTe: 'ప్రభుత్వ ఆసుపత్రి & ప్రజారోగ్య సమస్య',
    headingEn: 'Verified Public Healthcare Issue',
    requestTe: 'రోగుల ఆరోగ్య భద్రత దృష్ట్యా వైద్య ఆరోగ్య శాఖ ఈ అంశాన్ని తక్షణమే పరిశీలించి అవసరమైన సదుపాయాలు కల్పించాలని కోరుతున్నాము.',
    requestEn: 'For patient safety and public health, we urge the Health & Medical authorities to verify this report and ensure essential facilities.',
    hashtags: '#CJPJanataHelpdesk #PublicHealth #HealthcareAccountability',
  },
  govt_public_services: {
    key: 'govt_service_delay',
    headingTe: 'ప్రభుత్వ సేవల జాప్యం',
    headingEn: 'Verified Government Service Delay',
    requestTe: 'అర్హులైన పౌరులకు సేవలు సకాలంలో అందేలా సంబంధిత ప్రభుత్వ శాఖ ఈ సమస్యను పరిశీలించాలని విజ్ఞప్తి చేస్తున్నాము.',
    requestEn: 'We respectfully request the concerned government department to review this verified service delay and assist eligible citizens promptly.',
    hashtags: '#CJPJanataHelpdesk #CitizenServices #PublicAccountability',
  },
  consumer_environment: {
    key: 'environmental_consumer_issue',
    headingTe: 'పర్యావరణం / వినియోగదారుల సమస్య',
    headingEn: 'Verified Environmental & Consumer Issue',
    requestTe: 'ప్రజా ప్రయోజనం మరియు పర్యావరణ పరిరక్షణ దృష్ట్యా సంబంధిత నియంత్రణ సంస్థ తగిన చర్యలు తీసుకోవాలని కోరుతున్నాము.',
    requestEn: 'In the public and environmental interest, we bring this verified report to the attention of the competent regulatory authority.',
    hashtags: '#CJPJanataHelpdesk #EnvironmentProtection #ConsumerRights',
  },
};

/**
 * Generates respectful, strictly factual Telugu-first & English social media drafts
 * and a formal official representation letter draft.
 * NEVER invents social handles, NEVER exposes PII, NEVER makes defamatory claims.
 */
export function generateRepresentationAndSocialDrafts(params: {
  complaint: Pick<
    ComplaintRecord,
    | 'complaintId'
    | 'title'
    | 'description'
    | 'categoryId'
    | 'state'
    | 'district'
    | 'constituency'
    | 'mandal'
    | 'villageLocality'
    | 'officialGovDepartment'
    | 'officialGovTrackRef'
  >;
  departmentEntry?: DepartmentDirectoryEntry | null;
  isFollowUp?: boolean;
}): GeneratedRaiseDrafts {
  const { complaint, departmentEntry, isFollowUp } = params;
  const tpl = CATEGORY_TEMPLATES[complaint.categoryId] ?? CATEGORY_TEMPLATES.civic_infrastructure;

  const deptNameEn =
    departmentEntry?.departmentNameEn ||
    complaint.officialGovDepartment ||
    'Concerned Government Department / Local Authority';
  const deptNameTe =
    departmentEntry?.departmentNameTe ||
    complaint.officialGovDepartment ||
    'సంబంధిత ప్రభుత్వ శాఖ / స్థానిక అధికారులు';

  const verifiedHandles = (departmentEntry?.officialSocialHandles ?? [])
    .map((h) => h.handle.trim())
    .filter(Boolean);
  const handlesLine = verifiedHandles.length > 0 ? `\nAuthorities Tagged: ${verifiedHandles.join(' ')}` : '';
  const handlesLineTe = verifiedHandles.length > 0 ? `\nట్యాగ్ చేసిన అధికారిక ఖాతాలు: ${verifiedHandles.join(' ')}` : '';

  const safeTitle = redactInlinePII(complaint.title.trim());
  const safeSummary = redactInlinePII(complaint.description.trim()).slice(0, 260);
  const locationLine = `${complaint.villageLocality}, ${complaint.mandal}, ${complaint.district}, ${complaint.state}`;
  const followUpPrefixTe = isFollowUp ? '[ఫాలో-అప్ రిమైండర్] ' : '';
  const followUpPrefixEn = isFollowUp ? '[FOLLOW-UP REMINDER] ' : '';
  const refLine = complaint.officialGovTrackRef ? `\nOfficial Ref: ${complaint.officialGovTrackRef}` : '';

  const postTe = [
    `${followUpPrefixTe}📢 CJP జనతా హెల్ప్‌డెస్క్ | ${tpl.headingTe}`,
    `ఫిర్యాదు ID: ${complaint.complaintId}`,
    `ప్రాంతం: ${locationLine}`,
    `సమస్య: ${safeTitle}`,
    `వివరం: ${safeSummary}${complaint.description.length > 260 ? '…' : ''}`,
    `సంబంధిత శాఖ: ${deptNameTe}${handlesLineTe}`,
    tpl.requestTe,
    `పారదర్శక స్థితి ట్రాకింగ్: /janata-helpdesk/complaints/${complaint.complaintId}`,
    tpl.hashtags,
  ].join('\n');

  const postEn = [
    `${followUpPrefixEn}CJP JANATA HELPDESK | ${tpl.headingEn}`,
    `Issue ID: ${complaint.complaintId}`,
    `Location: ${locationLine}`,
    `Issue: ${safeTitle}`,
    `Summary (Verified Citizen Report): ${safeSummary}${complaint.description.length > 260 ? '…' : ''}`,
    `Responsible Department: ${deptNameEn}${handlesLine}${refLine}`,
    tpl.requestEn,
    `Public Accountability Record: /janata-helpdesk/complaints/${complaint.complaintId}`,
    tpl.hashtags,
  ].join('\n');

  const today = new Date().toISOString().slice(0, 10);
  const officialLetterDraft = [
    `Date: ${today}`,
    `Reference: CJP Janata Helpdesk Issue ID ${complaint.complaintId}`,
    '',
    `To,`,
    `${departmentEntry?.authorityTitleEn || 'The Concerned Competent Authority'},`,
    `${deptNameEn},`,
    `${complaint.district}, ${complaint.state}.`,
    '',
    `Subject: ${isFollowUp ? 'Follow-Up ' : ''}Public Representation regarding "${safeTitle}" at ${locationLine} (ID: ${complaint.complaintId})`,
    '',
    `Respected Sir / Madam,`,
    '',
    `Through the CJP Janata Helpdesk (Public Issue Reporting & Accountability Platform), citizens from ${locationLine} (Constituency: ${complaint.constituency}) have reported the following public issue, which has been reviewed and verified by our regional team:`,
    '',
    `${redactInlinePII(complaint.description.trim()).slice(0, 1200)}`,
    '',
    complaint.officialGovTrackRef
      ? `Previous Official Reference Number: ${complaint.officialGovTrackRef}\n`
      : '',
    `We respectfully request your office to examine this matter, record an official acknowledgement, and initiate necessary action in the public interest. We will transparently publish any official response or progress update received from your department on our public accountability tracker.`,
    '',
    `Yours sincerely,`,
    `CJP Janata Helpdesk – Public Representation Desk`,
    `${complaint.district}, ${complaint.state}`,
    `(Note: CJP acts solely as a civic representation platform; citizen personal contact details are kept confidential and may be shared only upon lawful requirement with consent.)`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  return {
    templateType: tpl.key,
    departmentName: deptNameEn,
    taggedAccounts: verifiedHandles,
    postTe,
    postEn,
    officialLetterDraft,
  };
}

/**
 * Generates a crisp 1080x1080 PNG civic accountability poster client-side via Canvas.
 * Contains strictly factual, verified text with zero fabricated imagery or exaggerated claims.
 */
export function generatePublicIssuePosterDataUrl(params: {
  complaintId: string;
  title: string;
  description: string;
  location: string;
  departmentName: string;
  categoryLabel: string;
  statusLabel: string;
}): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm civic paper background
  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, 0, 1080, 1080);

  // Top institutional navy header band
  ctx.fillStyle = '#162642';
  ctx.fillRect(0, 0, 1080, 188);

  // Saffron accent rule
  ctx.fillStyle = '#C2590A';
  ctx.fillRect(0, 188, 1080, 10);

  // Header brand text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  ctx.fillText('CJP JANATA HELPDESK', 64, 84);

  ctx.fillStyle = '#FDE6D4';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('ప్రజల సమస్యలు – మా స్వరం  |  PUBLIC ACCOUNTABILITY RECORD', 64, 140);

  // Verified ID & Category strip
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#D7DCE4';
  ctx.lineWidth = 2;
  ctx.fillRect(64, 236, 952, 86);
  ctx.strokeRect(64, 236, 952, 86);

  ctx.fillStyle = '#C2590A';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`ISSUE ID: ${params.complaintId}`, 92, 290);

  ctx.fillStyle = '#162642';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(params.categoryLabel.slice(0, 38), 540, 290);

  // Word-wrap helper
  const drawWrapped = (
    text: string,
    x: number,
    startY: number,
    maxWidth: number,
    lineHeight: number,
    maxLines: number
  ): number => {
    const words = text.split(/\s+/);
    let line = '';
    let y = startY;
    let linesDrawn = 0;
    for (let i = 0; i < words.length; i += 1) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        linesDrawn += 1;
        if (linesDrawn >= maxLines) return y + lineHeight;
        line = words[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line && linesDrawn < maxLines) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
    return y;
  };

  // Verified Issue Title
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
  const afterTitleY = drawWrapped(redactInlinePII(params.title), 64, 396, 952, 54, 3);

  // Location & Status
  ctx.fillStyle = '#4B5563';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`LOCATION: ${params.location.slice(0, 65)}`, 64, Math.max(afterTitleY + 14, 520));

  // Factual Summary Card
  const summaryTop = Math.max(afterTitleY + 46, 554);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E7EB';
  ctx.fillRect(64, summaryTop, 952, 200);
  ctx.strokeRect(64, summaryTop, 952, 200);

  ctx.fillStyle = '#374151';
  ctx.font = '400 26px system-ui, -apple-system, sans-serif';
  drawWrapped(redactInlinePII(params.description).slice(0, 340), 92, summaryTop + 48, 896, 38, 4);

  // Responsible Department Box
  const deptTop = summaryTop + 224;
  ctx.fillStyle = '#EEF2F8';
  ctx.fillRect(64, deptTop, 952, 112);

  ctx.fillStyle = '#162642';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('RESPONSIBLE GOVERNMENT AUTHORITY / DEPARTMENT TAGGED', 92, deptTop + 40);

  ctx.fillStyle = '#C2590A';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(params.departmentName.slice(0, 62), 92, deptTop + 82);

  // Bottom footer bar
  ctx.fillStyle = '#162642';
  ctx.fillRect(0, 968, 1080, 112);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('Report a Problem. Let Your Voice Reach the Authorities.', 64, 1018);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Status: ${params.statusLabel}  ·  CJP listens · CJP verifies · CJP raises · CJP follows up`,
    64,
    1054
  );

  return canvas.toDataURL('image/png');
}

// ============================================================================
// CJP SOCIAL MEDIA DESK SERVICE (`jh_social_posts`)
// ============================================================================

export const SocialMediaDeskService = {
  async listPublicPublishedPosts(complaintId?: string): Promise<SocialMediaPostRecord[]> {
    const path = 'jh_social_posts';
    const demoPosts = complaintId
      ? getDemoSocialPostsForComplaint(complaintId)
      : DEMO_PUBLIC_SOCIAL_POSTS;
    try {
      const constraints = [where('status', '==', 'published')];
      if (complaintId) {
        constraints.push(where('complaintId', '==', complaintId));
      }
      const q = query(collection(db, path), ...constraints, limit(100));
      const snap = await getDocs(q);
      const livePosts = snap.docs.map((d) => d.data() as SocialMediaPostRecord);
      const byId = new Map<string, SocialMediaPostRecord>();
      for (const d of demoPosts) byId.set(d.id, d);
      for (const l of livePosts) byId.set(l.id, l);
      return Array.from(byId.values()).sort(
        (a, b) => toMillis(b.publishedAt ?? b.updatedAt) - toMillis(a.publishedAt ?? a.updatedAt)
      );
    } catch (err) {
      console.warn('Public social posts read fallback to showcase records:', err);
      return demoPosts;
    }
  },

  async listAllAdminPosts(maxCount = 200): Promise<SocialMediaPostRecord[]> {
    const path = 'jh_social_posts';
    try {
      const snap = await getDocs(query(collection(db, path), limit(maxCount)));
      return snap.docs
        .map((d) => d.data() as SocialMediaPostRecord)
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async createDraft(params: {
    actor: CjpUser;
    complaint: ComplaintRecord;
    templateType: string;
    platform: SocialPlatform;
    contentTe: string;
    contentEn: string;
    officialLetterDraft?: string;
    taggedDepartmentName: string;
    taggedAccounts: string[];
    approvedPhotoUrls: string[];
    isFollowUp: boolean;
    submitForApproval?: boolean;
  }): Promise<string> {
    const id = genId('smp');
    const now = serverTimestamp();
    const status: SocialPostStatus = params.submitForApproval
      ? 'awaiting_approval'
      : params.isFollowUp
      ? 'followup_draft'
      : 'draft';

    const payload: Record<string, unknown> = {
      id,
      complaintId: params.complaint.complaintId,
      categoryId: params.complaint.categoryId,
      templateType: params.templateType.trim().slice(0, 64),
      platform: params.platform,
      contentTe: redactInlinePII(params.contentTe.trim()).slice(0, 3000),
      contentEn: redactInlinePII(params.contentEn.trim()).slice(0, 3000),
      taggedDepartmentName: params.taggedDepartmentName.trim().slice(0, 180),
      taggedAccounts: params.taggedAccounts.map((a) => a.trim()).filter(Boolean).slice(0, 10),
      approvedPhotoUrls: params.approvedPhotoUrls.filter((u) => isSafeHttpsUrl(u)).slice(0, 5),
      status,
      isFollowUp: params.isFollowUp,
      approvalRequired: true,
      zone: params.complaint.zone,
      state: params.complaint.state,
      district: params.complaint.district,
      createdByUid: params.actor.uid,
      createdByName: params.actor.displayName,
      createdAt: now,
      updatedAt: now,
    };
    if (params.officialLetterDraft?.trim()) {
      payload.officialLetterDraft = redactInlinePII(params.officialLetterDraft.trim()).slice(0, 4000);
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'jh_social_posts', id), payload);

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: params.complaint.complaintId,
      action: params.submitForApproval ? 'social_post_submitted_for_approval' : 'social_post_drafted',
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      toState: status,
      details: `Platform=${params.platform}, Dept=${params.taggedDepartmentName.slice(0, 80)}, FollowUp=${params.isFollowUp}`,
      createdAt: now,
    });

    try {
      await batch.commit();
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_social_posts/${id}`);
    }
  },

  async submitForApproval(post: SocialMediaPostRecord, actor: CjpUser): Promise<void> {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'jh_social_posts', post.id), {
      status: 'awaiting_approval',
      updatedAt: now,
    });
    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: post.complaintId,
      action: 'social_post_submitted_for_approval',
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      fromState: post.status,
      toState: 'awaiting_approval',
      details: `Submitted social post ${post.id} (${post.platform}) for human approval`,
      createdAt: now,
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jh_social_posts/${post.id}`);
    }
  },

  async approvePost(post: SocialMediaPostRecord, actor: CjpUser): Promise<void> {
    if (!hasHelpdeskPermission(actor, 'helpdesk_moderate') && !hasHelpdeskPermission(actor, 'helpdesk_publish')) {
      throw new Error('Only authorized moderators or publishers can approve social media posts.');
    }
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'jh_social_posts', post.id), {
      status: 'approved',
      approvedByUid: actor.uid,
      approvedByName: actor.displayName,
      updatedAt: now,
    });
    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: post.complaintId,
      action: 'social_post_approved',
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      fromState: post.status,
      toState: 'approved',
      details: `Approved social post ${post.id} (${post.platform}) for manual publication`,
      createdAt: now,
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jh_social_posts/${post.id}`);
    }
  },

  /**
   * Records a verified manual publication URL + submission reference after human approval.
   * Updates complaint, tracking snapshot, and public DTO with `socialPublicationUrl` and
   * `raisedWithAuthoritiesAt`. NEVER auto-marks a complaint as resolved.
   */
  async recordManualPublication(params: {
    post: SocialMediaPostRecord;
    complaint: ComplaintRecord;
    actor: CjpUser;
    publicationUrl: string;
    publishedChannel: string;
    submissionReference?: string;
    approveAndPublishNow?: boolean;
  }): Promise<void> {
    const { post, complaint, actor, publicationUrl, publishedChannel, submissionReference } = params;
    const cleanUrl = publicationUrl.trim();
    if (cleanUrl && !isSafeHttpsUrl(cleanUrl)) {
      throw new Error('Publication URL must be a valid https:// link.');
    }

    const canApprove =
      hasHelpdeskPermission(actor, 'helpdesk_moderate') || hasHelpdeskPermission(actor, 'helpdesk_publish');
    if (!post.approvedByUid && !(params.approveAndPublishNow && canApprove)) {
      throw new Error('Human moderator/publisher approval is mandatory before recording publication.');
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    const postPatch: Record<string, unknown> = {
      status: 'published',
      publishedChannel: publishedChannel.trim().slice(0, 80) || post.platform,
      publishedAt: now,
      updatedAt: now,
    };
    if (cleanUrl) postPatch.publicationUrl = cleanUrl.slice(0, 400);
    if (submissionReference?.trim()) postPatch.submissionReference = submissionReference.trim().slice(0, 120);
    if (!post.approvedByUid && canApprove) {
      postPatch.approvedByUid = actor.uid;
      postPatch.approvedByName = actor.displayName;
    }

    batch.update(doc(db, 'jh_social_posts', post.id), postPatch);

    // Move verified/assigned complaint to `raised_with_authorities` (keep higher stages intact)
    const shouldAdvanceToRaised =
      complaint.status === 'verified' ||
      complaint.status === 'approved' ||
      complaint.status === 'assigned';

    const complaintPatch: Record<string, unknown> = {
      raisedWithAuthoritiesAt: now,
      officialGovDepartment: post.taggedDepartmentName.slice(0, 160),
      updatedAt: now,
    };
    if (cleanUrl) complaintPatch.socialPublicationUrl = cleanUrl.slice(0, 400);
    if (shouldAdvanceToRaised) complaintPatch.status = 'raised_with_authorities';

    batch.update(doc(db, 'jh_complaints', complaint.complaintId), complaintPatch);

    const trackPatch: Record<string, unknown> = {
      officialGovDepartment: post.taggedDepartmentName.slice(0, 160),
      latestUpdateMessage: `CJP raised this verified issue publicly with ${post.taggedDepartmentName}${cleanUrl ? ` (${cleanUrl})` : ''}.`,
      updatedAt: now,
    };
    if (cleanUrl) trackPatch.socialPublicationUrl = cleanUrl.slice(0, 400);
    if (shouldAdvanceToRaised) trackPatch.status = 'raised_with_authorities';

    batch.update(
      doc(db, 'jh_complaints', complaint.complaintId, 'tracking', complaint.trackingCodeHash),
      trackPatch
    );

    if (complaint.isPublic) {
      const pubRef = doc(db, 'jh_publications', complaint.complaintId);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        const pubPatch: Record<string, unknown> = {
          raisedWithAuthoritiesAt: now,
          officialGovDepartment: post.taggedDepartmentName.slice(0, 160),
          latestPublicUpdate: `CJP raised this issue with ${post.taggedDepartmentName} via ${publishedChannel.trim() || post.platform}.`,
          updatedAt: now,
        };
        if (cleanUrl) pubPatch.socialPublicationUrl = cleanUrl.slice(0, 400);
        if (shouldAdvanceToRaised) pubPatch.status = 'raised_with_authorities';
        batch.update(pubRef, pubPatch);
      }
    }

    const updId = genId('upd');
    batch.set(doc(db, 'jh_complaint_updates', updId), {
      id: updId,
      complaintId: complaint.complaintId,
      type: 'raised_publicly',
      fromStatus: complaint.status,
      toStatus: shouldAdvanceToRaised ? 'raised_with_authorities' : complaint.status,
      message: `CJP raised issue with ${post.taggedDepartmentName} on ${publishedChannel.trim() || post.platform}${submissionReference?.trim() ? ` (Ref: ${submissionReference.trim()})` : ''}${cleanUrl ? ` — ${cleanUrl}` : ''}`,
      isPublic: true,
      officialDepartment: post.taggedDepartmentName.slice(0, 160),
      ...(submissionReference?.trim() ? { officialRefNumber: submissionReference.trim().slice(0, 120) } : {}),
      authorUid: actor.uid,
      authorName: actor.displayName,
      authorRole: actor.role,
      createdAt: now,
    });

    const ntfId = genId('ntf');
    batch.set(doc(db, 'jh_notifications', ntfId), {
      id: ntfId,
      complaintId: complaint.complaintId,
      eventType: 'raised_with_authorities',
      recipientType: 'citizen',
      channel: 'in_app',
      titleTe: `అధికారుల దృష్టికి తీసుకెళ్లబడింది: ${complaint.complaintId}`,
      messageTe: `మీ ధృవీకరించబడిన సమస్యను CJP ${post.taggedDepartmentName} దృష్టికి తీసుకెళ్లింది.`,
      titleEn: `Issue Raised with Authorities: ${complaint.complaintId}`,
      messageEn: `CJP has raised your verified issue with ${post.taggedDepartmentName}.`,
      deliveryStatus: 'queued',
      read: false,
      createdAt: now,
    });

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: complaint.complaintId,
      action: 'social_post_published',
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      fromState: post.status,
      toState: 'published',
      details: `Published on ${publishedChannel.trim() || post.platform}. URL=${cleanUrl || 'none'}, Ref=${submissionReference?.trim() || 'none'}`,
      createdAt: now,
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_social_posts/${post.id}`);
    }
  },

  async archivePost(postId: string): Promise<void> {
    try {
      await updateDoc(doc(db, 'jh_social_posts', postId), {
        status: 'archived',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jh_social_posts/${postId}`);
    }
  },
};

// ============================================================================
// GOVERNMENT OFFICIAL RESPONSES SERVICE (`jh_official_responses`)
// ============================================================================

export const OfficialResponseService = {
  async listRecentPublicResponses(maxCount = 40): Promise<OfficialResponseRecord[]> {
    const path = 'jh_official_responses';
    try {
      const q = query(collection(db, path), where('isPublic', '==', true), limit(maxCount));
      const snap = await getDocs(q);
      const liveItems = snap.docs.map((d) => d.data() as OfficialResponseRecord);
      const byId = new Map<string, OfficialResponseRecord>();
      for (const d of DEMO_PUBLIC_RESPONSES) byId.set(d.id, d);
      for (const l of liveItems) byId.set(l.id, l);
      return Array.from(byId.values())
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        .slice(0, maxCount);
    } catch (err) {
      console.warn('Official responses read fallback to showcase records:', err);
      return DEMO_PUBLIC_RESPONSES.slice(0, maxCount);
    }
  },

  async listByComplaint(complaintId: string, publicOnly: boolean): Promise<OfficialResponseRecord[]> {
    const path = 'jh_official_responses';
    const demoItems = publicOnly ? getDemoResponsesForComplaint(complaintId) : [];
    try {
      const constraints = [where('complaintId', '==', complaintId)];
      if (publicOnly) constraints.push(where('isPublic', '==', true));
      const snap = await getDocs(query(collection(db, path), ...constraints));
      const liveItems = snap.docs.map((d) => d.data() as OfficialResponseRecord);
      const byId = new Map<string, OfficialResponseRecord>();
      for (const d of demoItems) byId.set(d.id, d);
      for (const l of liveItems) byId.set(l.id, l);
      return Array.from(byId.values()).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (err) {
      if (demoItems.length > 0) return demoItems;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async listAllAdminResponses(maxCount = 200): Promise<OfficialResponseRecord[]> {
    const path = 'jh_official_responses';
    try {
      const snap = await getDocs(query(collection(db, path), limit(maxCount)));
      return snap.docs
        .map((d) => d.data() as OfficialResponseRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  /**
   * Records an official government response while STRICTLY preserving Distinction C, D, and E:
   * - `acknowledged` => Authority Acknowledged (Stage C)
   * - `action_reported` => Authority Reported Action (Stage D — NOT independently verified resolved!)
   * - `resolved_verified` => Independently Verified Resolution (Stage E — requires moderate/close permission)
   */
  async recordOfficialResponse(params: {
    actor: CjpUser;
    complaint: ComplaintRecord;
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
  }): Promise<string> {
    const { actor, complaint, responseStage } = params;
    const isVerifiedResolution = responseStage === 'resolved_verified' && params.independentlyVerified;

    if (
      isVerifiedResolution &&
      !hasHelpdeskPermission(actor, 'helpdesk_moderate') &&
      !hasHelpdeskPermission(actor, 'helpdesk_close')
    ) {
      throw new Error('Only authorized moderators or closers can mark an issue as independently verified resolved.');
    }

    const cleanSourceUrl = params.sourceUrl?.trim() || '';
    if (cleanSourceUrl && !isSafeHttpsUrl(cleanSourceUrl)) {
      throw new Error('Official response source URL must be a valid https:// URL.');
    }

    const id = genId('ores');
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const record: Record<string, unknown> = {
      id,
      complaintId: complaint.complaintId,
      departmentName: params.departmentName.trim().slice(0, 180),
      authorityName: params.authorityName.trim().slice(0, 160),
      responseStage,
      responseDate: params.responseDate.trim().slice(0, 32),
      responseSummaryTe: redactInlinePII(params.responseSummaryTe.trim()).slice(0, 2000),
      responseSummaryEn: redactInlinePII(params.responseSummaryEn.trim()).slice(0, 2000),
      isPublic: params.isPublic,
      independentlyVerified: isVerifiedResolution,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      zone: complaint.zone,
      state: complaint.state,
      district: complaint.district,
      createdAt: now,
    };
    if (params.officialReferenceNumber?.trim()) {
      record.officialReferenceNumber = params.officialReferenceNumber.trim().slice(0, 120);
    }
    if (cleanSourceUrl) record.sourceUrl = cleanSourceUrl.slice(0, 400);
    if (isVerifiedResolution) record.verifiedByUid = actor.uid;

    batch.set(doc(db, 'jh_official_responses', id), record);

    // Update complaint & public DTO accountability timestamps accurately
    const complaintPatch: Record<string, unknown> = {
      officialGovDepartment: params.departmentName.trim().slice(0, 160),
      authorityAcknowledgedAt: now,
      updatedAt: now,
    };
    if (params.officialReferenceNumber?.trim()) {
      complaintPatch.officialGovTrackRef = params.officialReferenceNumber.trim().slice(0, 120);
    }

    let nextStatus = complaint.status;
    if (responseStage === 'action_reported') {
      complaintPatch.authorityActionReportedAt = now;
      if (complaint.status !== 'resolved_with_evidence' && complaint.status !== 'closed') {
        nextStatus = 'action_reported_by_authority';
        complaintPatch.status = nextStatus;
      }
    } else if (isVerifiedResolution) {
      complaintPatch.authorityActionReportedAt = now;
      complaintPatch.resolutionSummary = redactInlinePII(params.responseSummaryEn.trim()).slice(0, 2000);
      nextStatus = 'resolved_with_evidence';
      complaintPatch.status = nextStatus;
    }

    batch.update(doc(db, 'jh_complaints', complaint.complaintId), complaintPatch);

    const trackPatch: Record<string, unknown> = {
      status: nextStatus,
      officialGovDepartment: params.departmentName.trim().slice(0, 160),
      latestUpdateMessage: `${params.departmentName.trim()} (${responseStage}): ${params.responseSummaryEn.trim().slice(0, 320)}`,
      updatedAt: now,
    };
    if (params.officialReferenceNumber?.trim()) {
      trackPatch.officialGovTrackRef = params.officialReferenceNumber.trim().slice(0, 120);
    }
    if (isVerifiedResolution) {
      trackPatch.resolutionSummary = redactInlinePII(params.responseSummaryEn.trim()).slice(0, 2000);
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
          status: nextStatus,
          officialGovDepartment: params.departmentName.trim().slice(0, 160),
          authorityAcknowledgedAt: now,
          latestPublicUpdate: `${params.departmentName.trim()} (${params.responseDate}): ${params.responseSummaryEn.trim().slice(0, 350)}`,
          updatedAt: now,
        };
        if (responseStage === 'action_reported' || isVerifiedResolution) {
          pubPatch.authorityActionReportedAt = now;
        }
        if (params.officialReferenceNumber?.trim()) {
          pubPatch.officialGovTrackRef = params.officialReferenceNumber.trim().slice(0, 120);
        }
        if (isVerifiedResolution) {
          pubPatch.resolutionSummary = redactInlinePII(params.responseSummaryEn.trim()).slice(0, 2000);
        }
        batch.update(pubRef, pubPatch);
      }
    }

    const updId = genId('upd');
    batch.set(doc(db, 'jh_complaint_updates', updId), {
      id: updId,
      complaintId: complaint.complaintId,
      type: isVerifiedResolution ? 'resolution' : 'official_response',
      fromStatus: complaint.status,
      toStatus: nextStatus,
      message: `${params.authorityName.trim()} (${params.departmentName.trim()}) — [${responseStage}]: ${params.responseSummaryEn.trim().slice(0, 1500)}`,
      isPublic: params.isPublic,
      officialDepartment: params.departmentName.trim().slice(0, 160),
      ...(params.officialReferenceNumber?.trim()
        ? { officialRefNumber: params.officialReferenceNumber.trim().slice(0, 120) }
        : {}),
      authorUid: actor.uid,
      authorName: actor.displayName,
      authorRole: actor.role,
      createdAt: now,
    });

    const ntfId = genId('ntf');
    batch.set(doc(db, 'jh_notifications', ntfId), {
      id: ntfId,
      complaintId: complaint.complaintId,
      eventType: isVerifiedResolution ? 'resolved' : 'govt_response',
      recipientType: 'citizen',
      channel: 'in_app',
      titleTe: `ప్రభుత్వ అధికారిక స్పందన: ${complaint.complaintId}`,
      messageTe: `${params.departmentName.trim()}: ${params.responseSummaryTe.trim().slice(0, 360)}`,
      titleEn: `Official Government Response (${responseStage}): ${complaint.complaintId}`,
      messageEn: `${params.departmentName.trim()}: ${params.responseSummaryEn.trim().slice(0, 360)}`,
      deliveryStatus: 'queued',
      read: false,
      createdAt: now,
    });

    const audId = genId('aud');
    batch.set(doc(db, 'jh_audit_logs', audId), {
      id: audId,
      complaintId: complaint.complaintId,
      action: `official_response_${responseStage}`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      fromState: complaint.status,
      toState: nextStatus,
      details: `${params.departmentName.trim()} / ${params.authorityName.trim()} (independentlyVerified=${isVerifiedResolution})`,
      createdAt: now,
    });

    try {
      await batch.commit();
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `jh_official_responses/${id}`);
    }
  },
};
