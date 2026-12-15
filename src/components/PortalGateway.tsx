import React from 'react';
import { SchoolProfile } from '../types';
import { BrandLogo } from './BrandLogo';
import {
  School,
  ShieldCheck,
  ArrowRight,
  Download,
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  Users,
  ArrowLeftRight,
  Lock,
} from 'lucide-react';

interface PortalGatewayProps {
  school: SchoolProfile;
  studentCount: number;
  isOnline: boolean;
  isStandalone: boolean;
  onEnterSchool: () => void;
  onSwitchNewSchool: () => void;
  onEnterAdmin: () => void;
  onInstallApp: () => void;
}

export const PortalGateway: React.FC<PortalGatewayProps> = ({
  school,
  studentCount,
  isOnline,
  isStandalone,
  onEnterSchool,
  onSwitchNewSchool,
  onEnterAdmin,
  onInstallApp,
}) => {
  const hasSavedSchool = Boolean(school.setupCompleted && school.schoolName);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-slate-900 overflow-x-hidden">
      {/* Crisp White Top Brand Header */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-30 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[68px] py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white border border-blue-100 shadow-xs p-0.5 shrink-0">
              <BrandLogo className="w-full h-full" />
            </div>
            <div className="leading-tight min-w-0">
              <h1 className="font-extrabold text-base sm:text-xl text-slate-900 tracking-tight truncate">
                स्मार्ट पाठशाला — परीक्षा परिणाम पोर्टल
              </h1>
              <p className="text-[11px] sm:text-xs font-bold text-blue-700 truncate">
                कार्यालय विकासखंड शिक्षा अधिकारी साजा, जिला बेमेतरा (छ.ग.) • सत्र {school.session || '2026-27'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-extrabold ${
                isOnline
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              {isOnline ? 'Online' : 'Offline'}
            </span>

            {!isStandalone && (
              <button
                type="button"
                onClick={onInstallApp}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ऐप इंस्टॉल करें</span>
                <span className="sm:hidden">इंस्टॉल</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Harmonious 50 / 50 TWO-PART Split Main Section (Royal Indigo-Sapphire + Deep Emerald-Teal) */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2">
        {/* ================= PART 1 (LEFT): SCHOOL PORTAL — ROYAL SAPPHIRE INDIGO ================= */}
        <section
          className="relative text-white flex flex-col items-center justify-center px-6 py-10 sm:px-10 sm:py-14 lg:py-16 overflow-hidden"
          style={{
            background:
              'linear-gradient(145deg, #172554 0%, #1E3A8A 46%, #1D4ED8 100%)',
          }}
        >
          {/* Soft Atmospheric Glow Accents */}
          <div className="pointer-events-none absolute -left-24 -top-24 w-80 h-80 rounded-full bg-sky-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-24 -bottom-24 w-80 h-80 rounded-full bg-indigo-300/15 blur-3xl" />

          <div className="relative z-10 w-full max-w-md flex flex-col items-center text-center space-y-6">
            {/* Refined Circular Framed Emblem */}
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full border-4 border-sky-300/70 bg-white/10 backdrop-blur-md flex flex-col items-center justify-center shadow-[0_12px_40px_rgba(14,165,233,0.28)]">
              <School className="w-11 h-11 sm:w-12 sm:h-12 text-white mb-1" />
              <span className="text-[11px] font-extrabold tracking-widest uppercase text-sky-200">
                भाग 01
              </span>
              <span className="absolute -bottom-3 px-4 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold tracking-wide shadow-md">
                शाला पोर्टल
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                स्कूल लॉग-इन (School Portal)
              </h2>
              <p className="text-sm text-blue-100/95 leading-relaxed">
                शिक्षकों एवं प्रधान पाठकों हेतु — विद्यार्थी पंजीयन, अंक प्रविष्टि व लॉक, गोश्वारा पत्रक, प्रगति पत्रक एवं ऑफलाइन/ऑनलाइन सिंक।
              </p>
            </div>

            {/* Feature Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-blue-50">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs">
                <Users className="w-3.5 h-3.5 text-sky-300" /> विद्यार्थी पंजीयन
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs">
                <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300" /> अंक प्रविष्टि
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs">
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" /> गोश्वारा व अंकसूची
              </span>
            </div>

            {/* Saved School Quick Card OR Fresh Setup CTA */}
            {hasSavedSchool ? (
              <div className="w-full space-y-3 pt-1">
                <div className="p-4 rounded-2xl bg-white/12 border border-white/20 backdrop-blur-sm text-left space-y-1 shadow-inner">
                  <div className="text-[11px] font-bold text-sky-200 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    इस डिवाइस पर सहेजी गई शाला:
                  </div>
                  <div className="font-extrabold text-white text-sm sm:text-base leading-snug">
                    {school.schoolName}
                  </div>
                  <div className="text-xs text-blue-100 font-mono">
                    UDISE: {school.udiseCode || 'सेट नहीं'} • संकुल: {school.cluster} • {studentCount} छात्र
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onEnterSchool}
                  className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-white hover:bg-blue-50 active:scale-[0.99] text-blue-900 font-extrabold text-base shadow-xl shadow-blue-950/25 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <span>शाला डैशबोर्ड खोलें</span>
                  <ArrowRight className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={onSwitchNewSchool}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4 text-amber-300" />
                  अन्य नई शाला की एंट्री करें (Blank)
                </button>
              </div>
            ) : (
              <div className="w-full pt-2">
                <button
                  type="button"
                  onClick={onEnterSchool}
                  className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-white hover:bg-blue-50 active:scale-[0.99] text-blue-900 font-extrabold text-base shadow-xl shadow-blue-950/25 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <span>स्कूल लॉग-इन / शाला प्रारंभ करें</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ================= PART 2 (RIGHT): ADMIN & CAC PORTAL — DEEP EMERALD TEAL ================= */}
        <section
          className="relative text-white flex flex-col items-center justify-center px-6 py-10 sm:px-10 sm:py-14 lg:py-16 overflow-hidden border-t lg:border-t-0 lg:border-l border-white/15"
          style={{
            background:
              'linear-gradient(145deg, #064E3B 0%, #0F766E 52%, #0D9488 100%)',
          }}
        >
          {/* Soft Atmospheric Glow Accents */}
          <div className="pointer-events-none absolute -right-24 -top-24 w-80 h-80 rounded-full bg-emerald-300/20 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 -bottom-24 w-80 h-80 rounded-full bg-teal-950/35 blur-3xl" />

          <div className="relative z-10 w-full max-w-md flex flex-col items-center text-center space-y-6">
            {/* Refined Officer Emblem */}
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-white/12 border-4 border-emerald-200/70 backdrop-blur-md flex flex-col items-center justify-center shadow-[0_12px_40px_rgba(6,78,59,0.35)]">
              <ShieldCheck className="w-12 h-12 sm:w-13 sm:h-13 text-white mb-1" />
              <span className="text-[11px] font-extrabold tracking-widest uppercase text-emerald-200">
                भाग 02
              </span>
              <span className="absolute -bottom-3 px-4 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold tracking-wide shadow-md">
                अधिकारी पोर्टल
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                एडमिन / संकुल (CAC) लॉग-इन
              </h2>
              <p className="text-sm text-teal-50/95 leading-relaxed font-medium">
                विकासखंड अधिकारी (BEO / BRC) एवं सभी 44 संकुल समन्वयक (CAC) हेतु — लाइव रिपोर्ट, अंक प्रविष्टि समय-सीमा नियंत्रण एवं Excel/बैकअप डाउनलोड।
              </p>
            </div>

            {/* Role Highlights */}
            <div className="w-full grid grid-cols-2 gap-2.5 text-left">
              <div className="p-3.5 rounded-xl bg-white/12 border border-white/20 backdrop-blur-xs">
                <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  ब्लॉक एडमिन (BRC)
                </div>
                <p className="text-[11px] text-teal-50/90 mt-1">
                  सभी 44 संकुलों की रिपोर्ट, डेटा एंट्री लॉक/अनलॉक एवं CAC प्रबंधन
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/12 border border-white/20 backdrop-blur-xs">
                <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  संकुल सब-एडमिन (CAC)
                </div>
                <p className="text-[11px] text-teal-50/90 mt-1">
                  अपने संकुल के सभी स्कूलों का Read-Only डेटा, स्कूल पंजीयन व Excel
                </p>
              </div>
            </div>

            {/* High-Contrast Crisp White CTA Button */}
            <div className="w-full pt-1">
              <button
                type="button"
                onClick={onEnterAdmin}
                className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-white hover:bg-emerald-50 active:scale-[0.99] text-teal-900 font-extrabold text-base shadow-xl shadow-teal-950/25 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>एडमिन / CAC पोर्टल खोलें</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              <p className="text-xs text-teal-100/95 font-semibold mt-2.5">
                बिना किसी स्कूल एंट्री के सीधे लॉग-इन करें • 100% सुरक्षित
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Clean White Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 px-4 py-3 text-center text-xs font-semibold text-slate-500">
        स्मार्ट पाठशाला परीक्षा प्रबंधन प्रणाली • 100% ऑफलाइन PWA + Supabase लाइव क्लाउड सिंक
      </footer>
    </div>
  );
};
