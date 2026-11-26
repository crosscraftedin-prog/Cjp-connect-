import { resolveZoneForState } from '../shared/geography.ts';
import type { AppLanguage, ComplaintUrgency } from '../shared/types.ts';
import { UPLOAD_CONSTRAINTS, validateAttachmentFile } from '../shared/workflow.ts';
import { normalizeIndianMobile } from './otpService.ts';

export interface ComplaintPrepareInput {
  title: string;
  categoryId: string;
  subcategoryId: string;
  description: string;
  originalLanguage: AppLanguage;
  urgency: ComplaintUrgency;
  state: string;
  district: string;
  constituency: string;
  mandal: string;
  villageLocality: string;
  locality?: string;
  latitude?: number;
  longitude?: number;
  citizenName: string;
  mobileNumber: string;
  email?: string;
  otpProofToken: string;
  privacyConsent: boolean;
  publicPublicationConsent: boolean;
  honeypot?: string;
  formOpenedAtMs?: number;
  attachments?: { name: string; type: string; size: number }[];
}

export function validateComplaintSubmission(body: ComplaintPrepareInput): {
  valid: boolean;
  errors: string[];
  sanitized?: {
    title: string;
    categoryId: string;
    subcategoryId: string;
    description: string;
    originalLanguage: AppLanguage;
    urgency: ComplaintUrgency;
    zone: string;
    state: string;
    district: string;
    constituency: string;
    mandal: string;
    villageLocality: string;
    locality?: string;
    latitude?: number;
    longitude?: number;
    citizenName: string;
    mobileNumber: string;
    email?: string;
    privacyConsent: boolean;
    publicPublicationConsent: boolean;
  };
} {
  const errors: string[] = [];

  // Anti-spam honeypot field check
  if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
    return { valid: false, errors: ['Submission rejected by anti-spam protection.'] };
  }

  // Minimum human dwell check (at least 2 seconds if timestamp provided)
  if (typeof body.formOpenedAtMs === 'number' && Date.now() - body.formOpenedAtMs < 1500) {
    return { valid: false, errors: ['Form submitted too quickly. Please review and try again.'] };
  }

  const title = typeof body.title === 'string' ? body.title.normalize('NFC').trim() : '';
  if (title.length < 5 || title.length > 180) {
    errors.push('Complaint title must be between 5 and 180 characters.');
  }

  const categoryId = typeof body.categoryId === 'string' ? body.categoryId.trim() : '';
  const subcategoryId = typeof body.subcategoryId === 'string' ? body.subcategoryId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(categoryId) || !/^[a-zA-Z0-9_-]{1,64}$/.test(subcategoryId)) {
    errors.push('Valid category and subcategory are required.');
  }

  // Preserve citizen's original submitted Unicode text verbatim (NFC normalized only)
  const description = typeof body.description === 'string' ? body.description.normalize('NFC').trim() : '';
  if (description.length < 15 || description.length > 4000) {
    errors.push('Description must be between 15 and 4000 characters.');
  }

  const originalLanguage: AppLanguage =
    body.originalLanguage === 'en' || body.originalLanguage === 'hi' ? body.originalLanguage : 'te';

  const urgency: ComplaintUrgency = ['low', 'medium', 'high', 'critical'].includes(body.urgency)
    ? body.urgency
    : 'medium';

  const state = typeof body.state === 'string' ? body.state.trim() : '';
  const district = typeof body.district === 'string' ? body.district.trim() : '';
  const constituency = typeof body.constituency === 'string' ? body.constituency.trim() : '';
  const mandal = typeof body.mandal === 'string' ? body.mandal.normalize('NFC').trim() : '';
  const villageLocality = typeof body.villageLocality === 'string' ? body.villageLocality.normalize('NFC').trim() : '';
  const locality =
    typeof body.locality === 'string' && body.locality.trim().length > 0
      ? body.locality.normalize('NFC').trim().slice(0, 120)
      : undefined;

  if (state.length < 2 || state.length > 80) errors.push('State is required.');
  if (district.length < 2 || district.length > 80) errors.push('District is required.');
  if (constituency.length < 2 || constituency.length > 100) errors.push('Constituency is required.');
  if (mandal.length < 2 || mandal.length > 100) errors.push('Mandal or municipality is required.');
  if (villageLocality.length < 2 || villageLocality.length > 120) {
    errors.push('Village, ward, or locality is required.');
  }

  let latitude: number | undefined;
  let longitude: number | undefined;
  if (body.latitude !== undefined && body.latitude !== null && String(body.latitude) !== '') {
    const lat = Number(body.latitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push('Invalid latitude coordinate.');
    } else {
      latitude = Number(lat.toFixed(6));
    }
  }
  if (body.longitude !== undefined && body.longitude !== null && String(body.longitude) !== '') {
    const lng = Number(body.longitude);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push('Invalid longitude coordinate.');
    } else {
      longitude = Number(lng.toFixed(6));
    }
  }

  const citizenName = typeof body.citizenName === 'string' ? body.citizenName.normalize('NFC').trim() : '';
  if (citizenName.length < 2 || citizenName.length > 120) {
    errors.push('Citizen name must be between 2 and 120 characters.');
  }

  const mobileNormalized = normalizeIndianMobile(typeof body.mobileNumber === 'string' ? body.mobileNumber : '');
  if (!mobileNormalized) {
    errors.push('Valid 10-digit Indian mobile number is required.');
  }

  let email: string | undefined;
  if (typeof body.email === 'string' && body.email.trim().length > 0) {
    const trimmedEmail = body.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 254) {
      errors.push('Email address is invalid.');
    } else {
      email = trimmedEmail;
    }
  }

  if (body.privacyConsent !== true) {
    errors.push('Privacy consent is mandatory.');
  }

  if (Array.isArray(body.attachments)) {
    if (body.attachments.length > UPLOAD_CONSTRAINTS.maxFiles) {
      errors.push(`Maximum ${UPLOAD_CONSTRAINTS.maxFiles} attachments allowed.`);
    }
    for (const file of body.attachments) {
      const check = validateAttachmentFile(file);
      if (!check.valid) {
        errors.push(`${file.name}: ${check.error}`);
      }
    }
  }

  if (errors.length > 0 || !mobileNormalized) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      title,
      categoryId,
      subcategoryId,
      description,
      originalLanguage,
      urgency,
      zone: resolveZoneForState(state),
      state,
      district,
      constituency,
      mandal,
      villageLocality,
      ...(locality ? { locality } : {}),
      ...(latitude !== undefined ? { latitude } : {}),
      ...(longitude !== undefined ? { longitude } : {}),
      citizenName,
      mobileNumber: mobileNormalized,
      ...(email ? { email } : {}),
      privacyConsent: true,
      publicPublicationConsent: Boolean(body.publicPublicationConsent),
    },
  };
}
