import React from 'react';
import { AppSettings, MarksStore, SchoolProfile, Student } from '../types';
import {
  calculateGrade,
  getMaxMarksRule,
  getSubjectMark,
  GRADE_SCALE,
} from '../utils/academic';
import {
  dateToHindiWords,
  formatDobDots,
  numberToHindiWords,
} from '../utils/hindiWords';

export interface BoardCertTheme {
  isPrimary: boolean;
  outerBorder: string;
  headerGradient: string;
  headerPatternTint: string;
  pillBg: string;
  pillText: string;
  barBg: string;
  paperBg: string;
  watermarkColor: string;
  tableHeaderBg: string;
  tableSubHeaderBg: string;
  totalRowBg: string;
  accentText: string;
}

/**
 * Shared HD Color Palette:
 * - Classes 1–5 (Primary): Rosewood-Maroon + Warm Rose-Cream Parchment
 * - Classes 6–8 (Middle): Slate-Indigo + Cool Lavender-Blue Parchment
 */
export function getProgressCardTheme(classNum: number): BoardCertTheme {
  if (classNum <= 5) {
    return {
      isPrimary: true,
      outerBorder: '#9D4660',
      headerGradient:
        'linear-gradient(135deg, #8B3852 0%, #A94D69 48%, #933D58 100%)',
      headerPatternTint: 'rgba(255, 240, 244, 0.10)',
      pillBg: '#F4DFC4',
      pillText: '#5E2034',
      barBg: '#2A2F38',
      paperBg: '#FBF5F2',
      watermarkColor: 'rgba(157, 70, 96, 0.08)',
      tableHeaderBg: '#EBD9DD',
      tableSubHeaderBg: '#F5EAEB',
      totalRowBg: '#EFE0E3',
      accentText: '#7D2E46',
    };
  }
  return {
    isPrimary: false,
    outerBorder: '#4E5C89',
    headerGradient:
      'linear-gradient(135deg, #3D4972 0%, #566699 48%, #455380 100%)',
    headerPatternTint: 'rgba(236, 242, 255, 0.11)',
    pillBg: '#F4DFC4',
    pillText: '#2E3859',
    barBg: '#2A2F38',
    paperBg: '#F0F4FA',
    watermarkColor: 'rgba(78, 92, 137, 0.085)',
    tableHeaderBg: '#DCE3F0',
    tableSubHeaderBg: '#E9EEF7',
    totalRowBg: '#E0E6F2',
    accentText: '#354168',
  };
}

/**
 * Clean original HD vector Education Emblem (crisp at 300+ DPI print / PDF)
 */
