import type { ComplaintRecord, HelpdeskSettings } from '../shared/types.ts';

export interface EscalationEvaluation {
  complaintId: string;
  needsEscalation: boolean;
  severity: 'none' | 'approaching' | 'overdue';
  reason: string;
  notifyRoles: ('district_leader' | 'state_leader' | 'national_admin')[];
  hoursElapsed: number;
  thresholdHours: number;
}

export const DEFAULT_ESCALATION_THRESHOLDS = {
  unacceptedEscalationHours: 24,
  localFollowUpOverdueHours: 72,
  districtFollowUpOverdueHours: 120,
};

function extractMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value) || 0;
  if (typeof value === 'object' && value !== null) {
    if ('toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
      return (value as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in value) {
      return Number((value as { seconds: number }).seconds) * 1000;
    }
  }
  return 0;
}

/**
 * Evaluates configurable escalation rules without EVER auto-closing or auto-rejecting a complaint.
 * Triggers escalation recommendations for:
 * 1. Unaccepted complaint past `unacceptedEscalationHours` -> alert District Leader
 * 2. Local leader follow-up overdue -> alert District Leader
 * 3. District leader follow-up overdue -> alert State Leader
 * 4. Explicit nextFollowUpDate or overdueFollowUpAt deadline crossed -> alert next leadership tier
 */
export function evaluateComplaintEscalation(
  complaint: ComplaintRecord,
  settings?: Partial<HelpdeskSettings> | null,
  nowMs: number = Date.now()
): EscalationEvaluation {
  // Terminal or paused states do not trigger escalation alerts
  if (
    complaint.status === 'resolved' ||
    complaint.status === 'closed' ||
    complaint.status === 'rejected' ||
    complaint.status === 'duplicate' ||
    complaint.status === 'on_hold'
  ) {
    return {
      complaintId: complaint.complaintId,
      needsEscalation: false,
      severity: 'none',
      reason: 'Complaint is in a terminal or paused status.',
      notifyRoles: [],
      hoursElapsed: 0,
      thresholdHours: 0,
    };
  }

  const unacceptedThreshold =
    settings?.unacceptedEscalationHours ?? DEFAULT_ESCALATION_THRESHOLDS.unacceptedEscalationHours;
  const localOverdueThreshold =
    settings?.localFollowUpOverdueHours ?? DEFAULT_ESCALATION_THRESHOLDS.localFollowUpOverdueHours;
  const districtOverdueThreshold =
    settings?.districtFollowUpOverdueHours ?? DEFAULT_ESCALATION_THRESHOLDS.districtFollowUpOverdueHours;

  const createdMs = extractMillis(complaint.createdAt);
  const updatedMs = extractMillis(complaint.updatedAt) || createdMs;
  const hoursSinceUpdate = updatedMs > 0 ? Math.max(0, (nowMs - updatedMs) / 3600000) : 0;

  // Case 1: Unaccepted or unassigned complaint
  if (
    complaint.status === 'submitted' ||
    complaint.status === 'under_review' ||
    complaint.status === 'approved' ||
    !complaint.assignedToUid
  ) {
    const hoursOpen = createdMs > 0 ? Math.max(0, (nowMs - createdMs) / 3600000) : hoursSinceUpdate;
    if (hoursOpen >= unacceptedThreshold) {
      return {
        complaintId: complaint.complaintId,
        needsEscalation: true,
        severity: 'overdue',
        reason: `Unaccepted for ${Math.round(hoursOpen)}h (threshold ${unacceptedThreshold}h). Escalate to District & State Leadership.`,
        notifyRoles: ['district_leader', 'state_leader'],
        hoursElapsed: Math.round(hoursOpen),
        thresholdHours: unacceptedThreshold,
      };
    }
    if (hoursOpen >= unacceptedThreshold * 0.75) {
      return {
        complaintId: complaint.complaintId,
        needsEscalation: false,
        severity: 'approaching',
        reason: `Approaching acceptance deadline (${Math.round(hoursOpen)}h / ${unacceptedThreshold}h).`,
        notifyRoles: ['district_leader'],
        hoursElapsed: Math.round(hoursOpen),
        thresholdHours: unacceptedThreshold,
      };
    }
  }

  // Case 2: Explicit next follow-up date or overdue timestamp crossed
  const explicitDeadlineMs =
    extractMillis(complaint.nextFollowUpDate) || extractMillis(complaint.overdueFollowUpAt);
  if (explicitDeadlineMs > 0 && nowMs > explicitDeadlineMs) {
    const hoursPast = Math.max(1, Math.round((nowMs - explicitDeadlineMs) / 3600000));
    const notifyRoles: ('district_leader' | 'state_leader' | 'national_admin')[] =
      complaint.assignedRole === 'area_leader'
        ? ['district_leader']
        : complaint.assignedRole === 'district_leader'
        ? ['state_leader']
        : ['state_leader', 'national_admin'];

    return {
      complaintId: complaint.complaintId,
      needsEscalation: true,
      severity: 'overdue',
      reason: `Follow-up deadline exceeded by ${hoursPast}h. Notify ${notifyRoles.join(', ')}.`,
      notifyRoles,
      hoursElapsed: hoursPast,
      thresholdHours: 0,
    };
  }

  // Case 3: Local leader follow-up overdue
  if (complaint.assignedRole === 'area_leader' && hoursSinceUpdate >= localOverdueThreshold) {
    return {
      complaintId: complaint.complaintId,
      needsEscalation: true,
      severity: 'overdue',
      reason: `No local leader follow-up update for ${Math.round(hoursSinceUpdate)}h (threshold ${localOverdueThreshold}h). Notify District Leader.`,
      notifyRoles: ['district_leader'],
      hoursElapsed: Math.round(hoursSinceUpdate),
      thresholdHours: localOverdueThreshold,
    };
  }

  // Case 4: District leader follow-up overdue
  if (complaint.assignedRole === 'district_leader' && hoursSinceUpdate >= districtOverdueThreshold) {
    return {
      complaintId: complaint.complaintId,
      needsEscalation: true,
      severity: 'overdue',
      reason: `No district leader follow-up update for ${Math.round(hoursSinceUpdate)}h (threshold ${districtOverdueThreshold}h). Notify State Leader.`,
      notifyRoles: ['state_leader'],
      hoursElapsed: Math.round(hoursSinceUpdate),
      thresholdHours: districtOverdueThreshold,
    };
  }

  return {
    complaintId: complaint.complaintId,
    needsEscalation: false,
    severity: 'none',
    reason: 'Within configured follow-up window.',
    notifyRoles: [],
    hoursElapsed: Math.round(hoursSinceUpdate),
    thresholdHours:
      complaint.assignedRole === 'district_leader' ? districtOverdueThreshold : localOverdueThreshold,
  };
}
