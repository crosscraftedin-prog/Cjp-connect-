import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Megaphone,
  MessageSquareText,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  generatePublicIssuePosterDataUrl,
  isSafeHttpsUrl,
  OfficialResponseService,
  SocialMediaDeskService,
} from '../../services/RaiseWithAuthoritiesService.ts';
import { formatTimestamp } from '../../firebase/helpdeskService.ts';
import { StatusText } from '../../components/StatusText.tsx';
import { getLocalizedName, useI18n } from '../../i18n/index.tsx';
import { RaiseWithAuthoritiesModal } from './RaiseWithAuthoritiesModal.tsx';
import type {
  CjpUser,
  ComplaintRecord,
  DepartmentDirectoryEntry,
  HelpdeskCategory,
  OfficialResponseRecord,
  OfficialResponseStage,
  SocialMediaPostRecord,
} from '../../shared/types.ts';

interface Props {
  actor: CjpUser;
  canApproveOrPublish: boolean;
  canVerifyResolution: boolean;
  complaints: ComplaintRecord[];
  socialPosts: SocialMediaPostRecord[];
  officialResponses: OfficialResponseRecord[];
  departments: DepartmentDirectoryEntry[];
  categories: HelpdeskCategory[];
  onRefresh: () => void;
}

type DeskSection =
  | 'ready'
  | 'drafts'
  | 'awaiting_approval'
  | 'published'
  | 'authorities'
  | 'responses'
  | 'followups'
  | 'history';

