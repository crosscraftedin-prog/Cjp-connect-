import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { StatusText, UrgencyText } from '../components/StatusText.tsx';
import { useI18n } from '../i18n/index.tsx';
import { formatTimestamp, trackCitizenComplaint } from '../firebase/helpdeskService.ts';
import type { ComplaintUpdateRecord, TrackingSnapshot } from '../shared/types.ts';

export const TrackComplaintPage: React.FC = () => {
  const { t, lang } = useI18n();
  const [searchParams] = useSearchParams();
  const [complaintId, setComplaintId] = useState(searchParams.get('id') || '');
  const [mobileNumber, setMobileNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [snapshot, setSnapshot] = useState<TrackingSnapshot | null>(null);
  const [updates, setUpdates] = useState<ComplaintUpdateRecord[]>([]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotFound(false);
    setSnapshot(null);
    setUpdates([]);
    setLoading(true);
    try {
      const res = await trackCitizenComplaint(complaintId, mobileNumber);
      if (!res.snapshot) {
        setNotFound(true);
      } else {
        setSnapshot(res.snapshot);
        setUpdates(res.publicUpdates);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up complaint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#162642]">{t.track.pageTitle}</h1>
        <p className="mt-2 text-sm text-stone-600">{t.track.pageSubtitle}</p>

        <form onSubmit={handleTrack} className="mt-6 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#162642]">{t.track.complaintIdLabel}</label>
              <input
                type="text"
                required
                value={complaintId}
                onChange={(e) => setComplaintId(e.target.value.toUpperCase())}
                placeholder={t.track.complaintIdPlaceholder}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#162642]">{t.track.mobileLabel}</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder={t.track.mobilePlaceholder}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] disabled:opacity-50 cursor-pointer"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? t.track.searching : t.track.searchButton}</span>
          </button>
        </form>

        {notFound && (
          <div className="mt-6 bg-white border border-stone-200 rounded-xl p-6 text-sm text-stone-600">
            {t.track.notFound}
          </div>
        )}

        {snapshot && (
          <div className="mt-8 space-y-6">
            <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-sm font-semibold text-[#162642] tabular-nums">
                  {snapshot.complaintId}
                </span>
                <StatusText status={snapshot.status} className="text-sm" />
              </div>

              <h2 className="mt-3 text-xl font-bold text-[#162642]">{snapshot.title}</h2>

              <dl className="mt-6 divide-y divide-stone-100 text-sm">
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.report.districtLabel.replace(' *', '')}</dt>
                  <dd className="sm:col-span-2 font-medium text-[#162642]">
                    {snapshot.district} · {snapshot.mandal} · {snapshot.villageLocality}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.report.urgencyLabel.replace(' *', '')}</dt>
                  <dd className="sm:col-span-2">
                    <UrgencyText urgency={snapshot.urgency} />
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-stone-500">{t.directory.submittedOn}</dt>
                  <dd className="sm:col-span-2 tabular-nums">{formatTimestamp(snapshot.createdAt, lang)}</dd>
                </div>
                {snapshot.assignedLeaderName && (
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="text-stone-500">{t.track.assignedLeader}</dt>
                    <dd className="sm:col-span-2 font-medium text-[#162642]">{snapshot.assignedLeaderName}</dd>
                  </div>
                )}
                {snapshot.officialGovTrackRef && (
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="text-stone-500">{t.track.govRefLabel}</dt>
                    <dd className="sm:col-span-2 font-mono font-semibold text-emerald-800">
                      {snapshot.officialGovTrackRef}
                      {snapshot.officialGovDepartment ? ` (${snapshot.officialGovDepartment})` : ''}
                    </dd>
                  </div>
                )}
                {snapshot.resolutionSummary && (
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="text-stone-500">{t.track.resolutionLabel}</dt>
                    <dd className="sm:col-span-2 text-emerald-900 leading-relaxed">{snapshot.resolutionSummary}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
              <h3 className="text-base font-bold text-[#162642]">{t.track.timelineTitle}</h3>
              {updates.length === 0 ? (
                <p className="mt-4 text-sm text-stone-500">{t.track.noUpdatesYet}</p>
              ) : (
                <ol className="mt-5 space-y-5">
                  {updates.map((u) => (
                    <li key={u.id} className="border-t border-stone-100 pt-4 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-[#162642]">
                          {u.type === 'official_gov_filing'
                            ? t.track.officialGovBadge
                            : t.track.cjpFollowUpBadge}
                          {u.toStatus ? ` · ${t.status[u.toStatus] ?? u.toStatus}` : ''}
                        </span>
                        <span className="tabular-nums">{formatTimestamp(u.createdAt, lang)}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">{u.message}</p>
                      {u.officialRefNumber && (
                        <p className="mt-1 text-xs font-mono text-emerald-800">
                          {t.track.govRefLabel}: {u.officialRefNumber}
                          {u.officialDepartment ? ` · ${u.officialDepartment}` : ''}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
