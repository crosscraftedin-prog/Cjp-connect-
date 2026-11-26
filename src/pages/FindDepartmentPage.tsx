import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, FileCheck2, Phone, Search } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { getLocalizedName, useI18n } from '../i18n/index.tsx';
import { fetchHelpdeskCategories } from '../firebase/helpdeskService.ts';
import { DepartmentGuidanceService } from '../services/HelpdeskEcosystemService.ts';
import { GEOGRAPHY_STATES } from '../shared/geography.ts';
import type { DepartmentDirectoryEntry, HelpdeskCategory } from '../shared/types.ts';

function isSafeExternalUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const FindDepartmentPage: React.FC = () => {
  const { t, lang } = useI18n();
  const [entries, setEntries] = useState<DepartmentDirectoryEntry[]>([]);
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([DepartmentGuidanceService.listPublicEntries(), fetchHelpdeskCategories()])
      .then(([deptEntries, cats]) => {
        if (!active) return;
        setEntries(deptEntries);
        setCategories(cats);
      })
      .catch((err) => console.error('Failed loading department directory:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return entries.filter((entry) => {
      if (selectedCategory && entry.categoryId !== selectedCategory) return false;
      if (selectedState && entry.state !== 'All India' && entry.state !== selectedState) return false;
      if (!q) return true;
      return (
        entry.departmentNameEn.toLowerCase().includes(q) ||
        entry.departmentNameTe.toLowerCase().includes(q) ||
        entry.authorityTitleEn.toLowerCase().includes(q) ||
        entry.authorityTitleTe.toLowerCase().includes(q) ||
        entry.grievanceScopeEn.toLowerCase().includes(q) ||
        entry.grievanceScopeTe.toLowerCase().includes(q) ||
        entry.instructionsEn.toLowerCase().includes(q) ||
        entry.instructionsTe.toLowerCase().includes(q)
      );
    });
  }, [entries, searchText, selectedCategory, selectedState]);

  const getCategoryLabel = (catId: string) => {
    const found = categories.find((c) => c.id === catId);
    return found ? getLocalizedName(found, lang) : catId;
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-stone-500">
            {t.brand.helpdeskTitle} · {t.hero.tertiaryAction}
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#162642]">{t.findDept.pageTitle}</h1>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">{t.findDept.pageSubtitle}</p>
        </div>

        {/* Search & Department Filters */}
        <div className="mt-8 bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t.findDept.searchPlaceholder}
              className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C2590A]/30"
            />
          </div>

          <select
            aria-label={t.findDept.allDepartments}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="md:col-span-3 px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white text-[#162642]"
          >
            <option value="">{t.findDept.allDepartments}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {getLocalizedName(cat, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={t.publicIssues.allStates}
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="md:col-span-3 px-3 py-2.5 text-sm border border-stone-300 rounded-lg bg-white text-[#162642]"
          >
            <option value="">{t.publicIssues.allStates}</option>
            {GEOGRAPHY_STATES.map((st) => (
              <option key={st.id} value={st.nameEn}>
                {lang === 'te' ? `${st.nameTe} (${st.nameEn})` : st.nameEn}
              </option>
            ))}
          </select>
        </div>

        {/* CJP vs Official Government Portal Distinction */}
        <p className="mt-4 text-xs text-stone-500 leading-relaxed">{t.hero.disclaimer}</p>

        {/* Verified Guidance Directory List */}
        <div className="mt-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-56 bg-white border border-stone-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
              <p className="text-sm text-stone-600">{t.findDept.noResults}</p>
              <Link
                to="/janata-helpdesk/report"
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08]"
              >
                <span>{t.findDept.reportToCjpButton}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredEntries.map((entry) => {
                const reportParams = new URLSearchParams();
                reportParams.set('category', entry.categoryId);
                if (entry.subcategoryId) reportParams.set('subcategory', entry.subcategoryId);
                if (entry.state && entry.state !== 'All India') reportParams.set('state', entry.state);

                return (
                  <article
                    key={entry.id}
                    className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="font-medium text-[#162642]">
                          {getCategoryLabel(entry.categoryId)}
                        </span>
                        <span className="tabular-nums">
                          {entry.state} · {t.findDept.verifiedOnLabel}: {entry.verifiedDate}
                        </span>
                      </div>

                      <h2 className="mt-2.5 text-lg font-bold text-[#162642]">
                        {lang === 'te' ? entry.departmentNameTe : entry.departmentNameEn}
                      </h2>
                      <p className="mt-1 text-xs font-semibold text-stone-600">
                        {t.findDept.authorityLabel}:{' '}
                        {lang === 'te' ? entry.authorityTitleTe : entry.authorityTitleEn}
                      </p>

                      <p className="mt-3 text-sm text-stone-700 leading-relaxed">
                        {lang === 'te' ? entry.grievanceScopeTe : entry.grievanceScopeEn}
                      </p>

                      <div className="mt-4 pt-3.5 border-t border-stone-100 space-y-2.5 text-xs">
                        <div>
                          <p className="font-semibold text-[#162642]">{t.findDept.instructionsLabel}</p>
                          <p className="mt-1 text-stone-600 leading-relaxed">
                            {lang === 'te' ? entry.instructionsTe : entry.instructionsEn}
                          </p>
                        </div>

                        {entry.requiredDocuments.length > 0 && (
                          <div>
                            <p className="font-semibold text-[#162642] flex items-center gap-1.5">
                              <FileCheck2 className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                              <span>{t.findDept.documentsLabel}</span>
                            </p>
                            <p className="mt-1 text-stone-600">
                              {entry.requiredDocuments.join(' · ')}
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          {isSafeExternalUrl(entry.officialPortalUrl) && (
                            <a
                              href={entry.officialPortalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#162642] underline underline-offset-2 hover:text-[#C2590A]"
                            >
                              <span>{t.findDept.portalLabel}</span>
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          )}
                          {entry.officialHelpline && (
                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-800">
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {t.findDept.helplineLabel}: {entry.officialHelpline}
                              </span>
                            </span>
                          )}
                          {entry.officialEmail && (
                            <span className="font-mono text-stone-700">{entry.officialEmail}</span>
                          )}
                        </div>

                        {entry.officialSocialHandles && entry.officialSocialHandles.length > 0 && (
                          <div className="pt-2 border-t border-stone-100">
                            <p className="font-semibold text-[#162642]">Verified Official Social Accounts</p>
                            <div className="mt-1 flex flex-wrap gap-3">
                              {entry.officialSocialHandles.map((sh) =>
                                isSafeExternalUrl(sh.url) ? (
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
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-stone-200 flex items-center justify-between gap-3">
                      <Link
                        to={`/janata-helpdesk/report?${reportParams.toString()}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2590A] hover:text-[#A64B08]"
                      >
                        <span>{t.findDept.reportToCjpButton}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-10 bg-white border border-stone-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-stone-700 max-w-2xl">{t.findDept.cjpSupportNote}</p>
          <Link
            to="/janata-helpdesk/report"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] whitespace-nowrap shrink-0"
          >
            <span>{t.hero.primaryAction}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
};
