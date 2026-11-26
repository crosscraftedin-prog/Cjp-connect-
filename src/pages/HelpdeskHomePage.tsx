import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, ExternalLink, FileCheck2, Megaphone, Search } from 'lucide-react';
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
  CampaignService,
  DepartmentFollowupService,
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
import { computePublicAccountabilityMetrics } from '../shared/workflow.ts';
import type {
  CampaignRecord,
  DepartmentFollowupRecord,
  HelpdeskCategory,
  OfficialResponseRecord,
  PublicComplaintDTO,
  SocialMediaPostRecord,
} from '../shared/types.ts';

export const HelpdeskHomePage: React.FC = () => {
  const { t, lang } = useI18n();
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [complaints, setComplaints] = useState<PublicComplaintDTO[]>([]);
  const [allPublicIssues, setAllPublicIssues] = useState<PublicComplaintDTO[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [recentFollowups, setRecentFollowups] = useState<DepartmentFollowupRecord[]>([]);
  const [recentResponses, setRecentResponses] = useState<OfficialResponseRecord[]>([]);
  const [publishedPosts, setPublishedPosts] = useState<SocialMediaPostRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const allDistricts = GEOGRAPHY_STATES.flatMap((s) => s.districts);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchHelpdeskCategories(),
      fetchPublicDirectory({ pageSize: 150 }),
      CampaignService.listPublicApprovedCampaigns(),
      DepartmentFollowupService.listRecentPublicFollowups(50),
      OfficialResponseService.listRecentPublicResponses(50),
      SocialMediaDeskService.listPublicPublishedPosts(),
    ])
      .then(([cats, allDir, cmps, fups, resps, posts]) => {
        if (!active) return;
        setCategories(cats);
        setAllPublicIssues(allDir.items);
        setCampaigns(cmps.slice(0, 3));
        setRecentFollowups(fups);
        setRecentResponses(resps);
        setPublishedPosts(posts);
      })
      .catch((err) => console.error('Failed loading helpdesk metadata:', err));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicDirectory({
      categoryId: selectedCategory || undefined,
      district: selectedDistrict || undefined,
      pageSize: 6,
    })
      .then((res) => {
        if (!active) return;
        setComplaints(res.items);
      })
      .catch((err) => console.error('Failed loading public complaints:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCategory, selectedDistrict]);

  const accountabilityMetrics = useMemo(
    () =>
      computePublicAccountabilityMetrics({
        publications: allPublicIssues,
        followups: recentFollowups,
        responses: recentResponses,
        socialPosts: publishedPosts,
      }),
    [allPublicIssues, recentFollowups, recentResponses, publishedPosts]
  );

  const statewiseBreakdown = useMemo(() => {
    const map = new Map<string, { state: string; total: number; resolved: number; active: number }>();
    for (const st of GEOGRAPHY_STATES) {
      map.set(st.nameEn, { state: st.nameEn, total: 0, resolved: 0, active: 0 });
    }
    for (const item of allPublicIssues) {
      const existing = map.get(item.state) ?? { state: item.state, total: 0, resolved: 0, active: 0 };
      existing.total += 1;
      if (item.status === 'resolved_with_evidence' || item.status === 'resolved' || item.status === 'closed') {
        existing.resolved += 1;
      } else {
        existing.active += 1;
      }
      map.set(item.state, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [allPublicIssues]);

  const getCategoryLabel = (catId: string) => {
    const found = categories.find((c) => c.id === catId);
    return found ? getLocalizedName(found, lang) : catId;
  };

  return (
    <PublicLayout>
      {/* Hero Split Section — Repositioned as Public Issue Reporting, Representation & Accountability Platform */}
      <section className="bg-white border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium text-stone-500">{t.hero.kicker}</p>
              <p className="mt-2 text-sm font-bold text-[#C2590A] tracking-wide">
                {t.brand.helpdeskTitle}
              </p>
              <h1 className="mt-1.5 text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#162642] leading-[1.2]">
                {t.hero.title}
              </h1>
              <p className="mt-3 text-sm sm:text-base font-semibold text-[#162642]">
                {t.brand.corePrinciple}
              </p>
              <p className="mt-3 text-sm sm:text-base text-stone-600 leading-relaxed max-w-2xl">
                {t.hero.subtitle}
              </p>

              {/* All 5 Primary Public Accountability Actions */}
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <Link
                  to="/janata-helpdesk/report"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] transition-colors whitespace-nowrap"
                >
                  <span>{t.hero.primaryAction}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/janata-helpdesk/track"
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#162642] bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors whitespace-nowrap"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{t.hero.secondaryAction}</span>
                </Link>
                <Link
                  to="/janata-helpdesk/public-issues"
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap"
                >
                  <Megaphone className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
                  <span>{t.hero.tertiaryAction}</span>
                </Link>
                <Link
                  to="/janata-helpdesk/public-issues?tab=responses"
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap"
                >
                  <FileCheck2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>{t.hero.quaternaryAction}</span>
                </Link>
                <Link
                  to="/janata-helpdesk/find-department"
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>{t.hero.quinaryAction}</span>
                </Link>
              </div>

              <p className="mt-6 text-xs text-stone-600 leading-relaxed border-t border-stone-200 pt-4">
                {t.hero.disclaimer}
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] rounded-xl overflow-hidden bg-stone-200 border border-stone-200">
                <img
                  src="/src/assets/images/cjp_helpdesk_hero_1795698884814.jpg"
                  alt="CJP Janata Helpdesk civic public representation and citizen assistance center"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Live Verified Accountability Metrics Strip */}
          <div className="mt-10 pt-8 border-t border-stone-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            <div>
              <p className="text-xs text-stone-500">{t.accountability.verified}</p>
              <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#162642]">
                {accountabilityMetrics.issuesVerified}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.raisedByCjp}</p>
              <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#C2590A]">
                {accountabilityMetrics.issuesRaisedByCjp}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.representations}</p>
              <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#162642]">
                {accountabilityMetrics.officialRepresentationsSubmitted}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.govtResponses}</p>
              <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-sky-800">
                {accountabilityMetrics.governmentResponsesRecorded}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500">{t.accountability.verifiedResolved}</p>
              <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-emerald-700">
                {accountabilityMetrics.issuesIndependentlyVerifiedResolved}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Public Issues Raised by CJP Preview with Category & District Filters */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#162642]">{t.home.directorySectionTitle}</h2>
            <p className="mt-1.5 text-sm text-stone-600">{t.home.directorySectionSubtitle}</p>
          </div>
          <Link
            to="/janata-helpdesk/public-issues"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2590A] hover:text-[#A64B08] whitespace-nowrap shrink-0"
          >
            <span>{t.home.viewAllComplaints}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <select
            aria-label={t.directory.allCategories}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg text-[#162642]"
          >
            <option value="">{t.directory.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {getLocalizedName(cat, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={t.directory.allDistricts}
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
            className="px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg text-[#162642]"
          >
            <option value="">{t.directory.allDistricts}</option>
            {allDistricts.map((dist) => (
              <option key={dist.id} value={dist.nameEn}>
                {lang === 'te' ? `${dist.nameTe} (${dist.nameEn})` : dist.nameEn}
              </option>
            ))}
          </select>

          {(selectedCategory || selectedDistrict) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setSelectedDistrict('');
              }}
              className="px-3 py-2 text-xs font-medium text-stone-600 hover:text-[#162642] cursor-pointer"
            >
              {t.directory.clearFilters}
            </button>
          )}
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-36 bg-white border border-stone-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : complaints.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
              <p className="text-sm text-stone-600">{t.directory.noResults}</p>
              <Link
                to="/janata-helpdesk/report"
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08]"
              >
                {t.hero.primaryAction}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {complaints.map((item) => {
                const localizedTitle = getLocalizedComplaintTitle(item, lang);
                const localizedDesc = getLocalizedComplaintDescription(item, lang);
                return (
                <article
                  key={item.complaintId}
                  className="bg-white border border-stone-200 rounded-xl p-6 hover:border-stone-400 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 text-xs text-stone-500">
                      <Link
                        to={`/janata-helpdesk/complaints/${item.complaintId}`}
                        className="font-mono tabular-nums text-[#162642] font-medium hover:text-[#C2590A]"
                      >
                        {item.complaintId}
                      </Link>
                      <StatusText status={item.status} className="text-xs" />
                    </div>
                    <h3 className="mt-2.5 text-base font-semibold text-[#162642]">
                      <Link
                        to={`/janata-helpdesk/complaints/${item.complaintId}`}
                        className="hover:text-[#C2590A] transition-colors"
                      >
                        {localizedTitle}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm text-stone-600 line-clamp-2 leading-relaxed">
                      {localizedDesc}
                    </p>
                  </div>

                  <div>
                    <div className="mt-4 pt-3.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>{getCategoryLabel(item.categoryId)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.district}, {item.villageLocality}
                        </span>
                        <span aria-hidden="true">·</span>
                        <UrgencyText urgency={item.urgency} />
                        {item.officialGovDepartment && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#162642] font-medium">{item.officialGovDepartment}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatTimestamp(item.submittedAt, lang)}</span>
                      </div>
                      <Link
                        to={`/janata-helpdesk/complaints/${item.complaintId}`}
                        className="font-semibold text-[#C2590A] hover:underline whitespace-nowrap"
                      >
                        {t.directory.viewDetails} →
                      </Link>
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
                </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* State-Wise Issues & Recent Government Responses / Representations */}
      <section className="bg-white border-y border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* State-wise table */}
          <div className="lg:col-span-5">
            <h2 className="text-xl font-bold text-[#162642]">{t.home.statewiseTitle}</h2>
            <p className="mt-1 text-xs text-stone-600">{t.home.statewiseSubtitle}</p>
            <div className="mt-5 border border-stone-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F7F4] border-b border-stone-200 text-stone-600">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">{t.report.stateLabel.replace(' *', '')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t.stats.verifiedPublic}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t.stats.resolvedCount}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {statewiseBreakdown.map((row) => {
                    const stObj = GEOGRAPHY_STATES.find((s) => s.nameEn === row.state);
                    return (
                      <tr key={row.state}>
                        <td className="py-2.5 px-3.5 font-medium text-[#162642]">
                          {lang === 'te' && stObj ? stObj.nameTe : row.state}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-stone-700">
                          {row.total}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                          {row.resolved}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Government Responses & Official Department Representations */}
          <div className="lg:col-span-7">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#162642]">{t.home.recentFollowupsTitle}</h2>
                <p className="mt-1 text-xs text-stone-600">{t.home.recentFollowupsSubtitle}</p>
              </div>
              <Link
                to="/janata-helpdesk/public-issues?tab=responses"
                className="text-xs font-semibold text-[#C2590A] hover:underline whitespace-nowrap"
              >
                {t.nav.govtResponses} →
              </Link>
            </div>

            {recentResponses.length > 0 ? (
              <div className="mt-5 border border-stone-200 rounded-xl divide-y divide-stone-200">
                {recentResponses.slice(0, 5).map((resp) => (
                  <div key={resp.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                      <Link
                        to={`/janata-helpdesk/complaints/${resp.complaintId}`}
                        className="font-mono font-semibold text-[#162642] hover:text-[#C2590A] tabular-nums"
                      >
                        {resp.complaintId}
                      </Link>
                      <span className="tabular-nums font-medium text-[#162642]">
                        {resp.responseDate} ·{' '}
                        {resp.responseStage === 'resolved_verified' && resp.independentlyVerified
                          ? t.accountability.verifiedResolved
                          : resp.responseStage === 'action_reported'
                          ? t.accountability.actionReported
                          : t.accountability.acknowledgements}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#162642]">
                      {resp.departmentName} — {resp.authorityName}
                    </p>
                    <p className="mt-1 text-xs text-stone-600 line-clamp-2">
                      {lang === 'te' ? resp.responseSummaryTe : resp.responseSummaryEn}
                    </p>
                    {isSafeHttpsUrl(resp.sourceUrl) && (
                      <a
                        href={resp.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#C2590A] hover:underline"
                      >
                        <span>Official Source</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : recentFollowups.length > 0 ? (
              <div className="mt-5 border border-stone-200 rounded-xl divide-y divide-stone-200">
                {recentFollowups.slice(0, 5).map((fu) => (
                  <div key={fu.id} className="p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                      <Link
                        to={`/janata-helpdesk/complaints/${fu.complaintId}`}
                        className="font-mono font-semibold text-[#162642] hover:text-[#C2590A] tabular-nums"
                      >
                        {fu.complaintId}
                      </Link>
                      <span className="tabular-nums">
                        {fu.contactDate} · {t.contactMethod[fu.contactMethod] ?? fu.contactMethod}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#162642]">
                      {fu.departmentName} — {fu.officeName}
                    </p>
                    <p className="mt-1 text-xs text-stone-600 line-clamp-2">{fu.representationDetails}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 border border-stone-200 rounded-xl p-6 text-sm text-stone-500 bg-[#F8F7F4]">
                {t.detail.noOfficialResponses}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Active CJP Public Campaigns Preview */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#162642]">{t.home.campaignsSectionTitle}</h2>
            <p className="mt-1 text-sm text-stone-600">{t.home.campaignsSectionSubtitle}</p>
          </div>
          <Link
            to="/janata-helpdesk/campaigns"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2590A] hover:text-[#A64B08] whitespace-nowrap"
          >
            <span>{t.home.viewAllCampaigns}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {campaigns.length === 0 ? (
          <div className="mt-6 bg-white border border-stone-200 rounded-xl p-8 text-sm text-stone-600">
            {t.campaigns.noCampaigns}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {campaigns.map((cmp) => (
              <article
                key={cmp.id}
                className="bg-white border border-stone-200 rounded-xl p-5 hover:border-stone-400 transition-colors flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-[#C2590A]">
                    {t.campaignStatus[cmp.status] ?? cmp.status}
                  </p>
                  <h3 className="mt-1.5 text-base font-bold text-[#162642]">
                    <Link to="/janata-helpdesk/campaigns" className="hover:text-[#C2590A] transition-colors">
                      {lang === 'te' ? cmp.titleTe : cmp.titleEn}
                    </Link>
                  </h3>
                  <p className="mt-2 text-xs text-stone-600 line-clamp-3 leading-relaxed">
                    {lang === 'te' ? cmp.descriptionTe : cmp.descriptionEn}
                  </p>
                </div>
                <div>
                  <p className="mt-4 pt-3 border-t border-stone-100 text-xs text-stone-500 tabular-nums">
                    {t.campaigns.linkedComplaints}: {cmp.relatedComplaintCount} ·{' '}
                    {t.campaigns.representationsTitle}: {cmp.representationsCount}
                  </p>
                  <SocialShareBar
                    variant="compact"
                    item={{
                      id: cmp.id,
                      title: lang === 'te' ? cmp.titleTe : cmp.titleEn,
                      description: lang === 'te' ? cmp.descriptionTe : cmp.descriptionEn,
                      location: cmp.affectedStates.join(', '),
                      departmentName: cmp.responsibleLeaderName,
                      categoryLabel: getCategoryLabel(cmp.categoryId),
                      statusLabel: t.campaignStatus[cmp.status] ?? cmp.status,
                      path: '/janata-helpdesk/campaigns',
                    }}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CJP Public Accountability Model */}
      <section className="bg-white border-t border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <h2 className="text-2xl font-bold text-[#162642]">{t.home.howItWorksTitle}</h2>
          <p className="mt-1.5 text-sm font-medium text-[#C2590A]">{t.brand.corePrinciple}</p>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: t.home.step1Title, desc: t.home.step1Desc },
              { title: t.home.step2Title, desc: t.home.step2Desc },
              { title: t.home.step3Title, desc: t.home.step3Desc },
              { title: t.home.step4Title, desc: t.home.step4Desc },
            ].map((step) => (
              <div key={step.title} className="border-t border-stone-300 pt-4">
                <h3 className="text-sm font-bold text-[#162642]">{step.title}</h3>
                <p className="mt-2 text-sm text-stone-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
            <figure>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-stone-200">
                <img
                  src="/src/assets/images/civic_resolution_water_1795698888559.jpg"
                  alt="Municipal drinking water public infrastructure focus area"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="mt-2.5 text-xs text-stone-500">
                {lang === 'te'
                  ? 'ప్రజా ప్రాతినిధ్య విభాగం: తాగునీటి సరఫరా, పైప్‌లైన్ మరమ్మతులు మరియు గ్రామీణ నీటి వసతులపై అధికారులకు నివేదనలు.'
                  : 'Public Representation Sector: Raising drinking water supply, pipeline repair, and rural water access issues with municipal authorities.'}
              </figcaption>
            </figure>

            <figure>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-stone-200">
                <img
                  src="/src/assets/images/civic_resolution_road_1795698889093.jpg"
                  alt="Roads, stormwater drainage, and streetlights focus area"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="mt-2.5 text-xs text-stone-500">
                {lang === 'te'
                  ? 'ప్రజా ప్రాతినిధ్య విభాగం: రోడ్లు, డ్రైనేజీ మరియు వీధి దీపాల సమస్యలపై సంబంధిత శాఖలతో పారదర్శక ఫాలో-అప్.'
                  : 'Public Representation Sector: Transparent follow-up with roads, stormwater drainage, and public street lighting authorities.'}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
