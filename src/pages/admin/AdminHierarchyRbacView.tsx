import React, { useState } from 'react';
import {
  deleteOrgHierarchyNode,
  updateCjpUserRbac,
  upsertOrgHierarchyNode,
} from '../../firebase/helpdeskService.ts';
import { GEOGRAPHY_STATES } from '../../shared/geography.ts';
import type { CjpRole, CjpUser, HelpdeskPermission, OrgHierarchyNode } from '../../shared/types.ts';
import { ALL_HELPDESK_PERMISSIONS, ROLE_DEFAULT_PERMISSIONS } from '../../shared/workflow.ts';

interface Props {
  isNationalAdmin: boolean;
  users: CjpUser[];
  orgNodes: OrgHierarchyNode[];
  onRefresh: () => void;
}

export const AdminHierarchyRbacView: React.FC<Props> = ({
  isNationalAdmin,
  users,
  orgNodes,
  onRefresh,
}) => {
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [role, setRole] = useState<CjpRole>('district_leader');
  const [permissions, setPermissions] = useState<HelpdeskPermission[]>([]);
  const [zone, setZone] = useState('South Zone');
  const [stateName, setStateName] = useState('Andhra Pradesh');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [active, setActive] = useState(true);

  // Add Org Hierarchy Node form
  const [nodeLevel, setNodeLevel] = useState<OrgHierarchyNode['level']>('district');
  const [nodeName, setNodeName] = useState('');
  const [nodeNameTe, setNodeNameTe] = useState('');
  const [nodeState, setNodeState] = useState('Andhra Pradesh');
  const [nodeDistrict, setNodeDistrict] = useState('');
  const [nodeLeaderUid, setNodeLeaderUid] = useState('');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const startEditUser = (u: CjpUser) => {
    setEditingUid(u.uid);
    setRole(u.role);
    setPermissions([...(u.helpdeskPermissions || [])]);
    setZone(u.zone || 'South Zone');
    setStateName(u.state || 'Andhra Pradesh');
    setDistrict(u.district || '');
    setArea(u.area || '');
    setActive(u.active);
    setMessage('');
  };

  const togglePerm = (perm: HelpdeskPermission) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUid) return;
    setSaving(true);
    try {
      await updateCjpUserRbac(editingUid, {
        role,
        helpdeskPermissions: permissions,
        zone,
        state: stateName,
        district,
        area,
        active,
      });
      setEditingUid(null);
      setMessage('User role and Janata Helpdesk permissions updated.');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleAddNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nodeName.trim() || !nodeNameTe.trim()) return;
    setSaving(true);
    try {
      const leader = users.find((u) => u.uid === nodeLeaderUid);
      const id = `org_${nodeLevel}_${Date.now()}`;
      await upsertOrgHierarchyNode({
        id,
        level: nodeLevel,
        name: nodeName.trim(),
        nameTe: nodeNameTe.trim(),
        state: nodeState,
        district: nodeDistrict.trim(),
        leaderUid: leader?.uid || '',
        leaderName: leader?.displayName || '',
        ...(leader && leader.role !== 'member' ? { leaderRole: leader.role } : {}),
      });
      setNodeName('');
      setNodeNameTe('');
      setNodeDistrict('');
      setMessage('Organization hierarchy node saved.');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const allDistricts = GEOGRAPHY_STATES.flatMap((s) => s.districts);

  return (
    <div className="space-y-8">
      {message && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {/* Existing CJP Users & Janata Helpdesk RBAC */}
      <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200">
          <h3 className="text-base font-bold text-[#162642]">
            CJP Connect Leadership Roster & Helpdesk RBAC
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Reuses existing CJP Connect accounts. Permissions are enforced both in Firestore Rules and backend routes.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8F7F4] border-b border-stone-200 text-xs text-stone-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Leader</th>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">Geography Scope</th>
                <th className="px-5 py-3 font-semibold">Helpdesk Permissions</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-stone-50">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-[#162642]">{u.displayName}</p>
                    <p className="text-xs text-stone-500 font-mono">{u.email}</p>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#162642]">{u.role}</td>
                  <td className="px-5 py-3 text-xs text-stone-600">
                    {[u.zone, u.state, u.district, u.area].filter(Boolean).join(' · ') || 'National'}
                  </td>
                  <td className="px-5 py-3 text-xs text-stone-600">
                    {u.role === 'national_admin'
                      ? 'All 7 Helpdesk Permissions'
                      : (u.helpdeskPermissions || []).join(', ') || 'None'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {isNationalAdmin && (
                      <button
                        type="button"
                        onClick={() => startEditUser(u)}
                        className="text-xs font-semibold text-[#C2590A] hover:underline cursor-pointer"
                      >
                        Edit RBAC
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {editingUid && isNationalAdmin && (
          <form onSubmit={handleSaveUser} className="p-6 bg-[#F8F7F4] border-t border-stone-200 space-y-4">
            <h4 className="text-sm font-bold text-[#162642]">Edit Role & Geography Scope</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600">Role</label>
                <select
                  value={role}
                  onChange={(e) => {
                    const nextRole = e.target.value as CjpRole;
                    setRole(nextRole);
                    setPermissions([...ROLE_DEFAULT_PERMISSIONS[nextRole]]);
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="national_admin">National Admin</option>
                  <option value="zone_leader">Zone Leader</option>
                  <option value="state_leader">State Leader</option>
                  <option value="district_leader">District Leader</option>
                  <option value="area_leader">Area Leader</option>
                  <option value="social_media_team">Social Media Desk Team (No Citizen PII)</option>
                  <option value="member">Member (No Admin)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">State</label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {GEOGRAPHY_STATES.map((s) => (
                    <option key={s.id} value={s.nameEn}>
                      {s.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">District</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="">All / Not Applicable</option>
                  {allDistricts.map((d) => (
                    <option key={d.id} value={d.nameEn}>
                      {d.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600">Zone</label>
                <input
                  type="text"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">Area / Mandal</label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-stone-600 mb-2">Dedicated Helpdesk Permissions</p>
              <div className="flex flex-wrap gap-3">
                {ALL_HELPDESK_PERMISSIONS.map((perm) => (
                  <label key={perm} className="inline-flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.includes(perm)}
                      onChange={() => togglePerm(perm)}
                      className="accent-[#162642]"
                    />
                    <span className="font-mono">{perm}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#162642] rounded-lg cursor-pointer"
              >
                Save Permissions
              </button>
              <button
                type="button"
                onClick={() => setEditingUid(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 bg-white border border-stone-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Organizational Hierarchy Nodes */}
      <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-bold text-[#162642]">
            Organizational Hierarchy (National → Zone → State → District → Area)
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Leadership units stored in Firestore `org_hierarchy`. Never hardcoded in production.
          </p>
        </div>

        {orgNodes.length === 0 ? (
          <p className="text-sm text-stone-500">No organizational hierarchy nodes recorded yet.</p>
        ) : (
          <div className="divide-y divide-stone-100 border-t border-stone-200 text-sm">
            {orgNodes.map((node) => (
              <div key={node.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono text-stone-500">{node.level}</span>
                  <span className="mx-2 text-stone-300">·</span>
                  <span className="font-semibold text-[#162642]">{node.nameTe}</span>
                  <span className="text-stone-500 text-xs ml-1.5">({node.name})</span>
                  {node.leaderName && (
                    <span className="ml-2 text-xs text-emerald-800">Leader: {node.leaderName}</span>
                  )}
                </div>
                {isNationalAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteOrgHierarchyNode(node.id);
                      onRefresh();
                    }}
                    className="text-xs text-red-700 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {isNationalAdmin && (
          <form onSubmit={handleAddNode} className="pt-4 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={nodeLevel}
              onChange={(e) => setNodeLevel(e.target.value as OrgHierarchyNode['level'])}
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="national">National</option>
              <option value="zone">Zone</option>
              <option value="state">State</option>
              <option value="district">District</option>
              <option value="area">Area / Mandal</option>
            </select>
            <input
              type="text"
              required
              value={nodeName}
              onChange={(e) => setNodeName(e.target.value)}
              placeholder="Unit Name (English)"
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={nodeNameTe}
              onChange={(e) => setNodeNameTe(e.target.value)}
              placeholder="యూనిట్ పేరు (తెలుగు)"
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
            <select
              value={nodeState}
              onChange={(e) => setNodeState(e.target.value)}
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              {GEOGRAPHY_STATES.map((s) => (
                <option key={s.id} value={s.nameEn}>
                  {s.nameEn}
                </option>
              ))}
            </select>
            <select
              value={nodeLeaderUid}
              onChange={(e) => setNodeLeaderUid(e.target.value)}
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="">Assign Leader (Optional)</option>
              {users
                .filter((u) => u.role !== 'member')
                .map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.role})
                  </option>
                ))}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
            >
              Add Hierarchy Unit
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