export const EducationCrestSvg: React.FC<{
  ringColor: string;
  size?: number;
  className?: string;
}> = ({ ringColor, size = 64, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="60" cy="60" r="56" fill="#FFFBF2" stroke={ringColor} strokeWidth="3.5" />
    <circle
      cx="60"
      cy="60"
      r="49"
      fill="none"
      stroke="#D4A44C"
      strokeWidth="2"
      strokeDasharray="3 2.5"
    />
    <circle cx="60" cy="60" r="39" fill="#F8F1E3" stroke={ringColor} strokeWidth="1.5" />
    {/* Laurel wreath arcs */}
    <path
      d="M27 77 C20 62, 22 44, 34 32"
      stroke="#2D7A4F"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M93 77 C100 62, 98 44, 86 32"
      stroke="#2D7A4F"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    {/* Open Knowledge Book */}
    <path
      d="M36 66 C44 62, 53 63, 60 68 C67 63, 76 62, 84 66 L84 80 C76 76, 67 77, 60 82 C53 77, 44 76, 36 80 Z"
      fill={ringColor}
      opacity="0.92"
    />
    <path d="M60 68 L60 82" stroke="#FFFBF2" strokeWidth="2" />
    {/* Radiant Knowledge Lamp / Flame */}
    <path
      d="M60 33 C64 41, 67 46, 60 54 C53 46, 56 41, 60 33 Z"
      fill="#D97706"
    />
    <path d="M47 56 L73 56 L68 62 L52 62 Z" fill="#B45309" />
    {/* Subtle rays */}
    <path
      d="M60 25 V29 M46 31 L49 34 M74 31 L71 34 M40 43 L44 44 M80 43 L76 44"
      stroke="#D4A44C"
      strokeWidth="2"
      strokeLinecap="round"
    />
    {/* Bottom ribbon label */}
    <rect x="26" y="88" width="68" height="14" rx="7" fill={ringColor} />
    <text
      x="60"
      y="98"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="8.5"
      fontWeight="700"
      fontFamily="Noto Sans Devanagari, sans-serif"
    >
      शिक्षा विभाग
    </text>
  </svg>
);

export interface BoardCertOptions {
  examYear: string;
  examMode: 'annual' | 'supplementary';
  examCenter: string;
}

interface BoardProgressCardProps {
  school: SchoolProfile;
  student: Student;
  marks: MarksStore;
  settings: AppSettings;
  options: BoardCertOptions;
  serialIndex?: number;
  addPageBreak?: boolean;
}

export const CO_SCHOLASTIC_CLASS_5 = [
  { id: 'sports', label: 'खेलकूद' },
  { id: 'yoga', label: 'योग एवं प्राणायाम' },
  { id: 'art', label: 'कला प्रदर्शन' },
  { id: 'work', label: 'कार्यानुभव' },
];

export const CO_SCHOLASTIC_CLASS_8 = [
  { id: 'sports', label: 'खेलकूद' },
  { id: 'yoga', label: 'योग एवं प्राणायाम' },
  { id: 'literary', label: 'साहित्यिक' },
  { id: 'cultural', label: 'सांस्कृतिक' },
  { id: 'creative', label: 'सृजनात्मक' },
  { id: 'env', label: 'पर्यावरण के प्रति संवेदनशीलता' },
  { id: 'cleanliness', label: 'स्वच्छता' },
];

const CLASS_5_BOARD_SUBJECTS = [
  { id: 'hindi', label: 'हिन्दी' },
  { id: 'maths', label: 'गणित' },
  { id: 'evs', label: 'पर्यावरण' },
  { id: 'english', label: 'अंग्रेजी' },
];

const CLASS_8_BOARD_SUBJECTS = [
  { id: 'hindi', label: 'हिन्दी' },
  { id: 'english', label: 'अंग्रेजी' },
  { id: 'sanskrit', label: 'संस्कृत/उर्दू' },
  { id: 'maths', label: 'गणित' },
  { id: 'science', label: 'सामान्य विज्ञान' },
  { id: 'social', label: 'सामाजिक विज्ञान' },
];

function getHindiDivision(pct: number | null): string {
  if (pct === null) return '-';
  if (pct >= 60) return 'प्रथम';
  if (pct >= 45) return 'द्वितीय';
  if (pct >= 33) return 'तृतीय';
  return '-';
}

export const BoardProgressCard: React.FC<BoardProgressCardProps> = ({
  school,
  student,
  marks,
  settings,
  options,
  serialIndex = 0,
  addPageBreak = false,
}) => {
  const isClass5 = student.classNum === 5;
  const theme = getProgressCardTheme(student.classNum);

  const qRule = getMaxMarksRule(student.classNum, 'quarterly', settings);
  const hRule = getMaxMarksRule(student.classNum, 'halfYearly', settings);
  const aRule = getMaxMarksRule(student.classNum, 'annual', settings);
  const subjectDefs = isClass5 ? CLASS_5_BOARD_SUBJECTS : CLASS_8_BOARD_SUBJECTS;
  const coScholasticDefs = isClass5 ? CO_SCHOLASTIC_CLASS_5 : CO_SCHOLASTIC_CLASS_8;

  const round2 = (n: number) => Math.round(n * 100) / 100;

  // Compute subject-wise Consolidated Result: 25% Quarterly + 25% Half-Yearly + 50% Annual (out of 100)
  const rows = subjectDefs.map((sub) => {
    const qMark = getSubjectMark(marks, student.id, 'quarterly', sub.id);
    const hMark = getSubjectMark(marks, student.id, 'halfYearly', sub.id);
    const aMark = getSubjectMark(marks, student.id, 'annual', sub.id);

    const hasQ = qMark.written !== null || qMark.project !== null;
    const qTotal = hasQ ? (qMark.written ?? 0) + (qMark.project ?? 0) : null;

    const hasHy = hMark.written !== null || hMark.project !== null;
    const hyTotal = hasHy ? (hMark.written ?? 0) + (hMark.project ?? 0) : null;

    const hasAnWritten = aMark.written !== null;
    const hasAnProject = aMark.project !== null;
    const hasAn = hasAnWritten || hasAnProject;
    const anTotal = hasAn ? (aMark.written ?? 0) + (aMark.project ?? 0) : null;

    const q25 =
      qTotal !== null && qRule.total > 0 ? round2((qTotal / qRule.total) * 25) : null;
    const hy25 =
      hyTotal !== null && hRule.total > 0 ? round2((hyTotal / hRule.total) * 25) : null;
    const an50 =
      anTotal !== null && aRule.total > 0 ? round2((anTotal / aRule.total) * 50) : null;

    const hasCombined = q25 !== null || hy25 !== null || an50 !== null;
    const combinedTotal = hasCombined
      ? round2((q25 ?? 0) + (hy25 ?? 0) + (an50 ?? 0))
      : null;
    const combinedMax =
      (q25 !== null ? 25 : 0) + (hy25 !== null ? 25 : 0) + (an50 !== null ? 50 : 0);
    const pct =
      combinedTotal !== null && combinedMax > 0
        ? (combinedTotal / combinedMax) * 100
        : null;
    const grade = calculateGrade(pct);

    return {
      ...sub,
      qTotal,
      hyTotal,
      anWritten: aMark.written,
      anProject: aMark.project,
      anTotal,
      q25,
      hy25,
      an50,
      combinedTotal,
      combinedMax,
      grade,
    };
  });

  const hasAnyQ = rows.some((r) => r.qTotal !== null);
  const hasAnyHy = rows.some((r) => r.hyTotal !== null);
  const hasAnyAnWritten = rows.some((r) => r.anWritten !== null);
  const hasAnyAnProject = rows.some((r) => r.anProject !== null);
  const hasAnyAn = rows.some((r) => r.anTotal !== null);
  const hasAnyCombined = rows.some((r) => r.combinedTotal !== null);

  const sumQ = rows.reduce((acc, r) => acc + (r.qTotal ?? 0), 0);
  const sumHy = rows.reduce((acc, r) => acc + (r.hyTotal ?? 0), 0);
  const sumAnWritten = rows.reduce((acc, r) => acc + (r.anWritten ?? 0), 0);
  const sumAnProject = rows.reduce((acc, r) => acc + (r.anProject ?? 0), 0);
  const sumAnTotal = rows.reduce((acc, r) => acc + (r.anTotal ?? 0), 0);
  const sumQ25 = round2(rows.reduce((acc, r) => acc + (r.q25 ?? 0), 0));
  const sumHy25 = round2(rows.reduce((acc, r) => acc + (r.hy25 ?? 0), 0));
  const sumAn50 = round2(rows.reduce((acc, r) => acc + (r.an50 ?? 0), 0));
  const grandTotal = round2(rows.reduce((acc, r) => acc + (r.combinedTotal ?? 0), 0));
  const maxGrandTotal = rows.reduce((acc, r) => acc + r.combinedMax, 0);

  const grandPct =
    hasAnyCombined && maxGrandTotal > 0 ? (grandTotal / maxGrandTotal) * 100 : null;
  const overallGrade = calculateGrade(grandPct);
  const division = getHindiDivision(grandPct);

  const suppSubjects = rows.filter((r) => r.grade === 'E').map((r) => r.label);
  const resultLabel = !hasAnyCombined
    ? '-'
    : suppSubjects.length === 0
      ? 'उत्तीर्ण'
      : options.examMode === 'supplementary'
        ? 'कक्षोन्नति'
        : 'पूरक';

  const titleText = isClass5
    ? `प्राथमिक प्रमाण पत्र परीक्षा वर्ष - ${options.examYear}`
    : `पूर्व माध्यमिक प्रमाण पत्र परीक्षा वर्ष - ${options.examYear}`;

  const examSentenceText = isClass5
    ? `से प्राथमिक प्रमाण पत्र ${
        options.examMode === 'supplementary' ? 'पूरक' : 'वार्षिक'
      } परीक्षा ${options.examYear} में सम्मिलित हुए ।`
    : `से पूर्व माध्यमिक प्रमाण पत्र ${
        options.examMode === 'supplementary' ? 'पूरक' : 'वार्षिक'
      } परीक्षा ${options.examYear} में सम्मिलित हुए ।`;

  const dobDots = formatDobDots(student.dob);
  const dobHindiWords = dateToHindiWords(student.dob);
  const totalInWords = hasAnyCombined ? numberToHindiWords(Math.round(grandTotal)) : '';
  const certNoDisplay =
    student.certNo?.trim() || `${isClass5 ? '50' : '80'}${String(serialIndex + 101).padStart(3, '0')}`;
  const examCenterDisplay = options.examCenter.trim() || school.schoolName;

  // Fine diagonal watermark lines
  const watermarkText = `${titleText} • ${school.district}   `;

  return (
    <div
      className={`print-color-hd mx-auto max-w-[820px] select-none ${
        addPageBreak ? 'print-break-after mb-8 print:mb-0' : ''
      }`}
    >
      {/* Outer HD Rounded Certificate Frame */}
      <div
        className="relative rounded-[26px] overflow-hidden shadow-[0_14px_40px_rgba(15,23,42,0.16)] print:shadow-none"
        style={{
          border: `3.5px solid ${theme.outerBorder}`,
          backgroundColor: theme.paperBg,
        }}
      >
        {/* Subtle Repeating Diagonal Security Watermark Layer */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden z-0 flex flex-col justify-between py-14"
          aria-hidden="true"
        >
          {Array.from({ length: 14 }).map((_, i) => (
            <div
              key={i}
              className="whitespace-nowrap text-[11px] font-bold tracking-widest -rotate-12 -ml-10"
              style={{ color: theme.watermarkColor }}
            >
              {watermarkText.repeat(5)}
            </div>
          ))}
        </div>

        {/* Center Watermark Emblem */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-0 opacity-[0.06]"
          aria-hidden="true"
        >
          <EducationCrestSvg ringColor={theme.outerBorder} size={290} />
        </div>

        {/* ================= TOP HD COLORED CURVED HEADER BAND ================= */}
        <div
          className="relative z-10 px-4 sm:px-6 pt-3.5 pb-3 text-white"
          style={{
            background: theme.headerGradient,
            backgroundImage: `${theme.headerGradient}, repeating-linear-gradient(45deg, ${theme.headerPatternTint} 0px, ${theme.headerPatternTint} 2px, transparent 2px, transparent 8px)`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            {/* Left Circular Education Emblem */}
            <div className="shrink-0 drop-shadow-md">
              <EducationCrestSvg ringColor={theme.outerBorder} size={68} />
            </div>

            {/* Center Titles */}
            <div className="flex-1 text-center min-w-0">
              <div className="text-xs sm:text-sm font-bold tracking-wide text-white/95">
                स्कूल शिक्षा विभाग • छत्तीसगढ़
              </div>
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white drop-shadow-xs leading-tight mt-0.5">
                {titleText}
              </h1>
              <div className="mt-1.5 inline-block">
                <span
                  className="inline-block px-5 py-0.5 rounded-md font-extrabold text-xs sm:text-sm shadow-xs"
                  style={{
                    backgroundColor: theme.pillBg,
                    color: theme.pillText,
                  }}
                >
                  प्रमाण पत्र-सह अंकसूची
                </span>
              </div>
            </div>

            {/* Right Balance Spacer for optical centering */}
            <div className="hidden sm:block w-[68px] shrink-0" />
          </div>
        </div>

        {/* ================= DARK DISTRICT STRIP ================= */}
        <div
          className="relative z-10 text-center py-1.5 text-white font-extrabold text-sm sm:text-base tracking-wide"
          style={{ backgroundColor: theme.barBg }}
        >
          जिला - {school.district}
        </div>

        {/* ================= MAIN CERTIFICATE BODY ================= */}
        <div className="relative z-10 px-3.5 sm:px-5 pt-3 pb-4 space-y-2.5 text-slate-950">
          {/* 1. 7-Column Top Identification Strip */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-900 text-center text-[10px] sm:text-[11px]">
              <thead>
                <tr style={{ backgroundColor: theme.tableSubHeaderBg }}>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">
                    प्रमाण पत्र क्रमांक
                  </th>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">
                    शाला प्रवेशांक
                  </th>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">माध्यम</th>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">
                    यू - डाईस कोड
                  </th>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">PEN नम्बर</th>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">
                    अपार आई.डी.नं.
                  </th>
                  <th className="border border-slate-900 px-1.5 py-1 font-bold">अनुक्रमांक</th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white/65 font-extrabold text-[11px] sm:text-xs">
                  <td className="border border-slate-900 px-1.5 py-1.5 font-mono">
                    {certNoDisplay}
                  </td>
                  <td className="border border-slate-900 px-1.5 py-1.5 font-mono">
                    {student.admissionNo?.trim() || '-'}
                  </td>
                  <td className="border border-slate-900 px-1.5 py-1.5">
                    {student.medium?.trim() || 'हिन्दी'}
                  </td>
                  <td className="border border-slate-900 px-1.5 py-1.5 font-mono">
                    {school.udiseCode || '-'}
                  </td>
                  <td className="border border-slate-900 px-1.5 py-1.5 font-mono">
                    {student.pen?.trim() || '-'}
                  </td>
                  <td className="border border-slate-900 px-1.5 py-1.5 font-mono">
                    {student.apaarId?.trim() || '-'}
                  </td>
                  <td className="border border-slate-900 px-1.5 py-1.5 font-mono">
                    {student.rollNo || '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 2. Certification Statement Heading */}
          <div className="text-center text-xs sm:text-sm font-bold text-slate-900 pt-0.5">
            प्रमाणित किया जाता है कि
          </div>

          {/* 3. Bordered Student Particulars Box */}
          <div className="border border-slate-900 px-3 sm:px-4 py-2.5 bg-white/40 text-xs sm:text-[13px] space-y-1">
            <div className="grid grid-cols-[135px_12px_1fr] sm:grid-cols-[155px_14px_1fr] items-baseline">
              <span className="font-semibold">श्री/श्रीमती/कुमारी</span>
              <span className="font-bold">:</span>
              <span className="font-extrabold text-slate-950 text-[13px] sm:text-sm">
                {student.name}
              </span>
            </div>

            <div className="grid grid-cols-[135px_12px_1fr] sm:grid-cols-[155px_14px_1fr] items-baseline">
              <span className="font-semibold">पिता/पति का नाम श्री</span>
              <span className="font-bold">:</span>
              <span className="font-bold text-slate-950">{student.fatherName}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-y-1 items-baseline">
              <div className="grid grid-cols-[135px_12px_1fr] sm:grid-cols-[155px_14px_1fr] items-baseline">
                <span className="font-semibold">माता का नाम श्रीमती</span>
                <span className="font-bold">:</span>
                <span className="font-bold text-slate-950">{student.motherName || '-'}</span>
              </div>
              {student.caste?.trim() && (
                <div className="sm:pr-6">
                  <span className="font-semibold">जाति : </span>
                  <span className="font-bold">{student.caste.trim()}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-5 gap-y-1 items-baseline">
              <div className="grid grid-cols-[135px_12px_auto] sm:grid-cols-[155px_14px_auto] items-baseline">
                <span className="font-semibold">जन्मतिथि (अंको में)</span>
                <span className="font-bold">:</span>
                <span className="font-mono font-extrabold text-slate-950">{dobDots}</span>
              </div>
              <div>
                <span className="font-semibold">शब्दों में : </span>
                <span className="font-bold text-slate-900">
                  {dobHindiWords || '..........................................'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-[135px_12px_1fr] sm:grid-cols-[155px_14px_1fr] items-baseline">
              <span className="font-semibold">शाला का नाम</span>
              <span className="font-bold">:</span>
              <span className="font-bold text-slate-950">{school.schoolName}</span>
            </div>

            <div className="grid grid-cols-[135px_12px_1fr] sm:grid-cols-[155px_14px_1fr] items-baseline">
              <span className="font-semibold">परीक्षा केन्द्र</span>
              <span className="font-bold">:</span>
              <span className="font-bold text-slate-950">{examCenterDisplay}</span>
            </div>

            <div className="text-center font-bold pt-1 text-xs sm:text-[13px]">
              {examSentenceText}
            </div>
            <div className="font-bold text-xs pt-0.5">विषयवार प्राप्तांक का विवरण :-</div>
          </div>

          {/* 4. Dark Exam Type Sub-Banner */}
          <div
            className="text-center py-1 text-white font-extrabold text-xs sm:text-sm tracking-wide rounded-xs"
            style={{ backgroundColor: theme.barBg }}
          >
            {options.examMode === 'supplementary' ? 'पूरक परीक्षा' : 'वार्षिक परीक्षा'}
          </div>

          {/* 5. Dual-Panel Marks Table (Scholastic 25%+25%+50% + Co-Scholastic Side-by-Side) */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_165px] gap-1.5 items-stretch">
            {/* LEFT PANEL: सैद्धांतिक विषय */}
            <div className="overflow-x-auto">
              <table className="w-full h-full border-collapse border border-slate-900 text-center text-[9.5px] sm:text-[10.5px]">
                <thead>
                  <tr style={{ backgroundColor: theme.barBg }} className="text-white">
                    <th colSpan={11} className="border border-slate-900 py-1 font-extrabold text-xs">
                      सैद्धांतिक विषय
                    </th>
                  </tr>
                  <tr style={{ backgroundColor: theme.tableHeaderBg }} className="leading-tight">
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-1 font-extrabold text-left min-w-[74px]">
                      विषय
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1 font-extrabold">
                      त्रैमासिक
                      <div className="text-[8.5px] font-semibold">({qRule.total})</div>
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1 font-extrabold">
                      अर्धवार्षिक
                      <div className="text-[8.5px] font-semibold">({hRule.total})</div>
                    </th>
                    <th colSpan={3} className="border border-slate-900 px-1 py-1 font-extrabold">
                      वार्षिक परीक्षा ({aRule.total} अंक)
                    </th>
                    <th colSpan={5} className="border border-slate-900 px-1 py-1 font-extrabold">
                      अधिभार सहित परिणाम (त्रै. 25% + अर्ध. 25% + वा. 50% = 100)
                    </th>
                  </tr>
                  <tr style={{ backgroundColor: theme.tableSubHeaderBg }} className="text-[8.5px] sm:text-[9.5px] leading-tight">
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">
                      लि.
                      <div>({aRule.written})</div>
                    </th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">
                      प्रा.
                      <div>({aRule.project})</div>
                    </th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">योग</th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">
                      त्रै.
                      <div>25%</div>
                    </th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">
                      अर्ध.
                      <div>25%</div>
                    </th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">
                      वा.
                      <div>50%</div>
                    </th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">
                      कुल योग
                      <div>(100)</div>
                    </th>
                    <th className="border border-slate-900 px-0.5 py-1 font-bold">ग्रेड</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="bg-white/55 font-bold">
                      <td className="border border-slate-900 px-1.5 py-1.5 text-left font-extrabold">
                        {r.label}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.qTotal !== null ? r.qTotal : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.hyTotal !== null ? r.hyTotal : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.anWritten !== null ? r.anWritten : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.anProject !== null ? r.anProject : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5 font-extrabold">
                        {r.anTotal !== null ? r.anTotal : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.q25 !== null ? r.q25 : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.hy25 !== null ? r.hy25 : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5">
                        {r.an50 !== null ? r.an50 : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5 font-extrabold">
                        {r.combinedTotal !== null ? r.combinedTotal : '-'}
                      </td>
                      <td className="border border-slate-900 px-0.5 py-1.5 font-extrabold">
                        {r.grade}
                      </td>
                    </tr>
                  ))}

                  {/* योग Row */}
                  <tr style={{ backgroundColor: theme.totalRowBg }} className="font-extrabold text-[10.5px]">
                    <td className="border border-slate-900 px-1.5 py-1.5 text-left">योग</td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyQ ? sumQ : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyHy ? sumHy : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyAnWritten ? sumAnWritten : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyAnProject ? sumAnProject : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyAn ? sumAnTotal : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyQ ? sumQ25 : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyHy ? sumHy25 : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyAn ? sumAn50 : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">
                      {hasAnyCombined ? `${grandTotal}/${maxGrandTotal}` : '-'}
                    </td>
                    <td className="border border-slate-900 px-0.5 py-1.5">{overallGrade}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* RIGHT PANEL: सह-संज्ञानात्मक क्षेत्र */}
            <div className="overflow-x-auto">
              <table className="w-full h-full border-collapse border border-slate-900 text-center text-[10px] sm:text-[11px]">
                <thead>
                  <tr style={{ backgroundColor: theme.barBg }} className="text-white">
                    <th colSpan={2} className="border border-slate-900 py-1 font-extrabold text-xs">
                      सह-संज्ञानात्मक क्षेत्र
                    </th>
                  </tr>
                  <tr style={{ backgroundColor: theme.tableHeaderBg }}>
                    <th className="border border-slate-900 px-1.5 py-1.5 font-extrabold text-left">
                      विषय
                    </th>
                    <th className="border border-slate-900 px-1.5 py-1.5 font-extrabold w-12">
                      {isClass5 ? 'ग्रेड/अंक' : 'ग्रेड'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {coScholasticDefs.map((item) => (
                    <tr key={item.id} className="bg-white/55">
                      <td className="border border-slate-900 px-1.5 py-1 text-left font-bold leading-tight">
                        {item.label}
                      </td>
                      <td className="border border-slate-900 px-1 py-1 font-extrabold">
                        {student.coScholastic?.[item.id] || ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. Bottom Summary + Grade Legend Box */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_175px] gap-3 pt-1 items-start">
            {/* Left Result Summary & Signatures */}
            <div className="flex flex-col justify-between h-full space-y-2 text-xs sm:text-[13px]">
              <div className="space-y-1.5">
                <div>
                  <span className="font-bold">
                    {isClass5
                      ? 'प्राप्तांको का योग (अक्षरों में) : '
                      : 'संज्ञानात्मक क्षेत्र के प्राप्तांको का योग (अक्षरों में) : '}
                  </span>
                  <span className="font-extrabold text-slate-950">
                    {totalInWords || '-'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="font-bold">प्रतिशत (सैद्धांतिक परीक्षा) : </span>
                    <span className="font-extrabold">
                      {grandPct !== null ? `${grandPct.toFixed(2)}%` : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold">श्रेणी : </span>
                    <span className="font-extrabold">{division}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="font-bold">परीक्षाफल : </span>
                    <span
                      className="font-extrabold text-sm"
                      style={{ color: theme.accentText }}
                    >
                      {resultLabel}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold">ग्रेड : </span>
                    <span className="font-extrabold text-sm">{overallGrade}</span>
                  </div>
                </div>

                <div>
                  <span className="font-bold">पूरक के विषय : </span>
                  <span className="font-bold">
                    {suppSubjects.length > 0 ? suppSubjects.join(', ') : 'निरंक'}
                  </span>
                </div>
              </div>

              {/* 3-Column Official Signature Strip (Clean Blank Spaces for Wet Signatures & Seal) */}
              <div className="grid grid-cols-3 gap-2 pt-10 text-center text-[11px] sm:text-xs font-extrabold text-slate-900">
                <div>
                  <div className="border-t border-slate-700 pt-1 mx-1">हस्ताक्षर</div>
                  <div className="text-[10px] font-bold">संस्था प्रधान एवं पद मुद्रा</div>
                </div>
                <div>
                  <div className="border-t border-slate-700 pt-1 mx-1">सचिव</div>
                  <div className="text-[10px] font-bold">जिला केन्द्रीकृत परीक्षा समिति</div>
                </div>
                <div>
                  <div className="border-t border-slate-700 pt-1 mx-1">अध्यक्ष</div>
                  <div className="text-[10px] font-bold">जिला केन्द्रीकृत परीक्षा समिति</div>
                </div>
              </div>
            </div>

            {/* Right Compact Grade Scale Legend Table */}
            <table className="w-full border-collapse border border-slate-900 text-center text-[10px]">
              <thead>
                <tr style={{ backgroundColor: theme.barBg }} className="text-white">
                  <th colSpan={2} className="border border-slate-900 py-1 font-extrabold text-[11px]">
                    ग्रेड का विवरण
                  </th>
                </tr>
                <tr style={{ backgroundColor: theme.tableHeaderBg }}>
                  <th className="border border-slate-900 px-1 py-0.5 font-extrabold">
                    प्राप्तांको का प्रतिशत
                  </th>
                  <th className="border border-slate-900 px-1 py-0.5 font-extrabold w-10">
                    ग्रेड
                  </th>
                </tr>
              </thead>
              <tbody>
                {GRADE_SCALE.map((g) => (
                  <tr key={g.grade} className="bg-white/60 font-bold">
                    <td className="border border-slate-900 px-1 py-0.5">{g.rangeLabel}</td>
                    <td className="border border-slate-900 px-1 py-0.5 font-extrabold">
                      {g.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
