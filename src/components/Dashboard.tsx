import React, { useMemo, useState } from 'react';
import {
  ActiveTab,
  AppSettings,
  ExamType,
  MarksStore,
  SchoolProfile,
  Student,
} from '../types';
import {
  computeStudentConsolidatedResult,
  computeStudentExamResult,
  EXAM_TYPES,
  getClassesForSchool,
  getClassLabel,
  getSchoolLevelLabel,
  GRADE_SCALE,
  resolveSchoolLevel,
} from '../utils/academic';
import {
  Users,
  ClipboardEdit,
  FileSpreadsheet,
  Award,
  ChevronRight,
  MapPin,
  Building2,
  WifiOff,
  Layers,
  CheckCircle2,
  BarChart3,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface DashboardProps {
  school: SchoolProfile;
  students: Student[];
  marks: MarksStore;
  settings: AppSettings;
  onNavigate: (tab: ActiveTab) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  school,
  students,
  marks,
  settings,
  onNavigate,
}) => {
  const [chartExam, setChartExam] = useState<ExamType | 'consolidated'>('consolidated');

  const schoolLevel = useMemo(
    () => resolveSchoolLevel(school, students),
    [school, students]
  );
  const schoolClasses = useMemo(
    () => getClassesForSchool(school, students),
    [school, students]
  );

  const classStats = useMemo(() => {
    return schoolClasses.map((cls) => {
      const list = students.filter((s) => s.classNum === cls);
      const qDone = list.filter(
        (s) => computeStudentExamResult(s, 'quarterly', marks, settings).hasAnyMark
      ).length;
      const hDone = list.filter(
        (s) => computeStudentExamResult(s, 'halfYearly', marks, settings).hasAnyMark
      ).length;
      const aDone = list.filter(
        (s) => computeStudentExamResult(s, 'annual', marks, settings).hasAnyMark
      ).length;
      return { cls, total: list.length, qDone, hDone, aDone };
    });
  }, [schoolClasses, students, marks, settings]);

  const activeClassesCount = classStats.filter((c) => c.total > 0).length;

  const totalMarkedAny = useMemo(
    () =>
      students.filter(
        (s) =>
          computeStudentExamResult(s, 'quarterly', marks, settings).hasAnyMark ||
          computeStudentExamResult(s, 'halfYearly', marks, settings).hasAnyMark ||
          computeStudentExamResult(s, 'annual', marks, settings).hasAnyMark
      ).length,
    [students, marks, settings]
  );

  // Donut Chart Metrics for selected exam
  const examAnalysis = useMemo(() => {
    let evaluated = 0;
    let passed = 0; // A+ to D (>= 33%)
    let needsAttention = 0; // E (< 33%)

    for (const stu of students) {
      if (chartExam === 'consolidated') {
        const res = computeStudentConsolidatedResult(stu, marks, settings);
        if (res.hasAnyMark && res.consolidatedGrade !== '-') {
          evaluated++;
          if (res.consolidatedGrade === 'E') needsAttention++;
          else passed++;
        }
      } else {
        const res = computeStudentExamResult(stu, chartExam, marks, settings);
        if (res.hasAnyMark && res.grade !== '-') {
          evaluated++;
          if (res.grade === 'E') needsAttention++;
          else passed++;
        }
      }
    }

    const passPct = evaluated > 0 ? Math.round((passed / evaluated) * 100) : 0;
    const failPct = evaluated > 0 ? 100 - passPct : 0;
    return { evaluated, passed, needsAttention, passPct, failPct };
  }, [students, chartExam, marks, settings]);

  // SVG Donut Geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const passArc =
    examAnalysis.evaluated > 0
      ? (examAnalysis.passed / examAnalysis.evaluated) * circumference
      : 0;
  const failArc =
    examAnalysis.evaluated > 0
      ? (examAnalysis.needsAttention / examAnalysis.evaluated) * circumference
      : 0;

  return (
    <div className="space-y-6">
      {/* 1. Signature Diagonal Blue -> Gold Hero School Banner (WCAG AA High-Contrast) */}
      <div
        className="relative overflow-hidden rounded-3xl p-5 sm:p-7 text-white shadow-[0_10px_30px_rgba(14,116,204,0.22)]"
        style={{
          background:
            'linear-gradient(112deg, #0E5FA8 0%, #1B82D1 56%, #D99B1E 82%, #F2BE36 100%)',
        }}
      >
        {/* Subtle Left Contrast Scrim so white text stays razor-sharp on all screens */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(10,48,92,0.34) 0%, rgba(10,48,92,0.12) 62%, transparent 100%)',
          }}
        />
        <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/15 blur-2xl" />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight drop-shadow-xs leading-snug">
                {school.schoolName}
              </h2>
              <span className="text-xs sm:text-sm font-bold bg-white/20 backdrop-blur-xs px-2.5 py-0.5 rounded-full">
                सत्र {school.session}
              </span>
            </div>

            <div className="space-y-1 text-xs sm:text-sm font-medium text-white/95">
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0 text-white/90" />
                <span>
                  संकुल: <strong>{school.cluster}</strong> &nbsp;•&nbsp; विकासखंड:{' '}
                  <strong>{school.block}</strong> &nbsp;•&nbsp; जिला:{' '}
                  <strong>{school.district}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Building2 className="w-4 h-4 shrink-0 text-white/90" />
                <span>
                  {getSchoolLevelLabel(schoolLevel)}{school.udiseCode ? ` • UDISE: ${school.udiseCode}` : ''}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0 text-white/90" />
                <span>100% ऑफलाइन सुरक्षित (IndexedDB) • A4 प्रिंट-रेडी गोश्वारा व प्रगति पत्रक</span>
              </p>
            </div>
          </div>

          {/* Circular White School Crest Emblem (Right Side) */}
          <div className="hidden sm:flex shrink-0 items-center justify-center w-24 h-24 rounded-full bg-white shadow-xl border-4 border-white/70 p-2 overflow-hidden">
            <BrandLogo className="w-full h-full rounded-full" />
          </div>
        </div>
      </div>

      {/* 2. Four Pastel KPI Stat Cards (Smart Pathshala Harmony) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {/* Card 1: Warm Peach — Total Students */}
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#FDECE0] hover:bg-[#FCE2D0] border border-orange-200/60 transition group cursor-pointer shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-700 leading-tight">
              कुल विद्यार्थी
            </span>
          </div>
          <div className="mt-3.5 sm:mt-4 flex flex-wrap items-end justify-between gap-1.5">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {students.length}
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-orange-800 group-hover:translate-x-0.5 transition flex items-center">
              विवरण देखें <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 2: Mint Green — Marks Entered */}
        <button
          type="button"
          onClick={() => onNavigate('marks')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#D8F8E8] hover:bg-[#C9F3DE] border border-emerald-200/60 transition group cursor-pointer shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <ClipboardEdit className="w-4 h-4" />
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-700 leading-tight">
              अंक प्रविष्ट
            </span>
          </div>
          <div className="mt-3.5 sm:mt-4 flex flex-wrap items-end justify-between gap-1.5">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {totalMarkedAny}
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-emerald-800 group-hover:translate-x-0.5 transition flex items-center">
              अंक दर्ज करें <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 3: Soft Sky Blue — Active Classes */}
        <button
          type="button"
          onClick={() => onNavigate('goshwara')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#DFF0FE] hover:bg-[#CFE8FD] border border-sky-200/60 transition group cursor-pointer shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Layers className="w-4 h-4" />
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-700 leading-tight">
              सक्रिय कक्षाएं
            </span>
          </div>
          <div className="mt-3.5 sm:mt-4 flex flex-wrap items-end justify-between gap-1.5">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {activeClassesCount}
              <span className="text-sm font-bold text-slate-500">/{schoolClasses.length}</span>
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-sky-800 group-hover:translate-x-0.5 transition flex items-center">
              गोश्वारा देखें <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 4: Warm Cream Yellow — Passed Students */}
        <button
          type="button"
          onClick={() => onNavigate('reportCard')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#FDF5D7] hover:bg-[#FBEEC4] border border-amber-200/60 transition group cursor-pointer shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Award className="w-4 h-4" />
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-700 leading-tight">
              उत्तीर्ण (A+ से D)
            </span>
          </div>
          <div className="mt-3.5 sm:mt-4 flex flex-wrap items-end justify-between gap-1.5">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {examAnalysis.passed}
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-amber-800 group-hover:translate-x-0.5 transition flex items-center">
              प्रगति पत्रक <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </div>

      {/* 3. Middle Two-Column Grid: Class-wise Table (Left) + Exam Results Donut Chart (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Class-wise Exam Progress Table */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-purple-500 text-white flex items-center justify-center shadow-xs">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  कक्षा-वार परीक्षा प्रगति
                </h3>
                <p className="text-[11px] text-slate-500">
                  {getSchoolLevelLabel(schoolLevel)} — दर्ज संख्या एवं अंक प्रविष्टि स्थिति
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700">
              कक्षा 3-5 वार्षिक: {settings.class3to5AnnualMax} अंक
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#EEF2FF] text-slate-700">
                  <th className="py-2.5 px-3 text-left font-bold rounded-l-xl">कक्षा</th>
                  <th className="py-2.5 px-2 text-center font-bold">कुल छात्र</th>
                  <th className="py-2.5 px-2 text-center font-bold">त्रैमासिक</th>
                  <th className="py-2.5 px-2 text-center font-bold">अर्धवार्षिक</th>
                  <th className="py-2.5 px-2 text-center font-bold">वार्षिक</th>
                  <th className="py-2.5 px-3 text-right font-bold rounded-r-xl">पूर्णांक</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStats.map(({ cls, total, qDone, hDone, aDone }) => (
                  <tr
                    key={cls}
                    onClick={() => onNavigate(total > 0 ? 'marks' : 'students')}
                    className="hover:bg-sky-50/50 transition cursor-pointer"
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-800">
                      {getClassLabel(cls)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-extrabold text-slate-900">
                      {total}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                          qDone > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {qDone}/{total}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                          hDone > 0
                            ? 'bg-sky-50 text-sky-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {hDone}/{total}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                          aDone > 0
                            ? 'bg-amber-50 text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {aDone}/{total}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs font-bold text-slate-500">
                      {cls <= 2
                        ? '50 × 3'
                        : cls <= 5
                          ? `50/${settings.class3to5AnnualMax} × 4`
                          : '100 × 6'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Exam Results Donut Chart Card (Smart Pathshala Signature Widget) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-teal-600 text-white flex items-center justify-center shadow-xs">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    परीक्षाफल विश्लेषण
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    उत्तीर्ण एवं विशेष ध्यान (E ग्रेड) अनुपात
                  </p>
                </div>
              </div>
            </div>

            {/* Exam Type Mini Tabs */}
            <div className="flex p-1 rounded-xl bg-slate-100 gap-1 mb-4">
              <button
                type="button"
                onClick={() => setChartExam('consolidated')}
                className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  chartExam === 'consolidated'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                समेकित
              </button>
              {EXAM_TYPES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setChartExam(ex.id)}
                  className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    chartExam === ex.id
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {ex.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* SVG Donut Chart */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg className="w-44 h-44 -rotate-90" viewBox="0 0 160 160">
                {/* Track Circle */}
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="20"
                />
                {/* Passed Arc (Sky Blue) */}
                {examAnalysis.evaluated > 0 && passArc > 0 && (
                  <circle
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="#2D9CDB"
                    strokeWidth="20"
                    strokeDasharray={`${passArc} ${circumference}`}
                    strokeDashoffset={0}
                    strokeLinecap="butt"
                    className="transition-all duration-500"
                  />
                )}
                {/* Needs Attention / E Grade Arc (Warm Gold) */}
                {examAnalysis.evaluated > 0 && failArc > 0 && (
                  <circle
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="#F7B731"
                    strokeWidth="20"
                    strokeDasharray={`${failArc} ${circumference}`}
                    strokeDashoffset={-passArc}
                    strokeLinecap="butt"
                    className="transition-all duration-500"
                  />
                )}
              </svg>

              {/* Center Metric */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs font-bold text-slate-400">कुल मूल्यांकित</span>
                <span className="text-3xl font-extrabold text-slate-900 leading-tight">
                  {examAnalysis.evaluated}
                </span>
                {examAnalysis.evaluated > 0 && (
                  <span className="text-[11px] font-extrabold text-sky-600">
                    {examAnalysis.passPct}% उत्तीर्ण
                  </span>
                )}
              </div>
            </div>

            {examAnalysis.evaluated === 0 && (
              <p className="text-xs text-slate-400 mt-1 text-center">
                इस परीक्षा के अंक दर्ज करते ही ग्राफ स्वतः अपडेट होगा
              </p>
            )}
          </div>

          {/* Bottom Legend */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2D9CDB]" />
              <span>उत्तीर्ण: {examAnalysis.passed} ({examAnalysis.passPct}%)</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F7B731]" />
              <span>E ग्रेड: {examAnalysis.needsAttention} ({examAnalysis.failPct}%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Two-Column Compact Cards (Quick Actions + Grading Legend) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Quick Actions Card */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="w-9 h-9 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </span>
            <h3 className="font-extrabold text-slate-900 text-base">त्वरित कार्य</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="p-3.5 rounded-2xl bg-slate-50 hover:bg-sky-50 border border-slate-200/70 hover:border-sky-200 text-left transition cursor-pointer"
            >
              <Users className="w-5 h-5 text-orange-500 mb-1.5" />
              <div className="font-bold text-slate-900 text-xs sm:text-sm">विद्यार्थी जोड़ें</div>
              <div className="text-[11px] text-slate-500">मैनुअल या Excel अपलोड</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('marks')}
              className="p-3.5 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/70 hover:border-emerald-200 text-left transition cursor-pointer"
            >
              <ClipboardEdit className="w-5 h-5 text-emerald-500 mb-1.5" />
              <div className="font-bold text-slate-900 text-xs sm:text-sm">अंक प्रविष्टि</div>
              <div className="text-[11px] text-slate-500">छात्र / विषय / एक्सेल ग्रिड</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('goshwara')}
              className="p-3.5 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200/70 hover:border-amber-200 text-left transition cursor-pointer"
            >
              <FileSpreadsheet className="w-5 h-5 text-amber-500 mb-1.5" />
              <div className="font-bold text-slate-900 text-xs sm:text-sm">गोश्वारा प्रिंट</div>
              <div className="text-[11px] text-slate-500">A4 पत्रक व Excel निर्यात</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reportCard')}
              className="p-3.5 rounded-2xl bg-slate-50 hover:bg-purple-50 border border-slate-200/70 hover:border-purple-200 text-left transition cursor-pointer"
            >
              <Award className="w-5 h-5 text-purple-500 mb-1.5" />
              <div className="font-bold text-slate-900 text-xs sm:text-sm">प्रगति पत्रक</div>
              <div className="text-[11px] text-slate-500">एकल व पूरी कक्षा प्रिंट</div>
            </button>
          </div>
        </div>

        {/* Grading Scale Legend Card */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-100 p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">
                संज्ञानात्मक क्षेत्र ग्रेडिंग मापदंड
              </h3>
              <p className="text-[11px] text-slate-500">
                प्रतिशत के आधार पर स्वचालित विषय-वार एवं समग्र ग्रेड
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {GRADE_SCALE.map((g) => (
              <div
                key={g.grade}
                className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-700 truncate">
                    {g.rangeLabel}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{g.remark}</div>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-xl border font-extrabold text-xs ${g.badgeClass}`}
                >
                  {g.grade}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
