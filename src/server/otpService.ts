import crypto from 'crypto';

interface OtpChallenge {
  id: string;
  mobileNormalized: string;
  salt: string;
  codeHashHex: string;
  expiresAt: number;
  attempts: number;
  verified: boolean;
}

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const PROOF_TTL_MS = 30 * 60 * 1000; // 30 minutes to complete form after OTP verification
const MAX_OTP_ATTEMPTS = 5;

const runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.OTP_SIGNING_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : runtimeFallbackSecret;
}

export function normalizeIndianMobile(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(digits)) {
    return digits.slice(3);
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return digits.slice(2);
  }
  if (/^[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  return null;
}

function hashOtpCode(code: string, salt: string): string {
  return crypto.scryptSync(code, salt, 32).toString('hex');
}

function isSafeExternalWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export class CitizenOtpService {
  private readonly challenges = new Map<string, OtpChallenge>();
  private readonly issuedComplaintIds = new Set<string>();

  async createChallenge(rawMobile: string): Promise<{
    challengeId: string;
    mobileNormalized: string;
    expiresInSec: number;
    deliveryMode: 'sms_gateway' | 'preview_verification';
    previewOtp?: string;
  }> {
    const mobileNormalized = normalizeIndianMobile(rawMobile);
    if (!mobileNormalized) {
      throw new Error('INVALID_MOBILE');
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;
    const expiresAt = Date.now() + OTP_TTL_MS;

    this.challenges.set(challengeId, {
      id: challengeId,
      mobileNormalized,
      salt,
      codeHashHex: hashOtpCode(code, salt),
      expiresAt,
      attempts: 0,
      verified: false,
    });

    // Optional external SMS provider integration (non-mandatory)
    const smsUrl = process.env.SMS_PROVIDER_URL?.trim();
    const smsKey = process.env.SMS_PROVIDER_API_KEY?.trim();
    if (smsUrl && smsKey && isSafeExternalWebhookUrl(smsUrl)) {
      try {
        const res = await fetch(smsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${smsKey}`,
          },
          body: JSON.stringify({
            to: `+91${mobileNormalized}`,
            senderId: process.env.SMS_SENDER_ID || 'CJPHLP',
            message: `CJP Janata Helpdesk OTP: ${code}. Valid for 5 minutes.`,
          }),
        });
        if (res.ok) {
          return {
            challengeId,
            mobileNormalized,
            expiresInSec: OTP_TTL_MS / 1000,
            deliveryMode: 'sms_gateway',
          };
        }
      } catch {
        // Fall through gracefully to preview verification if SMS gateway is unreachable
      }
    }

    return {
      challengeId,
      mobileNormalized,
      expiresInSec: OTP_TTL_MS / 1000,
      deliveryMode: 'preview_verification',
      previewOtp: code,
    };
  }

  verifyChallenge(
    challengeId: string,
    rawMobile: string,
    code: string
  ): {
    verified: boolean;
    proofToken?: string;
    mobileNormalized?: string;
    error?: string;
  } {
    const mobileNormalized = normalizeIndianMobile(rawMobile);
    if (!mobileNormalized) {
      return { verified: false, error: 'Invalid mobile number format.' };
    }
    if (!/^\d{6}$/.test(code.trim())) {
      return { verified: false, error: 'OTP must be a 6-digit numeric code.' };
    }

    const challenge = this.challenges.get(challengeId);
    if (!challenge) {
      return { verified: false, error: 'OTP session not found or expired. Request a new OTP.' };
    }
    if (Date.now() > challenge.expiresAt) {
      this.challenges.delete(challengeId);
      return { verified: false, error: 'OTP has expired. Please request a new OTP.' };
    }
    if (challenge.mobileNormalized !== mobileNormalized) {
      return { verified: false, error: 'Mobile number does not match OTP session.' };
    }
    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      this.challenges.delete(challengeId);
      return { verified: false, error: 'Too many failed OTP attempts. Please request a new OTP.' };
    }

    challenge.attempts += 1;
    const candidateHex = hashOtpCode(code.trim(), challenge.salt);
    const expectedBuf = Buffer.from(challenge.codeHashHex, 'hex');
    const candidateBuf = Buffer.from(candidateHex, 'hex');

    if (expectedBuf.length !== candidateBuf.length || !crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
      return {
        verified: false,
        error: `Invalid OTP code. ${Math.max(0, MAX_OTP_ATTEMPTS - challenge.attempts)} attempts remaining.`,
      };
    }

    challenge.verified = true;
    this.challenges.delete(challengeId);

    const proofToken = this.issueVerificationProofToken(mobileNormalized);
    return {
      verified: true,
      proofToken,
      mobileNormalized,
    };
  }

  issueVerificationProofToken(mobileNormalized: string): string {
    const expiresAt = Date.now() + PROOF_TTL_MS;
    const nonce = crypto.randomBytes(8).toString('hex');
    const payload = `${mobileNormalized}.${expiresAt}.${nonce}`;
    const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
    return `${payload}.${sig}`;
  }

  verifyProofToken(token: string, expectedMobileRaw: string): boolean {
    const expectedMobile = normalizeIndianMobile(expectedMobileRaw);
    if (!expectedMobile || typeof token !== 'string') return false;

    const parts = token.split('.');
    if (parts.length !== 4) return false;
    const [mobile, expiresStr, nonce, providedSig] = parts;
    if (mobile !== expectedMobile) return false;

    const expiresAt = Number(expiresStr);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

    const payload = `${mobile}.${expiresStr}.${nonce}`;
    const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');

    if (providedSig.length !== expectedSig.length) return false;
    return crypto.timingSafeEqual(Buffer.from(providedSig, 'hex'), Buffer.from(expectedSig, 'hex'));
  }

  generateUniqueComplaintId(): string {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 20; attempt++) {
      const rand = crypto.randomInt(100000, 1000000);
      const id = `CJP-JH-${year}-${rand}`;
      if (!this.issuedComplaintIds.has(id)) {
        this.issuedComplaintIds.add(id);
        return id;
      }
    }
    const fallback = `CJP-JH-${year}-${String(Date.now()).slice(-6)}`;
    this.issuedComplaintIds.add(fallback);
    return fallback;
  }

  computeTrackingHash(complaintId: string, rawMobile: string): string | null {
    const mobileNormalized = normalizeIndianMobile(rawMobile);
    if (!mobileNormalized) return null;
    // Deterministic SHA-256 hash keyed by complaintId + normalized mobile + project salt
    // so tracking remains consistent across restarts if OTP_SIGNING_SECRET is configured,
    // or stable with project domain binding.
    const domainSalt = process.env.OTP_SIGNING_SECRET?.trim() || 'cjp-janata-helpdesk-tracking-v1';
    return crypto
      .createHmac('sha256', domainSalt)
      .update(`${complaintId.trim().toUpperCase()}:${mobileNormalized}`)
      .digest('hex');
  }

  async dispatchOptionalNotification(payload: {
    mobile?: string;
    channel: 'sms' | 'whatsapp';
    message: string;
  }): Promise<'sent' | 'skipped_unconfigured' | 'failed'> {
    if (!payload.mobile) return 'skipped_unconfigured';
    const normalized = normalizeIndianMobile(payload.mobile);
    if (!normalized) return 'failed';

    if (payload.channel === 'sms') {
      const url = process.env.SMS_PROVIDER_URL?.trim();
      const apiKey = process.env.SMS_PROVIDER_API_KEY?.trim();
      if (!url || !apiKey || !isSafeExternalWebhookUrl(url)) {
        return 'skipped_unconfigured';
      }
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ to: `+91${normalized}`, message: payload.message }),
        });
        return res.ok ? 'sent' : 'failed';
      } catch {
        return 'failed';
      }
    }

    if (payload.channel === 'whatsapp') {
      const url = process.env.WHATSAPP_API_URL?.trim();
      const token = process.env.WHATSAPP_API_TOKEN?.trim();
      if (!url || !token || !isSafeExternalWebhookUrl(url)) {
        return 'skipped_unconfigured';
      }
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: `91${normalized}`,
            type: 'text',
            text: { body: payload.message },
          }),
        });
        return res.ok ? 'sent' : 'failed';
      } catch {
        return 'failed';
      }
    }

    return 'skipped_unconfigured';
  }
}

export const citizenOtpService = new CitizenOtpService();