export const AdminSocialMediaDeskView: React.FC<Props> = ({
  actor,
  canApproveOrPublish,
  canVerifyResolution,
  complaints,
  socialPosts,
  officialResponses,
  departments,
  categories,
  onRefresh,
}) => {
  const { t, lang } = useI18n();
  const [section, setSection] = useState<DeskSection>('ready');
  const [raiseModalComplaint, setRaiseModalComplaint] = useState<ComplaintRecord | null>(null);
  const [raiseModalFollowUp, setRaiseModalFollowUp] = useState(false);

  // Manual Publication recording state for approved posts
  const [publishingPostId, setPublishingPostId] = useState<string | null>(null);
  const [pubUrl, setPubUrl] = useState('');
  const [pubChannel, setPubChannel] = useState('');
  const [pubRef, setPubRef] = useState('');

  // Inline Official Government Response form
  const [respComplaintId, setRespComplaintId] = useState('');
  const [respDept, setRespDept] = useState('');
  const [respAuthority, setRespAuthority] = useState('');
  const [respStage, setRespStage] = useState<OfficialResponseStage>('acknowledged');
  const [respDate, setRespDate] = useState(new Date().toISOString().slice(0, 10));
  const [respSummaryTe, setRespSummaryTe] = useState('');
  const [respSummaryEn, setRespSummaryEn] = useState('');
  const [respRef, setRespRef] = useState('');
  const [respUrl, setRespUrl] = useState('');
  const [respPublic, setRespPublic] = useState(true);
  const [respIndependentlyVerified, setRespIndependentlyVerified] = useState(false);

  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const complaintMap = useMemo(() => {
    const map = new Map<string, ComplaintRecord>();
    for (const c of complaints) map.set(c.complaintId, c);
    return map;
  }, [complaints]);

  const publishedComplaintIds = useMemo(
    () => new Set(socialPosts.filter((p) => p.status === 'published').map((p) => p.complaintId)),
    [socialPosts]
  );

  // 1. Verified Issues Ready to Publish
  const verifiedReadyIssues = useMemo(
    () =>
      complaints.filter(
        (c) =>
          (c.moderationStatus === 'approved' || c.status === 'verified' || c.status === 'approved') &&
          !publishedComplaintIds.has(c.complaintId) &&
          !['rejected', 'duplicate', 'closed', 'resolved', 'resolved_with_evidence'].includes(c.status)
      ),
    [complaints, publishedComplaintIds]
  );

  // 2. Draft Social Media Posts
  const draftPosts = useMemo(
    () => socialPosts.filter((p) => p.status === 'draft' || p.status === 'followup_draft'),
    [socialPosts]
  );

  // 3. Posts Awaiting Approval (plus approved posts awaiting manual publication recording)
  const awaitingApprovalPosts = useMemo(
    () => socialPosts.filter((p) => p.status === 'awaiting_approval' || p.status === 'approved'),
    [socialPosts]
  );

  // 4. Published Issues
  const publishedPosts = useMemo(
    () => socialPosts.filter((p) => p.status === 'published'),
    [socialPosts]
  );

  // 5. Official Authorities Tagged (aggregated from published posts)
  const authoritiesTagged = useMemo(() => {
    const map = new Map<
      string,
      { departmentName: string; handles: Set<string>; publishedCount: number; complaintIds: Set<string> }
    >();
    for (const p of publishedPosts) {
      const key = p.taggedDepartmentName || 'Unspecified Department';
      const existing = map.get(key) ?? {
        departmentName: key,
        handles: new Set<string>(),
        publishedCount: 0,
        complaintIds: new Set<string>(),
      };
      existing.publishedCount += 1;
      existing.complaintIds.add(p.complaintId);
      for (const h of p.taggedAccounts) existing.handles.add(h);
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.publishedCount - a.publishedCount);
  }, [publishedPosts]);

  // 7. Follow-up candidates (raised issues still open & awaiting response/resolution)
  const followUpCandidates = useMemo(
    () =>
      complaints.filter(
        (c) =>
          (publishedComplaintIds.has(c.complaintId) ||
            c.status === 'raised_with_authorities' ||
            c.status === 'representation_submitted' ||
            c.status === 'awaiting_official_response' ||
            c.status === 'followup_in_progress') &&
          !['resolved_with_evidence', 'resolved', 'closed', 'rejected', 'duplicate'].includes(c.status)
      ),
    [complaints, publishedComplaintIds]
  );

  const getCategoryLabel = (catId: string) => {
    const found = categories.find((c) => c.id === catId);
    return found ? getLocalizedName(found, lang) : catId;
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      setErr('Clipboard copy failed.');
    }
  };

  const handleDownloadPosterForPost = (post: SocialMediaPostRecord) => {
    const comp = complaintMap.get(post.complaintId);
    const dataUrl = generatePublicIssuePosterDataUrl({
      complaintId: post.complaintId,
      title: comp?.title || post.complaintId,
      description: comp?.description || post.contentEn,
      location: comp
        ? `${comp.villageLocality}, ${comp.mandal}, ${comp.district}, ${comp.state}`
        : `${post.district}, ${post.state}`,
      departmentName: post.taggedDepartmentName,
      categoryLabel: getCategoryLabel(post.categoryId),
      statusLabel: comp ? t.status[comp.status] ?? comp.status : post.status,
    });
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${post.complaintId}-poster.png`;
    a.click();
  };

  const handleRecordPublication = async (post: SocialMediaPostRecord) => {
    const comp = complaintMap.get(post.complaintId);
    if (!comp) {
      setErr('Linked complaint not found in current scope.');
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await SocialMediaDeskService.recordManualPublication({
        post,
        complaint: comp,
        actor,
        publicationUrl: pubUrl,
        publishedChannel: pubChannel || post.platform,
        submissionReference: pubRef || undefined,
      });
      setPublishingPostId(null);
      setPubUrl('');
      setPubChannel('');
      setPubRef('');
      setMsg(`Recorded manual publication for ${post.complaintId}.`);
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to record publication.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordOfficialResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    const comp = complaintMap.get(respComplaintId);
    if (!comp) {
      setErr('Select a valid verified complaint.');
      return;
    }
    if (respStage === 'resolved_verified' && !respIndependentlyVerified) {
      setErr('Check independent verification confirmation to mark as Resolved with Evidence.');
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await OfficialResponseService.recordOfficialResponse({
        actor,
        complaint: comp,
        departmentName: respDept,
        authorityName: respAuthority,
        responseStage: respStage,
        responseDate: respDate,
        responseSummaryTe: respSummaryTe || respSummaryEn,
        responseSummaryEn: respSummaryEn,
        officialReferenceNumber: respRef || undefined,
        sourceUrl: respUrl || undefined,
        isPublic: respPublic,
        independentlyVerified: respStage === 'resolved_verified' && respIndependentlyVerified,
      });
      setRespDept('');
      setRespAuthority('');
      setRespSummaryTe('');
      setRespSummaryEn('');
      setRespRef('');
      setRespUrl('');
      setRespIndependentlyVerified(false);
      setMsg(`Recorded official government response for ${comp.complaintId}.`);
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to record official response.');
    } finally {
      setBusy(false);
    }
  };

  const sectionTabs: { id: DeskSection; label: string; count?: number }[] = [
    { id: 'ready', label: '1. Verified Ready', count: verifiedReadyIssues.length },
    { id: 'drafts', label: '2. Draft Posts', count: draftPosts.length },
    { id: 'awaiting_approval', label: '3. Awaiting Approval', count: awaitingApprovalPosts.length },
    { id: 'published', label: '4. Published Issues', count: publishedPosts.length },
    { id: 'authorities', label: '5. Authorities Tagged', count: authoritiesTagged.length },
    { id: 'responses', label: '6. Govt Responses', count: officialResponses.length },
    { id: 'followups', label: '7. Follow-Up Posts', count: followUpCandidates.length },
    { id: 'history', label: '8. Publication History', count: socialPosts.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-white border border-stone-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Megaphone className="w-5 h-5 text-[#C2590A]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#162642]">
                CJP Social Media & Public Accountability Desk
              </h2>
              <p className="text-xs text-stone-500">
                Strict Human-Approved Publishing · Zero Automatic Posting · Zero Citizen PII Access · Zero Fabricated Handles
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-stone-500">Role: {actor.role}</span>
        </div>

        {/* 8 Section Navigation */}
        <div className="mt-5 pt-4 border-t border-stone-200 flex flex-wrap gap-2">
          {sectionTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                section === tab.id
                  ? 'bg-[#162642] text-white border-[#162642]'
                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="ml-1.5 font-mono tabular-nums opacity-80">({tab.count})</span>
              )}
            </button>
          ))}
        </div>
      </section>

      {err && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">{err}</div>
      )}
      {msg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {/* 1. VERIFIED ISSUES READY TO PUBLISH */}
      {section === 'ready' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              1. Verified Issues Ready to Publish ({verifiedReadyIssues.length})
            </h3>
            <p className="text-xs text-stone-500">
              Only moderator-verified issues appear here. Generate Telugu/English drafts, representation letters, and PNG posters.
            </p>
          </div>
          {verifiedReadyIssues.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">No verified issues awaiting initial outreach.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {verifiedReadyIssues.map((c) => (
                <div
                  key={c.complaintId}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      <span className="font-mono font-semibold text-[#162642]">{c.complaintId}</span>
                      <StatusText status={c.status} />
                      <span>
                        {c.state} · {c.district} · {c.mandal}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#162642]">{c.title}</p>
                    <p className="text-xs text-stone-500">
                      {getCategoryLabel(c.categoryId)}
                      {c.officialGovDepartment ? ` · Dept: ${c.officialGovDepartment}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRaiseModalFollowUp(false);
                      setRaiseModalComplaint(c);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] shrink-0 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>RAISE THIS ISSUE</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. DRAFT SOCIAL MEDIA POSTS */}
      {section === 'drafts' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              2. Draft Social Media Posts ({draftPosts.length})
            </h3>
          </div>
          {draftPosts.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">No drafts saved yet.</p>
          ) : (
            <div className="divide-y divide-stone-200">
              {draftPosts.map((p) => (
                <div key={p.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#162642]">
                      {p.complaintId} · {p.platform.toUpperCase()} · {p.taggedDepartmentName}
                    </span>
                    <span className="text-stone-500">
                      By {p.createdByName} · {p.isFollowUp ? 'Follow-Up Draft' : 'Initial Draft'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <pre className="whitespace-pre-wrap bg-[#F8F7F4] border border-stone-200 rounded-lg p-3 font-sans text-stone-700">
                      {p.contentTe}
                    </pre>
                    <pre className="whitespace-pre-wrap bg-[#F8F7F4] border border-stone-200 rounded-lg p-3 font-sans text-stone-700">
                      {p.contentEn}
                    </pre>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(`${p.id}_te`, p.contentTe)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      {copiedId === `${p.id}_te` ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy Telugu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(`${p.id}_en`, p.contentEn)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      {copiedId === `${p.id}_en` ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy English</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPosterForPost(p)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Poster</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await SocialMediaDeskService.submitForApproval(p, actor);
                          setMsg(`Submitted ${p.complaintId} draft for human approval.`);
                          onRefresh();
                        } catch (e) {
                          setErr(e instanceof Error ? e.message : 'Submit failed.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit for Approval</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. POSTS AWAITING HUMAN APPROVAL / READY TO RECORD PUBLICATION */}
      {section === 'awaiting_approval' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              3. Posts Awaiting Human Approval & Approved Ready to Publish ({awaitingApprovalPosts.length})
            </h3>
            <p className="text-xs text-stone-500">
              Human moderator/publisher approval is enforced by Firestore Security Rules before publication can be recorded.
            </p>
          </div>
          {awaitingApprovalPosts.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">No posts awaiting approval.</p>
          ) : (
            <div className="divide-y divide-stone-200">
              {awaitingApprovalPosts.map((p) => (
                <div key={p.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#162642]">
                      {p.complaintId} · {p.platform.toUpperCase()} · {p.taggedDepartmentName}
                    </span>
                    <span
                      className={`font-semibold ${
                        p.status === 'approved' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {p.status === 'approved'
                        ? `Approved by ${p.approvedByName || 'Moderator'} — Ready for Manual Posting`
                        : 'Awaiting Moderator Approval'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-700 whitespace-pre-wrap bg-[#F8F7F4] p-3 rounded-lg border border-stone-200">
                    {lang === 'te' ? p.contentTe : p.contentEn}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {p.status === 'awaiting_approval' && canApproveOrPublish && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await SocialMediaDeskService.approvePost(p, actor);
                            setMsg(`Approved post for ${p.complaintId}.`);
                            onRefresh();
                          } catch (e) {
                            setErr(e instanceof Error ? e.message : 'Approval failed.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Approve for Manual Publication</span>
                      </button>
                    )}

                    {p.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPublishingPostId(p.id);
                          setPubChannel(p.platform.toUpperCase());
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Record Manual Publication URL</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadPosterForPost(p)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Poster</span>
                    </button>

                    {canApproveOrPublish && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await SocialMediaDeskService.archivePost(p.id);
                            onRefresh();
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-stone-600 border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                      >
                        Archive
                      </button>
                    )}
                  </div>

                  {publishingPostId === p.id && (
                    <div className="p-4 rounded-lg bg-[#F8F7F4] border border-stone-200 space-y-2.5">
                      <p className="text-xs font-bold text-[#162642]">Record Verified Manual Publication</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="url"
                          value={pubUrl}
                          onChange={(e) => setPubUrl(e.target.value)}
                          placeholder="Published Post URL (https://...)"
                          className="px-3 py-1.5 text-xs font-mono border border-stone-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          value={pubChannel}
                          onChange={(e) => setPubChannel(e.target.value)}
                          placeholder="Channel (X / Facebook / Portal)"
                          className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          value={pubRef}
                          onChange={(e) => setPubRef(e.target.value)}
                          placeholder="Submission Ref (Optional)"
                          className="px-3 py-1.5 text-xs font-mono border border-stone-300 rounded-lg bg-white"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRecordPublication(p)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#162642] rounded-lg cursor-pointer"
                        >
                          Confirm & Mark Published
                        </button>
                        <button
                          type="button"
                          onClick={() => setPublishingPostId(null)}
                          className="px-3 py-1.5 text-xs font-semibold text-stone-600 border border-stone-300 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. PUBLISHED ISSUES */}
      {section === 'published' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              4. Published Public Issues ({publishedPosts.length})
            </h3>
          </div>
          {publishedPosts.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">No published social posts recorded yet.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {publishedPosts.map((p) => (
                <div key={p.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#162642]">{p.complaintId}</span>
                      <span className="font-semibold text-[#C2590A]">{p.publishedChannel || p.platform}</span>
                      <span className="text-stone-500 tabular-nums">
                        {formatTimestamp(p.publishedAt ?? p.updatedAt, lang)}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#162642]">{p.taggedDepartmentName}</p>
                    {p.taggedAccounts.length > 0 && (
                      <p className="text-xs font-mono text-stone-500">Tagged: {p.taggedAccounts.join(' ')}</p>
                    )}
                    {p.submissionReference && (
                      <p className="text-xs font-mono text-emerald-800">Ref: {p.submissionReference}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSafeHttpsUrl(p.publicationUrl) && (
                      <a
                        href={p.publicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#C2590A] border border-stone-300 rounded-lg hover:bg-stone-50"
                      >
                        <span>Open Live Post</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadPosterForPost(p)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Poster</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. OFFICIAL AUTHORITIES TAGGED */}
      {section === 'authorities' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              5. Official Authorities Tagged ({authoritiesTagged.length})
            </h3>
          </div>
          {authoritiesTagged.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">No official authorities tagged in published posts yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F7F4] border-b border-stone-200 text-stone-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Government Department / Authority</th>
                    <th className="px-4 py-3 font-semibold">Verified Official Handles Tagged</th>
                    <th className="px-4 py-3 text-right font-semibold">Issues Raised</th>
                    <th className="px-4 py-3 text-right font-semibold">Published Posts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {authoritiesTagged.map((row) => (
                    <tr key={row.departmentName}>
                      <td className="px-5 py-3 font-semibold text-[#162642]">{row.departmentName}</td>
                      <td className="px-4 py-3 font-mono text-stone-600">
                        {row.handles.size > 0 ? Array.from(row.handles).join(' ') : 'Direct Representation / Portal'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{row.complaintIds.size}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#C2590A]">
                        {row.publishedCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 6. GOVERNMENT RESPONSES (RECORD + VIEW WITH DISTINCTION C/D/E) */}
      {section === 'responses' && (
        <div className="space-y-6">
          <form onSubmit={handleRecordOfficialResponse} className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#162642]">
              <MessageSquareText className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">Record Official Government Response</h3>
                <p className="text-xs text-stone-500">
                  Strictly distinguishes Authority Acknowledged (C), Authority Reported Action (D), and Independently Verified Resolution (E).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                required
                value={respComplaintId}
                onChange={(e) => {
                  setRespComplaintId(e.target.value);
                  const c = complaintMap.get(e.target.value);
                  if (c?.officialGovDepartment) setRespDept(c.officialGovDepartment);
                }}
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              >
                <option value="">Select Issue ID *</option>
                {complaints.map((c) => (
                  <option key={c.complaintId} value={c.complaintId}>
                    {c.complaintId} — {c.title.slice(0, 42)}
                  </option>
                ))}
              </select>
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
                <option value="action_reported">D. Authority Reported Action (Unverified)</option>
                {canVerifyResolution && (
                  <option value="resolved_verified">E. Independently Verified Resolved with Evidence</option>
                )}
                <option value="clarification">Official Clarification / Information</option>
              </select>
              <input
                type="date"
                required
                value={respDate}
                onChange={(e) => setRespDate(e.target.value)}
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                value={respRef}
                onChange={(e) => setRespRef(e.target.value)}
                placeholder="Official Reference / Docket No."
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                required
                value={respSummaryEn}
                onChange={(e) => setRespSummaryEn(e.target.value)}
                placeholder="Official response summary (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <textarea
                rows={2}
                value={respSummaryTe}
                onChange={(e) => setRespSummaryTe(e.target.value)}
                placeholder="అధికారిక స్పందన సారాంశం (తెలుగు - ఐచ్ఛికం)"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
            </div>

            <input
              type="url"
              value={respUrl}
              onChange={(e) => setRespUrl(e.target.value)}
              placeholder="Official Response Source URL (https://... optional)"
              className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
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
                  <span>Publish on Public Government Responses tab</span>
                </label>
                {respStage === 'resolved_verified' && canVerifyResolution && (
                  <label className="inline-flex items-center gap-2 text-emerald-800 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={respIndependentlyVerified}
                      onChange={(e) => setRespIndependentlyVerified(e.target.checked)}
                      className="accent-emerald-700"
                    />
                    <span>Confirm independent field/photo verification of resolution</span>
                  </label>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
              >
                Save Official Response
              </button>
            </div>
          </form>

          <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-200">
              <h3 className="text-sm font-bold text-[#162642]">
                6. Recorded Official Government Responses ({officialResponses.length})
              </h3>
            </div>
            {officialResponses.length === 0 ? (
              <p className="p-6 text-xs text-stone-500">No official government responses recorded yet.</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {officialResponses.map((r) => (
                  <div key={r.id} className="p-5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#162642]">
                        {r.complaintId} · {r.departmentName} — {r.authorityName}
                      </span>
                      <span className="font-semibold text-sky-800">
                        {r.responseStage} {r.independentlyVerified ? '· Independently Verified' : ''} · {r.responseDate}
                      </span>
                    </div>
                    <p className="text-stone-700">{r.responseSummaryEn}</p>
                    {isSafeHttpsUrl(r.sourceUrl) && (
                      <a
                        href={r.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#C2590A] hover:underline"
                      >
                        <span>Source Link</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 7. FOLLOW-UP POSTS */}
      {section === 'followups' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              7. Open Raised Issues Eligible for Follow-Up Posts ({followUpCandidates.length})
            </h3>
            <p className="text-xs text-stone-500">
              Generate structured polite follow-up reminders for verified issues awaiting official action.
            </p>
          </div>
          {followUpCandidates.length === 0 ? (
            <p className="p-6 text-xs text-stone-500">No open raised issues pending follow-up outreach.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {followUpCandidates.map((c) => (
                <div
                  key={c.complaintId}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#162642]">{c.complaintId}</span>
                      <StatusText status={c.status} />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#162642]">{c.title}</p>
                    <p className="text-xs text-stone-500">
                      {c.district} · {c.officialGovDepartment || 'Department pending'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRaiseModalFollowUp(true);
                      setRaiseModalComplaint(c);
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] shrink-0 cursor-pointer"
                  >
                    Create Follow-Up Post
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 8. PUBLICATION HISTORY */}
      {section === 'history' && (
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">
              8. Complete Social Media Publication History ({socialPosts.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F4] border-b border-stone-200 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Issue ID</th>
                  <th className="px-4 py-3 font-semibold">Platform</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Author / Approver</th>
                  <th className="px-4 py-3 text-right font-semibold">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {socialPosts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                      No social media desk entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  socialPosts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#162642]">{p.complaintId}</td>
                      <td className="px-4 py-2.5 uppercase font-mono text-stone-600">{p.platform}</td>
                      <td className="px-4 py-2.5 text-stone-700">{p.taggedDepartmentName}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#162642]">{p.status}</td>
                      <td className="px-4 py-2.5 text-stone-600">
                        {p.createdByName}
                        {p.approvedByName ? ` · Approved: ${p.approvedByName}` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-stone-500">
                        {formatTimestamp(p.publishedAt ?? p.updatedAt, lang)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {raiseModalComplaint && (
        <RaiseWithAuthoritiesModal
          actor={actor}
          canApproveOrPublish={canApproveOrPublish}
          complaint={raiseModalComplaint}
          departments={departments}
          categories={categories}
          defaultFollowUp={raiseModalFollowUp}
          onClose={() => setRaiseModalComplaint(null)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
