import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Megaphone,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  generatePublicIssuePosterDataUrl,
  generateRepresentationAndSocialDrafts,
  isSafeHttpsUrl,
  SocialMediaDeskService,
} from '../../services/RaiseWithAuthoritiesService.ts';
import { getLocalizedName, useI18n } from '../../i18n/index.tsx';
import type {
  AttachmentRecord,
  CjpUser,
  ComplaintRecord,
  DepartmentDirectoryEntry,
  HelpdeskCategory,
  SocialPlatform,
} from '../../shared/types.ts';

interface Props {
  actor: CjpUser;
  canApproveOrPublish: boolean;
  complaint: ComplaintRecord;
  departments: DepartmentDirectoryEntry[];
  categories: HelpdeskCategory[];
  approvedAttachments?: AttachmentRecord[];
  defaultFollowUp?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const PLATFORMS: { id: SocialPlatform; label: string }[] = [
  { id: 'x', label: 'X (Twitter)' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'whatsapp_channel', label: 'WhatsApp Channel' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'other', label: 'Official Govt Portal / Representation' },
];

export const RaiseWithAuthoritiesModal: React.FC<Props> = ({
  actor,
  canApproveOrPublish,
  complaint,
  departments,
  categories,
  approvedAttachments = [],
  defaultFollowUp = false,
  onClose,
  onSaved,
}) => {
  const { t, lang } = useI18n();

  const matchingDept = useMemo(() => {
    return (
      departments.find(
        (d) =>
          d.active &&
          d.categoryId === complaint.categoryId &&
          (d.state === complaint.state || d.state === 'All India')
      ) ??
      departments.find((d) => d.active && d.categoryId === complaint.categoryId) ??
      null
    );
  }, [departments, complaint.categoryId, complaint.state]);

  const [selectedDeptId, setSelectedDeptId] = useState<string>(matchingDept?.id || '');
  const [platform, setPlatform] = useState<SocialPlatform>('x');
  const [isFollowUp, setIsFollowUp] = useState<boolean>(defaultFollowUp);

  const selectedDept = useMemo(
    () => departments.find((d) => d.id === selectedDeptId) ?? null,
    [departments, selectedDeptId]
  );

  const generated = useMemo(
    () =>
      generateRepresentationAndSocialDrafts({
        complaint,
        departmentEntry: selectedDept,
        isFollowUp,
      }),
    [complaint, selectedDept, isFollowUp]
  );

  const [postTe, setPostTe] = useState(generated.postTe);
  const [postEn, setPostEn] = useState(generated.postEn);
  const [officialLetter, setOfficialLetter] = useState(generated.officialLetterDraft);
  const [customDepartmentName, setCustomDepartmentName] = useState(generated.departmentName);

  // Manual Publication recording fields (only for approved human publication)
  const [recordPublishedNow, setRecordPublishedNow] = useState(false);
  const [publicationUrl, setPublicationUrl] = useState('');
  const [publishedChannel, setPublishedChannel] = useState('X (Twitter)');
  const [submissionRef, setSubmissionRef] = useState(complaint.officialGovTrackRef || '');

  const [copiedKey, setCopiedKey] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPostTe(generated.postTe);
    setPostEn(generated.postEn);
    setOfficialLetter(generated.officialLetterDraft);
    setCustomDepartmentName(generated.departmentName);
  }, [generated]);

  const isVerifiedComplaint =
    complaint.moderationStatus === 'approved' ||
    complaint.status === 'verified' ||
    complaint.status === 'approved' ||
    complaint.status === 'assigned' ||
    complaint.status === 'raised_with_authorities' ||
    complaint.status === 'representation_submitted' ||
    complaint.status === 'awaiting_official_response' ||
    complaint.status === 'followup_in_progress' ||
    complaint.status === 'action_reported_by_authority';

  const catObj = categories.find((c) => c.id === complaint.categoryId);
  const categoryLabel = catObj ? getLocalizedName(catObj, lang) : complaint.categoryId;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      setError('Clipboard copy failed. Please select and copy manually.');
    }
  };

  const handleDownloadPoster = () => {
    const dataUrl = generatePublicIssuePosterDataUrl({
      complaintId: complaint.complaintId,
      title: complaint.title,
      description: complaint.description,
      location: `${complaint.villageLocality}, ${complaint.mandal}, ${complaint.district}, ${complaint.state}`,
      departmentName: customDepartmentName || generated.departmentName,
      categoryLabel,
      statusLabel: t.status[complaint.status] ?? complaint.status,
    });
    if (!dataUrl) {
      setError('Could not render PNG poster in this browser.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${complaint.complaintId}-public-accountability-poster.png`;
    a.click();
  };

  const handleSaveAction = async (mode: 'draft' | 'submit_approval' | 'publish_now') => {
    if (!isVerifiedComplaint) {
      setError('Unverified issues cannot be raised publicly. Complete moderator verification first.');
      return;
    }
    if (mode === 'publish_now') {
      if (!canApproveOrPublish) {
        setError('Only authorized moderators or publishers can approve and record publication.');
        return;
      }
      if (publicationUrl.trim() && !isSafeHttpsUrl(publicationUrl.trim())) {
        setError('Publication URL must be a valid https:// link.');
        return;
      }
    }

    setBusy(true);
    setError('');
    try {
      const approvedPhotoUrls = approvedAttachments
        .filter((a) => a.isPublicApproved && a.mimeType.startsWith('image/'))
        .map((a) => a.downloadUrl)
        .filter((url): url is string => isSafeHttpsUrl(url));

      const postId = await SocialMediaDeskService.createDraft({
        actor,
        complaint,
        templateType: generated.templateType,
        platform,
        contentTe: postTe,
        contentEn: postEn,
        officialLetterDraft: officialLetter,
        taggedDepartmentName: customDepartmentName || generated.departmentName,
        taggedAccounts: generated.taggedAccounts,
        approvedPhotoUrls,
        isFollowUp,
        submitForApproval: mode === 'submit_approval' || mode === 'publish_now',
      });

      if (mode === 'publish_now') {
        await SocialMediaDeskService.recordManualPublication({
          post: {
            id: postId,
            complaintId: complaint.complaintId,
            categoryId: complaint.categoryId,
            templateType: generated.templateType,
            platform,
            contentTe: postTe,
            contentEn: postEn,
            officialLetterDraft: officialLetter,
            taggedDepartmentName: customDepartmentName || generated.departmentName,
            taggedAccounts: generated.taggedAccounts,
            approvedPhotoUrls,
            status: 'awaiting_approval',
            isFollowUp,
            approvalRequired: true,
            zone: complaint.zone,
            state: complaint.state,
            district: complaint.district,
            createdByUid: actor.uid,
            createdByName: actor.displayName,
          },
          complaint,
          actor,
          publicationUrl: publicationUrl.trim(),
          publishedChannel: publishedChannel.trim() || platform,
          submissionReference: submissionRef.trim() || undefined,
          approveAndPublishNow: true,
        });
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Raise with Authorities record.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white border border-stone-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#162642] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Megaphone className="w-5 h-5 text-[#F59E0B] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs text-stone-300 font-mono truncate">
                RAISE THIS ISSUE WITH AUTHORITIES · {complaint.complaintId}
              </p>
              <h2 className="text-base font-bold truncate">{complaint.title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Raise Issue modal"
            className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#F8F7F4]">
          {!isVerifiedComplaint && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
              <strong>Verification Required:</strong> This issue has not been verified by a moderator yet.
              CJP Janata Helpdesk never publishes or raises unverified citizen allegations. Verify the issue
              first before preparing public outreach.
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Responsible Department & Verified Official Accounts */}
          <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600">
                  Verified Government Department Directory
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
                >
                  <option value="">Custom / Manual Department Name</option>
                  {departments
                    .filter((d) => d.active)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.departmentNameEn} ({d.state})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">Department Name</label>
                <input
                  type="text"
                  value={customDepartmentName}
                  onChange={(e) => setCustomDepartmentName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">Target Platform</label>
                <select
                  value={platform}
                  onChange={(e) => {
                    const next = e.target.value as SocialPlatform;
                    setPlatform(next);
                    const found = PLATFORMS.find((p) => p.id === next);
                    if (found) setPublishedChannel(found.label);
                  }}
                  className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#162642]">Verified Official Channels & Handles</p>
                {selectedDept && (selectedDept.officialPortalUrl || (selectedDept.officialSocialHandles?.length ?? 0) > 0) ? (
                  <div className="flex flex-wrap items-center gap-3">
                    {isSafeHttpsUrl(selectedDept.officialPortalUrl) && (
                      <a
                        href={selectedDept.officialPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#162642] underline hover:text-[#C2590A]"
                      >
                        <span>Official Portal</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                    {selectedDept.officialSocialHandles?.map((sh) =>
                      isSafeHttpsUrl(sh.url) ? (
                        <a
                          key={`${sh.platform}_${sh.handle}`}
                          href={sh.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[#C2590A] hover:underline"
                        >
                          <span>
                            {sh.platform.toUpperCase()}: {sh.handle}
                          </span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span key={`${sh.platform}_${sh.handle}`} className="font-mono text-stone-700">
                          {sh.platform.toUpperCase()}: {sh.handle}
                        </span>
                      )
                    )}
                  </div>
                ) : (
                  <p className="text-stone-500">
                    No verified social handles configured for this department yet (add verified handles in Department Directory — handles are never fabricated).
                  </p>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-stone-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={isFollowUp}
                  onChange={(e) => setIsFollowUp(e.target.checked)}
                  className="accent-[#C2590A]"
                />
                <span>Generate as Follow-Up Reminder</span>
              </label>
            </div>
          </section>

          {/* Editable Telugu & English Social Media Drafts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white border border-stone-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#162642]">Telugu Public Post Draft (తెలుగు)</h3>
                <button
                  type="button"
                  onClick={() => copyText('te', postTe)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#162642] border border-stone-300 rounded-md hover:bg-stone-50 cursor-pointer"
                >
                  {copiedKey === 'te' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'te' ? 'Copied' : 'Copy Telugu'}</span>
                </button>
              </div>
              <textarea
                rows={9}
                value={postTe}
                onChange={(e) => setPostTe(e.target.value)}
                className="w-full px-3 py-2 text-xs leading-relaxed border border-stone-300 rounded-lg font-sans"
              />
            </section>

            <section className="bg-white border border-stone-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#162642]">English Public Post Draft</h3>
                <button
                  type="button"
                  onClick={() => copyText('en', postEn)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#162642] border border-stone-300 rounded-md hover:bg-stone-50 cursor-pointer"
                >
                  {copiedKey === 'en' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'en' ? 'Copied' : 'Copy English'}</span>
                </button>
              </div>
              <textarea
                rows={9}
                value={postEn}
                onChange={(e) => setPostEn(e.target.value)}
                className="w-full px-3 py-2 text-xs leading-relaxed border border-stone-300 rounded-lg font-sans"
              />
            </section>
          </div>

          {/* Official Formal Representation Letter Draft + Downloadable PNG Poster */}
          <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#162642]">
                <FileText className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
                <h3 className="text-xs font-bold">Formal Official Representation Letter Draft</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText('letter', officialLetter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                >
                  {copiedKey === 'letter' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'letter' ? 'Letter Copied' : 'Copy Official Letter'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download 1080×1080 PNG Poster</span>
                </button>
              </div>
            </div>
            <textarea
              rows={8}
              value={officialLetter}
              onChange={(e) => setOfficialLetter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono leading-relaxed border border-stone-300 rounded-lg"
            />
          </section>

          {/* Optional Direct Manual Publication Recording (Authorized Approvers Only) */}
          {canApproveOrPublish && (
            <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold text-[#162642] cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordPublishedNow}
                  onChange={(e) => setRecordPublishedNow(e.target.checked)}
                  className="accent-[#C2590A]"
                />
                <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Human Approval Complete — Record Manual Publication URL & Move to Raised with Authorities</span>
              </label>

              {recordPublishedNow && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  <input
                    type="url"
                    value={publicationUrl}
                    onChange={(e) => setPublicationUrl(e.target.value)}
                    placeholder="Published Post URL (https://...)"
                    className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={publishedChannel}
                    onChange={(e) => setPublishedChannel(e.target.value)}
                    placeholder="Published Channel (e.g. X / Facebook)"
                    className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={submissionRef}
                    onChange={(e) => setSubmissionRef(e.target.value)}
                    placeholder="Official Submission Ref (Optional)"
                    className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
                  />
                </div>
              )}
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-white border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-stone-500">
            Zero automatic posting · Human approval mandatory · Citizen PII strictly excluded.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !isVerifiedComplaint}
              onClick={() => handleSaveAction('draft')}
              className="px-3.5 py-2 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
            >
              Save Draft to Social Desk
            </button>
            <button
              type="button"
              disabled={busy || !isVerifiedComplaint}
              onClick={() => handleSaveAction('submit_approval')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Submit for Human Approval</span>
            </button>
            {canApproveOrPublish && recordPublishedNow && (
              <button
                type="button"
                disabled={busy || !isVerifiedComplaint}
                onClick={() => handleSaveAction('publish_now')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] disabled:opacity-50 cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Approve & Record Publication</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
