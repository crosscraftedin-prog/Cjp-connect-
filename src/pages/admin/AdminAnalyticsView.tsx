import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getLocalizedName, useI18n } from '../../i18n/index.tsx';
import { toMillis } from '../../firebase/helpdeskService.ts';
import type { ComplaintRecord, HelpdeskCategory } from '../../shared/types.ts';

interface Props {
  complaints: ComplaintRecord[];
  categories: HelpdeskCategory[];
}

export const AdminAnalyticsView: React.FC<Props> = ({ complaints, categories }) => {
  const { t, lang } = useI18n();

  const metrics = useMemo(() => {
    const now = Date.now();
    const total = complaints.length;
    const newSubmissions = complaints.filter((c) => c.status === 'submitted').length;
    const pendingReviews = complaints.filter(
      (c) => c.moderationStatus === 'pending' || c.status === 'under_review'
    ).length;
    const assigned = complaints.filter((c) => c.status === 'assigned').length;
    const inProgress = complaints.filter((c) =>
      [
        'raised_with_authorities',
        'representation_submitted',
        'awaiting_official_response',
        'followup_in_progress',
        'action_reported_by_authority',
        'in_progress',
        'awaiting_authority',
      ].includes(c.status)
    ).length;
    const resolved = complaints.filter(
      (c) => c.status === 'resolved_with_evidence' || c.status === 'resolved' || c.status === 'closed'
    ).length;
    const reopened = complaints.filter((c) => c.status === 'reopened').length;
    const overdue = complaints.filter((c) => {
      if (['resolved_with_evidence', 'resolved', 'closed', 'rejected', 'duplicate'].includes(c.status)) {
        return false;
      }
      const dueMs = toMillis(c.overdueFollowUpAt);
      if (dueMs > 0) return dueMs < now;
      // Fallback SLA: open > 72 hours without resolution
      const createdMs = toMillis(c.createdAt);
      return createdMs > 0 && now - createdMs > 72 * 3600 * 1000;
    }).length;

    return {
      total,
      newSubmissions,
      pendingReviews,
      assigned,
      inProgress,
      resolved,
      reopened,
      overdue,
    };
  }, [complaints]);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of complaints) {
      map.set(c.categoryId, (map.get(c.categoryId) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([catId, count]) => {
        const cat = categories.find((x) => x.id === catId);
        return {
          name: cat ? getLocalizedName(cat, lang) : catId,
          count,
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [complaints, categories, lang]);

  const districtData = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of complaints) {
      map.set(c.district, (map.get(c.district) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([district, count]) => ({ name: district, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [complaints]);

  const kpiCards = [
    { label: t.admin.metrics.total, value: metrics.total, tone: 'text-[#162642]' },
    { label: t.admin.metrics.newSubmissions, value: metrics.newSubmissions, tone: 'text-[#162642]' },
    { label: t.admin.metrics.pendingReviews, value: metrics.pendingReviews, tone: 'text-amber-700' },
    { label: t.admin.metrics.assigned, value: metrics.assigned, tone: 'text-indigo-700' },
    { label: t.admin.metrics.inProgress, value: metrics.inProgress, tone: 'text-[#C2590A]' },
    { label: t.admin.metrics.resolved, value: metrics.resolved, tone: 'text-emerald-700' },
    { label: t.admin.metrics.reopened, value: metrics.reopened, tone: 'text-red-700' },
    { label: t.admin.metrics.overdue, value: metrics.overdue, tone: 'text-red-700' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => (
          <div key={kpi.label} className="bg-white border border-stone-200 rounded-xl p-5">
            <p className="text-xs text-stone-500">{kpi.label}</p>
            <p className={`mt-1.5 text-3xl font-bold font-mono tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6">
          <h3 className="text-sm font-bold text-[#162642]">Category-Wise Grievances</h3>
          {categoryData.length === 0 ? (
            <p className="mt-6 text-sm text-stone-500">No complaints within your scope yet.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ left: 16, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DC" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#162642" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-6">
          <h3 className="text-sm font-bold text-[#162642]">District-Wise Grievances</h3>
          {districtData.length === 0 ? (
            <p className="mt-6 text-sm text-stone-500">No district statistics available yet.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtData} margin={{ bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DC" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#C2590A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
