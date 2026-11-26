import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useI18n } from '../i18n/index.tsx';
import type { AppLanguage } from '../shared/types.ts';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';
import { OfflineIndicator } from '../pwa/OfflineIndicator.tsx';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, setLang, t } = useI18n();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Strict 3-Zone Top Bar: 5 concise single-line nav links
  const navItems = [
    { to: '/janata-helpdesk', label: t.nav.helpdesk },
    { to: '/janata-helpdesk/find-department', label: t.nav.findDepartmentShort },
    { to: '/janata-helpdesk/public-issues', label: t.nav.publicIssues },
    { to: '/janata-helpdesk/campaigns', label: t.nav.campaignsShort },
    { to: '/admin/janata-helpdesk', label: t.nav.admin },
  ];

  const isActive = (path: string) =>
    path === '/janata-helpdesk'
      ? location.pathname === path
      : location.pathname.startsWith(path);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#1A1D24]">
      {/* Strict 3-Zone Top Bar Contract: [Brand title, one line] — [5 single-line links] — [1 primary action] */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <Link
            to="/janata-helpdesk"
            className="text-base sm:text-lg font-bold tracking-tight text-[#162642] whitespace-nowrap shrink-0"
          >
            {t.brand.shortTitle}
          </Link>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-stone-600"
          >
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive(item.to)
                    ? 'text-[#162642] border-[#C2590A]'
                    : 'border-transparent hover:text-[#162642] hover:border-stone-300'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/janata-helpdesk/report"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.submitCta}
            </Link>
            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2.5 text-[#162642] rounded-lg border border-stone-200 hover:bg-stone-50"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-1.5">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`block py-2.5 px-3 rounded-lg text-sm font-medium ${
                  isActive(item.to) ? 'bg-stone-100 text-[#162642]' : 'text-stone-700 hover:bg-stone-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/janata-helpdesk/track"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              {t.nav.track}
            </Link>
            <Link
              to="/janata-helpdesk/complaints"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              {t.nav.directory}
            </Link>
            <Link
              to="/janata-helpdesk/report"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-2.5 px-4 mt-2 rounded-lg text-sm font-semibold text-white bg-[#C2590A]"
            >
              {t.nav.submitCta}
            </Link>
          </div>
        )}
      </header>

      {/* Secondary Institutional Utility Bar */}
      <div className="bg-[#162642] text-stone-200 border-b border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <Link to="/" className="text-stone-300 hover:text-white transition-colors whitespace-nowrap">
              {t.nav.connectHome}
            </Link>
            <span aria-hidden="true" className="text-stone-500">·</span>
            <Link
              to="/janata-helpdesk/track"
              className="text-stone-300 hover:text-white transition-colors whitespace-nowrap"
            >
              {t.nav.trackShort}
            </Link>
            <span aria-hidden="true" className="text-stone-500">·</span>
            <Link
              to="/janata-helpdesk/complaints"
              className="text-stone-300 hover:text-white transition-colors whitespace-nowrap"
            >
              {t.nav.directory}
            </Link>
            <span aria-hidden="true" className="text-stone-500">·</span>
            <Link
              to="/janata-helpdesk/about"
              className="text-stone-300 hover:text-white transition-colors whitespace-nowrap"
            >
              {t.nav.about}
            </Link>
            <span aria-hidden="true" className="text-stone-500">·</span>
            <Link
              to="/janata-helpdesk/privacy"
              className="text-stone-300 hover:text-white transition-colors whitespace-nowrap"
            >
              {t.nav.privacy}
            </Link>
            <span aria-hidden="true" className="text-stone-500 hidden sm:inline">·</span>
            <PWAInstallButton variant="dark" />
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Language Selector">
            {(['te', 'en', 'hi'] as AppLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  lang === code
                    ? 'bg-white text-[#162642]'
                    : 'text-stone-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {code === 'te' ? 'తెలుగు' : code === 'en' ? 'English' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-stone-200 mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <p className="font-bold text-[#162642]">{t.brand.helpdeskTitle}</p>
            <p className="mt-1 text-xs font-semibold text-[#C2590A]">{t.brand.tagline}</p>
            <p className="mt-1.5 text-xs font-medium text-[#162642] leading-relaxed">
              {t.brand.corePrinciple}
            </p>
            <p className="mt-2 text-stone-600 leading-relaxed text-xs">{t.hero.disclaimer}</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#162642] text-xs">{t.nav.helpdesk}</p>
            <div className="flex flex-col gap-1.5 text-xs text-stone-600">
              <Link to="/janata-helpdesk/report" className="hover:text-[#162642]">{t.nav.submitCta}</Link>
              <Link to="/janata-helpdesk/track" className="hover:text-[#162642]">{t.nav.track}</Link>
              <Link to="/janata-helpdesk/find-department" className="hover:text-[#162642]">{t.nav.findDepartment}</Link>
              <Link to="/janata-helpdesk/public-issues" className="hover:text-[#162642]">{t.nav.publicIssues}</Link>
              <Link to="/janata-helpdesk/campaigns" className="hover:text-[#162642]">{t.nav.campaigns}</Link>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#162642] text-xs">{t.brand.cjpConnect}</p>
            <div className="flex flex-col gap-1.5 text-xs text-stone-600">
              <Link to="/" className="hover:text-[#162642]">{t.nav.connectHome}</Link>
              <Link to="/janata-helpdesk/complaints" className="hover:text-[#162642]">{t.nav.directory}</Link>
              <Link to="/janata-helpdesk/about" className="hover:text-[#162642]">{t.nav.about}</Link>
              <Link to="/janata-helpdesk/privacy" className="hover:text-[#162642]">{t.nav.privacy}</Link>
              <Link to="/admin/janata-helpdesk" className="hover:text-[#162642]">{t.nav.admin}</Link>
              <div className="pt-1">
                <PWAInstallButton variant="light" />
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-stone-100 py-4 px-4 text-center text-xs text-stone-500">
          © {new Date().getFullYear()} {t.brand.partyName} · {t.brand.cjpConnect}
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
};
