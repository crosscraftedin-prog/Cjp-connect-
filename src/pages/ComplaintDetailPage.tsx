import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Circle, ExternalLink, FileText, ShieldAlert } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { SocialShareBar } from '../components/SocialShareBar.tsx';
import { StatusText, UrgencyText } from '../components/StatusText.tsx';
import { getLocalizedName, useI18n } from '../i18n/index.tsx';
import {
  fetchHelpdeskCategories,
  fetchPublicComplaintDetail,
  formatTimestamp,
} from '../firebase/helpdeskService.ts';
import { DepartmentFollowupService } from '../services/HelpdeskEcosystemService.ts';
import {
  isSafeHttpsUrl,
  OfficialResponseService,
  SocialMediaDeskService,
} from '../services/RaiseWithAuthoritiesService.ts';
import {
  getLocalizedComplaintDescription,
  getLocalizedComplaintResolution,
  getLocalizedComplaintTitle,
  getLocalizedUpdateMessage,
} from '../shared/demoPublicIssues.ts';
import { computeAccountabilityStages } from '../shared/workflow.ts';
import type {
  AttachmentRecord,
  ComplaintUpdateRecord,
  DepartmentFollowupRecord,
  HelpdeskCategory,
  OfficialResponseRecord,
  PublicComplaintDTO,
  SocialMediaPostRecord,
} from '../shared/types.ts';

