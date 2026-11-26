import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { Search } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { SocialShareBar } from '../components/SocialShareBar.tsx';
import { StatusText, UrgencyText } from '../components/StatusText.tsx';
import { getLocalizedName, useI18n } from '../i18n/index.tsx';
import {
  fetchHelpdeskCategories,
  fetchPublicDirectory,
  formatTimestamp,
} from '../firebase/helpdeskService.ts';
import { GEOGRAPHY_STATES } from '../shared/geography.ts';
import {
  getLocalizedComplaintDescription,
  getLocalizedComplaintTitle,
} from '../shared/demoPublicIssues.ts';
import { normalizeUnicodeSearch, PUBLIC_ELIGIBLE_STATUSES } from '../shared/workflow.ts';
import type { HelpdeskCategory, PublicComplaintDTO } from '../shared/types.ts';

export const PublicDirectoryPage: React.FC = () => {
  const { t, lang } = useI18n();
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);
  const [items, setItems] = useState<PublicComplaintDTO[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<PublicComplaintDTO['status'] | ''>('');

  const allDistricts = GEOGRAPHY_STATES.flatMap((s) => s.districts);

  useEffect(() => {
    fetchHelpdeskCategories().then(setCategories);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicDirectory({
      categoryId: categoryFilter || undefined,
      district: districtFilter || undefined,
      status: statusFilter || undefined,
      pageSize: 12,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setCursor(res.lastDoc);
        setHasMore(res.hasMore);
      })
      .catch((err) => console.error('Public directory fetch error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryFilter, districtFilter, statusFilter]);

  const handleLoadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const res = await fetchPublicDirectory({
        categoryId: categoryFilter || undefined,
        district: districtFilter || undefined,
        status: statusFilter || undefined,
        pageSize: 12,
        cursor,
      });
      setItems((prev) => [...prev, ...res.items]);
      setCursor(res.lastDoc);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = normalizeUnicodeSearch(searchText);
    if (!q) return items;
    return items.filter((item) => {
      const haystack = normalizeUnicodeSearch(
        `${item.complaintId} ${item.title} ${item.titleEn || ''} ${item.titleHi || ''} ${item.publicDescription} ${item.publicDescriptionEn || ''} ${item.district} ${item.mandal} ${item.villageLocality}`
      );
      return haystack.includes(q);
    });
  }, [items, searchText]);

  const getCategoryName = (id: string) => {
    const cat = categories.find((c) => c.id === id);
    return cat ? getLocalizedName(cat, lang) : id;
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#162642]">{t.directory.pageTitle}</h1>
            <p className="mt-1.5 text-sm text-stone-600">{t.directory.pageSubtitle}</p>
          </div>
          <Link
            to="/janata-helpdesk/report"
            className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] whitespace-nowrap shrink-0"
          >
            {t.nav.submitCta}
          </Link>
        </div>

        <p className="mt-4 text-xs text-stone-500">{t.directory.privacyNote}</p>

        {/* Search & Filter Bar */}
        <div className="mt-6 bg-white border border-stone-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t.directory.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
          >
            <option value="">{t.directory.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {getLocalizedName(cat, lang)}
              </option>
            ))}
          </select>

          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
          >
            <option value="">{t.directory.allDistricts}</option>
            {allDistricts.map((d) => (
              <option key={d.id} value={d.nameEn}>
                {lang === 'te' ? `${d.nameTe} (${d.nameEn})` : d.nameEn}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PublicComplaintDTO['status'] | '')}
            className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
          >
            <option value="">{t.directory.allStatuses}</option>
            {PUBLIC_ELIGIBLE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t.status[st]}
              </option>
            ))}
          </select>
        </div>

        {/* Paginated Public DTO List */}
        <div className="mt-6">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 bg-white border border-stone-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-12 text-center">
              <p className="text-sm text-stone-600">{t.directory.noResults}</p>
            </div>
          ) : (
            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200">
              {filteredItems.map((item) => {
                const localizedTitle = getLocalizedComplaintTitle(item, lang);
                const localizedDesc = getLocalizedComplaintDescription(item, lang);
                return (
                <article key={item.complaintId} className="p-5 sm:p-6 hover:bg-stone-50/70 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#162642] tabular-nums">
                        {item.complaintId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getCategoryName(item.categoryId)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.district}, {item.mandal} ({item.villageLocality})
                      </span>
                    </div>
                    <StatusText status={item.status} />
                  </div>

                  <h2 className="mt-2 text-lg font-semibold text-[#162642]">
                    <Link
                      to={`/janata-helpdesk/complaints/${item.complaintId}`}
                      className="hover:text-[#C2590A] transition-colors"
                    >
                      {localizedTitle}
                    </Link>
                  </h2>

                  <p className="mt-1.5 text-sm text-stone-600 line-clamp-2 leading-relaxed">
                    {localizedDesc}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <UrgencyText urgency={item.urgency} />
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t.directory.submittedOn}: {formatTimestamp(item.submittedAt, lang)}
                      </span>
                      {item.officialGovTrackRef && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-emerald-800">
                            Gov Ref: {item.officialGovTrackRef}
                          </span>
                        </>
                      )}
                    </div>
                    <Link
                      to={`/janata-helpdesk/complaints/${item.complaintId}`}
                      className="font-semibold text-[#162642] hover:text-[#C2590A]"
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
                      categoryLabel: getCategoryName(item.categoryId),
                      statusLabel: t.status[item.status] ?? item.status,
                      path: `/janata-helpdesk/complaints/${item.complaintId}`,
                    }}
                  />
                </article>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="mt-6 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="px-5 py-2.5 text-sm font-semibold text-[#162642] bg-white border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
              >
                {t.directory.loadMore}
              </button>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
};
