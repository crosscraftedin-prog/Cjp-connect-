import React from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { useI18n } from '../i18n/index.tsx';
import { ALL_COMPLAINT_STATUSES } from '../shared/workflow.ts';

export const AboutHelpdeskPage: React.FC = () => {
  const { t } = useI18n();

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div>
          <h1 className="text-3xl font-bold text-[#162642]">{t.about.pageTitle}</h1>
          <p className="mt-2 text-base text-stone-600 max-w-2xl leading-relaxed">
            {t.about.pageSubtitle}
          </p>
        </div>

        <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-[#162642]">01. {t.about.missionTitle}</h2>
            <p className="mt-2 text-sm text-stone-700 leading-relaxed max-w-prose">
              {t.about.missionBody}
            </p>
          </div>

          <div className="pt-6 border-t border-stone-200">
            <h2 className="text-lg font-bold text-[#162642]">02. {t.about.distinctionTitle}</h2>
            <p className="mt-2 text-sm text-stone-700 leading-relaxed max-w-prose">
              {t.about.distinctionBody}
            </p>
          </div>

          <div className="pt-6 border-t border-stone-200">
            <h2 className="text-lg font-bold text-[#162642]">03. {t.about.hierarchyTitle}</h2>
            <p className="mt-2 text-sm text-stone-700 leading-relaxed max-w-prose">
              {t.about.hierarchyBody}
            </p>
          </div>

          <div className="pt-6 border-t border-stone-200">
            <h2 className="text-lg font-bold text-[#162642]">04. 12-Stage Transparent Workflow</h2>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              {ALL_COMPLAINT_STATUSES.map((st, idx) => (
                <div key={st} className="border-t border-stone-200 pt-2">
                  <span className="text-xs font-mono text-stone-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <p className="font-medium text-[#162642]">{t.status[st]}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/janata-helpdesk/report"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08]"
          >
            {t.hero.primaryAction}
          </Link>
          <Link
            to="/janata-helpdesk/privacy"
            className="px-5 py-2.5 text-sm font-semibold text-[#162642] bg-white border border-stone-300 rounded-lg hover:bg-stone-50"
          >
            {t.nav.privacy}
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
};
