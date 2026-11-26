import React, { useMemo, useState } from 'react';
import { AlertTriangle, GitBranch, ShieldAlert } from 'lucide-react';
import { autoRouteComplaint, formatTimestamp } from '../../firebase/helpdeskService.ts';
import { evaluateComplaintEscalation } from '../../services/EscalationService.ts';
import { StatusText, UrgencyText } from '../../components/StatusText.tsx';
import { useI18n } from '../../i18n/index.tsx';
import type {
  CjpUser,
  ComplaintRecord,
  DepartmentFollowupRecord,
  HelpdeskSettings,
  OrgHierarchyNode,
} from '../../shared/types.ts';

interface Props {
  profile: CjpUser;
  complaints: ComplaintRecord[];
  followups: DepartmentFollowupRecord[];
  users: CjpUser[];
  orgNodes: OrgHierarchyNode[];
  settings: HelpdeskSettings | null;
  onSelectComplaint: (c: ComplaintRecord) => void;
  onRefresh: () => void;
}

export const AdminLeadershipDashboard: React.FC<Props> = ({
  profile,
  complaints,
  followups,
  users,
  orgNodes,
  settings,
  onSelectComplaint,
  onRefresh,
}) => {
  const { lang } = useI18n();
  const [routingBusyId, setRoutingBusyId] = useState<string | null>(null);
  const [routingMsg, setRoutingMsg] = useState('');

  const escalations = useMemo(() => {
    return complaints
      .map((c) => ({
        complaint: c,
        eval: evaluateComplaintEscalation(c, settings),
      }))
      .filter((item) => item.eval.needsEscalation || item.eval.severity === 'approaching');
  }, [complaints, settings]);

  const overdueList = useMemo(
    () => escalations.filter((e) => e.eval.needsEscalation),
    [escalations]
  );

  const unassignedComplaints = useMemo(
    () =>
      complaints.filter(
        (c) =>
          !c.assignedToUid &&
          c.status !== 'closed' &&
          c.status !== 'rejected' &&
          c.status !== 'duplicate'
      ),
    [complaints]
  );

  const myAssignedComplaints = useMemo(
    () => complaints.filter((c) => c.assignedToUid === profile.uid),
    [complaints, profile.uid]
  );

  const regionBreakdown = useMemo(() => {
    const groupByState = profile.role === 'national_admin' || profile.role === 'zone_leader';
    const map = new Map<
      string,
      { label: string; total: number; unassigned: number; resolved: number; overdue: number }
    >();
    const overdueIds = new Set(overdueList.map((o) => o.complaint.complaintId));

    for (const c of complaints) {
      const key = groupByState ? c.state : c.district;
      const row = map.get(key) ?? { label: key, total: 0, unassigned: 0, resolved: 0, overdue: 0 };
      row.total += 1;
      if (!c.assignedToUid) row.unassigned += 1;
      if (c.status === 'resolved_with_evidence' || c.status === 'resolved' || c.status === 'closed') {
        row.resolved += 1;
      }
      if (overdueIds.has(c.complaintId)) row.overdue += 1;
      map.set(key, row);
    }
    return {
      heading: groupByState ? 'State-Wise Issue Breakdown' : 'District / Local Issue Breakdown',
      rows: Array.from(map.values()).sort((a, b) => b.total - a.total),
    };
  }, [complaints, profile.role, overdueList]);

  const roleTitle =
    profile.role === 'national_admin'
      ? 'National Admin Command Dashboard (All India)'
      : profile.role === 'social_media_team'
      ? 'CJP Social Media Desk Overview (Verified Public Issues Only)'
      : profile.role === 'state_leader'
      ? `State Leader Dashboard · ${profile.state || 'State Scope'}`
      : profile.role === 'district_leader'
      ? `District Leader Dashboard · ${profile.district || 'District Scope'}`
      : profile.role === 'area_leader'
      ? `Local / Area Leader Dashboard · ${profile.area || profile.district || 'Local Scope'}`
      : `Zone Leader Dashboard · ${profile.zone || 'Zone Scope'}`;

  const handleAutoRoute = async (c: ComplaintRecord) => {
    setRoutingBusyId(c.complaintId);
    setRoutingMsg('');
    try {
      const res = await autoRouteComplaint({
        actor: profile,
        complaint: c,
        users,
        hierarchyNodes: orgNodes,
      });
      setRoutingMsg(`${c.complaintId}: ${res.reason}`);
      onRefresh();
    } catch (err) {
      setRoutingMsg(err instanceof Error ? err.message : 'Auto-routing failed.');
    } finally {
      setRoutingBusyId(null);
    }
  };

  const resolvedCount = complaints.filter(
    (c) => c.status === 'resolved_with_evidence' || c.status === 'resolved' || c.status === 'closed'
  ).length;
  const activeCount = complaints.filter(
    (c) =>
      c.status === 'assigned' ||
      c.status === 'raised_with_authorities' ||
      c.status === 'representation_submitted' ||
      c.status === 'awaiting_official_response' ||
      c.status === 'followup_in_progress' ||
      c.status === 'action_reported_by_authority' ||
      c.status === 'in_progress' ||
      c.status === 'awaiting_authority' ||
      c.status === 'reopened'
  ).length;

  return (
    <div className="space-y-6">
      {/* Role Header & Operational KPI Strip */}
      <section className="bg-white border border-stone-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-stone-200">
          <div>
            <p className="text-xs font-mono text-stone-500">{profile.role}</p>
            <h2 className="text-lg font-bold text-[#162642]">{roleTitle}</h2>
          </div>
          <p className="text-xs text-stone-500">
            Weekly Operating Cycle: Mon Report · Wed Verify · Fri Follow-Up · Sun Public Report
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <p className="text-xs text-stone-500">Scoped Issues</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
              {complaints.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Assigned to Me</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
              {myAssignedComplaints.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Unassigned</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#C2590A]">
              {unassignedComplaints.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Active / Dept Follow-Up</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
              {activeCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Dept Contacts Logged</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#162642]">
              {followups.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Overdue Alerts</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700">
              {overdueList.length}
            </p>
          </div>
        </div>
        <p className="mt-4 pt-3 border-t border-stone-100 text-xs text-stone-500 tabular-nums">
          Verified Resolved / Closed in scope: <strong className="text-emerald-700">{resolvedCount}</strong>
        </p>
      </section>

      {routingMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {routingMsg}
        </div>
      )}

      {/* Escalation Monitor (Never Auto-Closes) */}
      <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#162642]">
              Escalation & Overdue Monitor ({overdueList.length} overdue)
            </h3>
          </div>
          <span className="text-xs text-stone-500">
            Thresholds: Unaccepted {settings?.unacceptedEscalationHours ?? 24}h · Local{' '}
            {settings?.localFollowUpOverdueHours ?? 72}h · District{' '}
            {settings?.districtFollowUpOverdueHours ?? 120}h
          </span>
        </div>

        {escalations.length === 0 ? (
          <p className="px-6 py-6 text-xs text-stone-500">
            All open complaints are currently within configured follow-up deadlines. Complaints are never auto-closed.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {escalations.slice(0, 12).map(({ complaint, eval: ev }) => (
              <div
                key={complaint.complaintId}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#162642] tabular-nums">
                      {complaint.complaintId}
                    </span>
                    <span
                      className={`font-semibold ${
                        ev.severity === 'overdue' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {ev.severity === 'overdue' ? 'OVERDUE' : 'APPROACHING'}
                    </span>
                    <UrgencyText urgency={complaint.urgency} />
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-[#162642] truncate">
                    {complaint.title}
                  </p>
                  <p className="text-xs text-stone-600">{ev.reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectComplaint(complaint)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] shrink-0 cursor-pointer"
                >
                  Open & Escalate
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Unassigned Queue with Automatic Hierarchy Routing */}
      <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#C2590A]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#162642]">
              Automatic Leader Routing Queue ({unassignedComplaints.length} unassigned)
            </h3>
          </div>
          <span className="text-xs text-stone-500">
            Resolves State → District → Local leaders from CJP org_hierarchy & users
          </span>
        </div>

        {unassignedComplaints.length === 0 ? (
          <p className="px-6 py-6 text-xs text-stone-500">
            No unassigned complaints pending routing in your scope.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {unassignedComplaints.slice(0, 12).map((c) => (
              <div
                key={c.complaintId}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <span className="font-mono font-semibold text-[#162642] tabular-nums">
                      {c.complaintId}
                    </span>
                    <StatusText status={c.status} />
                    <span>
                      {c.state} · {c.district} · {c.mandal}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-[#162642] truncate">{c.title}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={routingBusyId === c.complaintId}
                    onClick={() => handleAutoRoute(c)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] disabled:opacity-50 cursor-pointer"
                  >
                    {routingBusyId === c.complaintId ? 'Routing...' : 'Auto-Route Hierarchy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectComplaint(c)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Regional Breakdown & My Assigned Worklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-stone-200">
            <h3 className="text-sm font-bold text-[#162642]">{regionBreakdown.heading}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F4] border-b border-stone-200 text-stone-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Region</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Unassigned</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Overdue</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Resolved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {regionBreakdown.rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                      No regional complaints yet.
                    </td>
                  </tr>
                ) : (
                  regionBreakdown.rows.map((row) => (
                    <tr key={row.label}>
                      <td className="px-4 py-2.5 font-medium text-[#162642]">{row.label}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.total}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#C2590A]">
                        {row.unassigned}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700">
                        {row.overdue}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                        {row.resolved}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#162642]">
              Directly Assigned to Me ({myAssignedComplaints.length})
            </h3>
            <AlertTriangle className="w-4 h-4 text-stone-400" aria-hidden="true" />
          </div>
          {myAssignedComplaints.length === 0 ? (
            <p className="px-5 py-6 text-xs text-stone-500">
              No complaints directly assigned to your account right now.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {myAssignedComplaints.slice(0, 8).map((c) => (
                <button
                  key={c.complaintId}
                  type="button"
                  onClick={() => onSelectComplaint(c)}
                  className="w-full text-left px-5 py-3 hover:bg-stone-50 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span className="font-mono font-semibold text-[#162642] tabular-nums">
                      {c.complaintId}
                    </span>
                    <StatusText status={c.status} />
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-[#162642] truncate">{c.title}</p>
                  <p className="text-xs text-stone-500 tabular-nums">
                    {c.district} · {c.mandal} · Updated {formatTimestamp(c.updatedAt, lang)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
