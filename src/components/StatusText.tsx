import React from 'react';
import type { ComplaintStatus, ComplaintUrgency } from '../shared/types.ts';
import { useI18n } from '../i18n/index.tsx';

const STATUS_COLOR: Record<ComplaintStatus, string> = {
  submitted: 'text-stone-700',
  under_review: 'text-amber-700',
  additional_info_required: 'text-amber-800',
  verified: 'text-[#162642]',
  rejected: 'text-red-700',
  duplicate: 'text-stone-500',
  assigned: 'text-indigo-700',
  raised_with_authorities: 'text-[#C2590A]',
  representation_submitted: 'text-[#162642]',
  awaiting_official_response: 'text-amber-800',
  followup_in_progress: 'text-[#C2590A]',
  action_reported_by_authority: 'text-teal-700',
  resolved_with_evidence: 'text-emerald-700',
  closed: 'text-stone-600',
  // Legacy compatibility
  approved: 'text-[#162642]',
  in_progress: 'text-[#C2590A]',
  awaiting_authority: 'text-amber-800',
  resolved: 'text-emerald-700',
  reopened: 'text-red-700',
  on_hold: 'text-amber-700',
};

const URGENCY_COLOR: Record<ComplaintUrgency, string> = {
  low: 'text-stone-600',
  medium: 'text-[#162642]',
  high: 'text-[#C2590A]',
  critical: 'text-red-700',
};

/**
 * Clean unboxed typographic status label (Zero-Pill Discipline).
 * Always pairs color with explicit translated text for WCAG accessibility.
 */
export const StatusText: React.FC<{ status: ComplaintStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const { t } = useI18n();
  return (
    <span className={`font-semibold ${STATUS_COLOR[status] ?? 'text-stone-700'} ${className}`}>
      {t.status[status] ?? status}
    </span>
  );
};

export const UrgencyText: React.FC<{ urgency: ComplaintUrgency; className?: string }> = ({
  urgency,
  className = '',
}) => {
  const { t } = useI18n();
  return (
    <span className={`font-medium ${URGENCY_COLOR[urgency] ?? 'text-stone-700'} ${className}`}>
      {t.urgency[urgency] ?? urgency}
    </span>
  );
};
