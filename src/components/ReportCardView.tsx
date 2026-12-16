import React, { useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  ClassNum,
  MarksStore,
  SchoolProfile,
  Student,
} from '../types';
import {
  computeStudentConsolidatedResult,
  formatPercent,
  getClassesForSchool,
  getClassLabel,
  getGradeRemark,
  getMaxMarksRule,
  getSectionLabelForClass,
  GRADE_SCALE,
  sortStudents,
} from '../utils/academic';
import {
  BoardCertOptions,
  BoardProgressCard,
  CO_SCHOLASTIC_CLASS_5,
  CO_SCHOLASTIC_CLASS_8,
  EducationCrestSvg,
  getProgressCardTheme,
} from './BoardProgressCard';
import { Printer, User, Users, SlidersHorizontal, Award, Check } from 'lucide-react';

interface ReportCardViewProps {
  school: SchoolProfile;
  students: Student[];
  marks: MarksStore;
  settings: AppSettings;
  onUpdateStudent?: (updated: Student) => void;
}

/**
 * Classes 1–4 (Rosewood-Maroon theme matching Class 5)
 * & Classes 6–7 (Slate-Indigo theme matching Class 8)
 * Same consolidated (25% + 25% + 50%) Progress Card format in HD full color!
 */
const SingleProgressCard: React.FC<{
  school: SchoolProfile;
  student: Student;
  marks: MarksStore;
  settings: AppSettings;
  addPageBreak?: boolean;
}> = ({ school, student, marks, settings, addPageBreak }) => {
  const consolidated = computeStudentConsolidatedResult(student, marks, settings);
  const qRule = getMaxMarksRule(student.classNum, 'quarterly', settings);
  const hRule = getMaxMarksRule(student.classNum, 'halfYearly', settings);
  const aRule = getMaxMarksRule(student.classNum, 'annual', settings);
  const theme = getProgressCardTheme(student.classNum);

  const watermarkText = `${school.schoolName} • प्रगति पत्रक सत्र ${school.session}   `;

  return (
    <div
      className={`print-color-hd mx-auto max-w-[820px] ${
        addPageBreak ? 'print-break-after mb-8 print:mb-0' : ''
      }`}
    >
      {/* Outer HD Rounded Certificate Frame matching Class 5 (1–4) & Class 8 (6–7) */}
      <div
        className="relative rounded-[26px] overflow-hidden shadow-[0_14px_40px_rgba(15,23,42,0.14)] print:shadow-none"
        style={{
          border: `3.5px solid ${theme.outerBorder}`,
          backgroundColor: theme.paperBg,
        }}
      >
        {/* Subtle Repeating Diagonal Watermark */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden z-0 flex flex-col justify-between py-14"
          aria-hidden="true"
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="whitespace-nowrap text-[11px] font-bold tracking-widest -rotate-12 -ml-10"
              style={{ color: theme.watermarkColor }}
            >
              {watermarkText.repeat(5)}
            </div>
          ))}
        </div>

        {/* Center Subtle Emblem Watermark */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-0 opacity-[0.055]"
          aria-hidden="true"
        >
          <EducationCrestSvg ringColor={theme.outerBorder} size={270} />
        </div>

        {/* Top HD Colored Curved Header Band */}
        <div
          className="relative z-10 px-4 sm:px-6 pt-3.5 pb-3 text-white"
          style={{
            background: theme.headerGradient,
            backgroundImage: `${theme.headerGradient}, repeating-linear-gradient(45deg, ${theme.headerPatternTint} 0px, ${theme.headerPatternTint} 2px, transparent 2px, transparent 8px)`,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="shrink-0 drop-shadow-md">
              <EducationCrestSvg ringColor={theme.outerBorder} size={64} />
            </div>

            <div className="flex-1 text-center min-w-0">
              <p className="text-xs sm:text-sm font-bold tracking-wide text-white/95">
                स्कूल शिक्षा विभाग • छत्तीसगढ़
              </p>
              <h1 className="text-lg sm:text-2xl font-extrabold text-white drop-shadow-xs leading-tight mt-0.5">
                {school.schoolName}
              </h1>
              <div className="mt-1.5 inline-block">
                <span
                  className="inline-block px-5 py-0.5 rounded-md font-extrabold text-xs sm:text-sm shadow-xs"
                  style={{
                    backgroundColor: theme.pillBg,
                    color: theme.pillText,
                  }}
                >
                  प्रगति पत्रक — {getSectionLabelForClass(student.classNum)} (सत्र {school.session})
                </span>
              </div>
            </div>

            <div className="hidden sm:block w-[64px] shrink-0" />
          </div>
        </div>

        {/* Dark Location Strip */}
        <div
          className="relative z-10 text-center py-1.5 px-3 text-white font-bold text-xs sm:text-sm"
          style={{ backgroundColor: theme.barBg }}
        >
          संकुल: {school.cluster} &nbsp;|&nbsp; विकासखंड: {school.block} &nbsp;|&nbsp; जिला: {school.district}
          {school.udiseCode ? ` • UDISE: ${school.udiseCode}` : ''}
        </div>

        {/* Body Content */}
        <div className="relative z-10 p-4 sm:p-5 text-slate-950">
          {/* Student Details Box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-sm border border-slate-900 rounded-lg p-3 mb-4 bg-white/60">
            <div className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-slate-700 font-semibold">विद्यार्थी का नाम:</span>
              <span className="font-extrabold text-slate-950">{student.name}</span>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-slate-700 font-semibold">कक्षा:</span>
              <span className="font-extrabold" style={{ color: theme.accentText }}>
                {getClassLabel(student.classNum)}
              </span>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-slate-700 font-semibold">पिता का नाम:</span>
              <span className="font-bold text-slate-950">{student.fatherName}</span>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-slate-700 font-semibold">रोल नं. / सरल क्रमांक:</span>
              <span className="font-mono font-bold text-slate-950">{student.rollNo || '-'}</span>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-slate-700 font-semibold">माता का नाम:</span>
              <span className="font-bold text-slate-950">{student.motherName || '-'}</span>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-2">
              <span className="text-slate-700 font-semibold">जन्म तिथि:</span>
              <span className="font-mono font-bold text-slate-950">{student.dob || '-'}</span>
            </div>
            {student.pen && (
              <div className="flex justify-between sm:justify-start sm:gap-2 sm:col-span-2">
                <span className="text-slate-700 font-semibold">PEN नम्बर:</span>
                <span className="font-mono font-bold text-slate-950">{student.pen}</span>
              </div>
            )}
          </div>

          {/* Academic Performance Table (25% + 25% + 50%) */}
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] sm:text-xs border-collapse border border-slate-900 text-center">
              <thead>
                <tr style={{ backgroundColor: theme.tableHeaderBg }}>
                  <th rowSpan={2} className="border border-slate-900 px-2 py-2 text-left font-extrabold">
                    विषय (Subject)
                  </th>
                  <th colSpan={2} className="border border-slate-900 px-1 py-1.5 font-extrabold">
                    त्रैमासिक ({qRule.total})
                    <div className="text-[9px] font-bold">भार: 25%</div>
                  </th>
                  <th colSpan={2} className="border border-slate-900 px-1 py-1.5 font-extrabold">
                    अर्धवार्षिक ({hRule.total})
                    <div className="text-[9px] font-bold">भार: 25%</div>
                  </th>
                  <th colSpan={2} className="border border-slate-900 px-1 py-1.5 font-extrabold">
                    वार्षिक ({aRule.total})
                    <div className="text-[9px] font-bold">भार: 50%</div>
                  </th>
                  <th
                    colSpan={3}
                    className="border border-slate-900 px-1 py-1.5 font-extrabold text-white"
                    style={{ backgroundColor: theme.barBg }}
                  >
                    समेकित वार्षिक (100%)
                    <div className="text-[9px] font-semibold text-white/90">25% + 25% + 50%</div>
                  </th>
                </tr>
                <tr style={{ backgroundColor: theme.tableSubHeaderBg }} className="text-[10px]">
                  <th className="border border-slate-900 py-1 px-1 font-bold">प्राप्त</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">25%</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">प्राप्त</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">25%</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">प्राप्त</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">50%</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">योग</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">प्रतिशत</th>
                  <th className="border border-slate-900 py-1 px-1 font-bold">ग्रेड</th>
                </tr>
              </thead>
              <tbody>
                {consolidated.subjectConsolidated.map((sc, idx) => {
                  const qSub = consolidated.quarterly.subjects[idx];
                  const hSub = consolidated.halfYearly.subjects[idx];
                  const aSub = consolidated.annual.subjects[idx];
                  return (
                    <tr key={sc.subject.id} className="bg-white/60">
                      <td className="border border-slate-900 px-2 py-2 text-left font-extrabold text-slate-950">
                        {sc.subject.name}
                      </td>
                      <td className="border border-slate-900 py-2 px-1 font-bold">
                        {qSub.total !== null ? qSub.total : '-'}
                      </td>
                      <td
                        className="border border-slate-900 py-2 px-1 font-semibold"
                        style={{ backgroundColor: theme.tableSubHeaderBg }}
                      >
                        {sc.qWeighted !== null ? sc.qWeighted : '-'}
                      </td>
                      <td className="border border-slate-900 py-2 px-1 font-bold">
                        {hSub.total !== null ? hSub.total : '-'}
                      </td>
                      <td
                        className="border border-slate-900 py-2 px-1 font-semibold"
                        style={{ backgroundColor: theme.tableSubHeaderBg }}
                      >
                        {sc.hWeighted !== null ? sc.hWeighted : '-'}
                      </td>
                      <td className="border border-slate-900 py-2 px-1 font-bold">
                        {aSub.total !== null ? aSub.total : '-'}
                      </td>
                      <td
                        className="border border-slate-900 py-2 px-1 font-semibold"
                        style={{ backgroundColor: theme.tableSubHeaderBg }}
                      >
                        {sc.aWeighted !== null ? sc.aWeighted : '-'}
                      </td>
                      <td className="border border-slate-900 py-2 px-1 font-extrabold">
                        {sc.totalObtained !== null ? `${sc.totalObtained}/${sc.totalMax}` : '-'}
                      </td>
                      <td className="border border-slate-900 py-2 px-1 font-semibold">
                        {formatPercent(sc.percentage)}
                      </td>
                      <td
                        className="border border-slate-900 py-2 px-1 font-extrabold"
                        style={{ color: theme.accentText }}
                      >
                        {sc.grade}
                      </td>
                    </tr>
                  );
                })}

                {/* Grand Total Row */}
                <tr style={{ backgroundColor: theme.totalRowBg }} className="font-extrabold">
                  <td className="border border-slate-900 px-2 py-2 text-left">महायोग</td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.quarterly.hasAnyMark
                      ? `${consolidated.quarterly.grandTotal}/${consolidated.quarterly.maxGrandTotal}`
                      : '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.quarterly.grade}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.halfYearly.hasAnyMark
                      ? `${consolidated.halfYearly.grandTotal}/${consolidated.halfYearly.maxGrandTotal}`
                      : '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.halfYearly.grade}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.annual.hasAnyMark
                      ? `${consolidated.annual.grandTotal}/${consolidated.annual.maxGrandTotal}`
                      : '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.annual.grade}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {consolidated.hasAnyMark
                      ? `${consolidated.consolidatedTotal}/${consolidated.consolidatedMax}`
                      : '-'}
                  </td>
                  <td className="border border-slate-900 py-2 px-1">
                    {formatPercent(consolidated.consolidatedPercentage)}
                  </td>
                  <td className="border border-slate-900 py-2 px-1 text-sm" style={{ color: theme.accentText }}>
                    {consolidated.consolidatedGrade}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="text-[10px] text-slate-800 font-semibold mt-1.5">
              * वार्षिक समेकित परीक्षाफल गणना सूत्र: 25% त्रैमासिक परीक्षा + 25% अर्धवार्षिक परीक्षा + 50% वार्षिक परीक्षा के अंक।
            </p>
          </div>

          {/* Final Consolidated Result Box */}
          <div
            className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center border border-slate-900 rounded-lg p-3"
            style={{ backgroundColor: theme.tableSubHeaderBg }}
          >
            <div>
              <div className="text-[11px] font-bold text-slate-700">समेकित प्राप्तांक</div>
              <div className="text-base font-extrabold text-slate-950">
                {consolidated.hasAnyMark
                  ? `${consolidated.consolidatedTotal} / ${consolidated.consolidatedMax}`
                  : '-'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-700">समेकित प्रतिशत</div>
              <div className="text-base font-extrabold text-slate-950">
                {formatPercent(consolidated.consolidatedPercentage)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-700">वार्षिक समेकित ग्रेड</div>
              <div className="text-lg font-extrabold" style={{ color: theme.accentText }}>
                {consolidated.consolidatedGrade}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-700">प्रदर्शन टिप्पणी</div>
              <div className="text-sm font-extrabold text-slate-950">
                {getGradeRemark(consolidated.consolidatedGrade)}
              </div>
            </div>
          </div>

          {/* Grading Legend */}
          <div className="mt-4">
            <div className="text-[11px] font-extrabold text-slate-900 mb-1">
              संज्ञानात्मक क्षेत्र ग्रेडिंग मापदंड:
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1 text-[10px] text-center">
              {GRADE_SCALE.map((g) => (
                <div key={g.grade} className="border border-slate-900 py-1 px-0.5 bg-white/70">
                  <div className="font-extrabold" style={{ color: theme.accentText }}>
                    {g.grade}
                  </div>
                  <div className="text-[9px] font-semibold">{g.rangeLabel}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Signatures */}
          <div className="mt-12 pt-2 grid grid-cols-3 gap-4 text-center text-xs font-extrabold text-slate-900">
            <div>
              <div className="border-t border-slate-900 pt-1 mx-2">कक्षा शिक्षक</div>
            </div>
            <div>
              <div className="border-t border-slate-900 pt-1 mx-2">अभिभावक के हस्ताक्षर</div>
            </div>
            <div>
              <div className="border-t border-slate-900 pt-1 mx-2">
                संस्था प्रधान एवं पद मुद्रा
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function deriveExamYearFromSession(session?: string): string {
  const s = (session || '').trim();
  const m = s.match(/(\d{4})\s*[-–]\s*(\d{2,4})/);
  if (m) {
    const startYear = Number(m[1]);
    if (m[2].length === 4) return m[2];
    return String(Math.floor(startYear / 100) * 100 + Number(m[2]));
  }
  return String(new Date().getFullYear());
}

export const ReportCardView: React.FC<ReportCardViewProps> = ({
  school,
  students,
  marks,
  settings,
  onUpdateStudent,
}) => {
  const allowedClasses = useMemo(
    () => getClassesForSchool(school, students),
    [school, students]
  );

  const initialClass = useMemo<ClassNum>(() => {
    const firstWithStudents = allowedClasses.find((c) =>
      students.some((s) => s.classNum === c)
    );
    return firstWithStudents ?? allowedClasses[0] ?? 1;
  }, [allowedClasses]);

  const [selectedClass, setSelectedClass] = useState<ClassNum>(initialClass);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [printMode, setPrintMode] = useState<'single' | 'all'>('single');

  // Board Certificate (5th & 8th) options
  const [useBoardFormatFor5And8, setUseBoardFormatFor5And8] = useState<boolean>(true);
  const [showCertEditor, setShowCertEditor] = useState<boolean>(false);
  const [examYear, setExamYear] = useState<string>(() =>
    deriveExamYearFromSession(school.session)
  );
  const [examMode, setExamMode] = useState<'annual' | 'supplementary'>('annual');
  const [examCenter, setExamCenter] = useState<string>(school.schoolName);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  useEffect(() => {
    setExamCenter(school.schoolName);
  }, [school.schoolName]);

  useEffect(() => {
    if (!allowedClasses.includes(selectedClass)) {
      setSelectedClass(allowedClasses[0] ?? 1);
    }
  }, [allowedClasses, selectedClass]);

  const isBoardClass = selectedClass === 5 || selectedClass === 8;
  const activeBoardMode = isBoardClass && useBoardFormatFor5And8;

  const classStudents = useMemo(
    () =>
      sortStudents(
        students.filter((s) => s.classNum === selectedClass),
        'roll'
      ),
    [students, selectedClass]
  );

  useEffect(() => {
    if (classStudents.length > 0) {
      if (!classStudents.some((s) => s.id === selectedStudentId)) {
        setSelectedStudentId(classStudents[0].id);
      }
    } else {
      setSelectedStudentId('');
    }
  }, [classStudents, selectedStudentId]);

  const currentStudentIndex = classStudents.findIndex((s) => s.id === selectedStudentId);
  const currentStudent =
    currentStudentIndex >= 0 ? classStudents[currentStudentIndex] : null;

  const boardOptions: BoardCertOptions = {
    examYear: examYear.trim() || deriveExamYearFromSession(school.session),
    examMode,
    examCenter,
  };

  const coScholasticList =
    selectedClass === 5 ? CO_SCHOLASTIC_CLASS_5 : CO_SCHOLASTIC_CLASS_8;

  const patchCurrentStudent = (patch: Partial<Omit<Student, 'id' | 'createdAt'>>) => {
    if (!currentStudent || !onUpdateStudent) return;
    onUpdateStudent({
      ...currentStudent,
      ...patch,
    });
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Controls (Hidden on Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2 flex-wrap">
              <span>प्रगति पत्रक / प्रमाण पत्र-सह अंकसूची</span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white"
                style={{
                  backgroundColor: selectedClass <= 5 ? '#9D4660' : '#4E5C89',
                }}
              >
                {selectedClass <= 5
                  ? 'HD प्राथमिक थीम (कक्षा 1–5)'
                  : 'HD पूर्व माध्यमिक थीम (कक्षा 6–8)'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeBoardMode
                ? 'कक्षा 5वीं / 8वीं बोर्ड प्रमाण पत्र-सह अंकसूची (त्रैमासिक 25% + अर्धवार्षिक 25% + वार्षिक 50% एवं सह-संज्ञानात्मक क्षेत्र सहित HD रंगीन A4)'
                : 'त्रैमासिक 25% + अर्धवार्षिक 25% + वार्षिक 50% समेकित ग्रेड सहित HD रंगीन A4 प्रगति पत्रक'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setPrintMode('single')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  printMode === 'single'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5" /> एकल छात्र
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('all')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  printMode === 'all'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> पूरी कक्षा ({classStudents.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={classStudents.length === 0}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white font-extrabold text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              HD प्रिंट / PDF सहेजें (A4)
            </button>
          </div>
        </div>

        {/* Class & Student Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(Number(e.target.value) as ClassNum)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {allowedClasses.map((cls) => (
              <option key={cls} value={cls}>
                {getClassLabel(cls)} — {cls <= 5 ? 'प्राथमिक' : 'पूर्व माध्यमिक'}
                {cls === 5 || cls === 8 ? ' ★ (बोर्ड प्रमाण-पत्र)' : ''} (
                {students.filter((s) => s.classNum === cls).length} छात्र)
              </option>
            ))}
          </select>

          {printMode === 'single' && (
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              disabled={classStudents.length === 0}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {classStudents.map((stu, idx) => (
                <option key={stu.id} value={stu.id}>
                  {idx + 1}. {stu.name} (पिता: {stu.fatherName})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Class 5th & 8th Board Certificate Format Switcher & Quick Editor Toggle */}
        {isBoardClass && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setUseBoardFormatFor5And8(true)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  useBoardFormatFor5And8
                    ? 'text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                style={
                  useBoardFormatFor5And8
                    ? { backgroundColor: selectedClass === 5 ? '#9D4660' : '#4E5C89' }
                    : undefined
                }
              >
                <Award className="w-3.5 h-3.5" />
                बोर्ड प्रमाण पत्र-सह अंकसूची (25+25+50%)
              </button>
              <button
                type="button"
                onClick={() => setUseBoardFormatFor5And8(false)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                  !useBoardFormatFor5And8
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                मानक प्रगति पत्रक (25+25+50%)
              </button>
            </div>

            {activeBoardMode && (
              <button
                type="button"
                onClick={() => setShowCertEditor((v) => !v)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showCertEditor
                  ? 'विवरण संपादक बंद करें'
                  : 'प्रमाण-पत्र विवरण / सह-संज्ञानात्मक ग्रेड भरें'}
              </button>
            )}
          </div>
        )}

        {/* Collapsible Board Certificate Details & Co-Scholastic Quick Editor */}
        {activeBoardMode && showCertEditor && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-slate-800">
                प्रमाण पत्र सेटिंग्स ({getClassLabel(selectedClass)})
              </div>
              {savedToast && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <Check className="w-3 h-3" /> सुरक्षित हुआ
                </span>
              )}
            </div>

            {/* Common Board Exam Options */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  परीक्षा वर्ष
                </label>
                <input
                  type="text"
                  value={examYear}
                  onChange={(e) => setExamYear(e.target.value)}
                  placeholder="2027"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  परीक्षा का प्रकार
                </label>
                <select
                  value={examMode}
                  onChange={(e) =>
                    setExamMode(e.target.value as 'annual' | 'supplementary')
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                >
                  <option value="annual">वार्षिक परीक्षा</option>
                  <option value="supplementary">पूरक परीक्षा</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  परीक्षा केन्द्र का नाम
                </label>
                <input
                  type="text"
                  value={examCenter}
                  onChange={(e) => setExamCenter(e.target.value)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                />
              </div>
            </div>

            {/* Selected Student's Board Identification & Co-Scholastic Grades */}
            {currentStudent && onUpdateStudent && (
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="text-xs font-extrabold text-slate-700">
                  चयनित विद्यार्थी ({currentStudent.name}) का अतिरिक्त विवरण:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      प्रमाण पत्र क्रमांक
                    </label>
                    <input
                      type="text"
                      value={currentStudent.certNo || ''}
                      onChange={(e) => patchCurrentStudent({ certNo: e.target.value })}
                      placeholder="जैसे: 70176"
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      शाला प्रवेशांक
                    </label>
                    <input
                      type="text"
                      value={currentStudent.admissionNo || ''}
                      onChange={(e) => patchCurrentStudent({ admissionNo: e.target.value })}
                      placeholder="जैसे: 2697"
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      अपार आई.डी. नं.
                    </label>
                    <input
                      type="text"
                      value={currentStudent.apaarId || ''}
                      onChange={(e) => patchCurrentStudent({ apaarId: e.target.value })}
                      placeholder="12 अंकों की ID"
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      जाति (वैकल्पिक)
                    </label>
                    <input
                      type="text"
                      value={currentStudent.caste || ''}
                      onChange={(e) => patchCurrentStudent({ caste: e.target.value })}
                      placeholder="जैसे: साहू / सतनामी"
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      माध्यम
                    </label>
                    <input
                      type="text"
                      value={currentStudent.medium || 'हिन्दी'}
                      onChange={(e) => patchCurrentStudent({ medium: e.target.value })}
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-600 mb-1.5">
                    सह-संज्ञानात्मक क्षेत्र ग्रेड (A+, A, B+, B, C+, C):
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {coScholasticList.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
                        <span className="text-[11px] font-bold text-slate-700 flex-1 truncate" title={item.label}>
                          {item.label}
                        </span>
                        <select
                          value={currentStudent.coScholastic?.[item.id] || ''}
                          onChange={(e) =>
                            patchCurrentStudent({
                              coScholastic: {
                                ...(currentStudent.coScholastic ?? {}),
                                [item.id]: e.target.value,
                              },
                            })
                          }
                          className="min-h-[30px] px-1.5 rounded border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-900"
                        >
                          <option value="">-</option>
                          {['A+', 'A', 'B+', 'B', 'C+', 'C', 'D'].map((gr) => (
                            <option key={gr} value={gr}>
                              {gr}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Report Card Display */}
      {classStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="font-bold text-slate-700">
            {getClassLabel(selectedClass)} में कोई विद्यार्थी उपलब्ध नहीं है।
          </p>
        </div>
      ) : printMode === 'single' && currentStudent ? (
        activeBoardMode ? (
          <BoardProgressCard
            school={school}
            student={currentStudent}
            marks={marks}
            settings={settings}
            options={boardOptions}
            serialIndex={currentStudentIndex}
          />
        ) : (
          <SingleProgressCard
            school={school}
            student={currentStudent}
            marks={marks}
            settings={settings}
          />
        )
      ) : (
        <div>
          {classStudents.map((stu, index) =>
            activeBoardMode ? (
              <BoardProgressCard
                key={stu.id}
                school={school}
                student={stu}
                marks={marks}
                settings={settings}
                options={boardOptions}
                serialIndex={index}
                addPageBreak={index < classStudents.length - 1}
              />
            ) : (
              <SingleProgressCard
                key={stu.id}
                school={school}
                student={stu}
                marks={marks}
                settings={settings}
                addPageBreak={index < classStudents.length - 1}
              />
            )
          )}
        </div>
      )}
    </div>
  );
};
