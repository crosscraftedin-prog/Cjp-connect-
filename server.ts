import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { citizenOtpService, normalizeIndianMobile } from './src/server/otpService.ts';
import { otpRateLimiter, submitRateLimiter, trackRateLimiter } from './src/server/rateLimit.ts';
import { validateComplaintSubmission } from './src/server/validation.ts';
import { verifyFirebaseIdToken } from './src/server/firebaseToken.ts';
import {
  COMPLAINT_ID_REGEX,
  UPLOAD_CONSTRAINTS,
  canPerformTransition,
  validateAttachmentFile,
} from './src/shared/workflow.ts';
import type { CjpUser, ComplaintStatus } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Hardened HTTP security headers (iframe-safe for AI Studio preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // 1. Safe public module configuration (zero secrets exposed)
  app.get('/api/janata-helpdesk/config', (_req, res) => {
    res.json({
      smsGatewayConfigured: Boolean(process.env.SMS_PROVIDER_URL && process.env.SMS_PROVIDER_API_KEY),
      whatsappGatewayConfigured: Boolean(process.env.WHATSAPP_API_URL && process.env.WHATSAPP_API_TOKEN),
      uploadLimits: {
        maxFiles: UPLOAD_CONSTRAINTS.maxFiles,
        maxImageBytes: UPLOAD_CONSTRAINTS.maxImageBytes,
        maxDocumentBytes: UPLOAD_CONSTRAINTS.maxDocumentBytes,
        maxVideoBytes: UPLOAD_CONSTRAINTS.maxVideoBytes,
      },
    });
  });

  // 2. Request Independent Citizen OTP (Rate-limited per IP and per mobile)
  app.post('/api/janata-helpdesk/otp/request', async (req, res) => {
    try {
      const ip = getClientIp(req);
      const rawMobile = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber : '';
      const normalized = normalizeIndianMobile(rawMobile);
      if (!normalized) {
        res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
        return;
      }

      const ipCheck = otpRateLimiter.check(`otp_ip:${ip}`, 12, 15 * 60 * 1000);
      if (!ipCheck.allowed) {
        res.status(429).json({
          error: `Too many OTP requests. Retry in ${ipCheck.retryAfterSec} seconds.`,
        });
        return;
      }

      const mobileCheck = otpRateLimiter.check(`otp_mob:${normalized}`, 5, 15 * 60 * 1000);
      if (!mobileCheck.allowed) {
        res.status(429).json({
          error: `OTP rate limit reached for this number. Retry in ${mobileCheck.retryAfterSec} seconds.`,
        });
        return;
      }

      const challenge = await citizenOtpService.createChallenge(normalized);
      res.json({
        challengeId: challenge.challengeId,
        expiresInSec: challenge.expiresInSec,
        deliveryMode: challenge.deliveryMode,
        ...(challenge.previewOtp ? { previewOtp: challenge.previewOtp } : {}),
      });
    } catch {
      res.status(500).json({ error: 'Failed to issue OTP verification challenge.' });
    }
  });

  // 3. Verify Citizen OTP and issue signed proof token
  app.post('/api/janata-helpdesk/otp/verify', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId : '';
    const mobileNumber = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';

    const result = citizenOtpService.verifyChallenge(challengeId, mobileNumber, code);
    if (!result.verified) {
      res.status(400).json({ error: result.error || 'OTP verification failed.' });
      return;
    }

    res.json({
      verified: true,
      proofToken: result.proofToken,
      mobileNormalized: result.mobileNormalized,
    });
  });

  // 4. Validate Upload Metadata Before Firebase Storage Upload
  app.post('/api/janata-helpdesk/uploads/validate', (req, res) => {
    const files = Array.isArray(req.body?.files) ? req.body.files : [];
    if (files.length === 0 || files.length > UPLOAD_CONSTRAINTS.maxFiles) {
      res.status(400).json({
        error: `Please upload between 1 and ${UPLOAD_CONSTRAINTS.maxFiles} files.`,
      });
      return;
    }
    const results = files.map((file: { name: string; type: string; size: number }) => ({
      name: String(file?.name || ''),
      ...validateAttachmentFile({
        name: String(file?.name || ''),
        type: String(file?.type || ''),
        size: Number(file?.size || 0),
      }),
    }));
    const invalid = results.find((r: { valid: boolean }) => !r.valid);
    if (invalid) {
      res.status(400).json({ valid: false, error: invalid.error, results });
      return;
    }
    res.json({ valid: true, results });
  });

  // 5. Server-Side Complaint Preparation: Validates 4 Steps + OTP Proof + Generates Trusted Complaint ID & Tracking Hash
  app.post('/api/janata-helpdesk/complaints/prepare', (req, res) => {
    const ip = getClientIp(req);
    const ipCheck = submitRateLimiter.check(`submit_ip:${ip}`, 15, 60 * 60 * 1000);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Submission rate limit exceeded. Retry in ${ipCheck.retryAfterSec} seconds.`,
      });
      return;
    }

    const validation = validateComplaintSubmission(req.body);
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.errors[0], errors: validation.errors });
      return;
    }

    const proofToken = typeof req.body?.otpProofToken === 'string' ? req.body.otpProofToken : '';
    if (!citizenOtpService.verifyProofToken(proofToken, validation.sanitized.mobileNumber)) {
      res.status(403).json({ error: 'Citizen OTP verification is missing or expired. Please verify OTP again.' });
      return;
    }

    const complaintId = citizenOtpService.generateUniqueComplaintId();
    const trackingCodeHash = citizenOtpService.computeTrackingHash(
      complaintId,
      validation.sanitized.mobileNumber
    );

    if (!trackingCodeHash) {
      res.status(500).json({ error: 'Unable to generate secure tracking token.' });
      return;
    }

    res.json({
      complaintId,
      trackingCodeHash,
      sanitized: validation.sanitized,
    });
  });

  // 6. Secure Anti-IDOR Citizen Tracking Hash Resolver
  app.post('/api/janata-helpdesk/track/resolve', (req, res) => {
    const ip = getClientIp(req);
    const ipCheck = trackRateLimiter.check(`track_ip:${ip}`, 30, 15 * 60 * 1000);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Too many lookup attempts. Retry in ${ipCheck.retryAfterSec} seconds.`,
      });
      return;
    }

    const complaintId =
      typeof req.body?.complaintId === 'string' ? req.body.complaintId.trim().toUpperCase() : '';
    const mobileNumber = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber : '';

    if (!COMPLAINT_ID_REGEX.test(complaintId)) {
      res.status(400).json({ error: 'Invalid Complaint ID format (expected CJP-JH-YYYY-XXXXXX).' });
      return;
    }

    const trackingHash = citizenOtpService.computeTrackingHash(complaintId, mobileNumber);
    if (!trackingHash) {
      res.status(400).json({ error: 'Please enter a valid 10-digit registered mobile number.' });
      return;
    }

    res.json({
      complaintId,
      trackingHash,
    });
  });

  // 7. Authenticated Server-Side Workflow Transition & RBAC Verification
  app.post('/api/janata-helpdesk/workflow/validate-transition', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const verified = await verifyFirebaseIdToken(token);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Invalid or unverified Firebase ID token.' });
      return;
    }

    const actor = req.body?.actor as CjpUser | undefined;
    const complaint = req.body?.complaint as {
      status: ComplaintStatus;
      zone: string;
      state: string;
      district: string;
      mandal: string;
      villageLocality: string;
    } | undefined;
    const targetStatus = req.body?.targetStatus as ComplaintStatus | undefined;

    if (!actor || actor.uid !== verified.uid || !complaint || !targetStatus) {
      res.status(400).json({ error: 'Invalid transition verification payload.' });
      return;
    }

    const check = canPerformTransition(actor, complaint, targetStatus);
    if (!check.allowed) {
      res.status(403).json({ allowed: false, error: check.reason });
      return;
    }
    res.json({ allowed: true });
  });

  // 8. Authenticated Optional SMS / WhatsApp Notification Dispatch
  app.post('/api/janata-helpdesk/notifications/dispatch', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const verified = await verifyFirebaseIdToken(token);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Invalid or unverified Firebase ID token.' });
      return;
    }

    const channel = req.body?.channel === 'whatsapp' ? 'whatsapp' : 'sms';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile : undefined;
    const message = typeof req.body?.message === 'string' ? req.body.message.slice(0, 500) : '';

    if (!message) {
      res.status(400).json({ error: 'Notification message is required.' });
      return;
    }

    const deliveryStatus = await citizenOtpService.dispatchOptionalNotification({
      mobile,
      channel,
      message,
    });
    res.json({ deliveryStatus });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CJP Connect & Janata Helpdesk running on http://0.0.0.0:${port}`);
  });
}

// Only start listener when executed directly (allows Vitest to import createApp)
if (process.env.VITEST !== 'true') {
  startServer();
}
