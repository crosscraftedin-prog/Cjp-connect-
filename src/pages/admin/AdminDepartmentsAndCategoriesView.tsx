import React, { useState } from 'react';
import { Building2, FolderKanban, Plus } from 'lucide-react';
import {
  CategoryManagementService,
  DepartmentGuidanceService,
} from '../../services/HelpdeskEcosystemService.ts';
import type {
  DepartmentDirectoryEntry,
  DepartmentSocialHandle,
  HelpdeskCategory,
} from '../../shared/types.ts';

interface Props {
  isNationalAdmin: boolean;
  departments: DepartmentDirectoryEntry[];
  categories: HelpdeskCategory[];
  onRefresh: () => void;
}

export const AdminDepartmentsAndCategoriesView: React.FC<Props> = ({
  isNationalAdmin,
  departments,
  categories,
  onRefresh,
}) => {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Department directory form
  const [deptId, setDeptId] = useState('');
  const [deptCategoryId, setDeptCategoryId] = useState(categories[0]?.id || 'civic_infrastructure');
  const [deptState, setDeptState] = useState('All India');
  const [deptNameEn, setDeptNameEn] = useState('');
  const [deptNameTe, setDeptNameTe] = useState('');
  const [authEn, setAuthEn] = useState('');
  const [authTe, setAuthTe] = useState('');
  const [scopeEn, setScopeEn] = useState('');
  const [scopeTe, setScopeTe] = useState('');
  const [portalUrl, setPortalUrl] = useState('');
  const [helpline, setHelpline] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [socialPlatform, setSocialPlatform] = useState<DepartmentSocialHandle['platform']>('x');
  const [socialHandle, setSocialHandle] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [docsCsv, setDocsCsv] = useState('');
  const [instrEn, setInstrEn] = useState('');
  const [instrTe, setInstrTe] = useState('');
  const [verifiedDate, setVerifiedDate] = useState(new Date().toISOString().slice(0, 10));

  // New Category form
  const [catId, setCatId] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameTe, setCatNameTe] = useState('');
  const [catNameHi, setCatNameHi] = useState('');
  const [subNameEn, setSubNameEn] = useState('');
  const [subNameTe, setSubNameTe] = useState('');

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isNationalAdmin) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const safeId =
        deptId.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || `dept_${Date.now()}`;
      const officialSocialHandles: DepartmentSocialHandle[] = [];
      if (socialHandle.trim() && socialUrl.trim()) {
        if (!socialUrl.trim().startsWith('https://')) {
          throw new Error('Verified official social account URL must start with https://');
        }
        officialSocialHandles.push({
          platform: socialPlatform,
          handle: socialHandle.trim(),
          url: socialUrl.trim(),
          verifiedDate,
        });
      }
      await DepartmentGuidanceService.upsertEntry({
        id: safeId,
        categoryId: deptCategoryId,
        state: deptState,
        departmentNameEn: deptNameEn,
        departmentNameTe: deptNameTe,
        authorityTitleEn: authEn,
        authorityTitleTe: authTe,
        grievanceScopeEn: scopeEn,
        grievanceScopeTe: scopeTe,
        officialPortalUrl: portalUrl.trim() || undefined,
        officialHelpline: helpline.trim() || undefined,
        officialEmail: officialEmail.trim() || undefined,
        officialSocialHandles: officialSocialHandles.length > 0 ? officialSocialHandles : undefined,
        requiredDocuments: docsCsv.split(',').map((d) => d.trim()).filter(Boolean),
        instructionsEn: instrEn,
        instructionsTe: instrTe,
        verifiedDate,
        active: true,
      });
      setDeptId('');
      setDeptNameEn('');
      setDeptNameTe('');
      setAuthEn('');
      setAuthTe('');
      setScopeEn('');
      setScopeTe('');
      setPortalUrl('');
      setHelpline('');
      setOfficialEmail('');
      setSocialHandle('');
      setSocialUrl('');
      setDocsCsv('');
      setInstrEn('');
      setInstrTe('');
      setMsg('Verified department directory entry saved.');
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save department entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isNationalAdmin) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const safeId = catId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      if (safeId.length < 2) throw new Error('Category ID must be at least 2 alphanumeric characters.');
      await CategoryManagementService.upsertCategory({
        id: safeId,
        nameEn: catNameEn,
        nameTe: catNameTe,
        nameHi: catNameHi || catNameEn,
        active: true,
        sortOrder: categories.length + 1,
        subcategories: [
          {
            id: `${safeId}_general`,
            nameEn: subNameEn || 'General Issue',
            nameTe: subNameTe || 'సాధారణ సమస్య',
            nameHi: subNameEn || 'सामान्य समस्या',
          },
        ],
      });
      setCatId('');
      setCatNameEn('');
      setCatNameTe('');
      setCatNameHi('');
      setSubNameEn('');
      setSubNameTe('');
      setMsg(`Configurable department "${catNameEn}" added to jh_categories.`);
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to add category.');
    } finally {
      setBusy(false);
    }
  };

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

      {/* Verified Government Department Directory */}
      <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-[#162642]">
          <Building2 className="w-5 h-5 text-[#C2590A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">
              Verified Government Department Directory ({departments.length})
            </h2>
            <p className="text-xs text-stone-500">
              Powers "Where Should I Go?" (/janata-helpdesk/find-department). Only enter officially verified URLs and helplines.
            </p>
          </div>
        </div>

        <div className="border border-stone-200 rounded-lg divide-y divide-stone-100">
          {departments.map((d) => (
            <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#162642]">
                  {d.departmentNameEn} · {d.departmentNameTe}
                </p>
                <p className="text-stone-500">
                  {d.state} · {d.authorityTitleEn} · Verified {d.verifiedDate}
                  {d.officialHelpline ? ` · Helpline ${d.officialHelpline}` : ''}
                  {d.officialEmail ? ` · ${d.officialEmail}` : ''}
                  {d.officialSocialHandles && d.officialSocialHandles.length > 0
                    ? ` · Handles: ${d.officialSocialHandles.map((h) => h.handle).join(' ')}`
                    : ''}
                </p>
              </div>
              {isNationalAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await DepartmentGuidanceService.upsertEntry({ ...d, active: !d.active });
                      onRefresh();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-2.5 py-1 border border-stone-300 rounded font-medium hover:bg-stone-50 cursor-pointer shrink-0"
                >
                  {d.active ? 'Active (Disable)' : 'Disabled (Enable)'}
                </button>
              )}
            </div>
          ))}
        </div>

        {isNationalAdmin && (
          <form onSubmit={handleSaveDepartment} className="pt-4 border-t border-stone-200 space-y-3">
            <h3 className="text-sm font-bold text-[#162642]">Add Verified Department Guidance Entry</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={deptCategoryId}
                onChange={(e) => setDeptCategoryId(e.target.value)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={deptState}
                onChange={(e) => setDeptState(e.target.value)}
                placeholder="State (or All India) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="date"
                required
                value={verifiedDate}
                onChange={(e) => setVerifiedDate(e.target.value)}
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={deptNameEn}
                onChange={(e) => setDeptNameEn(e.target.value)}
                placeholder="Department Name (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={deptNameTe}
                onChange={(e) => setDeptNameTe(e.target.value)}
                placeholder="Department Name (Telugu) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={authEn}
                onChange={(e) => setAuthEn(e.target.value)}
                placeholder="Responsible Authority (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={authTe}
                onChange={(e) => setAuthTe(e.target.value)}
                placeholder="Responsible Authority (Telugu) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={scopeEn}
                onChange={(e) => setScopeEn(e.target.value)}
                placeholder="Grievance Scope (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={scopeTe}
                onChange={(e) => setScopeTe(e.target.value)}
                placeholder="Grievance Scope (Telugu) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="url"
                value={portalUrl}
                onChange={(e) => setPortalUrl(e.target.value)}
                placeholder="Verified Official Portal URL (https://...)"
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                value={helpline}
                onChange={(e) => setHelpline(e.target.value)}
                placeholder="Verified Official Helpline (Optional)"
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
              <input
                type="email"
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
                placeholder="Verified Official Email (Optional)"
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={socialPlatform}
                  onChange={(e) => setSocialPlatform(e.target.value as DepartmentSocialHandle['platform'])}
                  className="px-2 py-2 text-xs border border-stone-300 rounded-lg bg-white"
                >
                  <option value="x">X</option>
                  <option value="facebook">Facebook</option>
                  <option value="instagram">Instagram</option>
                  <option value="youtube">YouTube</option>
                </select>
                <input
                  type="text"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="Verified @handle"
                  className="px-2.5 py-2 text-xs font-mono border border-stone-300 rounded-lg"
                />
                <input
                  type="url"
                  value={socialUrl}
                  onChange={(e) => setSocialUrl(e.target.value)}
                  placeholder="https://..."
                  className="px-2.5 py-2 text-xs font-mono border border-stone-300 rounded-lg"
                />
              </div>
            </div>
            <input
              type="text"
              value={docsCsv}
              onChange={(e) => setDocsCsv(e.target.value)}
              placeholder="Required Documents (comma separated)"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                required
                value={instrEn}
                onChange={(e) => setInstrEn(e.target.value)}
                placeholder="Filing Instructions (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <textarea
                rows={2}
                required
                value={instrTe}
                onChange={(e) => setInstrTe(e.target.value)}
                placeholder="Filing Instructions (Telugu) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Verified Department Entry</span>
            </button>
          </form>
        )}
      </section>

      {/* Configurable Public Issue Departments (jh_categories) */}
      <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-[#162642]">
          <FolderKanban className="w-5 h-5 text-[#C2590A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">
              Configurable Public Issue Departments ({categories.length})
            </h2>
            <p className="text-xs text-stone-500">
              Add, enable, or disable public issue departments without code changes.
            </p>
          </div>
        </div>

        <div className="border border-stone-200 rounded-lg divide-y divide-stone-100">
          {categories.map((cat) => (
            <div key={cat.id} className="p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-[#162642]">
                  {cat.nameEn} · {cat.nameTe}
                </p>
                <p className="text-stone-500 tabular-nums">
                  ID: <span className="font-mono">{cat.id}</span> · {cat.subcategories.length} subcategories
                </p>
              </div>
              {isNationalAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await CategoryManagementService.toggleCategoryActive(cat.id, !cat.active);
                      onRefresh();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-2.5 py-1 border border-stone-300 rounded font-medium hover:bg-stone-50 cursor-pointer shrink-0"
                >
                  {cat.active ? 'Active (Disable)' : 'Disabled (Enable)'}
                </button>
              )}
            </div>
          ))}
        </div>

        {isNationalAdmin && (
          <form onSubmit={handleAddCategory} className="pt-4 border-t border-stone-200 space-y-3">
            <h3 className="text-sm font-bold text-[#162642]">Add New Public Issue Department</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={catId}
                onChange={(e) => setCatId(e.target.value)}
                placeholder="ID (e.g. agriculture_farmers) *"
                className="px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder="Name (English) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={catNameTe}
                onChange={(e) => setCatNameTe(e.target.value)}
                placeholder="Name (Telugu) *"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                value={catNameHi}
                onChange={(e) => setCatNameHi(e.target.value)}
                placeholder="Name (Hindi)"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={subNameEn}
                onChange={(e) => setSubNameEn(e.target.value)}
                placeholder="Initial Subcategory (English)"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
              <input
                type="text"
                value={subNameTe}
                onChange={(e) => setSubNameTe(e.target.value)}
                placeholder="Initial Subcategory (Telugu)"
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] cursor-pointer"
            >
              Add Configurable Department
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
