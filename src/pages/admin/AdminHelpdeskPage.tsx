import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  Database,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Network,
  RefreshCw,
  Settings,
  Share2,
} from 'lucide-react';
import { useAuth } from '../../firebase/AuthContext.tsx';
import {
  fetchAllCjpUsers,
  fetchHelpdeskCategories,
  fetchHelpdeskSettings,
  fetchOrgHierarchy,
  fetchRecentAuditLogs,
  fetchScopedComplaints,
  formatTimestamp,
  runIncrementalTaxonomyMigration,
  saveHelpdeskSettings,
} from '../../firebase/helpdeskService.ts';
import {
  CampaignService,
  CategoryManagementService,
  DepartmentFollowupService,
  DepartmentGuidanceService,
  WeeklyReportService,
} from '../../services/HelpdeskEcosystemService.ts';
import {
  OfficialResponseService,
  SocialMediaDeskService,
} from '../../services/RaiseWithAuthoritiesService.ts';
import { StatusText, UrgencyText } from '../../components/StatusText.tsx';
import { getLocalizedName, useI18n } from '../../i18n/index.tsx';
import type {
  AppLanguage,
  AuditLogRecord,
  CampaignRecord,
  CjpUser,
  ComplaintRecord,
  ComplaintStatus,
  DepartmentDirectoryEntry,
  DepartmentFollowupRecord,
  HelpdeskCategory,
  HelpdeskSettings,
  OfficialResponseRecord,
  OrgHierarchyNode,
  SocialMediaPostRecord,
  WeeklyReportRecord,
} from '../../shared/types.ts';
import {
  normalizeUnicodeSearch,
  PRIMARY_14_STATUSES,
} from '../../shared/workflow.ts';
import { AdminAnalyticsView } from './AdminAnalyticsView.tsx';
import { AdminCampaignsAndWeeklyView } from './AdminCampaignsAndWeeklyView.tsx';
import { AdminComplaintWorkbench } from './AdminComplaintWorkbench.tsx';
import { AdminDepartmentsAndCategoriesView } from './AdminDepartmentsAndCategoriesView.tsx';
import { AdminHierarchyRbacView } from './AdminHierarchyRbacView.tsx';
import { AdminLeadershipDashboard } from './AdminLeadershipDashboard.tsx';
import { AdminSocialMediaDeskView } from './AdminSocialMediaDeskView.tsx';

type AdminTab =
  | 'overview'
  | 'moderation'
  | 'complaints'
  | 'socialDesk'
  | 'campaigns'
  | 'departments'
  | 'analytics'
  | 'hierarchy'
  | 'audit'
  | 'settings';

