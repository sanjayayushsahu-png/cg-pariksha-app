import React, { useEffect, useState } from 'react';
import { SchoolLevel, SchoolProfile } from '../types';
import { ClusterSelect } from './ClusterSelect';
import { BrandLogo } from './BrandLogo';
import { ClusterSchoolOption, fetchSchoolsByCluster } from '../utils/cloudSync';
import { SCHOOL_LEVEL_OPTIONS } from '../utils/academic';
import {
  GraduationCap,
  MapPin,
  Building2,
  CheckCircle2,
  Sparkles,
  Lock,
  Unlock,
  ShieldCheck,
} from 'lucide-react';

interface OnboardingScreenProps {
  initialSchool: SchoolProfile;
  onComplete: (profile: SchoolProfile, loadDemo: boolean) => void;
  onBackToGateway: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  initialSchool,
  onComplete,
  onBackToGateway,
}) => {
  const [district, setDistrict] = useState(initialSchool.district || 'बेमेतरा');
  const [block, setBlock] = useState(initialSchool.block || 'साजा');
  const [lockLocation, setLockLocation] = useState(true);
  const [cluster, setCluster] = useState(initialSchool.cluster || 'मोहतरा');
  const [schoolName, setSchoolName] = useState(initialSchool.schoolName || '');
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>(
    initialSchool.schoolLevel || 'primary'
  );
  const [udiseCode, setUdiseCode] = useState(initialSchool.udiseCode || '');
  const [session, setSession] = useState(initialSchool.session || '2026-27');
  const [loadDemo, setLoadDemo] = useState(false);
  const [error, setError] = useState('');
  const [clusterSchools, setClusterSchools] = useState<ClusterSchoolOption[]>([]);

  // Fetch CAC-registered schools for the selected Cluster so teachers can pick their school in 1 click!
  useEffect(() => {
    let active = true;
    if (!cluster.trim()) {
      setClusterSchools([]);
      return;
    }
    void fetchSchoolsByCluster(cluster).then((list) => {
      if (active) setClusterSchools(list);
    });
    return () => {
      active = false;
    };
  }, [cluster]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!district.trim() || !block.trim() || !cluster.trim() || !schoolName.trim()) {
      setError('कृपया जिला, विकासखंड, संकुल और स्कूल का नाम सभी आवश्यक विवरण भरें।');
      return;
    }
    onComplete(
      {
        district: district.trim(),
        block: block.trim(),
        cluster: cluster.trim(),
        schoolName: schoolName.trim(),
        schoolLevel,
        session: session.trim() || '2026-27',
        udiseCode: udiseCode.trim(),
        setupCompleted: true,
      },
      loadDemo
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-[0_14px_44px_rgba(30,58,138,0.10)] overflow-visible border border-slate-200/80">
        {/* Header Banner — Refined Royal Indigo-Sapphire Gradient */}
        <div
          className="px-6 py-7 text-white text-center rounded-t-3xl relative overflow-hidden"
          style={{
            background:
              'linear-gradient(122deg, #172554 0%, #1E40AF 52%, #0284C7 100%)',
          }}
        >
          <div className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-sky-300/20 blur-2xl" />
          <div className="inline-flex items-center justify-center w-18 h-18 rounded-2xl bg-white shadow-lg mb-3 p-1.5 overflow-hidden relative z-10">
            <BrandLogo className="w-full h-full" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight drop-shadow-xs relative z-10">
            स्मार्ट पाठशाला — परीक्षा पोर्टल
          </h1>
          <p className="text-blue-100 text-sm sm:text-base mt-1.5 font-medium relative z-10">
            प्रारंभिक शाला सेटअप — विकासखंड साजा, जिला बेमेतरा (44 संकुल पूर्व-लोडेड)
          </p>
          <div className="mt-4 relative z-10">
            <button
              type="button"
              onClick={onBackToGateway}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/95 text-blue-900 hover:bg-white font-extrabold text-xs sm:text-sm shadow-md transition cursor-pointer"
            >
              ← मुख्य द्वार (स्कूल / एडमिन चयन) पर वापस जाएं
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Locked/Defaulted District & Block Banner with Unlock Toggle */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                {lockLocation ? (
                  <Lock className="w-3.5 h-3.5 text-indigo-600" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-amber-600" />
                )}
                जिला एवं विकासखंड (डिफ़ॉल्ट: बेमेतरा / साजा)
              </span>
              <button
                type="button"
                onClick={() => setLockLocation((prev) => !prev)}
                className="text-xs font-bold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
              >
                {lockLocation ? 'बदलें (Edit)' : 'लॉक करें'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1. जिला (District) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    readOnly={lockLocation}
                    placeholder="बेमेतरा"
                    className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border text-base font-bold focus:outline-none ${
                      lockLocation
                        ? 'bg-slate-100 border-slate-200 text-slate-700 cursor-not-allowed'
                        : 'bg-white border-indigo-300 text-slate-900 focus:ring-2 focus:ring-indigo-500'
                    }`}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  2. विकासखंड का नाम (Block) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                  readOnly={lockLocation}
                  placeholder="साजा"
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-base font-bold focus:outline-none ${
                    lockLocation
                      ? 'bg-slate-100 border-slate-200 text-slate-700 cursor-not-allowed'
                      : 'bg-white border-indigo-300 text-slate-900 focus:ring-2 focus:ring-indigo-500'
                  }`}
                  required
                />
              </div>
            </div>
          </div>

          {/* Searchable 44-Cluster Dropdown + Session */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <ClusterSelect
                label="3. संकुल चुनें (Cluster - 44 संकुल)"
                value={cluster}
                onChange={setCluster}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                शैक्षणिक सत्र
              </label>
              <input
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                placeholder="2026-27"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* CAC-Registered Schools Quick Picker (Zero UDISE Typos!) */}
          {clusterSchools.length > 0 && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
              <label className="block text-xs font-extrabold text-sky-900">
                संकुल "{cluster}" की पंजीकृत शाला चुनें (नाम व UDISE स्वतः भर जाएगा):
              </label>
              <select
                value={
                  clusterSchools.some((s) => s.udise_code === udiseCode) ? udiseCode : ''
                }
                onChange={(e) => {
                  const chosen = clusterSchools.find((s) => s.udise_code === e.target.value);
                  if (chosen) {
                    setSchoolName(chosen.school_name);
                    setUdiseCode(chosen.udise_code);
                  }
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-sky-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">
                  — पंजीकृत शाला चुनें ({clusterSchools.length} उपलब्ध) या नीचे नया लिखें —
                </option>
                {clusterSchools.map((s) => (
                  <option key={s.udise_code} value={s.udise_code}>
                    {s.school_name} ({s.udise_code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              4. स्कूल का नाम (School Name) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="उदाहरण: शासकीय पूर्व माध्यमिक शाला मोहतरा"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              शाला स्तर (School Level) <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SCHOOL_LEVEL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSchoolLevel(opt.id)}
                  className={`min-h-[46px] px-3 py-2 rounded-xl border-2 text-left transition cursor-pointer ${
                    schoolLevel === opt.id
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.shortLabel}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{opt.classesLabel}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-bold text-slate-700">
                5. यूडाइस कोड (11 अंकों का UDISE Code)
              </label>
              <span
                className={`text-xs font-extrabold ${
                  udiseCode.length === 11
                    ? 'text-emerald-600'
                    : udiseCode.length > 0
                      ? 'text-rose-600'
                      : 'text-slate-400'
                }`}
              >
                {udiseCode.length}/11 अंक {udiseCode.length === 11 ? '✓' : ''}
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={11}
              value={udiseCode}
              onChange={(e) => setUdiseCode(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="11 अंकों का UDISE कोड (जैसे: 22231200602)"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer hover:bg-amber-100/70 transition">
            <input
              type="checkbox"
              checked={loadDemo}
              onChange={(e) => setLoadDemo(e.target.checked)}
              className="mt-1 w-5 h-5 rounded accent-indigo-700"
            />
            <div className="text-sm">
              <span className="font-bold text-amber-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                परीक्षण के लिए नमूना विद्यार्थी एवं अंक डेटा लोड करें
              </span>
              <span className="text-amber-800 block mt-0.5 text-xs">
                (वैकल्पिक — कक्षा 2, 5 और 8 के 7 नमूना छात्र लोड होंगे, जिन्हें आप कभी भी हटा सकते हैं)
              </span>
            </div>
          </label>

          <button
            type="submit"
            className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 active:scale-[0.99] text-white font-extrabold text-base shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" />
            शाला विवरण सहेजें और प्रारंभ करें
          </button>

          <p className="text-center text-xs text-slate-500">
            सभी डेटा आपके मोबाइल/कंप्यूटर में 100% सुरक्षित व ऑफलाइन सहेजा जाता है। आप इसे बाद में सेटिंग्स से बदल सकते हैं।
          </p>
        </form>
      </div>
    </div>
  );
};
