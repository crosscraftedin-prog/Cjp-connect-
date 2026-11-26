import React from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { useI18n } from '../i18n/index.tsx';

export const PrivacyPolicyPage: React.FC = () => {
  const { t } = useI18n();

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-[#162642]">{t.privacy.pageTitle}</h1>
          <p className="mt-2 text-base text-stone-600">{t.privacy.pageSubtitle}</p>
        </div>

        <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-[#162642]">01. {t.privacy.neverPublishedTitle}</h2>
            <ul className="mt-3 space-y-2 text-sm text-stone-700 list-disc pl-5">
              {t.privacy.neverPublishedItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="pt-6 border-t border-stone-200">
            <h2 className="text-lg font-bold text-[#162642]">02. {t.privacy.isolationTitle}</h2>
            <p className="mt-2 text-sm text-stone-700 leading-relaxed max-w-prose">
              {t.privacy.isolationBody}
            </p>
          </div>

          <div className="pt-6 border-t border-stone-200">
            <h2 className="text-lg font-bold text-[#162642]">03. {t.privacy.consentTitle}</h2>
            <p className="mt-2 text-sm text-stone-700 leading-relaxed max-w-prose">
              {t.privacy.consentBody}
            </p>
          </div>
        </section>

        <div>
          <Link
            to="/janata-helpdesk/report"
            className="inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08]"
          >
            {t.hero.primaryAction}
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
};
