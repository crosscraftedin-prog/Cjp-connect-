import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, ExternalLink, Search } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { SocialShareBar } from '../components/SocialShareBar.tsx';
import { StatusText, UrgencyText } from '../components/StatusText.tsx';
import { getLocalizedName, useI18n } from '../i18n/index.tsx';
import {
  fetchHelpdeskCategories,
  fetchPublicDirectory,
  formatTimestamp,
} from '../firebase/helpdeskService.ts';
import {
  DepartmentFollowupService,
  WeeklyReportService,
} from '../services/HelpdeskEcosystemService.ts';
import {
  isSafeHttpsUrl,
  OfficialResponseService,
  SocialMediaDeskService,
} from '../services/RaiseWithAuthoritiesService.ts';
import { GEOGRAPHY_STATES } from '../shared/geography.ts';
import {
  getLocalizedComplaintDescription,
  getLocalizedComplaintTitle,
} from '../shared/demoPublicIssues.ts';
import {
  computePublicAccountabilityMetrics,
  PUBLIC_ELIGIBLE_STATUSES,
} from '../shared/workflow.ts';
import type {
  DepartmentFollowupRecord,
  HelpdeskCategory,
  OfficialResponseRecord,
  PublicComplaintDTO,
  SocialMediaPostRecord,
  WeeklyReportRecord,
} from '../shared/types.ts';

type TrackerTab = 'issues' | 'responses' | 'followups' | 'weekly';