export const AdminHelpdeskPage: React.FC = () => {
  const { user, cjpProfile, authReady, isLeader, signInWithGoogle, signOut, can } = useAuth();
  const { t, lang, setLang } = useI18n();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);
  const [allAdminCategories, setAllAdminCategories] = useState<HelpdeskCategory[]>([]);
  const [departments, setDepartments] = useState<DepartmentDirectoryEntry[]>([]);
  const [followups, setFollowups] = useState<DepartmentFollowupRecord[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialMediaPostRecord[]>([]);
  const [officialResponses, setOfficialResponses] = useState<OfficialResponseRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReportRecord[]>([]);
  const [users, setUsers] = useState<CjpUser[]>([]);
  const [orgNodes, setOrgNodes] = useState<OrgHierarchyNode[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [settings, setSettings] = useState<HelpdeskSettings | null>(null);

  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | ''>('');
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintRecord | null>(null);
  const [migrationMsg, setMigrationMsg] = useState('');

  // Editable SLA & Escalation settings
  const [slaLow, setSlaLow] = useState(168);
  const [slaMed, setSlaMed] = useState(72);
  const [slaHigh, setSlaHigh] = useState(36);
  const [slaCrit, setSlaCrit] = useState(12);
  const [unacceptedHours, setUnacceptedHours] = useState(24);
  const [localOverdueHours, setLocalOverdueHours] = useState(72);
  const [districtOverdueHours, setDistrictOverdueHours] = useState(120);
  const [autoMod, setAutoMod] = useState(true);

  const loadAdminData = useCallback(async () => {
    if (!cjpProfile || !isLeader) return;
    setLoading(true);
    try {
      const [
        comps,
        cats,
        adminCats,
        deptList,
        fups,
        sPosts,
        oResps,
        cmps,
        wkReports,
        allUsers,
        nodes,
        logs,
        cfg,
      ] = await Promise.all([
        fetchScopedComplaints(cjpProfile),
        fetchHelpdeskCategories(),
        CategoryManagementService.listAllAdminCategories().catch(() => []),
        DepartmentGuidanceService.listAllAdminEntries().catch(() => []),
        DepartmentFollowupService.listAllAdminFollowups(150).catch(() => []),
        SocialMediaDeskService.listAllAdminPosts(200).catch(() => []),
        OfficialResponseService.listAllAdminResponses(200).catch(() => []),
        CampaignService.listAllAdminCampaigns().catch(() => []),
        WeeklyReportService.listAllAdminReports().catch(() => []),
        fetchAllCjpUsers(),
        fetchOrgHierarchy(),
        fetchRecentAuditLogs(),
        fetchHelpdeskSettings(),
      ]);
      setComplaints(comps);
      setCategories(cats);
      setAllAdminCategories(adminCats.length > 0 ? adminCats : cats);
      setDepartments(deptList);
      setFollowups(fups);
      setSocialPosts(sPosts);
      setOfficialResponses(oResps);
      setCampaigns(cmps);
      setWeeklyReports(wkReports);
      setUsers(allUsers);
      setOrgNodes(nodes);
      setAuditLogs(logs);
      setSettings(cfg);
      if (cfg) {
        setSlaLow(cfg.slaHoursLow);
        setSlaMed(cfg.slaHoursMedium);
        setSlaHigh(cfg.slaHoursHigh);
        setSlaCrit(cfg.slaHoursCritical);
        setUnacceptedHours(cfg.unacceptedEscalationHours ?? 24);
        setLocalOverdueHours(cfg.localFollowUpOverdueHours ?? 72);
        setDistrictOverdueHours(cfg.districtFollowUpOverdueHours ?? 120);
        setAutoMod(cfg.autoModerationRequired);
      }
      setSelectedComplaint((prev) =>
        prev ? comps.find((c) => c.complaintId === prev.complaintId) ?? null : null
      );
    } catch (err) {
      console.error('Admin data load error:', err);
    } finally {
      setLoading(false);
    }
  }, [cjpProfile, isLeader]);

  useEffect(() => {
    if (authReady && isLeader) {
      if (cjpProfile?.role === 'social_media_team') {
        setActiveTab('socialDesk');
      }
      loadAdminData();
    }
  }, [authReady, isLeader, cjpProfile?.role, loadAdminData]);

  const moderationQueue = useMemo(
    () =>
      complaints.filter(
        (c) => c.status === 'submitted' || c.status === 'under_review' || c.moderationStatus === 'pending'
      ),
    [complaints]
  );

  const filteredComplaints = useMemo(() => {
    const q = normalizeUnicodeSearch(search);
    return complaints.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      const hay = normalizeUnicodeSearch(
        `${c.complaintId} ${c.title} ${c.district} ${c.mandal} ${c.villageLocality} ${c.assignedLeaderName || ''}`
      );
      return hay.includes(q);
    });
  }, [complaints, search, statusFilter]);

  const getCategoryLabel = (id: string) => {
    const cat = categories.find((c) => c.id === id);
    return cat ? getLocalizedName(cat, lang) : id;
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center text-sm text-stone-500">
        Loading CJP Connect Admin Panel...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-xl p-8 text-center">
          <img
            src="/src/assets/images/cjp_emblem_badge_1795698886346.jpg"
            alt="CJP Emblem"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto rounded-lg object-cover"
          />
          <h1 className="mt-4 text-xl font-bold text-[#162642]">{t.admin.panelTitle}</h1>
          <p className="mt-2 text-sm text-stone-600">{t.admin.signInRequired}</p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="mt-6 w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
          >
            {t.admin.signInButton}
          </button>
          <Link
            to="/janata-helpdesk"
            className="mt-4 inline-block text-xs font-medium text-stone-500 hover:text-[#162642]"
          >
            ← {t.brand.helpdeskTitle}
          </Link>
        </div>
      </div>
    );
  }

  if (!isLeader || !cjpProfile) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-xl p-8 text-center">
          <h1 className="text-xl font-bold text-[#162642]">{t.admin.accessDeniedTitle}</h1>
          <p className="mt-2 text-sm text-stone-600">{t.admin.accessDeniedDesc}</p>
          <p className="mt-3 text-xs font-mono text-stone-500">{user.email}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/janata-helpdesk"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#162642] rounded-lg"
            >
              {t.brand.helpdeskTitle}
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="px-4 py-2 text-sm font-semibold text-stone-700 bg-stone-100 rounded-lg cursor-pointer"
            >
              {t.admin.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const canAccessSocialDesk =
    cjpProfile.role === 'social_media_team' ||
    cjpProfile.role === 'national_admin' ||
    can('helpdesk_social_media') ||
    can('helpdesk_publish') ||
    can('helpdesk_moderate');

  const sidebarItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: t.admin.tabs.overview, icon: LayoutDashboard },
    { id: 'moderation', label: t.admin.tabs.moderation, icon: ClipboardCheck, count: moderationQueue.length },
    { id: 'complaints', label: t.admin.tabs.complaints, icon: FileText, count: complaints.length },
    ...(canAccessSocialDesk
      ? [
          {
            id: 'socialDesk' as AdminTab,
            label: t.admin.tabs.socialDesk,
            icon: Share2,
            count: socialPosts.length,
          },
        ]
      : []),
    { id: 'campaigns', label: t.admin.tabs.campaigns, icon: Megaphone, count: campaigns.length },
    { id: 'departments', label: t.admin.tabs.departments, icon: Building2 },
    ...(can('helpdesk_analytics')
      ? [{ id: 'analytics' as AdminTab, label: t.admin.tabs.analytics, icon: BarChart3 }]
      : []),
    { id: 'hierarchy', label: t.admin.tabs.hierarchy, icon: Network },
    { id: 'audit', label: t.admin.tabs.audit, icon: History },
    ...(cjpProfile.role === 'national_admin'
      ? [{ id: 'settings' as AdminTab, label: t.admin.tabs.settings, icon: Settings }]
      : []),
  ];

  const handleRunMigration = async () => {
    const res = await runIncrementalTaxonomyMigration(cjpProfile.uid);
    setMigrationMsg(
      `Incremental migration completed: ${res.categoriesSeeded} departments seeded, ${res.departmentsSeeded} verified department guidance entries seeded, settings initialized: ${res.settingsInitialized ? 'Yes' : 'Already configured'}.`
    );
    await loadAdminData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveHelpdeskSettings(cjpProfile.uid, {
      defaultLanguage: settings?.defaultLanguage || 'te',
      autoModerationRequired: autoMod,
      maxAttachmentsPerComplaint: 5,
      slaHoursLow: slaLow,
      slaHoursMedium: slaMed,
      slaHoursHigh: slaHigh,
      slaHoursCritical: slaCrit,
      unacceptedEscalationHours: unacceptedHours,
      localFollowUpOverdueHours: localOverdueHours,
      districtFollowUpOverdueHours: districtOverdueHours,
    });
    setMigrationMsg('Helpdesk SLA, escalation deadlines, and moderation settings saved.');
    await loadAdminData();
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex flex-col lg:flex-row">
      {/* Integrated CJP Connect Admin Sidebar */}
      <aside className="w-full lg:w-64 bg-[#162642] text-stone-100 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-white/10">
          <Link to="/" className="text-base font-bold tracking-tight text-white block">
            {t.brand.cjpConnect}
          </Link>
          <p className="mt-1 text-xs text-stone-400">{t.brand.shortTitle}</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-x-auto lg:overflow-visible flex lg:flex-col gap-1">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-white text-[#162642]'
                    : 'text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="text-xs font-mono tabular-nums opacity-75">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 text-xs space-y-3">
          <div>
            <p className="font-semibold text-white truncate">{cjpProfile.displayName}</p>
            <p className="text-stone-400 font-mono truncate">{cjpProfile.role}</p>
            {(cjpProfile.district || cjpProfile.state) && (
              <p className="text-stone-400 truncate">
                {[cjpProfile.state, cjpProfile.district, cjpProfile.area].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Link to="/janata-helpdesk" className="text-stone-300 hover:text-white">
              Public Portal →
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 text-stone-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.admin.signOut}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-stone-200 px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-sm text-stone-500 truncate">
            <span className="font-medium text-stone-400">CJP Admin</span>
            <span className="mx-2">/</span>
            <span className="font-semibold text-[#162642]">
              Janata Helpdesk · {t.admin.tabs[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg">
              {(['te', 'en', 'hi'] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 text-xs font-medium rounded cursor-pointer ${
                    lang === code ? 'bg-white text-[#162642]' : 'text-stone-600'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="p-6 max-w-6xl w-full mx-auto space-y-6">
          {activeTab === 'overview' && (
            <AdminLeadershipDashboard
              profile={cjpProfile}
              complaints={complaints}
              followups={followups}
              users={users}
              orgNodes={orgNodes}
              settings={settings}
              onSelectComplaint={setSelectedComplaint}
              onRefresh={loadAdminData}
            />
          )}

          {activeTab === 'analytics' && can('helpdesk_analytics') && (
            <AdminAnalyticsView complaints={complaints} categories={categories} />
          )}

          {activeTab === 'campaigns' && (
            <AdminCampaignsAndWeeklyView
              actor={cjpProfile}
              canModerate={can('helpdesk_moderate')}
              canPublish={can('helpdesk_publish')}
              campaigns={campaigns}
              weeklyReports={weeklyReports}
              complaints={complaints}
              followups={followups}
              categories={categories}
              onRefresh={loadAdminData}
            />
          )}

          {activeTab === 'departments' && (
            <AdminDepartmentsAndCategoriesView
              isNationalAdmin={cjpProfile.role === 'national_admin'}
              departments={departments}
              categories={allAdminCategories}
              onRefresh={loadAdminData}
            />
          )}

          {activeTab === 'socialDesk' && canAccessSocialDesk && (
            <AdminSocialMediaDeskView
              actor={cjpProfile}
              canApproveOrPublish={can('helpdesk_moderate') || can('helpdesk_publish')}
              canVerifyResolution={can('helpdesk_moderate') || can('helpdesk_close')}
              complaints={complaints}
              socialPosts={socialPosts}
              officialResponses={officialResponses}
              departments={departments}
              categories={categories}
              onRefresh={loadAdminData}
            />
          )}

          {(activeTab === 'moderation' || activeTab === 'complaints') && (
            <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#162642]">
                  {activeTab === 'moderation'
                    ? `${t.admin.tabs.moderation} (${moderationQueue.length})`
                    : `${t.admin.tabs.complaints} (${filteredComplaints.length})`}
                </h2>
                {activeTab === 'complaints' && (
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search ID, title, district..."
                      className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
                    />
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as ComplaintStatus | '')}
                      className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg bg-white"
                    >
                      <option value="">All 14 Statuses</option>
                      {PRIMARY_14_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {t.status[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8F7F4] border-b border-stone-200 text-xs text-stone-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Complaint ID</th>
                      <th className="px-5 py-3 font-semibold">Title & Department</th>
                      <th className="px-5 py-3 font-semibold">Location</th>
                      <th className="px-5 py-3 font-semibold">Urgency</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(activeTab === 'moderation' ? moderationQueue : filteredComplaints).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-sm text-stone-500">
                          No complaints in this queue within your organizational geography.
                        </td>
                      </tr>
                    ) : (
                      (activeTab === 'moderation' ? moderationQueue : filteredComplaints).map((c) => (
                        <tr
                          key={c.complaintId}
                          onClick={() => setSelectedComplaint(c)}
                          className="hover:bg-stone-50 cursor-pointer"
                        >
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-[#162642] tabular-nums whitespace-nowrap">
                            {c.complaintId}
                          </td>
                          <td className="px-5 py-3 max-w-xs">
                            <p className="font-semibold text-[#162642] truncate">{c.title}</p>
                            <p className="text-xs text-stone-500 truncate">
                              {getCategoryLabel(c.categoryId)}
                              {c.isPublic ? ' · Published' : ' · Private'}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-xs text-stone-600 whitespace-nowrap">
                            {c.district} · {c.mandal}
                          </td>
                          <td className="px-5 py-3 text-xs whitespace-nowrap">
                            <UrgencyText urgency={c.urgency} />
                          </td>
                          <td className="px-5 py-3 text-xs whitespace-nowrap">
                            <StatusText status={c.status} />
                          </td>
                          <td className="px-5 py-3 text-xs text-stone-500 text-right tabular-nums whitespace-nowrap">
                            {formatTimestamp(c.createdAt, lang)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'hierarchy' && (
            <AdminHierarchyRbacView
              isNationalAdmin={cjpProfile.role === 'national_admin'}
              users={users}
              orgNodes={orgNodes}
              onRefresh={loadAdminData}
            />
          )}

          {activeTab === 'audit' && (
            <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h2 className="text-base font-bold text-[#162642]">
                  Immutable Append-Only Audit Logs (jh_audit_logs)
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Update and delete operations are unconditionally denied by Firestore Security Rules.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F7F4] border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Timestamp</th>
                      <th className="px-4 py-3 font-semibold">Reference ID</th>
                      <th className="px-4 py-3 font-semibold">Action</th>
                      <th className="px-4 py-3 font-semibold">Actor</th>
                      <th className="px-4 py-3 font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                          No audit logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-2.5 tabular-nums whitespace-nowrap text-stone-500">
                            {formatTimestamp(log.createdAt, lang)}
                          </td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#162642] whitespace-nowrap">
                            {log.complaintId}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[#C2590A] whitespace-nowrap">
                            {log.action}
                          </td>
                          <td className="px-4 py-2.5 text-stone-700 whitespace-nowrap">
                            {log.actorEmail || log.actorRole}
                          </td>
                          <td className="px-4 py-2.5 text-stone-600">{log.details}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'settings' && cjpProfile.role === 'national_admin' && (
            <div className="space-y-6">
              {migrationMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                  {migrationMsg}
                </div>
              )}

              <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#162642]">
                  <Database className="w-4 h-4" aria-hidden="true" />
                  <h3 className="text-base font-bold">Incremental Database Setup Migration</h3>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed max-w-2xl">
                  Initializes the 6 configurable Public Issue Departments in <code className="font-mono">jh_categories</code>, verified Government Department guidance entries in <code className="font-mono">jh_department_directory</code>, and SLA/escalation thresholds in <code className="font-mono">jh_settings</code>. Strictly additive — preserves all existing data and never inserts mock complaints.
                </p>
                <button
                  type="button"
                  onClick={handleRunMigration}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
                >
                  Run Additive Taxonomy & Directory Migration
                </button>
              </section>

              <form onSubmit={handleSaveSettings} className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
                <h3 className="text-base font-bold text-[#162642]">
                  SLA & Escalation Deadlines (Hours — Never Auto-Closes Complaints)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">Low Urgency SLA</label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={slaLow}
                      onChange={(e) => setSlaLow(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">Medium Urgency SLA</label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={slaMed}
                      onChange={(e) => setSlaMed(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">High Urgency SLA</label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={slaHigh}
                      onChange={(e) => setSlaHigh(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">Critical Urgency SLA</label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={slaCrit}
                      onChange={(e) => setSlaCrit(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-stone-100">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">
                      Unaccepted Escalation Alert (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={unacceptedHours}
                      onChange={(e) => setUnacceptedHours(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">
                      Local Leader Follow-Up Overdue (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={localOverdueHours}
                      onChange={(e) => setLocalOverdueHours(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600">
                      District Leader Follow-Up Overdue (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={districtOverdueHours}
                      onChange={(e) => setDistrictOverdueHours(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoMod}
                    onChange={(e) => setAutoMod(e.target.checked)}
                    className="accent-[#162642]"
                  />
                  <span>Require manual moderation before public directory publication</span>
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer"
                >
                  Save Settings
                </button>
              </form>
            </div>
          )}
        </main>
      </div>

      {selectedComplaint && (
        <AdminComplaintWorkbench
          complaint={selectedComplaint}
          leaders={users}
          orgNodes={orgNodes}
          departments={departments}
          categories={categories}
          settings={settings}
          onClose={() => setSelectedComplaint(null)}
          onChanged={loadAdminData}
        />
      )}
    </div>
  );
};