function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/') || url.startsWith('/assets/')) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const ComplaintDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const [loading, setLoading] = useState(true);
  const [publication, setPublication] = useState<PublicComplaintDTO | null>(null);
  const [updates, setUpdates] = useState<ComplaintUpdateRecord[]>([]);
  const [deptFollowups, setDeptFollowups] = useState<DepartmentFollowupRecord[]>([]);
  const [officialResponses, setOfficialResponses] = useState<OfficialResponseRecord[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialMediaPostRecord[]>([]);
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      fetchPublicComplaintDetail(id),
      DepartmentFollowupService.listByComplaint(id, true),
      OfficialResponseService.listByComplaint(id, true),
      SocialMediaDeskService.listPublicPublishedPosts(id),
      fetchHelpdeskCategories(),
    ])
      .then(([detail, fups, resps, posts, cats]) => {
        setPublication(detail.publication);
        setUpdates(detail.publicUpdates);
        setDeptFollowups(fups);
        setOfficialResponses(resps);
        setSocialPosts(posts);
        setAttachments(detail.approvedAttachments);
        setCategories(cats);
      })
      .catch((err) => console.error('Detail load error:', err))
      .finally(() => setLoading(false));
  }, [id]);

  const catObj = categories.find((c) => c.id === publication?.categoryId);

  const stages = useMemo(() => {
    if (!publication) return null;
    return computeAccountabilityStages(publication, deptFollowups, officialResponses, socialPosts);
  }, [publication, deptFollowups, officialResponses, socialPosts]);

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <Link
          to="/janata-helpdesk/public-issues"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-[#162642]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.detail.backToDirectory}</span>
        </Link>

        {loading ? (
          <div className="mt-6 h-72 bg-white border border-stone-200 rounded-xl animate-pulse" />
        ) : !publication ? (
          <div className="mt-6 bg-white border border-stone-200 rounded-xl p-10 text-center">
            <h1 className="text-xl font-bold text-[#162642]">{t.detail.notFoundTitle}</h1>
            <p className="mt-2 text-sm text-stone-600 max-w-md mx-auto">{t.detail.notFoundDesc}</p>
            <Link
              to="/janata-helpdesk/track"
              className="mt-5 inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#162642] rounded-lg"
            >
              {t.nav.track}
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Institutional Accession Detail Card */}
            <article className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
                <span className="font-mono font-semibold text-[#162642] tabular-nums">
                  {publication.complaintId}
                </span>
                <StatusText status={publication.status} className="text-sm" />
              </div>

              <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-[#162642] leading-snug">
                {getLocalizedComplaintTitle(publication, lang)}
              </h1>

              {publication.correctionOrTakedownNote && (
                <div className="mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
                  <strong>Correction / Clarification Notice:</strong> {publication.correctionOrTakedownNote}
                </div>
              )}

              <dl className="mt-6 divide-y divide-stone-100 border-y border-stone-200 text-sm">
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.report.categoryLabel.replace(' *', '')}</dt>
                  <dd className="sm:col-span-2 font-medium text-[#162642]">
                    {catObj ? getLocalizedName(catObj, lang) : publication.categoryId}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.report.districtLabel.replace(' *', '')}</dt>
                  <dd className="sm:col-span-2 font-medium text-[#162642]">
                    {publication.state} · {publication.district} · {publication.mandal} ·{' '}
                    {publication.villageLocality}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.report.urgencyLabel.replace(' *', '')}</dt>
                  <dd className="sm:col-span-2">
                    <UrgencyText urgency={publication.urgency} />
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.directory.submittedOn}</dt>
                  <dd className="sm:col-span-2 tabular-nums">
                    {formatTimestamp(publication.submittedAt, lang)}
                  </dd>
                </div>
                {publication.verifiedAt ? (
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="text-stone-500">{t.accountability.verified}</dt>
                    <dd className="sm:col-span-2 tabular-nums font-medium text-emerald-800">
                      {formatTimestamp(publication.verifiedAt, lang)}
                    </dd>
                  </div>
                ) : null}
                {publication.officialGovDepartment && (
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="text-stone-500">{t.track.govDeptLabel}</dt>
                    <dd className="sm:col-span-2 font-semibold text-[#162642]">
                      {publication.officialGovDepartment}
                      {publication.officialGovTrackRef ? (
                        <span className="ml-2 font-mono text-xs text-emerald-800">
                          (Ref: {publication.officialGovTrackRef})
                        </span>
                      ) : null}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-6">
                <h2 className="text-sm font-bold text-[#162642]">{t.detail.originalStatement}</h2>
                <p className="mt-2 text-base text-stone-700 leading-relaxed whitespace-pre-wrap max-w-prose">
                  {getLocalizedComplaintDescription(publication, lang)}
                </p>
              </div>

              {getLocalizedComplaintResolution(publication, lang) && (
                <div className="mt-6 pt-6 border-t border-stone-200">
                  <h2 className="text-sm font-bold text-emerald-800">{t.track.resolutionLabel}</h2>
                  <p className="mt-2 text-sm text-stone-700 leading-relaxed whitespace-pre-wrap">
                    {getLocalizedComplaintResolution(publication, lang)}
                  </p>
                </div>
              )}
            </article>

            {/* Full All-Platform Social Media Share Panel */}
            <SocialShareBar
              variant="full"
              item={{
                id: publication.complaintId,
                title: getLocalizedComplaintTitle(publication, lang),
                description: getLocalizedComplaintDescription(publication, lang),
                location: `${publication.villageLocality}, ${publication.mandal}, ${publication.district}, ${publication.state}`,
                departmentName: publication.officialGovDepartment,
                categoryLabel: catObj ? getLocalizedName(catObj, lang) : publication.categoryId,
                statusLabel: t.status[publication.status] ?? publication.status,
                path: `/janata-helpdesk/complaints/${publication.complaintId}`,
              }}
            />

            {/* 5-Stage Accountability Distinction Ladder (A–E): Non-Interchangeable Stages */}
            {stages && (
              <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
                <h2 className="text-lg font-bold text-[#162642]">{t.accountability.stagesTitle}</h2>
                <p className="mt-1 text-xs text-stone-500">{t.about.distinctionBody}</p>
                <ol className="mt-5 divide-y divide-stone-100 border-t border-stone-200">
                  {(
                    [
                      { key: 'A', done: stages.stageA_raisedByCjp, label: t.accountability.stageA },
                      { key: 'B', done: stages.stageB_representationSubmitted, label: t.accountability.stageB },
                      { key: 'C', done: stages.stageC_authorityAcknowledged, label: t.accountability.stageC },
                      { key: 'D', done: stages.stageD_authorityReportedAction, label: t.accountability.stageD },
                      { key: 'E', done: stages.stageE_independentlyVerifiedResolved, label: t.accountability.stageE },
                    ] as const
                  ).map((step) => (
                    <li key={step.key} className="py-3 flex items-center justify-between gap-4 text-sm">
                      <span className="flex items-center gap-2.5">
                        {step.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4 text-stone-300 shrink-0" aria-hidden="true" />
                        )}
                        <span className={step.done ? 'font-semibold text-[#162642]' : 'text-stone-500'}>
                          {step.label}
                        </span>
                      </span>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          step.done ? 'text-emerald-700' : 'text-stone-400'
                        }`}
                      >
                        {step.done ? t.accountability.stageRecorded : t.accountability.stagePending}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Published CJP Social / Public Awareness Links */}
            {(socialPosts.length > 0 || isSafeHttpsUrl(publication.socialPublicationUrl)) && (
              <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
                <h2 className="text-lg font-bold text-[#162642]">{t.detail.socialPublicationTitle}</h2>
                <div className="mt-4 divide-y divide-stone-100">
                  {socialPosts.map((post) => (
                    <div key={post.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-semibold text-[#162642]">
                          {post.publishedChannel || post.platform} · {post.taggedDepartmentName}
                        </p>
                        {post.taggedAccounts.length > 0 && (
                          <p className="text-xs font-mono text-stone-500">
                            Tagged: {post.taggedAccounts.join(' ')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        {post.submissionReference && (
                          <span className="font-mono text-stone-600">Ref: {post.submissionReference}</span>
                        )}
                        {isSafeHttpsUrl(post.publicationUrl) && (
                          <a
                            href={post.publicationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#C2590A] hover:underline"
                          >
                            <span>View Post</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  {socialPosts.length === 0 && isSafeHttpsUrl(publication.socialPublicationUrl) && (
                    <div className="py-2 text-sm">
                      <a
                        href={publication.socialPublicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#C2590A] hover:underline"
                      >
                        <span>{publication.socialPublicationUrl}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Official Government Responses (Explicitly Separated from CJP Claims) */}
            <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#162642]">{t.detail.officialResponsesTitle}</h2>
              {officialResponses.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">{t.detail.noOfficialResponses}</p>
              ) : (
                <ol className="mt-5 space-y-4">
                  {officialResponses.map((resp) => (
                    <li key={resp.id} className="border-t border-stone-100 pt-4 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-[#162642]">
                          {resp.departmentName} — {resp.authorityName}
                        </span>
                        <span className="font-semibold text-sky-800 tabular-nums">
                          {resp.responseDate} ·{' '}
                          {resp.responseStage === 'resolved_verified' && resp.independentlyVerified
                            ? t.accountability.verifiedResolved
                            : resp.responseStage === 'action_reported'
                            ? t.accountability.actionReported
                            : t.accountability.acknowledgements}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">
                        {lang === 'te' ? resp.responseSummaryTe : resp.responseSummaryEn}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-stone-500">
                        {resp.officialReferenceNumber && (
                          <span className="font-mono text-emerald-800">
                            {t.track.govRefLabel}: {resp.officialReferenceNumber}
                          </span>
                        )}
                        {isSafeHttpsUrl(resp.sourceUrl) && (
                          <a
                            href={resp.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#C2590A] hover:underline"
                          >
                            <span>Official Source</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Official Representations & Department Follow-Ups */}
            <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#162642]">{t.detail.deptFollowupsTitle}</h2>
              {deptFollowups.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">{t.detail.noDeptFollowups}</p>
              ) : (
                <ol className="mt-5 space-y-4">
                  {deptFollowups.map((fu) => (
                    <li key={fu.id} className="border-t border-stone-100 pt-4 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-[#162642]">
                          {fu.departmentName} — {fu.officeName}
                          {fu.officerDesignation ? ` (${fu.officerDesignation})` : ''}
                        </span>
                        <span className="tabular-nums">
                          {fu.contactDate} · {t.contactMethod[fu.contactMethod] ?? fu.contactMethod}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">
                        {fu.representationDetails}
                      </p>
                      {fu.officialReferenceNumber && (
                        <p className="mt-1 text-xs font-mono text-emerald-800">
                          {t.track.govRefLabel}: {fu.officialReferenceNumber}
                        </p>
                      )}
                      {fu.responseReceived && (
                        <p className="mt-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                          {fu.responseReceived}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Public Updates Timeline */}
            <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#162642]">{t.detail.publicUpdatesTitle}</h2>
              {updates.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">{t.track.noUpdatesYet}</p>
              ) : (
                <ol className="mt-5 space-y-4">
                  {updates.map((u) => (
                    <li key={u.id} className="border-t border-stone-100 pt-4 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-[#162642]">
                          {u.type === 'official_gov_filing' || u.type === 'official_response'
                            ? t.track.officialGovBadge
                            : t.track.cjpFollowUpBadge}
                          {u.toStatus ? ` · ${t.status[u.toStatus] ?? u.toStatus}` : ''}
                        </span>
                        <span className="tabular-nums">{formatTimestamp(u.createdAt, lang)}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">
                        {getLocalizedUpdateMessage(u, lang)}
                      </p>
                      {u.officialRefNumber && (
                        <p className="mt-1 text-xs font-mono text-emerald-800">
                          {t.track.govRefLabel}: {u.officialRefNumber}
                          {u.officialDepartment ? ` (${u.officialDepartment})` : ''}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Moderated Public & Resolution Evidence */}
            <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#162642]">{t.detail.evidenceTitle}</h2>
              {attachments.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">{t.detail.noEvidence}</p>
              ) : (
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {attachments.map((att) => (
                    <div key={att.id} className="border border-stone-200 rounded-lg p-3.5">
                      {att.mimeType.startsWith('image/') && isSafeHttpUrl(att.downloadUrl) ? (
                        <img
                          src={att.downloadUrl}
                          alt={att.fileName}
                          referrerPolicy="no-referrer"
                          className="w-full h-48 object-cover rounded-md bg-stone-100"
                        />
                      ) : (
                        <div className="h-24 flex items-center justify-center bg-[#F8F7F4] rounded-md text-stone-500">
                          <FileText className="w-6 h-6" aria-hidden="true" />
                        </div>
                      )}
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#162642] truncate">{att.fileName}</span>
                        {isSafeHttpUrl(att.downloadUrl) && (
                          <a
                            href={att.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#C2590A] font-semibold shrink-0"
                          >
                            <span>View</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Correction & Takedown Procedure Notice */}
            <section className="bg-white border border-stone-200 rounded-xl p-6">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[#162642] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-bold text-[#162642]">{t.detail.correctionPolicyTitle}</h2>
                  <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                    {t.detail.correctionPolicyBody}
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
