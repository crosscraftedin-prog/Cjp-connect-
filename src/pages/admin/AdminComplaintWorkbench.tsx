import React, { useEffect, useState } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  GitBranch,
  Lock,
  Megaphone,
  MessageSquareText,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../firebase/AuthContext.tsx';
import {
  addFollowUpOrNote,
  assignComplaintToLeader,
  autoRouteComplaint,
  fetchAdminComplaintBundle,
  formatTimestamp,
  moderateAttachment,
  performWorkflowTransition,
  toggleComplaintPublication,
  updatePublicationRedaction,
  uploadResolutionEvidence,
} from '../../firebase/helpdeskService.ts';
import { DepartmentFollowupService } from '../../services/HelpdeskEcosystemService.ts';
import { OfficialResponseService } from '../../services/RaiseWithAuthoritiesService.ts';
import { evaluateComplaintEscalation } from '../../services/EscalationService.ts';
import { StatusText, UrgencyText } from '../../components/StatusText.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { RaiseWithAuthoritiesModal } from './RaiseWithAuthoritiesModal.tsx';
import type {
  AssignmentRecord,
  AttachmentRecord,
  AuditLogRecord,
  CjpUser,
  ComplaintRecord,
  ComplaintStatus,
  ComplaintUpdateRecord,
  DepartmentContactMethod,
  DepartmentDirectoryEntry,
  DepartmentFollowupRecord,
  HelpdeskCategory,
  HelpdeskSettings,
  OfficialResponseRecord,
  OfficialResponseStage,
  OrgHierarchyNode,
  PrivateContactRecord,
} from '../../shared/types.ts';
import {
  ALLOWED_STATUS_TRANSITIONS,
  canPerformTransition,
  PUBLIC_ELIGIBLE_STATUSES,
  validateAttachmentFile,
} from '../../shared/workflow.ts';

interface Props {
  complaint: ComplaintRecord;
  leaders: CjpUser[];
  orgNodes: OrgHierarchyNode[];
  departments: DepartmentDirectoryEntry[];
  categories: HelpdeskCategory[];
  settings: HelpdeskSettings | null;
  onClose: () => void;
  onChanged: () => void;
}

const CONTACT_METHODS: DepartmentContactMethod[] = [
  'in_person',
  'official_letter',
  'govt_portal',
  'social_media',
  'telephone',
  'email',
  'other',
];

