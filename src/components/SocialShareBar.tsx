import React, { useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import { useI18n } from '../i18n/index.tsx';
import { generatePublicIssuePosterDataUrl } from '../services/RaiseWithAuthoritiesService.ts';

export interface ShareTargetItem {
  id: string;
  title: string;
  description?: string;
  location?: string;
  departmentName?: string;
  categoryLabel?: string;
  statusLabel?: string;
  brandHeader?: string;
  /** Path starting with `/` e.g. `/janata-helpdesk/complaints/CJP-JH-2026-100101` */
  path: string;
}

export interface SharePayload {
  canonicalUrl: string;
  shareText: string;
  whatsappUrl: string;
  xUrl: string;
  facebookUrl: string;
  telegramUrl: string;
  linkedinUrl: string;
}

export function buildIssueSharePayload(
  item: ShareTargetItem,
  originOverride?: string
): SharePayload {
  const origin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-pre-szo5ehr3gnvoealn7hpp6f-250683003437.asia-southeast1.run.app');

  const normalizedPath = item.path.startsWith('/') ? item.path : `/${item.path}`;
  const canonicalUrl = `${origin.replace(/\/$/, '')}${normalizedPath}`;

  const metaParts = [item.location, item.departmentName].filter(Boolean).join(' · ');
  const headline = `${item.title} (${item.id})`;
  const shareHeader = item.brandHeader || 'CJP Janata Helpdesk – Public Issues, Our Voice';
  const shareText = [
    shareHeader,
    headline,
    metaParts ? metaParts : '',
    `#CJPJanataHelpdesk #PublicAccountability`,
  ]
    .filter(Boolean)
    .join('\n');

  const shortTweet = `${item.title.slice(0, 140)} (${item.id})${
    item.location ? ` · ${item.location}` : ''
  } #CJPJanataHelpdesk`;

  return {
    canonicalUrl,
    shareText,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${canonicalUrl}`)}`,
    xUrl: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shortTweet)}&url=${encodeURIComponent(canonicalUrl)}`,
    facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}&quote=${encodeURIComponent(headline)}`,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(canonicalUrl)}&text=${encodeURIComponent(shareText)}`,
    linkedinUrl: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonicalUrl)}`,
  };
}

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.2h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 19.05 4.9 9.84 9.84 0 0 0 12.04 2Zm5.78 14.08c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.21-4.96-4.41-.15-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.26-.29.58-.36.77-.36h.55c.18 0 .42-.07.66.5.24.58.83 2.02.9 2.17.07.14.12.31.02.5-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

const XGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const FacebookGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.5-3.91 3.78-3.91 1.1 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22C18.34 21.24 22 17.08 22 12.06Z" />
  </svg>
);

const TelegramGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M21.9 4.6c.24-.97-.36-1.36-1.26-1.02L2.88 10.42c-1.21.48-1.2 1.16-.22 1.46l4.55 1.42 10.56-6.66c.5-.31.95-.14.58.19l-8.55 7.72-.33 4.74c.47 0 .68-.22.95-.47l2.27-2.21 4.72 3.49c.87.48 1.5.23 1.72-.81L21.9 4.6Z" />
  </svg>
);

const LinkedInGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
  </svg>
);

const InstagramGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
  </svg>
);

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface SocialShareBarProps {
  item: ShareTargetItem;
  variant?: 'compact' | 'full';
}

