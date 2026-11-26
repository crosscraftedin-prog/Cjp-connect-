import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Megaphone } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { SocialShareBar } from '../components/SocialShareBar.tsx';
import { getLocalizedName, useI18n } from '../i18n/index.tsx';
import { fetchHelpdeskCategories, formatTimestamp } from '../firebase/helpdeskService.ts';
import { CampaignService } from '../services/HelpdeskEcosystemService.ts';
import type { CampaignRecord, HelpdeskCategory } from '../shared/types.ts';

export const PublicCampaignsPage: React.FC = () => {
  const { t, lang } = useI18n();
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([CampaignService.listPublicApprovedCampaigns(), fetchHelpdeskCategories()])
      .then(([cmps, cats]) => {
        if (!active) return;
        setCampaigns(cmps);
        setCategories(cats);
      })
      .catch((err) => console.error('Campaigns load error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const getCategoryLabel = (catId: string) => {
    const found = categories.find((c) => c.id === catId);
    return found ? getLocalizedName(found, lang) : catId;
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-stone-500">{t.brand.helpdeskTitle}</p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#162642]">{t.campaigns.pageTitle}</h1>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">{t.campaigns.pageSubtitle}</p>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="h-52 bg-white border border-stone-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
              <Megaphone className="w-8 h-8 text-stone-400 mx-auto" aria-hidden="true" />
              <p className="mt-3 text-sm text-stone-600">{t.campaigns.noCampaigns}</p>
              <Link
                to="/janata-helpdesk/report"
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08]"
              >
                <span>{t.hero.primaryAction}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {campaigns.map((cmp) => (
                <article key={cmp.id} className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
                    <span className="font-semibold text-[#162642]">
                      {getCategoryLabel(cmp.categoryId)} · {cmp.responsibleLeaderName}
                    </span>
                    <span className="font-semibold text-[#C2590A]">
                      {t.campaignStatus[cmp.status] ?? cmp.status}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-xl sm:text-2xl font-bold text-[#162642]">
                    {lang === 'te' ? cmp.titleTe : cmp.titleEn}
                  </h2>

                  <p className="mt-3 text-sm text-stone-700 leading-relaxed whitespace-pre-wrap max-w-prose">
                    {lang === 'te' ? cmp.descriptionTe : cmp.descriptionEn}
                  </p>

                  <dl className="mt-6 pt-5 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div>
                      <dt className="text-stone-500">{t.campaigns.linkedComplaints}</dt>
                      <dd className="mt-1 text-xl font-bold font-mono tabular-nums text-[#162642]">
                        {cmp.relatedComplaintCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">{t.campaigns.representationsTitle}</dt>
                      <dd className="mt-1 text-xl font-bold font-mono tabular-nums text-[#C2590A]">
                        {cmp.representationsCount}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-stone-500">{t.campaigns.affectedAreas}</dt>
                      <dd className="mt-1 text-sm font-medium text-[#162642]">
                        {[...cmp.affectedStates, ...cmp.affectedDistricts].join(' · ') || '—'}
                      </dd>
                    </div>
                  </dl>

                  {cmp.governmentResponseSummary && (
                    <div className="mt-5 pt-4 border-t border-stone-100">
                      <p className="text-xs font-bold text-emerald-800">{t.campaigns.govtResponseTitle}</p>
                      <p className="mt-1 text-sm text-stone-700 leading-relaxed">
                        {cmp.governmentResponseSummary}
                      </p>
                    </div>
                  )}

                  {cmp.latestPublicUpdate && (
                    <p className="mt-3 text-xs text-stone-600">
                      {cmp.latestPublicUpdate} ·{' '}
                      <span className="tabular-nums">{formatTimestamp(cmp.updatedAt, lang)}</span>
                    </p>
                  )}

                  <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between">
                    <Link
                      to={`/janata-helpdesk/report?category=${encodeURIComponent(cmp.categoryId)}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2590A] hover:text-[#A64B08]"
                    >
                      <span>{t.campaigns.reportRelatedCta}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>

                  <SocialShareBar
                    variant="compact"
                    item={{
                      id: cmp.id,
                      title: lang === 'te' ? cmp.titleTe : cmp.titleEn,
                      description: lang === 'te' ? cmp.descriptionTe : cmp.descriptionEn,
                      location: [...cmp.affectedStates, ...cmp.affectedDistricts].join(', '),
                      departmentName: cmp.responsibleLeaderName,
                      categoryLabel: getCategoryLabel(cmp.categoryId),
                      statusLabel: t.campaignStatus[cmp.status] ?? cmp.status,
                      path: '/janata-helpdesk/campaigns',
                    }}
                  />
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
};
