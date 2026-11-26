import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall.ts';
import { useI18n } from '../i18n/index.tsx';

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'light' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useI18n();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const baseClass =
    variant === 'dark'
      ? 'inline-flex items-center gap-1.5 text-xs font-medium text-stone-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 text-xs font-medium text-[#162642] hover:text-[#C2590A] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.pwa.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseClass}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.pwa.installIOS}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-6 border border-stone-200">
              <h3 className="text-base font-semibold text-[#162642]">
                iPhone / iPad లో ఇన్‌స్టాల్ చేయండి
              </h3>
              <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                1. Safari బ్రౌజర్‌లో <strong>Share</strong> బటన్ నొక్కండి.
                <br />
                2. క్రిందికి స్క్రోల్ చేసి <strong>Add to Home Screen</strong> ఎంచుకోండి.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#162642] py-2 text-sm font-medium text-white hover:bg-[#1E3256]"
              >
                మూసివేయండి / Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
