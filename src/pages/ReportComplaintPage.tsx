import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Copy, LocateFixed, Paperclip, Trash2 } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { getLocalizedName, useI18n } from '../i18n/index.tsx';
import { GEOGRAPHY_STATES } from '../shared/geography.ts';
import { fetchHelpdeskCategories, submitCitizenComplaint } from '../firebase/helpdeskService.ts';
import type { ComplaintUrgency, HelpdeskCategory } from '../shared/types.ts';
import { UPLOAD_CONSTRAINTS, validateAttachmentFile } from '../shared/workflow.ts';

export const ReportComplaintPage: React.FC = () => {
  const { t, lang } = useI18n();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [categories, setCategories] = useState<HelpdeskCategory[]>([]);
  const formOpenedAtRef = useRef<number>(Date.now());

  // Step 1: Problem Details
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<ComplaintUrgency>('medium');

  // Step 2: Location
  const initialStateParam = searchParams.get('state');
  const matchedState =
    GEOGRAPHY_STATES.find((s) => s.nameEn.toLowerCase() === (initialStateParam || '').toLowerCase()) ??
    GEOGRAPHY_STATES[0];
  const initialDistrictParam = searchParams.get('district');
  const matchedDistrict =
    matchedState.districts.find(
      (d) => d.nameEn.toLowerCase() === (initialDistrictParam || '').toLowerCase()
    ) ?? matchedState.districts[0];

  const [stateName, setStateName] = useState(matchedState.nameEn);
  const [districtName, setDistrictName] = useState(matchedDistrict.nameEn);
  const [constituency, setConstituency] = useState(matchedDistrict.constituencies[0]);
  const [mandal, setMandal] = useState('');
  const [villageLocality, setVillageLocality] = useState('');
  const [locality, setLocality] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState('');

  // Step 3: Evidence
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');

  // Step 4: Citizen OTP Verification
  const [citizenName, setCitizenName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [otpChallengeId, setOtpChallengeId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [otpProofToken, setOtpProofToken] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [publicPublicationConsent, setPublicPublicationConsent] = useState(true);
  const [honeypot, setHoneypot] = useState('');

  // Submission state
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramSub = searchParams.get('subcategory');
    fetchHelpdeskCategories().then((cats) => {
      setCategories(cats);
      if (cats.length > 0) {
        const chosenCat = cats.find((c) => c.id === paramCat) ?? cats[0];
        setCategoryId(chosenCat.id);
        const chosenSub =
          chosenCat.subcategories.find((s) => s.id === paramSub) ?? chosenCat.subcategories[0];
        setSubcategoryId(chosenSub?.id ?? '');
      }
    });
  }, [searchParams]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === categoryId),
    [categories, categoryId]
  );

  const activeState = useMemo(
    () => GEOGRAPHY_STATES.find((s) => s.nameEn === stateName) ?? GEOGRAPHY_STATES[0],
    [stateName]
  );

  const activeDistrict = useMemo(
    () => activeState.districts.find((d) => d.nameEn === districtName) ?? activeState.districts[0],
    [activeState, districtName]
  );

  const handleStateChange = (newState: string) => {
    setStateName(newState);
    const st = GEOGRAPHY_STATES.find((s) => s.nameEn === newState) ?? GEOGRAPHY_STATES[0];
    setDistrictName(st.districts[0].nameEn);
    setConstituency(st.districts[0].constituencies[0]);
  };

  const handleDistrictChange = (newDistrict: string) => {
    setDistrictName(newDistrict);
    const dist = activeState.districts.find((d) => d.nameEn === newDistrict) ?? activeState.districts[0];
    setConstituency(dist.constituencies[0]);
  };

  const handleCategoryChange = (newCatId: string) => {
    setCategoryId(newCatId);
    const cat = categories.find((c) => c.id === newCatId);
    setSubcategoryId(cat?.subcategories[0]?.id ?? '');
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation not supported by this browser.');
      return;
    }
    setGpsStatus('...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setGpsStatus(`${t.report.gpsCaptured}: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        setGpsStatus('Location permission denied or unavailable.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const incoming = Array.from(e.target.files ?? []);
    if (files.length + incoming.length > UPLOAD_CONSTRAINTS.maxFiles) {
      setFileError(`Maximum ${UPLOAD_CONSTRAINTS.maxFiles} files allowed.`);
      return;
    }
    const accepted: File[] = [];
    for (const file of incoming) {
      const check = validateAttachmentFile(file);
      if (!check.valid) {
        setFileError(`${file.name}: ${check.error}`);
        return;
      }
      accepted.push(file);
    }
    setFiles((prev) => [...prev, ...accepted]);
    e.target.value = '';
  };

  const validateCurrentStep = (): boolean => {
    setError('');
    if (step === 1) {
      if (title.trim().length < 5) {
        setError(t.report.validation.titleRequired);
        return false;
      }
      if (!categoryId || !subcategoryId) {
        setError(t.report.validation.categoryRequired);
        return false;
      }
      if (description.trim().length < 15) {
        setError(t.report.validation.descriptionRequired);
        return false;
      }
      return true;
    }
    if (step === 2) {
      if (!stateName || !districtName || !constituency || mandal.trim().length < 2 || villageLocality.trim().length < 2) {
        setError(t.report.validation.locationRequired);
        return false;
      }
      return true;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  };

  const handleRequestOtp = async () => {
    setError('');
    setOtpMessage('');
    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(t.report.validation.mobileInvalid);
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch('/api/janata-helpdesk/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobileNumber }),
      });
      const data = (await res.json()) as {
        challengeId?: string;
        previewOtp?: string;
        deliveryMode?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setError(data.error || 'Failed to send OTP.');
        return;
      }
      setOtpChallengeId(data.challengeId);
      setOtpProofToken('');
      setPreviewOtp(data.previewOtp || '');
      setOtpMessage(
        data.previewOtp
          ? `${t.report.previewOtpNotice} ${data.previewOtp}`
          : 'OTP sent to your mobile number.'
      );
    } catch {
      setError('Network error while requesting OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setOtpBusy(true);
    try {
      const res = await fetch('/api/janata-helpdesk/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: otpChallengeId,
          mobileNumber,
          code: otpCode,
        }),
      });
      const data = (await res.json()) as { verified?: boolean; proofToken?: string; error?: string };
      if (!res.ok || !data.verified || !data.proofToken) {
        setError(data.error || 'OTP verification failed.');
        return;
      }
      setOtpProofToken(data.proofToken);
      setOtpMessage(t.report.otpVerifiedSuccess);
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (citizenName.trim().length < 2) {
      setError(t.report.validation.nameRequired);
      return;
    }
    if (!otpProofToken) {
      setError(t.report.validation.otpRequired);
      return;
    }
    if (!privacyConsent) {
      setError(t.report.validation.privacyRequired);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitCitizenComplaint({
        title,
        categoryId,
        subcategoryId,
        description,
        originalLanguage: lang,
        urgency,
        state: stateName,
        district: districtName,
        constituency,
        mandal,
        villageLocality,
        locality: locality.trim() || undefined,
        latitude,
        longitude,
        citizenName,
        mobileNumber,
        email: email.trim() || undefined,
        otpProofToken,
        privacyConsent,
        publicPublicationConsent,
        honeypot,
        formOpenedAtMs: formOpenedAtRef.current,
        files,
      });
      setSubmittedId(result.complaintId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyComplaintId = async () => {
    try {
      await navigator.clipboard.writeText(submittedId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (submittedId) {
    return (
      <PublicLayout>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
          <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" aria-hidden="true" />
            <h1 className="mt-4 text-2xl font-bold text-[#162642]">{t.report.successTitle}</h1>
            <p className="mt-2 text-sm text-stone-600">{t.report.successSubtitle}</p>

            <div className="mt-6 bg-[#F8F7F4] border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500">{t.report.complaintIdLabel}</p>
              <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#162642]">
                {submittedId}
              </p>
              <button
                type="button"
                onClick={copyComplaintId}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2590A] hover:text-[#A64B08] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t.report.copied : t.report.copyId}</span>
              </button>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to={`/janata-helpdesk/track?id=${encodeURIComponent(submittedId)}`}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256]"
              >
                {t.report.trackNow}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedId('');
                  setStep(1);
                  setTitle('');
                  setDescription('');
                  setFiles([]);
                  setOtpProofToken('');
                  setOtpChallengeId('');
                  setOtpCode('');
                }}
                className="px-5 py-2.5 text-sm font-semibold text-[#162642] bg-stone-100 rounded-lg hover:bg-stone-200 cursor-pointer"
              >
                {t.report.submitAnother}
              </button>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  const steps = [
    { num: 1 as const, label: t.report.step1 },
    { num: 2 as const, label: t.report.step2 },
    { num: 3 as const, label: t.report.step3 },
    { num: 4 as const, label: t.report.step4 },
  ];

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#162642]">{t.report.pageTitle}</h1>
          <p className="mt-2 text-sm text-stone-600">{t.report.pageSubtitle}</p>
        </div>

        {/* 4-Step Progress Bar */}
        <ol className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {steps.map((s) => (
            <li
              key={s.num}
              className={`border-t-2 pt-2.5 ${
                step === s.num
                  ? 'border-[#C2590A] text-[#162642]'
                  : step > s.num
                  ? 'border-emerald-700 text-emerald-800'
                  : 'border-stone-200 text-stone-400'
              }`}
            >
              <span className="text-xs font-mono tabular-nums">0{s.num}.</span>
              <p className="text-xs sm:text-sm font-semibold truncate">{s.label}</p>
            </li>
          ))}
        </ol>

        <form onSubmit={handleSubmit} className="mt-8 bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
          {/* Anti-spam honeypot field (hidden from humans) */}
          <input
            type="text"
            name="website_url"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          {error && (
            <div role="alert" className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* STEP 1: PROBLEM DETAILS */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#162642]">{t.report.titleLabel}</label>
                <input
                  type="text"
                  maxLength={180}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.report.titlePlaceholder}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C2590A]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.categoryLabel}</label>
                  <select
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {getLocalizedName(cat, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.subcategoryLabel}</label>
                  <select
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {(activeCategory?.subcategories ?? []).map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {getLocalizedName(sub, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#162642]">{t.report.descriptionLabel}</label>
                <textarea
                  rows={5}
                  maxLength={4000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.report.descriptionPlaceholder}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C2590A]/30"
                />
                <p className="mt-1 text-xs text-stone-400 text-right tabular-nums">
                  {description.length} / 4000
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#162642]">{t.report.urgencyLabel}</label>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(['low', 'medium', 'high', 'critical'] as ComplaintUrgency[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUrgency(u)}
                      className={`py-2.5 px-3 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        urgency === u
                          ? 'bg-[#162642] text-white border-[#162642]'
                          : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                      }`}
                    >
                      {t.urgency[u]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: LOCATION */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.stateLabel}</label>
                  <select
                    value={stateName}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {GEOGRAPHY_STATES.map((st) => (
                      <option key={st.id} value={st.nameEn}>
                        {lang === 'te' ? `${st.nameTe} (${st.nameEn})` : st.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.districtLabel}</label>
                  <select
                    value={districtName}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {activeState.districts.map((dist) => (
                      <option key={dist.id} value={dist.nameEn}>
                        {lang === 'te' ? `${dist.nameTe} (${dist.nameEn})` : dist.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.constituencyLabel}</label>
                  <select
                    value={constituency}
                    onChange={(e) => setConstituency(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {activeDistrict.constituencies.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.mandalLabel}</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={mandal}
                    onChange={(e) => setMandal(e.target.value)}
                    placeholder={t.report.mandalPlaceholder}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.villageLabel}</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={villageLocality}
                    onChange={(e) => setVillageLocality(e.target.value)}
                    placeholder={t.report.villagePlaceholder}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#162642]">{t.report.localityLabel}</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder={t.report.localityPlaceholder}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-stone-100">
                <label className="block text-sm font-semibold text-[#162642]">{t.report.gpsLabel}</label>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#162642] border border-stone-300 rounded-lg hover:bg-stone-50 cursor-pointer"
                  >
                    <LocateFixed className="w-4 h-4" aria-hidden="true" />
                    <span>{t.report.captureGps}</span>
                  </button>
                  {gpsStatus && <span className="text-xs font-mono text-stone-600">{gpsStatus}</span>}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: EVIDENCE */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[#162642]">{t.report.evidenceTitle}</h2>
                <p className="mt-1 text-xs text-stone-600">{t.report.evidenceRules}</p>
              </div>

              <label className="flex flex-col items-center justify-center border border-dashed border-stone-300 rounded-xl p-8 bg-[#F8F7F4] hover:border-[#C2590A] transition-colors cursor-pointer">
                <Paperclip className="w-6 h-6 text-[#162642]" aria-hidden="true" />
                <span className="mt-2 text-sm font-semibold text-[#162642]">{t.report.selectFiles}</span>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4,.webm"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {fileError && (
                <p className="text-xs text-red-700 font-medium">{fileError}</p>
              )}

              {files.length > 0 && (
                <ul className="divide-y divide-stone-200 border border-stone-200 rounded-lg">
                  {files.map((file, idx) => (
                    <li key={`${file.name}-${idx}`} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-[#162642] truncate">{file.name}</p>
                        <p className="text-xs text-stone-500 tabular-nums">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB · {file.type}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-stone-500 hover:text-red-700 cursor-pointer"
                        aria-label="Remove file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* STEP 4: CITIZEN VERIFICATION (OTP + CONSENTS) */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#162642]">{t.report.citizenNameLabel}</label>
                <input
                  type="text"
                  maxLength={120}
                  value={citizenName}
                  onChange={(e) => setCitizenName(e.target.value)}
                  placeholder={t.report.citizenNamePlaceholder}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#162642]">{t.report.mobileLabel}</label>
                <div className="mt-1.5 flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={mobileNumber}
                    disabled={Boolean(otpProofToken)}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder={t.report.mobilePlaceholder}
                    className="flex-1 px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg disabled:bg-stone-100"
                  />
                  {!otpProofToken && (
                    <button
                      type="button"
                      disabled={otpBusy}
                      onClick={handleRequestOtp}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      {otpChallengeId ? t.report.resendOtp : t.report.sendOtp}
                    </button>
                  )}
                </div>
              </div>

              {otpChallengeId && !otpProofToken && (
                <div className="p-4 rounded-lg bg-[#F8F7F4] border border-stone-200 space-y-3">
                  {previewOtp && (
                    <p className="text-xs text-[#162642] font-medium">
                      {t.report.previewOtpNotice}{' '}
                      <span className="font-mono font-bold text-[#C2590A] text-sm">{previewOtp}</span>
                    </p>
                  )}
                  <label className="block text-xs font-semibold text-[#162642]">{t.report.otpLabel}</label>
                  <div className="flex gap-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-40 px-3.5 py-2 text-sm font-mono tracking-widest border border-stone-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      disabled={otpBusy || otpCode.length !== 6}
                      onClick={handleVerifyOtp}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] disabled:opacity-50 cursor-pointer"
                    >
                      {t.report.verifyOtp}
                    </button>
                  </div>
                </div>
              )}

              {otpProofToken && (
                <p className="text-sm font-semibold text-emerald-700 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{otpMessage || t.report.otpVerifiedSuccess}</span>
                </p>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#162642]">{t.report.emailLabel}</label>
                <input
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-stone-200 space-y-3">
                <p className="text-xs text-stone-600 bg-[#F8F7F4] border border-stone-200 rounded-lg p-3 leading-relaxed">
                  {t.report.moderationSafetyNotice}
                </p>

                <label className="flex items-start gap-3 text-sm text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => setPrivacyConsent(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#162642]"
                  />
                  <span>{t.report.privacyConsent}</span>
                </label>

                <label className="flex items-start gap-3 text-sm text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publicPublicationConsent}
                    onChange={(e) => setPublicPublicationConsent(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#162642]"
                  />
                  <span>{t.report.publicConsent}</span>
                </label>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="mt-8 pt-6 border-t border-stone-200 flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
                }}
                className="px-4 py-2.5 text-sm font-semibold text-stone-700 bg-stone-100 rounded-lg hover:bg-stone-200 cursor-pointer"
              >
                {t.report.previous}
              </button>
            ) : (
              <span />
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] cursor-pointer"
              >
                {t.report.next}
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || !otpProofToken || !privacyConsent}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C2590A] rounded-lg hover:bg-[#A64B08] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? t.report.submitting : t.report.submit}
              </button>
            )}
          </div>
        </form>
      </div>
    </PublicLayout>
  );
};