export const AdminComplaintWorkbench: React.FC<Props> = ({
  complaint,
  leaders,
  orgNodes,
  departments,
  categories,
  settings,
  onClose,
  onChanged,
}) => {
  const { cjpProfile, can } = useAuth();
  const { t, lang } = useI18n();

  const [loading, setLoading] = useState(true);
  const [contact, setContact] = useState<PrivateContactRecord | null>(null);
  const [showPii, setShowPii] = useState(false);
  const [updates, setUpdates] = useState<ComplaintUpdateRecord[]>([]);
  const [deptFollowups, setDeptFollowups] = useState<DepartmentFollowupRecord[]>([]);
  const [officialResponses, setOfficialResponses] = useState<OfficialResponseRecord[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [raiseModalOpen, setRaiseModalOpen] = useState(false);

  // Transition form + Moderation Safety Checklist + Internal Verification Notes
  const allowedNextStatuses = (ALLOWED_STATUS_TRANSITIONS[complaint.status] ?? []).filter((st) =>
    canPerformTransition(cjpProfile, complaint, st).allowed
  );
  const [targetStatus, setTargetStatus] = useState<ComplaintStatus | ''>(allowedNextStatuses[0] ?? '');
  const [transitionNote, setTransitionNote] = useState('');
  const [verificationNotes, setVerificationNotes] = useState(complaint.verificationNotes || '');
  const [correctionNote, setCorrectionNote] = useState(complaint.correctionOrTakedownNote || '');
  const [isPublicUpdate, setIsPublicUpdate] = useState(true);
  const [publishOnApprove, setPublishOnApprove] = useState(complaint.publicPublicationConsent);
  const [govRef, setGovRef] = useState(complaint.officialGovTrackRef || '');
  const [govDept, setGovDept] = useState(complaint.officialGovDepartment || '');
  const [resolutionSummary, setResolutionSummary] = useState(complaint.resolutionSummary || '');
  const [duplicateRef, setDuplicateRef] = useState(complaint.duplicateOfComplaintId || '');
  const [safetyChecklist, setSafetyChecklist] = useState({
    piiChecked: false,
    noDefamation: false,
    notPrivateDispute: false,
  });

  // Assignment form
  const activeLeaders = leaders.filter(
    (l) => l.active && l.role !== 'member' && l.role !== 'social_media_team'
  );
  const [assigneeUid, setAssigneeUid] = useState(complaint.assignedToUid || activeLeaders[0]?.uid || '');
  const [assignNote, setAssignNote] = useState('');
  const [escalate, setEscalate] = useState(false);

  // Structured Government Department Follow-Up Tracker form
  const [fuDeptName, setFuDeptName] = useState(complaint.officialGovDepartment || '');
  const [fuOfficeName, setFuOfficeName] = useState('');
  const [fuOfficerDesig, setFuOfficerDesig] = useState('');
  const [fuContactDate, setFuContactDate] = useState(new Date().toISOString().slice(0, 10));
  const [fuMethod, setFuMethod] = useState<DepartmentContactMethod>('official_letter');
  const [fuRefNum, setFuRefNum] = useState(complaint.officialGovTrackRef || '');
  const [fuRepDetails, setFuRepDetails] = useState('');
  const [fuResponse, setFuResponse] = useState('');
  const [fuNextDate, setFuNextDate] = useState('');
  const [fuPublic, setFuPublic] = useState(true);

  // Official Government Response Logger (Distinction C / D / E)
  const [respDept, setRespDept] = useState(complaint.officialGovDepartment || '');
  const [respAuthority, setRespAuthority] = useState('');
  const [respStage, setRespStage] = useState<OfficialResponseStage>('acknowledged');
  const [respDate, setRespDate] = useState(new Date().toISOString().slice(0, 10));
  const [respSummaryEn, setRespSummaryEn] = useState('');
  const [respSummaryTe, setRespSummaryTe] = useState('');
  const [respRef, setRespRef] = useState(complaint.officialGovTrackRef || '');
  const [respSourceUrl, setRespSourceUrl] = useState('');
  const [respPublic, setRespPublic] = useState(true);
  const [respIndependentlyVerified, setRespIndependentlyVerified] = useState(false);

  // Quick Note / Official Gov Filing / Info Request / Internal Note
  const [noteType, setNoteType] = useState<'cjp_followup' | 'official_gov_filing' | 'info_request' | 'internal_note'>('cjp_followup');
  const [noteText, setNoteText] = useState('');
  const [noteGovRef, setNoteGovRef] = useState('');
  const [noteGovDept, setNoteGovDept] = useState('');

  // Public Description Redaction form
  const [redactedDesc, setRedactedDesc] = useState('');
  const [redactionReason, setRedactionReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const escalationEval = evaluateComplaintEscalation(complaint, settings);
  const isSocialMediaOnly = cjpProfile?.role === 'social_media_team';

  const loadBundle = async () => {
    setLoading(true);
    try {
      const [bundle, fups, resps] = await Promise.all([
        fetchAdminComplaintBundle(complaint.complaintId, !isSocialMediaOnly),
        DepartmentFollowupService.listByComplaint(complaint.complaintId, false),
        OfficialResponseService.listByComplaint(complaint.complaintId, false),
      ]);
      setContact(bundle.privateContact);
      setUpdates(bundle.updates);
      setDeptFollowups(fups);
      setOfficialResponses(resps);
      setAssignments(bundle.assignments);
      setAttachments(bundle.attachments);
      setAuditLogs(bundle.auditLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load complaint details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBundle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complaint.complaintId]);

  useEffect(() => {
    const next = (ALLOWED_STATUS_TRANSITIONS[complaint.status] ?? []).filter((st) =>
      canPerformTransition(cjpProfile, complaint, st).allowed
    );
    setTargetStatus(next[0] ?? '');
  }, [complaint, cjpProfile]);

  const isVerifyTransition = targetStatus === 'verified' || targetStatus === 'approved';
  const isResolutionTransition =
    targetStatus === 'resolved_with_evidence' || targetStatus === 'resolved';
  const isAuthorityStageTransition =
    targetStatus === 'raised_with_authorities' ||
    targetStatus === 'representation_submitted' ||
    targetStatus === 'awaiting_official_response' ||
    targetStatus === 'followup_in_progress' ||
    targetStatus === 'action_reported_by_authority' ||
    targetStatus === 'awaiting_authority' ||
    targetStatus === 'in_progress';

  const handleTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cjpProfile || !targetStatus) return;
    if (transitionNote.trim().length < 3) {
      setError('Please enter a brief justification or update note.');
      return;
    }
    if (
      isVerifyTransition &&
      publishOnApprove &&
      complaint.publicPublicationConsent &&
      (!safetyChecklist.piiChecked || !safetyChecklist.noDefamation || !safetyChecklist.notPrivateDispute)
    ) {
      setError('Complete all three Moderation Safety Checks before publishing publicly.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await performWorkflowTransition({
        actor: cjpProfile,
        complaint,
        targetStatus,
        updateType: isResolutionTransition
          ? 'resolution'
          : targetStatus === 'reopened'
          ? 'reopen'
          : targetStatus === 'raised_with_authorities'
          ? 'raised_publicly'
          : 'status_change',
        message: transitionNote,
        isPublicUpdate,
        officialGovTrackRef: govRef,
        officialGovDepartment: govDept,
        resolutionSummary,
        verificationNotes: isVerifyTransition ? verificationNotes : undefined,
        correctionOrTakedownNote: correctionNote.trim() || undefined,
        duplicateOfComplaintId: targetStatus === 'duplicate' ? duplicateRef : undefined,
        publishToDirectory:
          isVerifyTransition && complaint.publicPublicationConsent && can('helpdesk_publish')
            ? publishOnApprove
            : undefined,
        citizenMobile: contact?.mobileNumber,
      });
      setTransitionNote('');
      setFeedback(`Status updated to ${targetStatus}.`);
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordOfficialResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cjpProfile) return;
    if (respDept.trim().length < 2 || respAuthority.trim().length < 2 || respSummaryEn.trim().length < 5) {
      setError('Department name, responding authority, and official response summary are required.');
      return;
    }
    if (respStage === 'resolved_verified' && !respIndependentlyVerified) {
      setError('Confirm independent field/evidence verification to mark as Independently Verified Resolved.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await OfficialResponseService.recordOfficialResponse({
        actor: cjpProfile,
        complaint,
        departmentName: respDept,
        authorityName: respAuthority,
        responseStage: respStage,
        responseDate: respDate,
        responseSummaryTe: respSummaryTe || respSummaryEn,
        responseSummaryEn: respSummaryEn,
        officialReferenceNumber: respRef || undefined,
        sourceUrl: respSourceUrl || undefined,
        isPublic: respPublic,
        independentlyVerified: respStage === 'resolved_verified' && respIndependentlyVerified,
      });
      setRespAuthority('');
      setRespSummaryEn('');
      setRespSummaryTe('');
      setRespSourceUrl('');
      setRespIndependentlyVerified(false);
      setFeedback('Official government response recorded transparently.');
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record official response.');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoRoute = async () => {
    if (!cjpProfile) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await autoRouteComplaint({
        actor: cjpProfile,
        complaint,
        users: leaders,
        hierarchyNodes: orgNodes,
      });
      setFeedback(res.reason);
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-routing failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cjpProfile) return;
    const targetLeader = activeLeaders.find((l) => l.uid === assigneeUid);
    if (!targetLeader) {
      setError('Select an active CJP leader.');
      return;
    }
    if (complaint.assignedToUid && complaint.assignedToUid !== targetLeader.uid && assignNote.trim().length < 5) {
      setError('A reassignment reason (minimum 5 characters) is mandatory when changing the assigned leader.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await assignComplaintToLeader({
        actor: cjpProfile,
        complaint,
        assignee: targetLeader,
        note: assignNote,
        escalate,
      });
      setAssignNote('');
      setEscalate(false);
      setFeedback(`Assigned to ${targetLeader.displayName}.`);
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordDeptFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cjpProfile) return;
    if (fuDeptName.trim().length < 2 || fuOfficeName.trim().length < 2 || fuRepDetails.trim().length < 5) {
      setError('Department name, office name, and representation details are required.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await DepartmentFollowupService.recordFollowup({
        actor: cjpProfile,
        complaint,
        departmentName: fuDeptName,
        officeName: fuOfficeName,
        officerDesignation: fuOfficerDesig || undefined,
        contactDate: fuContactDate,
        contactMethod: fuMethod,
        officialReferenceNumber: fuRefNum || undefined,
        representationDetails: fuRepDetails,
        responseReceived: fuResponse || undefined,
        nextFollowUpDate: fuNextDate || undefined,
        isPublic: fuPublic,
      });
      setFuOfficeName('');
      setFuOfficerDesig('');
      setFuRepDetails('');
      setFuResponse('');
      setFuNextDate('');
      setFeedback('Government department follow-up logged. Complaint status remains unchanged until explicitly verified.');
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log department follow-up.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cjpProfile || noteText.trim().length < 3) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await addFollowUpOrNote({
        actor: cjpProfile,
        complaint,
        type: noteType,
        message: noteText,
        isPublic: noteType !== 'internal_note',
        officialRefNumber: noteType === 'official_gov_filing' ? noteGovRef : undefined,
        officialDepartment: noteType === 'official_gov_filing' ? noteGovDept : undefined,
      });
      setNoteText('');
      setNoteGovRef('');
      setNoteGovDept('');
      setFeedback('Log entry recorded.');
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublication = async () => {
    if (!cjpProfile) return;
    setBusy(true);
    setError('');
    try {
      await toggleComplaintPublication({
        actor: cjpProfile,
        complaint,
        publish: !complaint.isPublic,
      });
      setFeedback(!complaint.isPublic ? 'Published whitelisted Public DTO.' : 'Unpublished from Public Directory.');
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update publication status.');
    } finally {
      setBusy(false);
    }
  };

  const handleRedactPublication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cjpProfile || !redactedDesc.trim()) return;
    setBusy(true);
    setError('');
    try {
      await updatePublicationRedaction({
        actor: cjpProfile,
        complaint,
        redactedDescription: redactedDesc,
        reason: redactionReason || 'Privacy redaction requested',
      });
      setRedactedDesc('');
      setRedactionReason('');
      setFeedback('Publicly published description redacted and logged to audit trail.');
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Redaction failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolutionUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !cjpProfile) return;
    const check = validateAttachmentFile(file);
    if (!check.valid) {
      setError(check.error || 'Invalid evidence file.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await uploadResolutionEvidence({
        actor: cjpProfile,
        complaint,
        file,
        approvePublic: true,
      });
      setFeedback('Verified resolution evidence uploaded.');
      onChanged();
      await loadBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const canPublishNow =
    can('helpdesk_publish') &&
    complaint.moderationStatus === 'approved' &&
    complaint.publicPublicationConsent &&
    PUBLIC_ELIGIBLE_STATUSES.includes(complaint.status as never);

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex justify-end">
      <div className="w-full max-w-3xl bg-[#F8F7F4] h-full overflow-y-auto border-l border-stone-300 flex flex-col">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="font-mono font-semibold text-[#162642] tabular-nums">
                {complaint.complaintId}
              </span>
              <span aria-hidden="true">·</span>
              <StatusText status={complaint.status} />
              <span aria-hidden="true">·</span>
              <UrgencyText urgency={complaint.urgency} />
              {escalationEval.needsEscalation && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-red-700">ESCALATION ALERT</span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-base font-bold text-[#162642] line-clamp-1">{complaint.title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setRaiseModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>RAISE THIS ISSUE</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close workbench"
              className="p-2 rounded-lg text-stone-500 hover:text-[#162642] hover:bg-stone-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          {feedback && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              {feedback}
            </div>
          )}
          {escalationEval.needsEscalation && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Escalation Evaluation:</strong> {escalationEval.reason}
            </div>
          )}

          {/* Core Complaint Details & Publication Control */}
          <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-stone-500">
                {complaint.zone} · {complaint.state} · {complaint.district} · {complaint.constituency} ·{' '}
                {complaint.mandal} · {complaint.villageLocality}
                {complaint.locality ? ` · ${complaint.locality}` : ''}
              </div>
              {canPublishNow && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleTogglePublication}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    complaint.isPublic
                      ? 'bg-stone-100 text-stone-800 border-stone-300'
                      : 'bg-[#162642] text-white border-[#162642]'
                  }`}
                >
                  {complaint.isPublic ? 'Unpublish from Public Directory' : 'Publish Public DTO'}
                </button>
              )}
            </div>

            <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-wrap">
              {complaint.description}
            </p>

            <div className="pt-3 border-t border-stone-100 flex flex-wrap gap-4 text-xs text-stone-500">
              <span>Moderation: <strong className="text-[#162642]">{complaint.moderationStatus}</strong></span>
              <span>Routing: <strong className="text-[#162642]">{complaint.routingStatus || 'unassigned'}</strong></span>
              <span>Public Consent: <strong className="text-[#162642]">{complaint.publicPublicationConsent ? 'Yes' : 'No'}</strong></span>
              <span>Published: <strong className="text-[#162642]">{complaint.isPublic ? 'Yes' : 'No'}</strong></span>
              {complaint.assignedLeaderName && (
                <span>Assigned: <strong className="text-[#162642]">{complaint.assignedLeaderName}</strong></span>
              )}
              {complaint.nextFollowUpDate && (
                <span>Next Follow-Up: <strong className="font-mono text-[#C2590A]">{complaint.nextFollowUpDate}</strong></span>
              )}
              {complaint.officialGovTrackRef && (
                <span>Gov Ref: <strong className="font-mono text-emerald-800">{complaint.officialGovTrackRef}</strong></span>
              )}
            </div>
          </section>

          {/* Isolated Private Contact Vault */}
          <section className="bg-white border border-stone-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#162642]">
                <Lock className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
                <span>Private Citizen Contact Vault (jh_private_contacts)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPii((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162642] hover:text-[#C2590A] cursor-pointer"
              >
                {showPii ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPii ? 'Mask PII' : 'Reveal Contact'}</span>
              </button>
            </div>
            {loading ? (
              <p className="mt-2 text-xs text-stone-500">Loading isolated contact...</p>
            ) : !contact ? (
              <p className="mt-2 text-xs text-stone-500">Private contact record restricted or unavailable.</p>
            ) : (
              <dl className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <dt className="text-stone-500">Citizen Name</dt>
                  <dd className="mt-0.5 font-semibold text-[#162642]">
                    {showPii ? contact.citizenName : `${contact.citizenName.slice(0, 2)}***`}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Mobile (OTP Verified)</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#162642]">
                    {showPii ? contact.mobileNumber : `******${contact.mobileNumber.slice(-4)}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Email</dt>
                  <dd className="mt-0.5 font-mono text-stone-700">
                    {contact.email ? (showPii ? contact.email : '***@***') : '—'}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          {/* 14-State Accountability Workflow Transition Form */}
          {allowedNextStatuses.length > 0 && (
            <form onSubmit={handleTransition} className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#162642]">14-State Accountability Workflow Transition</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600">Next State</label>
                  <select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value as ComplaintStatus)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {allowedNextStatuses.map((st) => (
                      <option key={st} value={st}>
                        {t.status[st]} ({st})
                      </option>
                    ))}
                  </select>
                </div>

                {targetStatus === 'duplicate' && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">Original Complaint ID</label>
                    <input
                      type="text"
                      value={duplicateRef}
                      onChange={(e) => setDuplicateRef(e.target.value)}
                      placeholder="CJP-JH-2026-000000"
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                )}

                {isAuthorityStageTransition && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">
                      Official Govt Reference (Optional)
                    </label>
                    <input
                      type="text"
                      value={govRef}
                      onChange={(e) => setGovRef(e.target.value)}
                      placeholder="Official docket / reference ID"
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                )}
              </div>

              {isAuthorityStageTransition && (
                <div>
                  <label className="block text-xs font-semibold text-stone-600">Responsible Government Department</label>
                  <input
                    type="text"
                    value={govDept}
                    onChange={(e) => setGovDept(e.target.value)}
                    placeholder="e.g. Municipal Water Works / DISCOM"
                    className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              )}

              {isVerifyTransition && (
                <div>
                  <label className="block text-xs font-semibold text-stone-600">
                    Internal Moderator Verification Notes (Private — NEVER published publicly)
                  </label>
                  <textarea
                    rows={2}
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    placeholder="Record how facts, photos, or location were verified internally..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                  />
                </div>
              )}

              {isResolutionTransition && (
                <div>
                  <label className="block text-xs font-semibold text-stone-600">
                    Independently Verified Resolution Summary (With Evidence)
                  </label>
                  <textarea
                    rows={3}
                    value={resolutionSummary}
                    onChange={(e) => setResolutionSummary(e.target.value)}
                    placeholder="Summarize independently verified resolution (attach proof below)..."
                    className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              )}

              {(can('helpdesk_moderate') || can('helpdesk_close')) && (
                <div>
                  <label className="block text-xs font-semibold text-stone-600">
                    Public Correction / Clarification Note (Optional — shown on public issue record)
                  </label>
                  <input
                    type="text"
                    value={correctionNote}
                    onChange={(e) => setCorrectionNote(e.target.value)}
                    placeholder="Optional factual correction or takedown clarification notice..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-600">Transition Note *</label>
                <textarea
                  rows={2}
                  required
                  value={transitionNote}
                  onChange={(e) => setTransitionNote(e.target.value)}
                  placeholder="Describe action taken (recorded in history & immutable audit log)"
                  className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs text-stone-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublicUpdate}
                    onChange={(e) => setIsPublicUpdate(e.target.checked)}
                    className="accent-[#162642]"
                  />
                  <span>Visible to citizen / public timeline</span>
                </label>

                {isVerifyTransition && complaint.publicPublicationConsent && can('helpdesk_publish') && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={publishOnApprove}
                      onChange={(e) => setPublishOnApprove(e.target.checked)}
                      className="accent-[#C2590A]"
                    />
                    <span>Publish PII-redacted DTO to Public Issue Tracker</span>
                  </label>
                )}
              </div>

              {isVerifyTransition && publishOnApprove && complaint.publicPublicationConsent && (
                <div className="p-3.5 rounded-lg bg-[#F8F7F4] border border-stone-200 space-y-2 text-xs">
                  <p className="font-bold text-[#162642] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
                    <span>Moderation Verification Safety Checklist (Required before Public Listing)</span>
                  </p>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={safetyChecklist.piiChecked}
                      onChange={(e) =>
                        setSafetyChecklist((prev) => ({ ...prev, piiChecked: e.target.checked }))
                      }
                      className="accent-[#162642]"
                    />
                    <span>Verified no phone numbers, Aadhaar IDs, emails, or house addresses in public text</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={safetyChecklist.noDefamation}
                      onChange={(e) =>
                        setSafetyChecklist((prev) => ({ ...prev, noDefamation: e.target.checked }))
                      }
                      className="accent-[#162642]"
                    />
                    <span>Verified no defamatory statements or unverified personal accusations</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={safetyChecklist.notPrivateDispute}
                      onChange={(e) =>
                        setSafetyChecklist((prev) => ({ ...prev, notPrivateDispute: e.target.checked }))
                      }
                      className="accent-[#162642]"
                    />
                    <span>Confirmed this is a legitimate public issue (not a private domestic/civil dispute)</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] disabled:opacity-50 cursor-pointer"
              >
                Execute Transition
              </button>
            </form>
          )}

          {/* Assignment / Automatic Hierarchy Routing / Mandatory Reassignment Reason */}
          {can('helpdesk_assign') && (
            <form onSubmit={handleAssign} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#162642]">Assign / Reassign / Escalate</h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAutoRoute}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5 text-[#C2590A]" aria-hidden="true" />
                  <span>Auto-Route via CJP Hierarchy</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={assigneeUid}
                  onChange={(e) => setAssigneeUid(e.target.value)}
                  className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {activeLeaders.map((l) => (
                    <option key={l.uid} value={l.uid}>
                      {l.displayName} ({l.role}{l.district ? ` · ${l.district}` : ''})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder={
                    complaint.assignedToUid
                      ? 'Reassignment reason (mandatory, min 5 chars)...'
                      : 'Assignment instructions...'
                  }
                  className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={escalate}
                    onChange={(e) => setEscalate(e.target.checked)}
                    className="accent-red-700"
                  />
                  <span>Mark as Escalation (Level {(complaint.escalationLevel ?? 0) + 1})</span>
                </label>
                <button
                  type="submit"
                  disabled={busy || activeLeaders.length === 0}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] disabled:opacity-50 cursor-pointer"
                >
                  Assign Leader
                </button>
              </div>
            </form>
          )}

          {/* STRUCTURED GOVERNMENT DEPARTMENT FOLLOW-UP TRACKER */}
          <form onSubmit={handleRecordDeptFollowup} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#162642]">
              <Building2 className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">Government Department Follow-Up Tracker</h3>
                <p className="text-xs text-stone-500">
                  Log official representations and responses. Never auto-marks a complaint resolved.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={fuDeptName}
                onChange={(e) => setFuDeptName(e.target.value)}
                placeholder="Department Name (e.g. GHMC / TSSPDCL) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={fuOfficeName}
                onChange={(e) => setFuOfficeName(e.target.value)}
                placeholder="Office Name / Location *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                value={fuOfficerDesig}
                onChange={(e) => setFuOfficerDesig(e.target.value)}
                placeholder="Officer Designation (Optional)"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <select
                value={fuMethod}
                onChange={(e) => setFuMethod(e.target.value as DepartmentContactMethod)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              >
                {CONTACT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t.contactMethod[m]}
                  </option>
                ))}
              </select>
              <div>
                <label className="block text-[11px] font-semibold text-stone-500">Date Contacted *</label>
                <input
                  type="date"
                  required
                  value={fuContactDate}
                  onChange={(e) => setFuContactDate(e.target.value)}
                  className="mt-0.5 w-full px-3 py-1.5 text-xs font-mono border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-500">Next Follow-Up Date</label>
                <input
                  type="date"
                  value={fuNextDate}
                  onChange={(e) => setFuNextDate(e.target.value)}
                  className="mt-0.5 w-full px-3 py-1.5 text-xs font-mono border border-stone-300 rounded-lg"
                />
              </div>
            </div>

            <input
              type="text"
              value={fuRefNum}
              onChange={(e) => setFuRefNum(e.target.value)}
              placeholder="Official Representation / Portal Reference Number (Optional)"
              className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
            />
            <textarea
              rows={2}
              required
              value={fuRepDetails}
              onChange={(e) => setFuRepDetails(e.target.value)}
              placeholder="Representation / communication details submitted to the department *"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <textarea
              rows={2}
              value={fuResponse}
              onChange={(e) => setFuResponse(e.target.value)}
              placeholder="Official response received from department (if any)"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fuPublic}
                  onChange={(e) => setFuPublic(e.target.checked)}
                  className="accent-[#162642]"
                />
                <span>Publish follow-up transparently on public complaint page</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer"
              >
                Log Department Follow-Up
              </button>
            </div>

            {deptFollowups.length > 0 && (
              <ul className="pt-3 border-t border-stone-100 divide-y divide-stone-100 text-xs">
                {deptFollowups.map((f) => (
                  <li key={f.id} className="py-2">
                    <p className="font-semibold text-[#162642]">
                      {f.departmentName} — {f.officeName} ({f.contactDate} · {t.contactMethod[f.contactMethod]})
                    </p>
                    <p className="text-stone-600">{f.representationDetails}</p>
                    {f.responseReceived && (
                      <p className="text-emerald-800 mt-0.5">Response: {f.responseReceived}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </form>

          {/* RECORD OFFICIAL GOVERNMENT RESPONSE (EXPLICIT DISTINCTION C vs D vs E) */}
          <form onSubmit={handleRecordOfficialResponse} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#162642]">
              <MessageSquareText className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">Record Official Government Response (Stages C / D / E)</h3>
                <p className="text-xs text-stone-500">
                  Separately records Authority Acknowledged, Authority Reported Action, and Independently Verified Resolution.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={respDept}
                onChange={(e) => setRespDept(e.target.value)}
                placeholder="Government Department *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={respAuthority}
                onChange={(e) => setRespAuthority(e.target.value)}
                placeholder="Responding Officer / Authority *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <select
                value={respStage}
                onChange={(e) => setRespStage(e.target.value as OfficialResponseStage)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              >
                <option value="acknowledged">C. Authority Acknowledged Issue</option>
                <option value="action_reported">D. Authority Reported Action (Not Verified Resolved)</option>
                {(can('helpdesk_moderate') || can('helpdesk_close')) && (
                  <option value="resolved_verified">E. Independently Verified Resolved with Evidence</option>
                )}
                <option value="clarification">Official Clarification</option>
              </select>
              <input
                type="date"
                required
                value={respDate}
                onChange={(e) => setRespDate(e.target.value)}
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={respRef}
                onChange={(e) => setRespRef(e.target.value)}
                placeholder="Official Reference / Docket No."
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
              <input
                type="url"
                value={respSourceUrl}
                onChange={(e) => setRespSourceUrl(e.target.value)}
                placeholder="Official Response Link (https://...)"
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              required
              value={respSummaryEn}
              onChange={(e) => setRespSummaryEn(e.target.value)}
              placeholder="Official response summary (English) *"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <textarea
              rows={2}
              value={respSummaryTe}
              onChange={(e) => setRespSummaryTe(e.target.value)}
              placeholder="అధికారిక స్పందన సారాంశం (తెలుగు - ఐచ్ఛికం)"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={respPublic}
                    onChange={(e) => setRespPublic(e.target.checked)}
                    className="accent-[#162642]"
                  />
                  <span>Publish on Public Government Responses</span>
                </label>
                {respStage === 'resolved_verified' && (can('helpdesk_moderate') || can('helpdesk_close')) && (
                  <label className="inline-flex items-center gap-2 font-semibold text-emerald-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={respIndependentlyVerified}
                      onChange={(e) => setRespIndependentlyVerified(e.target.checked)}
                      className="accent-emerald-700"
                    />
                    <span>Independent verification confirmed</span>
                  </label>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
              >
                Record Official Response
              </button>
            </div>
            {officialResponses.length > 0 && (
              <ul className="pt-3 border-t border-stone-100 divide-y divide-stone-100 text-xs">
                {officialResponses.map((r) => (
                  <li key={r.id} className="py-2">
                    <p className="font-semibold text-[#162642]">
                      {r.departmentName} — {r.authorityName} ({r.responseStage} · {r.responseDate})
                    </p>
                    <p className="text-stone-600">{r.responseSummaryEn}</p>
                  </li>
                ))}
              </ul>
            )}
          </form>

          {/* Privacy Redaction Tool for Published Public Descriptions */}
          {complaint.isPublic && (can('helpdesk_publish') || can('helpdesk_moderate')) && (
            <form onSubmit={handleRedactPublication} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#162642]">
                Redact Identifying Details from Published Public Summary
              </h3>
              <textarea
                rows={2}
                required
                value={redactedDesc}
                onChange={(e) => setRedactedDesc(e.target.value)}
                placeholder="Enter PII-sanitized public description replacement..."
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={redactionReason}
                  onChange={(e) => setRedactionReason(e.target.value)}
                  placeholder="Audit reason for redaction..."
                  className="flex-1 px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#162642] rounded-lg cursor-pointer"
                >
                  Apply Redaction
                </button>
              </div>
            </form>
          )}

          {/* Log Follow-Up / Official Gov Filing / Info Request / Internal Note */}
          <form onSubmit={handleAddNote} className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#162642]">
              Record Quick Timeline Update or Internal Note
            </h3>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['cjp_followup', 'CJP Follow-Up (Public)'],
                  ['official_gov_filing', 'Official Govt Filing (Public)'],
                  ['info_request', 'Request Citizen Info'],
                  ['internal_note', 'Internal Note (Private)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setNoteType(val)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                    noteType === val
                      ? 'bg-[#162642] text-white border-[#162642]'
                      : 'bg-white text-stone-700 border-stone-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {noteType === 'official_gov_filing' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={noteGovRef}
                  onChange={(e) => setNoteGovRef(e.target.value)}
                  placeholder="Official Govt Docket / Ref Number *"
                  className="px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={noteGovDept}
                  onChange={(e) => setNoteGovDept(e.target.value)}
                  placeholder="Department Name *"
                  className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            )}

            <textarea
              rows={2}
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write update details..."
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
            >
              Save Log Entry
            </button>
          </form>

          {/* Evidence Moderation & Verified Resolution Upload */}
          <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#162642]">Attachments & Resolution Evidence</h3>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload Resolution Evidence</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleResolutionUpload}
                  className="hidden"
                />
              </label>
            </div>
            {attachments.length === 0 ? (
              <p className="text-xs text-stone-500">No attachments uploaded for this complaint.</p>
            ) : (
              <ul className="divide-y divide-stone-100 text-xs">
                {attachments.map((att) => (
                  <li key={att.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#162642]">{att.fileName}</p>
                      <p className="text-stone-500">
                        {att.kind} · {att.uploadedByType} · {(att.sizeBytes / 1024).toFixed(0)} KB
                      </p>
                    </div>
                    {can('helpdesk_moderate') && (
                      <button
                        type="button"
                        onClick={async () => {
                          await moderateAttachment(att.id, !att.isPublicApproved, att.isResolutionEvidence);
                          await loadBundle();
                        }}
                        className="px-2.5 py-1 border border-stone-300 rounded text-xs font-medium hover:bg-stone-50 cursor-pointer"
                      >
                        {att.isPublicApproved ? 'Public (Click to Hide)' : 'Quarantined (Approve Public)'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Timeline & Audit History */}
          <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#162642]">
              Chronological Updates ({updates.length}) · Assignments ({assignments.length}) · Audit ({auditLogs.length})
            </h3>
            <ul className="divide-y divide-stone-100 text-xs">
              {updates.map((u) => (
                <li key={u.id} className="py-2.5">
                  <div className="flex justify-between gap-2 text-stone-500">
                    <span className="font-semibold text-[#162642]">
                      {u.type} · {u.authorName} ({u.isPublic ? 'Public' : 'Internal'})
                    </span>
                    <span className="tabular-nums">{formatTimestamp(u.createdAt, lang)}</span>
                  </div>
                  <p className="mt-1 text-stone-700">{u.message}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {raiseModalOpen && cjpProfile && (
        <RaiseWithAuthoritiesModal
          actor={cjpProfile}
          canApproveOrPublish={can('helpdesk_moderate') || can('helpdesk_publish')}
          complaint={complaint}
          departments={departments}
          categories={categories}
          approvedAttachments={attachments}
          onClose={() => setRaiseModalOpen(false)}
          onSaved={() => {
            onChanged();
            loadBundle();
          }}
        />
      )}
    </div>
  );
};
