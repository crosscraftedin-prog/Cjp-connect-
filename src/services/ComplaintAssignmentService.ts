import type { CjpUser, ComplaintRecord, OrgHierarchyNode, RoutingStatus } from '../shared/types.ts';

export interface ComplaintRoutingResolution {
  stateLeader: CjpUser | null;
  districtLeader: CjpUser | null;
  areaLeader: CjpUser | null;
  primaryAssignee: CjpUser | null;
  routingStatus: RoutingStatus;
  notificationRecipientUids: string[];
  escalationNeeded: boolean;
  reason: string;
}

function norm(value?: string): string {
  return (value || '').trim().toLowerCase();
}

function resolveLeaderFromOrgOrUsers(
  level: 'state' | 'district' | 'area',
  matchValues: string[],
  users: CjpUser[],
  hierarchyNodes: OrgHierarchyNode[],
  scopeCheck?: (u: CjpUser) => boolean
): CjpUser | null {
  const normalizedTargets = matchValues.map(norm).filter(Boolean);
  if (normalizedTargets.length === 0) return null;

  const activeUsersByUid = new Map(users.filter((u) => u.active && u.role !== 'member').map((u) => [u.uid, u]));

  // 1. Check authoritative CJP `org_hierarchy` leadership assignments first
  const matchingNode = hierarchyNodes.find(
    (node) =>
      node.level === level &&
      node.leaderUid &&
      (normalizedTargets.includes(norm(node.name)) || normalizedTargets.includes(norm(node.nameTe)))
  );
  if (matchingNode?.leaderUid) {
    const leader = activeUsersByUid.get(matchingNode.leaderUid);
    if (leader) return leader;
  }

  // 2. Fallback to active CJP `users` records matching role and geographic scope
  const targetRole =
    level === 'state' ? 'state_leader' : level === 'district' ? 'district_leader' : 'area_leader';

  const matchingUser = users.find((u) => {
    if (!u.active || u.role !== targetRole) return false;
    if (scopeCheck && !scopeCheck(u)) return false;
    const fieldVal =
      level === 'state' ? norm(u.state) : level === 'district' ? norm(u.district) : norm(u.area);
    return fieldVal.length > 0 && normalizedTargets.includes(fieldVal);
  });

  return matchingUser || null;
}

/**
 * Resolves State, District, and Local/Area leadership dynamically from existing
 * CJP Connect `org_hierarchy` and `users` records. Never hardcodes leader records.
 *
 * Example: State=Telangana, District=Medchal-Malkajgiri, Constituency=Quthbullapur,
 * Mandal/Village/Locality=Kompally -> routes to Telangana State Leader,
 * Medchal-Malkajgiri District Leader, and Quthbullapur/Kompally Area Leader.
 * If local leader is missing, falls back to District or State leader and marks
 * `routingStatus: 'unassigned'` if no local/district/state leader can accept.
 */
export function resolveComplaintLeadershipRouting(
  complaint: Pick<
    ComplaintRecord,
    'state' | 'district' | 'constituency' | 'mandal' | 'villageLocality' | 'locality'
  >,
  users: CjpUser[],
  hierarchyNodes: OrgHierarchyNode[]
): ComplaintRoutingResolution {
  const stateLeader = resolveLeaderFromOrgOrUsers('state', [complaint.state], users, hierarchyNodes);

  const districtLeader = resolveLeaderFromOrgOrUsers(
    'district',
    [complaint.district],
    users,
    hierarchyNodes,
    (u) => !u.state || norm(u.state) === norm(complaint.state)
  );

  const areaLeader = resolveLeaderFromOrgOrUsers(
    'area',
    [complaint.locality || '', complaint.villageLocality, complaint.mandal, complaint.constituency],
    users,
    hierarchyNodes,
    (u) => !u.district || norm(u.district) === norm(complaint.district)
  );

  const recipientSet = new Set<string>();
  if (stateLeader) recipientSet.add(stateLeader.uid);
  if (districtLeader) recipientSet.add(districtLeader.uid);
  if (areaLeader) recipientSet.add(areaLeader.uid);

  if (areaLeader) {
    return {
      stateLeader,
      districtLeader,
      areaLeader,
      primaryAssignee: areaLeader,
      routingStatus: 'routed',
      notificationRecipientUids: Array.from(recipientSet),
      escalationNeeded: false,
      reason: `Routed to Local Leader (${areaLeader.displayName}), with District & State leadership notified.`,
    };
  }

  if (districtLeader) {
    return {
      stateLeader,
      districtLeader,
      areaLeader: null,
      primaryAssignee: districtLeader,
      routingStatus: 'escalated',
      notificationRecipientUids: Array.from(recipientSet),
      escalationNeeded: true,
      reason: `No Local/Area Leader configured for ${complaint.mandal || complaint.villageLocality}. Routed to District Leader (${districtLeader.displayName}) and flagged for local coverage.`,
    };
  }

  if (stateLeader) {
    return {
      stateLeader,
      districtLeader: null,
      areaLeader: null,
      primaryAssignee: stateLeader,
      routingStatus: 'escalated',
      notificationRecipientUids: Array.from(recipientSet),
      escalationNeeded: true,
      reason: `No Local or District Leader configured for ${complaint.district}. Routed to State Leader (${stateLeader.displayName}).`,
    };
  }

  // Flag as unassigned and alert National Admins
  const nationalAdmins = users.filter((u) => u.active && u.role === 'national_admin');
  nationalAdmins.forEach((a) => recipientSet.add(a.uid));

  return {
    stateLeader: null,
    districtLeader: null,
    areaLeader: null,
    primaryAssignee: null,
    routingStatus: 'unassigned',
    notificationRecipientUids: Array.from(recipientSet),
    escalationNeeded: true,
    reason: `No active State, District, or Local Leader found for ${complaint.district}, ${complaint.state}. Flagged as unassigned for National Admin escalation.`,
  };
}