export const PublicIssuesTrackerPage: React.FC = () => {
  const { t, lang } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = ((): TrackerTab => {
    const p = searchParams.get('tab');
    if (p === 'responses' || p === 'followups' || p === 'weekly') return p;
    return 'issues';
  })();

  const [activeTab, setActiveTab] = useState<TrackerTab>(initialTab);
  const [loading, setLoading] = useState(true);

  const [issues, setIssues] = useState<PublicComplaintDTO[]>([]);
  const [followups, setFollowups] = useState<DepartmentFollowupRecord[]>([]);
  const [responses, setResponses] = useState<OfficialResponseRecord[]>([]);
  const [publishedPosts, setPublishedPosts] = useState<SocialMediaPostRecord[]>([]);
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReportRecord[]>([]);
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);

  // Filters
  const [selectedState, setSelectedState] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    const p = searchParams.get('tab');
    if (p === 'responses' || p === 'followups' || p === 'weekly' || p === 'issues') {
      setActiveTab(p);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchPublicDirectory({ pageSize: 200 }),
      DepartmentFollowupService.listRecentPublicFollowups(100),
      OfficialResponseService.listRecentPublicResponses(100),
      SocialMediaDeskService.listPublicPublishedPosts(),
      WeeklyReportService.listPublishedReports(),
      fetchHelpdeskCategories(),
    ])
      .then(([dir, fu, resps, posts, wr, cats]) => {
        if (!active) return;
        setIssues(dir.items);
        setFollowups(fu);
        setResponses(resps);
        setPublishedPosts(posts);
        setWeeklyReports(wr);
        setCategories(cats);
      })
      .catch((err) => console.error('Public Issue Tracker load error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectTab = (tab: TrackerTab) => {
    setActiveTab(tab);
    if (tab === 'issues') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
  };

  const availableDistricts = useMemo(() => {
    if (!selectedState) return GEOGRAPHY_STATES.flatMap((s) => s.districts);
    return GEOGRAPHY_STATES.find((s) => s.nameEn === selectedState)?.districts ?? [];
  }, [selectedState]);

  const geoScopedIssues = useMemo(
    () =>
      issues.filter((item) => {
        if (selectedState && item.state !== selectedState) return false;
        if (selectedDistrict && item.district !== selectedDistrict) return false;
        return true;
      }),
    [issues, selectedState, selectedDistrict]
  );

  const scopedIssues = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return geoScopedIssues.filter((item) => {
      if (selectedCategory && item.categoryId !== selectedCategory) return false;
      if (selectedStatus && item.status !== selectedStatus) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.titleEn || '').toLowerCase().includes(q) ||
        (item.titleHi || '').toLowerCase().includes(q) ||
        (item.publicDescriptionEn || '').toLowerCase().includes(q) ||
        item.complaintId.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.mandal.toLowerCase().includes(q) ||
        item.villageLocality.toLowerCase().includes(q) ||
        (item.officialGovDepartment || '').toLowerCase().includes(q)
      );
    });
  }, [geoScopedIssues, selectedCategory, selectedStatus, searchText]);

  const scopedFollowups = useMemo(
    () =>
      followups.filter((f) => {
        if (selectedState && f.state !== selectedState) return false;
        if (selectedDistrict && f.district !== selectedDistrict) return false;
        return true;
      }),
    [followups, selectedState, selectedDistrict]
  );

  const scopedResponses = useMemo(
    () =>
      responses.filter((r) => {
        if (selectedState && r.state !== selectedState) return false;
        if (selectedDistrict && r.district !== selectedDistrict) return false;
        return true;
      }),
    [responses, selectedState, selectedDistrict]
  );

  const scopedPosts = useMemo(
    () =>
      publishedPosts.filter((p) => {
        if (selectedState && p.state !== selectedState) return false;
        if (selectedDistrict && p.district !== selectedDistrict) return false;
        return true;
      }),
    [publishedPosts, selectedState, selectedDistrict]
  );

  // Live 9-Metric Public Accountability Dashboard derived exclusively from verified Firestore records
  const metrics = useMemo(
    () =>
      computePublicAccountabilityMetrics({
        publications: geoScopedIssues,
        followups: scopedFollowups,
        responses: scopedResponses,
        socialPosts: scopedPosts,
      }),
    [geoScopedIssues, scopedFollowups, scopedResponses, scopedPosts]
  );

  const getCategoryLabel = (catId: string) => {
    const found = categories.find((c) => c.id === catId);
    return found ? getLocalizedName(found, lang) : catId;
  };

  const responseStageLabel = (r: OfficialResponseRecord) => {
    if (r.responseStage === 'resolved_verified' && r.independentlyVerified) {
      return { text: t.accountability.stageE, tone: 'text-emerald-800' };
    }
    if (r.responseStage === 'action_reported') {
      return { text: t.accountability.stageD, tone: 'text-teal-800' };
    }
    if (r.responseStage === 'acknowledged') {
      return { text: t.accountability.stageC, tone: 'text-sky-800' };
    }
    return { text: r.responseStage, tone: 'text-stone-700' };
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-stone-500">
              {t.brand.helpdeskTitle} · {t.brand.teluguHeading}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#162642]">
              {t.publicIssues.pageTitle}
            </h1>
            <p className="mt-2 text-sm text-stone-600">{t.publicIssues.pageSubtitle}</p>
          </div>
          <Link
            to="/janata-helpdesk/report"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] whitespace-nowrap shrink-0"
          >
            <span>{t.hero.primaryAction}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* 9-Metric Public Accountability Dashboard */}
        <section className="mt-8 bg-white border border-stone-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-200">
            <div>
              <h2 className="text-base font-bold text-[#162642]">{t.accountability.title}</h2>
              <p className="mt-0.5 text-xs text-stone-500">{t.accountability.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t.publicIssues.allStates}
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedDistrict('');
                }}
                className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg bg-white text-[#162642]"
              >
                <option value="">{t.publicIssues.allStates}</option>
                {GEOGRAPHY_STATES.map((s) => (
                  <option key={s.id} value={s.nameEn}>
                    {lang === 'te' ? `${s.nameTe} (${s.nameEn})` : s.nameEn}
                  </option>
                ))}
              </select>
              <select
                aria-label={t.publicIssues.allDistricts}
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg bg-white text-[#162642]"
              >
                <option value="">{t.publicIssues.allDistricts}</option>
                {availableDistricts.map((d) => (
                  <option key={d.id} value={d.nameEn}>
                    {lang === 'te' ? `${d.nameTe} (${d.nameEn})` : d.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-x-6 gap-y-5">
            <div>
              <p className="text-xs text-stone-500">{t.accountability.received}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
                {metrics.issuesReceived}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.verified}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
                {metrics.issuesVerified}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.raisedByCjp}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#C2590A]">
                {metrics.issuesRaisedByCjp}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.representations}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
                {metrics.officialRepresentationsSubmitted}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.acknowledgements}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-800">
                {metrics.officialAcknowledgementsReceived}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.govtResponses}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-800">
                {metrics.governmentResponsesRecorded}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.actionReported}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {metrics.issuesWithReportedAction}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.verifiedResolved}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {metrics.issuesIndependentlyVerifiedResolved}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.awaitingFollowUp}</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-800">
                {metrics.issuesAwaitingFollowUp}
              </p>
            </div>
          </div>

          <p className="mt-5 pt-4 border-t border-stone-100 text-xs text-stone-500">
            {t.hero.disclaimer}
          </p>
        </section>

        {/* Sub-navigation Tabs */}
        <div className="mt-8 border-b border-stone-200 flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'issues' as const, label: `${t.publicIssues.issuesTab} (${scopedIssues.length})` },
              { id: 'responses' as const, label: `${t.publicIssues.responsesTab} (${scopedResponses.length})` },
              { id: 'followups' as const, label: `${t.publicIssues.followupsTab} (${scopedFollowups.length})` },
              { id: 'weekly' as const, label: `${t.publicIssues.weeklyTab} (${weeklyReports.length})` },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`pb-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#C2590A] text-[#162642]'
                  : 'border-transparent text-stone-500 hover:text-[#162642]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PUBLIC ISSUES RAISED BY CJP */}
        {activeTab === 'issues' && (
          <div className="mt-6">
            <div className="bg-white border border-stone-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t.directory.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <select
                aria-label={t.publicIssues.allCategories}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="">{t.publicIssues.allCategories}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getLocalizedName(c, lang)}
                  </option>
                ))}
              </select>

              <select
                aria-label={t.publicIssues.allStatuses}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="">{t.publicIssues.allStatuses}</option>
                {PUBLIC_ELIGIBLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t.status[st]}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="mt-6 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-28 bg-white border border-stone-200 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : scopedIssues.length === 0 ? (
              <div className="mt-6 bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-600">
                {t.directory.noResults}
              </div>
            ) : (
              <div className="mt-6 divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl overflow-hidden">
                {scopedIssues.map((item) => {
                  const localizedTitle = getLocalizedComplaintTitle(item, lang);
                  const localizedDesc = getLocalizedComplaintDescription(item, lang);
                  return (
                  <div key={item.complaintId} className="p-5 hover:bg-stone-50 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                      <Link
                        to={`/janata-helpdesk/complaints/${item.complaintId}`}
                        className="font-mono font-semibold text-[#162642] hover:text-[#C2590A] tabular-nums"
                      >
                        {item.complaintId}
                      </Link>
                      <StatusText status={item.status} className="text-xs" />
                    </div>
                    <Link to={`/janata-helpdesk/complaints/${item.complaintId}`} className="block mt-1.5">
                      <h3 className="text-base font-semibold text-[#162642] hover:text-[#C2590A]">
                        {localizedTitle}
                      </h3>
                      <p className="mt-1 text-sm text-stone-600 line-clamp-2">{localizedDesc}</p>
                    </Link>
                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                      <span>{getCategoryLabel(item.categoryId)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.state}, {item.district}, {item.mandal}
                      </span>
                      <span aria-hidden="true">·</span>
                      <UrgencyText urgency={item.urgency} />
                      {item.officialGovDepartment && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#162642] font-medium">{item.officialGovDepartment}</span>
                        </>
                      )}
                      {item.verifiedAt ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            Verified: {formatTimestamp(item.verifiedAt, lang)}
                          </span>
                        </>
                      ) : null}
                      {isSafeHttpsUrl(item.socialPublicationUrl) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={item.socialPublicationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#C2590A] hover:underline"
                          >
                            <span>Public Post</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </div>
                    <SocialShareBar
                      variant="compact"
                      item={{
                        id: item.complaintId,
                        title: localizedTitle,
                        description: localizedDesc,
                        location: `${item.villageLocality}, ${item.district}, ${item.state}`,
                        departmentName: item.officialGovDepartment,
                        categoryLabel: getCategoryLabel(item.categoryId),
                        statusLabel: t.status[item.status] ?? item.status,
                        path: `/janata-helpdesk/complaints/${item.complaintId}`,
                      }}
                    />
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GOVERNMENT RESPONSES (EXPLICIT DISTINCTION C vs D vs E) */}
        {activeTab === 'responses' && (
          <div className="mt-6">
            {scopedResponses.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-600">
                {t.detail.noOfficialResponses}
              </div>
            ) : (
              <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200">
                {scopedResponses.map((resp) => {
                  const stageInfo = responseStageLabel(resp);
                  return (
                    <div key={resp.id} className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <Link
                          to={`/janata-helpdesk/complaints/${resp.complaintId}`}
                          className="font-mono font-semibold text-[#C2590A] hover:underline tabular-nums"
                        >
                          {resp.complaintId}
                        </Link>
                        <span className={`font-semibold ${stageInfo.tone}`}>{stageInfo.text}</span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-[#162642]">
                        {resp.departmentName} — {resp.authorityName}
                      </h3>
                      <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">
                        {lang === 'te' ? resp.responseSummaryTe : resp.responseSummaryEn}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                        <span className="tabular-nums">{resp.responseDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {resp.state}, {resp.district}
                        </span>
                        {resp.officialReferenceNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[#162642]">Ref: {resp.officialReferenceNumber}</span>
                          </>
                        )}
                        {isSafeHttpsUrl(resp.sourceUrl) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <a
                              href={resp.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#C2590A] hover:underline"
                            >
                              <span>Official Response Link</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          </>
                        )}
                      </div>
                      <SocialShareBar
                        variant="compact"
                        item={{
                          id: resp.complaintId,
                          title: `${resp.departmentName} — ${resp.authorityName}`,
                          description: lang === 'te' ? resp.responseSummaryTe : resp.responseSummaryEn,
                          location: `${resp.district}, ${resp.state}`,
                          departmentName: resp.departmentName,
                          statusLabel: stageInfo.text,
                          path: `/janata-helpdesk/complaints/${resp.complaintId}`,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: OFFICIAL DEPARTMENT REPRESENTATIONS & FOLLOW-UPS */}
        {activeTab === 'followups' && (
          <div className="mt-6">
            {scopedFollowups.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-600">
                {t.detail.noDeptFollowups}
              </div>
            ) : (
              <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200">
                {scopedFollowups.map((fu) => (
                  <div key={fu.id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                      <Link
                        to={`/janata-helpdesk/complaints/${fu.complaintId}`}
                        className="font-mono font-semibold text-[#C2590A] hover:underline tabular-nums"
                      >
                        {fu.complaintId}
                      </Link>
                      <span className="tabular-nums">
                        {fu.contactDate} · {t.contactMethod[fu.contactMethod] ?? fu.contactMethod}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[#162642]">
                      {fu.departmentName} — {fu.officeName}
                      {fu.officerDesignation ? ` (${fu.officerDesignation})` : ''}
                    </h3>
                    <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">
                      {fu.representationDetails}
                    </p>
                    {fu.responseReceived && (
                      <p className="mt-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                        {fu.responseReceived}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                      <span>
                        {fu.state}, {fu.district}
                      </span>
                      {fu.officialReferenceNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#162642]">Ref: {fu.officialReferenceNumber}</span>
                        </>
                      )}
                    </div>
                    <SocialShareBar
                      variant="compact"
                      item={{
                        id: fu.complaintId,
                        title: `${fu.departmentName} — ${fu.officeName}`,
                        description: fu.representationDetails,
                        location: `${fu.district}, ${fu.state}`,
                        departmentName: fu.departmentName,
                        path: `/janata-helpdesk/complaints/${fu.complaintId}`,
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PUBLISHED WEEKLY ACCOUNTABILITY REPORTS */}
        {activeTab === 'weekly' && (
          <div className="mt-6 space-y-5">
            {weeklyReports.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-600">
                {t.publicIssues.weeklyReportsEmpty}
              </div>
            ) : (
              weeklyReports.map((rep) => (
                <article key={rep.id} className="bg-white border border-stone-200 rounded-xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#162642]">
                      <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{rep.weekLabel}</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {rep.periodStart} → {rep.periodEnd}
                      {rep.scopeState ? ` · ${rep.scopeState}` : ' · All India'}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-stone-700 leading-relaxed">
                    {lang === 'te' ? rep.summaryTe : rep.summaryEn}
                  </p>

                  <dl className="mt-5 pt-4 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 text-xs">
                    <div>
                      <dt className="text-stone-500">Received</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#162642]">
                        {rep.issuesReceived}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">Verified</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#162642]">
                        {rep.issuesVerified}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">Assigned</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#162642]">
                        {rep.issuesAssigned}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">Representations</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#C2590A]">
                        {rep.representationsSubmitted}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">Govt Responses</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#162642]">
                        {rep.officialResponsesReceived}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">Resolved (Evidence)</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-emerald-700">
                        {rep.issuesResolvedWithEvidence}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">Awaiting Follow-Up</dt>
                      <dd className="mt-0.5 text-lg font-bold font-mono tabular-nums text-stone-700">
                        {rep.issuesAwaitingAction}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
