import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Link2, Megaphone } from 'lucide-react';
import {
  CampaignService,
  computeVerifiedWeeklyMetrics,
  WeeklyReportService,
} from '../../services/HelpdeskEcosystemService.ts';
import { ALL_CAMPAIGN_STATUSES } from '../../shared/workflow.ts';
import { GEOGRAPHY_STATES } from '../../shared/geography.ts';
import { getLocalizedName, useI18n } from '../../i18n/index.tsx';
import type {
  CampaignRecord,
  CampaignStatus,
  CjpUser,
  ComplaintRecord,
  DepartmentFollowupRecord,
  HelpdeskCategory,
  WeeklyReportRecord,
} from '../../shared/types.ts';

interface Props {
  actor: CjpUser;
  canModerate: boolean;
  canPublish: boolean;
  campaigns: CampaignRecord[];
  weeklyReports: WeeklyReportRecord[];
  complaints: ComplaintRecord[];
  followups: DepartmentFollowupRecord[];
  categories: HelpdeskCategory[];
  onRefresh: () => void;
}

export const AdminCampaignsAndWeeklyView: React.FC<Props> = ({
  actor,
  canModerate,
  canPublish,
  campaigns,
  weeklyReports,
  complaints,
  followups,
  categories,
  onRefresh,
}) => {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // New Campaign proposal state
  const [titleTe, setTitleTe] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descTe, setDescTe] = useState('');
  const [descEn, setDescEn] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'civic_infrastructure');
  const [statesCsv, setStatesCsv] = useState(actor.state || 'Telangana');
  const [districtsCsv, setDistrictsCsv] = useState(actor.district || '');
  const [approveNow, setApproveNow] = useState(false);

  // Campaign update / link complaint state
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [linkComplaintId, setLinkComplaintId] = useState('');
  const [updStatus, setUpdStatus] = useState<CampaignStatus>('active');
  const [updReps, setUpdReps] = useState(0);
  const [updGovtResp, setUpdGovtResp] = useState('');
  const [updPublicNote, setUpdPublicNote] = useState('');

  // Weekly Sunday Report generator state
  const todayIso = new Date().toISOString().slice(0, 10);
  const sevenDaysAgoIso = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const [weekLabel, setWeekLabel] = useState(`Week of ${sevenDaysAgoIso}`);
  const [periodStart, setPeriodStart] = useState(sevenDaysAgoIso);
  const [periodEnd, setPeriodEnd] = useState(todayIso);
  const [scopeState, setScopeState] = useState(actor.role === 'state_leader' ? actor.state || '' : '');
  const [summaryTe, setSummaryTe] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [publishReportNow, setPublishReportNow] = useState(true);

  const previewMetrics = useMemo(
    () =>
      computeVerifiedWeeklyMetrics(
        complaints,
        followups,
        periodStart,
        periodEnd,
        scopeState || undefined
      ),
    [complaints, followups, periodStart, periodEnd, scopeState]
  );

  const handleProposeCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await CampaignService.proposeCampaign({
        actor,
        titleTe,
        titleEn,
        descriptionTe: descTe,
        descriptionEn: descEn,
        categoryId,
        affectedStates: statesCsv.split(',').map((s) => s.trim()).filter(Boolean),
        affectedDistricts: districtsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        responsibleLeaderName: actor.displayName,
        approveImmediately: approveNow,
      });
      setTitleTe('');
      setTitleEn('');
      setDescTe('');
      setDescEn('');
      setMsg(
        approveNow && canModerate && canPublish
          ? 'Campaign created and published to Public Campaigns.'
          : 'Campaign proposed. Awaiting moderator approval before public visibility.'
      );
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create campaign.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWeeklyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (summaryTe.trim().length < 5 || summaryEn.trim().length < 5) {
      setErr('Please provide both Telugu and English weekly report summaries.');
      return;
    }
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await WeeklyReportService.createVerifiedReport({
        actor,
        weekLabel,
        periodStart,
        periodEnd,
        scopeState: scopeState || undefined,
        complaints,
        followups,
        summaryTe,
        summaryEn,
        published: publishReportNow,
      });
      setSummaryTe('');
      setSummaryEn('');
      setMsg('Verified Sunday Weekly Report saved from live database counts.');
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to publish weekly report.');
    } finally {
      setBusy(false);
    }
  };

  const selectedCampaign = campaigns.find((c) => c.id === selectedCampaignId) || null;

  return (
    <div className="space-y-8">
      {err && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">{err}</div>
      )}
      {msg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {/* SECTION A: CJP PUBLIC CAMPAIGNS (ప్రజల గొంతుక) */}
      <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-2 text-[#162642]">
          <Megaphone className="w-5 h-5 text-[#C2590A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">CJP Public Campaigns – ప్రజల గొంతుక</h2>
            <p className="text-xs text-stone-500">
              All campaigns require explicit moderator approval before appearing on /janata-helpdesk/campaigns.
            </p>
          </div>
        </div>

        {/* Campaign List & Controls */}
        <div className="border border-stone-200 rounded-lg divide-y divide-stone-100">
          {campaigns.length === 0 ? (
            <p className="p-5 text-xs text-stone-500">No campaigns created yet.</p>
          ) : (
            campaigns.map((cmp) => (
              <div key={cmp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-stone-500">{cmp.id}</span>
                    <span className="font-semibold text-[#C2590A]">
                      {t.campaignStatus[cmp.status] ?? cmp.status}
                    </span>
                    <span
                      className={`font-semibold ${
                        cmp.moderatorApproved ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {cmp.moderatorApproved ? 'Moderator Approved' : 'Pending Approval'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#162642]">
                    {lang === 'te' ? cmp.titleTe : cmp.titleEn}
                  </p>
                  <p className="text-xs text-stone-500 tabular-nums">
                    Linked Complaints: {cmp.relatedComplaintCount} · Representations:{' '}
                    {cmp.representationsCount} · {cmp.affectedStates.join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canModerate && !cmp.moderatorApproved && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await CampaignService.moderateCampaign({
                            actor,
                            campaign: cmp,
                            approve: true,
                            nextStatus: 'active',
                          });
                          setMsg(`Approved campaign ${cmp.titleEn} for public visibility.`);
                          onRefresh();
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      Approve & Publish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCampaignId(cmp.id);
                      setUpdStatus(cmp.status);
                      setUpdReps(cmp.representationsCount);
                      setUpdGovtResp(cmp.governmentResponseSummary || '');
                      setUpdPublicNote(cmp.latestPublicUpdate || '');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                  >
                    Manage / Link
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Manage Selected Campaign (Link Verified Complaint + Update Progress) */}
        {selectedCampaign && (
          <div className="bg-[#F8F7F4] border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#162642]">
                Managing: {selectedCampaign.titleEn} ({selectedCampaign.id})
              </h3>
              <button
                type="button"
                onClick={() => setSelectedCampaignId('')}
                className="text-xs text-stone-500 hover:text-[#162642] cursor-pointer"
              >
                Close
              </button>
            </div>

            {canModerate && (
              <div className="flex flex-wrap items-end gap-2 pb-4 border-b border-stone-200">
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-xs font-semibold text-stone-600">
                    Link Verified Complaint ID
                  </label>
                  <input
                    type="text"
                    value={linkComplaintId}
                    onChange={(e) => setLinkComplaintId(e.target.value)}
                    placeholder="CJP-JH-2026-XXXXXX"
                    className="mt-1 w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !linkComplaintId.trim()}
                  onClick={async () => {
                    setBusy(true);
                    setErr('');
                    try {
                      await CampaignService.linkVerifiedComplaint({
                        actor,
                        campaign: selectedCampaign,
                        complaintId: linkComplaintId,
                      });
                      setLinkComplaintId('');
                      setMsg('Verified complaint linked to campaign.');
                      onRefresh();
                    } catch (error) {
                      setErr(error instanceof Error ? error.message : 'Failed to link complaint.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Link Complaint</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600">Campaign Status</label>
                <select
                  value={updStatus}
                  onChange={(e) => setUpdStatus(e.target.value as CampaignStatus)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
                >
                  {ALL_CAMPAIGN_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t.campaignStatus[st]} ({st})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">
                  Representations Submitted Count
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={updReps}
                  onChange={(e) => setUpdReps(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white"
                />
              </div>
            </div>
            <textarea
              rows={2}
              value={updGovtResp}
              onChange={(e) => setUpdGovtResp(e.target.value)}
              placeholder="Government Response Summary..."
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
            />
            <input
              type="text"
              value={updPublicNote}
              onChange={(e) => setUpdPublicNote(e.target.value)}
              placeholder="Latest public progress update..."
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErr('');
                try {
                  await CampaignService.updateCampaignProgress({
                    actor,
                    campaign: selectedCampaign,
                    status: updStatus,
                    representationsCount: updReps,
                    governmentResponseSummary: updGovtResp,
                    latestPublicUpdate: updPublicNote,
                  });
                  setMsg('Campaign progress updated.');
                  onRefresh();
                } catch (error) {
                  setErr(error instanceof Error ? error.message : 'Update failed.');
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer"
            >
              Save Campaign Update
            </button>
          </div>
        )}

        {/* Propose New Campaign Form */}
        <form onSubmit={handleProposeCampaign} className="pt-4 border-t border-stone-200 space-y-3">
          <h3 className="text-sm font-bold text-[#162642]">Propose New Public Campaign</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              minLength={4}
              value={titleTe}
              onChange={(e) => setTitleTe(e.target.value)}
              placeholder="Campaign Title (Telugu) *"
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <input
              type="text"
              required
              minLength={4}
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Campaign Title (English) *"
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <textarea
              rows={2}
              required
              minLength={10}
              value={descTe}
              onChange={(e) => setDescTe(e.target.value)}
              placeholder="Description (Telugu) *"
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <textarea
              rows={2}
              required
              minLength={10}
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
              placeholder="Description (English) *"
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {getLocalizedName(c, lang)}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={statesCsv}
              onChange={(e) => setStatesCsv(e.target.value)}
              placeholder="Affected States (comma separated)"
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <input
              type="text"
              value={districtsCsv}
              onChange={(e) => setDistrictsCsv(e.target.value)}
              placeholder="Affected Districts (comma separated)"
              className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
          </div>
          {canModerate && canPublish && (
            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={approveNow}
                onChange={(e) => setApproveNow(e.target.checked)}
                className="accent-[#C2590A]"
              />
              <span>Approve & publish immediately (Moderator + Publisher privilege)</span>
            </label>
          )}
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
          >
            Submit Campaign Proposal
          </button>
        </form>
      </section>

      {/* SECTION B: WEEKLY CJP PUBLIC ISSUE PROGRAMME (SUNDAY PUBLIC REPORT) */}
      <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-2 text-[#162642]">
          <CalendarDays className="w-5 h-5 text-[#C2590A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">Weekly CJP Public Issue Programme (Sunday Public Report)</h2>
            <p className="text-xs text-stone-500">
              Metrics are computed automatically from live Firestore complaints and follow-up records — never fabricated.
            </p>
          </div>
        </div>

        {(actor.role === 'national_admin' || canPublish) && (
          <form onSubmit={handleCreateWeeklyReport} className="bg-[#F8F7F4] border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600">Week Label</label>
                <input
                  type="text"
                  required
                  value={weekLabel}
                  onChange={(e) => setWeekLabel(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">Period Start</label>
                <input
                  type="date"
                  required
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">Period End</label>
                <input
                  type="date"
                  required
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">State Scope</label>
                <select
                  value={scopeState}
                  onChange={(e) => setScopeState(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
                >
                  <option value="">All India</option>
                  {GEOGRAPHY_STATES.map((s) => (
                    <option key={s.id} value={s.nameEn}>
                      {s.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Computed Preview */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 bg-white border border-stone-200 rounded-lg p-3.5 text-xs">
              <div>
                <dt className="text-stone-500">Received</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-[#162642]">
                  {previewMetrics.issuesReceived}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Verified</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-[#162642]">
                  {previewMetrics.issuesVerified}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Assigned</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-[#162642]">
                  {previewMetrics.issuesAssigned}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Representations</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-[#C2590A]">
                  {previewMetrics.representationsSubmitted}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Responses</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-[#162642]">
                  {previewMetrics.officialResponsesReceived}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Resolved</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-emerald-700">
                  {previewMetrics.issuesResolvedWithEvidence}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Awaiting</dt>
                <dd className="font-mono font-bold text-base tabular-nums text-stone-700">
                  {previewMetrics.issuesAwaitingAction}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                required
                value={summaryTe}
                onChange={(e) => setSummaryTe(e.target.value)}
                placeholder="Sunday Weekly Summary (Telugu) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              />
              <textarea
                rows={2}
                required
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                placeholder="Sunday Weekly Summary (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishReportNow}
                  onChange={(e) => setPublishReportNow(e.target.checked)}
                  className="accent-[#C2590A]"
                />
                <span>Publish immediately to /janata-helpdesk/public-issues</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Generate Verified Sunday Report</span>
              </button>
            </div>
          </form>
        )}

        {/* Archive of Weekly Reports */}
        <div className="border border-stone-200 rounded-lg divide-y divide-stone-100">
          {weeklyReports.length === 0 ? (
            <p className="p-5 text-xs text-stone-500">No weekly reports generated yet.</p>
          ) : (
            weeklyReports.map((rep) => (
              <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#162642]">
                    {rep.weekLabel}{' '}
                    <span className="font-mono text-xs font-normal text-stone-500">
                      ({rep.periodStart} → {rep.periodEnd})
                    </span>
                  </p>
                  <p className="text-xs text-stone-600 tabular-nums">
                    Received: {rep.issuesReceived} · Verified: {rep.issuesVerified} · Representations:{' '}
                    {rep.representationsSubmitted} · Resolved: {rep.issuesResolvedWithEvidence}
                  </p>
                </div>
                {(actor.role === 'national_admin' || canPublish) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await WeeklyReportService.togglePublishReport(rep.id, !rep.published);
                        onRefresh();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer shrink-0"
                  >
                    {rep.published ? 'Published (Unpublish)' : 'Draft (Publish)'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
