import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, FileText, ShieldCheck, Users } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { useI18n } from '../i18n/index.tsx';

export const CjpConnectHomePage: React.FC = () => {
  const { t, lang } = useI18n();

  const modules = [
    {
      index: '01.',
      title: lang === 'te' ? 'CJP జనతా హెల్ప్‌డెస్క్' : 'CJP Janata Helpdesk',
      desc:
        lang === 'te'
          ? 'సభ్యత్వం అవసరం లేకుండా ప్రతి పౌరుడు తమ ప్రాంత సమస్యను నమోదు చేసి, పారదర్శకంగా ట్రాక్ చేసుకునే ప్రజా సహాయ వేదిక.'
          : 'Open public citizen grievance portal with Telugu-first reporting, OTP verification, 12-stage tracking, and moderated public transparency.',
      to: '/janata-helpdesk',
      cta: lang === 'te' ? 'హెల్ప్‌డెస్క్ తెరవండి' : 'Open Janata Helpdesk',
      icon: FileText,
    },
    {
      index: '02.',
      title: lang === 'te' ? 'CJP అడ్మిన్ & సంస్థాగత RBAC' : 'CJP Admin & Organizational RBAC',
      desc:
        lang === 'te'
          ? 'జాతీయ, జోన్, రాష్ట్ర, జిల్లా మరియు ఏరియా నాయకత్వం కోసం ఏకీకృత మోడరేషన్, కేటాయింపు, విశ్లేషణ మరియు ఆడిట్ ప్యానెల్.'
          : 'Unified National, Zone, State, District, and Area administration panel with geographic permissions, analytics, and immutable audit logs.',
      to: '/admin/janata-helpdesk',
      cta: lang === 'te' ? 'అడ్మిన్ ప్యానెల్' : 'Open Admin Panel',
      icon: ShieldCheck,
    },
    {
      index: '03.',
      title: lang === 'te' ? 'ప్రజా ఫిర్యాదుల జాబితా' : 'Public Grievance Directory',
      desc:
        lang === 'te'
          ? 'వ్యక్తిగత వివరాలు తొలగించి ప్రచురించిన ఆమోదించిన ప్రజా సమస్యలు మరియు ధృవీకరించిన పరిష్కార ఆధారాలు.'
          : 'Browse moderated public grievances by district, category, and status with strict PII redaction and verified resolution records.',
      to: '/janata-helpdesk/complaints',
      cta: lang === 'te' ? 'జాబితా చూడండి' : 'Browse Directory',
      icon: Users,
    },
  ];

  const tiers = [
    { level: '01', en: 'National', te: 'జాతీయ స్థాయి' },
    { level: '02', en: 'Zone', te: 'జోన్ స్థాయి' },
    { level: '03', en: 'State', te: 'రాష్ట్ర స్థాయి' },
    { level: '04', en: 'District', te: 'జిల్లా స్థాయి' },
    { level: '05', en: 'Area', te: 'ఏరియా / మండల స్థాయి' },
  ];

  return (
    <PublicLayout>
      <section className="bg-white border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-stone-500">
              {t.brand.partyName} · {t.brand.cjpConnect}
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold text-[#162642] leading-tight">
              {lang === 'te'
                ? 'ప్రజలతో అనుసంధానం. జవాబుదారీతనం.'
                : 'Civic Connection & Accountable Grassroots Governance.'}
            </h1>
            <p className="mt-5 text-base text-stone-600 max-w-2xl leading-relaxed">
              {lang === 'te'
                ? 'CJP కనెక్ట్ అనేది పార్టీ సంస్థాగత నిర్మాణం, నాయకత్వ సమన్వయం మరియు కొత్తగా చేర్చబడిన CJP జనతా హెల్ప్‌డెస్క్ ప్రజా ఫిర్యాదుల వేదికను ఒకే చోట అనుసంధానించే ఏకీకృత డిజిటల్ ప్లాట్‌ఫారమ్.'
                : 'CJP Connect unifies our National-to-Area leadership structure, real-time notifications, and the integrated CJP Janata Helpdesk public grievance module in a single verified platform.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/janata-helpdesk"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] transition-colors whitespace-nowrap"
              >
                <span>{t.brand.helpdeskTitle}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/admin/janata-helpdesk"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#162642] bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors whitespace-nowrap"
              >
                <span>{t.nav.admin}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center bg-[#162642] rounded-xl p-8 text-white">
            <div className="text-center max-w-xs">
              <img
                src="/src/assets/images/cjp_emblem_badge_1795698886346.jpg"
                alt="CJP Institutional Emblem"
                referrerPolicy="no-referrer"
                className="w-44 h-44 mx-auto rounded-xl object-cover border border-white/15"
              />
              <p className="mt-5 text-lg font-semibold tracking-tight">{t.brand.cjpConnect}</p>
              <p className="mt-1.5 text-xs text-stone-300 leading-relaxed">
                {lang === 'te'
                  ? 'జాతీయ · జోన్ · రాష్ట్ర · జిల్లా · ఏరియా సమన్వయ వేదిక'
                  : 'National · Zone · State · District · Area Civic Network'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.to}
                className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-stone-400">
                    <span className="text-xs font-mono tabular-nums">{mod.index}</span>
                    <Icon className="w-5 h-5 text-[#162642]" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[#162642]">{mod.title}</h2>
                  <p className="mt-2 text-sm text-stone-600 leading-relaxed">{mod.desc}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-stone-100">
                  <Link
                    to={mod.to}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2590A] hover:text-[#A64B08]"
                  >
                    <span>{mod.cta}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12 bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#162642]">
            <Building2 className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-lg font-semibold">
              {lang === 'te' ? 'CJP సంస్థాగత జవాబుదారీ నిర్మాణం' : 'CJP Organizational Escalation Structure'}
            </h2>
          </div>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-5 gap-4">
            {tiers.map((tier) => (
              <div key={tier.level} className="border-t border-stone-200 pt-3">
                <p className="text-xs font-mono text-stone-400 tabular-nums">{tier.level}</p>
                <p className="mt-1 text-sm font-semibold text-[#162642]">
                  {lang === 'te' ? tier.te : tier.en}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