export const SocialShareBar: React.FC<SocialShareBarProps> = ({ item, variant = 'compact' }) => {
  const { t } = useI18n();
  const [copiedLink, setCopiedLink] = useState(false);
  const [posterFeedback, setPosterFeedback] = useState(false);
  const payload = buildIssueSharePayload({
    ...item,
    brandHeader: item.brandHeader || `${t.brand.helpdeskTitle} – ${t.brand.teluguHeading}`,
  });

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyLink = async () => {
    const ok = await copyTextSafely(payload.canonicalUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleInstagramPoster = async () => {
    const dataUrl = generatePublicIssuePosterDataUrl({
      complaintId: item.id,
      title: item.title,
      description: item.description || item.title,
      location: item.location || 'India',
      departmentName: item.departmentName || 'Concerned Government Authority',
      categoryLabel: item.categoryLabel || 'Public Issue',
      statusLabel: item.statusLabel || 'Verified Public Record',
    });

    if (dataUrl) {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${item.id}_CJP_Janata_Helpdesk_Poster.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    await copyTextSafely(`${payload.shareText}\n${payload.canonicalUrl}`);
    setPosterFeedback(true);
    window.setTimeout(() => setPosterFeedback(false), 3200);
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    try {
      await navigator.share({
        title: `${item.title} (${item.id})`,
        text: payload.shareText,
        url: payload.canonicalUrl,
      });
    } catch {
      // User dismissed OS share sheet
    }
  };

  const btnBase =
    variant === 'full'
      ? 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-200 rounded-lg bg-white hover:bg-stone-50 hover:border-stone-300 text-[#162642] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-stone-600 hover:text-[#162642] hover:bg-stone-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  if (variant === 'full') {
    return (
      <section
        aria-label={t.share.shareIssue}
        className="bg-white border border-stone-200 rounded-xl p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#162642]">{t.share.shareIssue}</h2>
            <p className="mt-0.5 text-xs text-stone-500">{t.share.shareSubtitle}</p>
          </div>
          {posterFeedback && (
            <span className="text-xs font-semibold text-emerald-700">{t.share.posterCopied}</span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a
            href={payload.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnBase}
            aria-label={`Share ${item.id} on WhatsApp`}
          >
            <WhatsAppGlyph className="w-3.5 h-3.5 text-emerald-700" />
            <span>WhatsApp</span>
          </a>

          <a
            href={payload.xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnBase}
            aria-label={`Share ${item.id} on X`}
          >
            <XGlyph className="w-3.5 h-3.5 text-[#162642]" />
            <span>X (Twitter)</span>
          </a>

          <a
            href={payload.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnBase}
            aria-label={`Share ${item.id} on Facebook`}
          >
            <FacebookGlyph className="w-3.5 h-3.5 text-blue-700" />
            <span>Facebook</span>
          </a>

          <a
            href={payload.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnBase}
            aria-label={`Share ${item.id} on Telegram`}
          >
            <TelegramGlyph className="w-3.5 h-3.5 text-sky-600" />
            <span>Telegram</span>
          </a>

          <a
            href={payload.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnBase}
            aria-label={`Share ${item.id} on LinkedIn`}
          >
            <LinkedInGlyph className="w-3.5 h-3.5 text-sky-800" />
            <span>LinkedIn</span>
          </a>

          <button
            type="button"
            onClick={handleInstagramPoster}
            className={btnBase}
            aria-label={`Download Instagram poster and copy caption for ${item.id}`}
          >
            <InstagramGlyph className="w-3.5 h-3.5 text-rose-700" />
            <span>{t.share.instagramPoster}</span>
            <Download className="w-3 h-3 text-stone-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className={btnBase}
            aria-label={`Copy share link for ${item.id}`}
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span className="text-emerald-700">{t.share.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                <span>{t.share.copyLink}</span>
              </>
            )}
          </button>

          {supportsNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className={btnBase}
              aria-label={`Open device share menu for ${item.id}`}
            >
              <Share2 className="w-3.5 h-3.5 text-[#C2590A]" aria-hidden="true" />
              <span>{t.share.nativeShare}</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  // Compact share bar for cards and tracker rows
  return (
    <div
      className="mt-3 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2"
      aria-label={`${t.share.shareLabel} ${item.id}`}
    >
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-semibold text-stone-400 mr-1 whitespace-nowrap">
          {t.share.shareLabel}:
        </span>

        <a
          href={payload.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={btnBase}
          title="Share on WhatsApp"
          aria-label={`Share ${item.id} on WhatsApp`}
        >
          <WhatsAppGlyph className="w-3.5 h-3.5 text-emerald-700" />
          <span>WhatsApp</span>
        </a>

        <a
          href={payload.xUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={btnBase}
          title="Share on X"
          aria-label={`Share ${item.id} on X`}
        >
          <XGlyph className="w-3 h-3 text-[#162642]" />
          <span>X</span>
        </a>

        <a
          href={payload.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={btnBase}
          title="Share on Facebook"
          aria-label={`Share ${item.id} on Facebook`}
        >
          <FacebookGlyph className="w-3.5 h-3.5 text-blue-700" />
          <span>Facebook</span>
        </a>

        <a
          href={payload.telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={btnBase}
          title="Share on Telegram"
          aria-label={`Share ${item.id} on Telegram`}
        >
          <TelegramGlyph className="w-3.5 h-3.5 text-sky-600" />
          <span>Telegram</span>
        </a>

        <a
          href={payload.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={btnBase}
          title="Share on LinkedIn"
          aria-label={`Share ${item.id} on LinkedIn`}
        >
          <LinkedInGlyph className="w-3.5 h-3.5 text-sky-800" />
          <span>LinkedIn</span>
        </a>

        <button
          type="button"
          onClick={handleInstagramPoster}
          className={btnBase}
          title="Download 1080x1080 Instagram Poster & Copy Caption"
          aria-label={`Share ${item.id} to Instagram with poster`}
        >
          <InstagramGlyph className="w-3.5 h-3.5 text-rose-700" />
          <span>{posterFeedback ? t.share.copied : 'Instagram'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className={btnBase}
          title="Copy Direct Issue Link"
          aria-label={`Copy link for ${item.id}`}
        >
          {copiedLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span className="text-emerald-700">{t.share.copied}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
              <span>{t.share.copyLink}</span>
            </>
          )}
        </button>

        {supportsNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className={btnBase}
            title="Share via Device Menu"
            aria-label={`Share ${item.id} via device menu`}
          >
            <Share2 className="w-3.5 h-3.5 text-[#C2590A]" aria-hidden="true" />
            <span>{t.share.nativeShare}</span>
          </button>
        )}
      </div>

      {posterFeedback && (
        <span className="text-[11px] font-medium text-emerald-700">{t.share.posterCopied}</span>
      )}
    </div>
  );
};
