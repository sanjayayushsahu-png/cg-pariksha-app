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
import { Printer, User, Users } from 'lucide-react';

interface ReportCardViewProps {
  school: SchoolProfile;
  students: Student[];
  marks: MarksStore;
  settings: AppSettings;
}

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

  return (
    <div
      className={`bg-white border-2 border-slate-900 rounded-xl p-5 sm:p-7 shadow-xs print-bw print:rounded-none print:p-4 ${
        addPageBreak ? 'print-break-after mb-6 print:mb-0' : ''
      }`}
    >
      {/* Inner Decorative Border */}
      <div className="border border-slate-900 p-4 sm:p-5">
        {/* Top School Header */}
        <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
          <p className="text-xs font-bold tracking-wide text-slate-700">
            छत्तीसगढ़ शासन — स्कूल शिक्षा विभाग
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
            {school.schoolName}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-1">
            संकुल: <span className="font-bold">{school.cluster}</span> &nbsp;|&nbsp;
            विकासखंड: <span className="font-bold">{school.block}</span> &nbsp;|&nbsp;
            जिला: <span className="font-bold">{school.district}</span>
          </p>
          <div className="mt-2.5 inline-block px-5 py-1 border-2 border-slate-900 rounded font-extrabold text-sm sm:text-base">
            प्रगति पत्रक — {getSectionLabelForClass(student.classNum)} (सत्र {school.session})
          </div>
        </div>

        {/* Student Details Box */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-sm border border-slate-900 rounded p-3 mb-4 bg-slate-50/60">
          <div className="flex justify-between sm:justify-start sm:gap-2">
            <span className="text-slate-600 font-semibold">विद्यार्थी का नाम:</span>
            <span className="font-extrabold text-slate-900">{student.name}</span>
          </div>
          <div className="flex justify-between sm:justify-start sm:gap-2">
            <span className="text-slate-600 font-semibold">कक्षा:</span>
            <span className="font-extrabold text-slate-900">{getClassLabel(student.classNum)}</span>
          </div>
          <div className="flex justify-between sm:justify-start sm:gap-2">
            <span className="text-slate-600 font-semibold">पिता का नाम:</span>
            <span className="font-bold text-slate-900">{student.fatherName}</span>
          </div>
          <div className="flex justify-between sm:justify-start sm:gap-2">
            <span className="text-slate-600 font-semibold">रोल नं. / सरल क्रमांक:</span>
            <span className="font-bold text-slate-900">{student.rollNo || '-'}</span>
          </div>
          <div className="flex justify-between sm:justify-start sm:gap-2">
            <span className="text-slate-600 font-semibold">माता का नाम:</span>
            <span className="font-bold text-slate-900">{student.motherName || '-'}</span>
          </div>
          <div className="flex justify-between sm:justify-start sm:gap-2">
            <span className="text-slate-600 font-semibold">जन्म तिथि:</span>
            <span className="font-mono font-bold text-slate-900">{student.dob || '-'}</span>
          </div>
        </div>

        {/* Academic Performance Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] sm:text-xs border-collapse border border-slate-900 text-center">
            <thead>
              <tr className="bg-slate-100">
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
                <th colSpan={3} className="border border-slate-900 px-1 py-1.5 font-extrabold bg-slate-200/70">
                  समेकित वार्षिक (100%)
                  <div className="text-[9px] font-bold">25% + 25% + 50%</div>
                </th>
              </tr>
              <tr className="bg-slate-50 text-[10px]">
                <th className="border border-slate-900 py-1 px-1">प्राप्त</th>
                <th className="border border-slate-900 py-1 px-1">25%</th>
                <th className="border border-slate-900 py-1 px-1">प्राप्त</th>
                <th className="border border-slate-900 py-1 px-1">25%</th>
                <th className="border border-slate-900 py-1 px-1">प्राप्त</th>
                <th className="border border-slate-900 py-1 px-1">50%</th>
                <th className="border border-slate-900 py-1 px-1">योग</th>
                <th className="border border-slate-900 py-1 px-1">प्रतिशत</th>
                <th className="border border-slate-900 py-1 px-1">ग्रेड</th>
              </tr>
            </thead>
            <tbody>
              {consolidated.subjectConsolidated.map((sc, idx) => {
                const qSub = consolidated.quarterly.subjects[idx];
                const hSub = consolidated.halfYearly.subjects[idx];
                const aSub = consolidated.annual.subjects[idx];
                return (
                  <tr key={sc.subject.id}>
                    <td className="border border-slate-900 px-2 py-2 text-left font-bold text-slate-900">
                      {sc.subject.name}
                    </td>
                    <td className="border border-slate-900 py-2 px-1">
                      {qSub.total !== null ? qSub.total : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1 font-semibold bg-slate-50/50">
                      {sc.qWeighted !== null ? sc.qWeighted : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1">
                      {hSub.total !== null ? hSub.total : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1 font-semibold bg-slate-50/50">
                      {sc.hWeighted !== null ? sc.hWeighted : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1">
                      {aSub.total !== null ? aSub.total : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1 font-semibold bg-slate-50/50">
                      {sc.aWeighted !== null ? sc.aWeighted : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1 font-extrabold">
                      {sc.totalObtained !== null ? `${sc.totalObtained}/${sc.totalMax}` : '-'}
                    </td>
                    <td className="border border-slate-900 py-2 px-1 font-semibold">
                      {formatPercent(sc.percentage)}
                    </td>
                    <td className="border border-slate-900 py-2 px-1 font-extrabold">
                      {sc.grade}
                    </td>
                  </tr>
                );
              })}

              {/* Grand Total Row */}
              <tr className="bg-slate-100 font-extrabold">
                <td className="border border-slate-900 px-2 py-2 text-left">
                  महायोग
                </td>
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
                <td className="border border-slate-900 py-2 px-1 text-sm">
                  {consolidated.consolidatedGrade}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-[10px] text-slate-700 font-semibold mt-1.5">
            * वार्षिक समेकित परीक्षाफल गणना सूत्र: 25% त्रैमासिक परीक्षा + 25% अर्धवार्षिक परीक्षा + 50% वार्षिक परीक्षा के अंक।
          </p>
        </div>

        {/* Final Consolidated Result Box */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center border border-slate-900 rounded p-3 bg-slate-50/70">
          <div>
            <div className="text-[11px] font-semibold text-slate-600">समेकित प्राप्तांक</div>
            <div className="text-base font-extrabold text-slate-900">
              {consolidated.hasAnyMark
                ? `${consolidated.consolidatedTotal} / ${consolidated.consolidatedMax}`
                : '-'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-600">समेकित प्रतिशत</div>
            <div className="text-base font-extrabold text-slate-900">
              {formatPercent(consolidated.consolidatedPercentage)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-600">वार्षिक समेकित ग्रेड</div>
            <div className="text-lg font-extrabold text-slate-900">
              {consolidated.consolidatedGrade}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-600">प्रदर्शन टिप्पणी</div>
            <div className="text-sm font-extrabold text-slate-900">
              {getGradeRemark(consolidated.consolidatedGrade)}
            </div>
          </div>
        </div>

        {/* Grading Legend */}
        <div className="mt-4">
          <div className="text-[11px] font-bold text-slate-800 mb-1">
            संज्ञानात्मक क्षेत्र ग्रेडिंग मापदंड:
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1 text-[10px] text-center">
            {GRADE_SCALE.map((g) => (
              <div key={g.grade} className="border border-slate-900 py-1 px-0.5">
                <div className="font-extrabold">{g.grade}</div>
                <div className="text-[9px]">{g.rangeLabel}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Signatures */}
        <div className="mt-12 pt-2 grid grid-cols-3 gap-4 text-center text-xs font-bold text-slate-900">
          <div>
            <div className="border-t border-slate-900 pt-1 mx-2">कक्षा शिक्षक</div>
          </div>
          <div>
            <div className="border-t border-slate-900 pt-1 mx-2">अभिभावक के हस्ताक्षर</div>
          </div>
          <div>
            <div className="border-t border-slate-900 pt-1 mx-2">प्रधान पाठक (हस्ताक्षर व सील)</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ReportCardView: React.FC<ReportCardViewProps> = ({
  school,
  students,
  marks,
  settings,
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

  useEffect(() => {
    if (!allowedClasses.includes(selectedClass)) {
      setSelectedClass(allowedClasses[0] ?? 1);
    }
  }, [allowedClasses, selectedClass]);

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

  const currentStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? null;

  return (
    <div className="space-y-5">
      {/* Controls (Hidden on Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              प्रगति पत्रक (Student Progress Report Card)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              त्रैमासिक, अर्धवार्षिक, वार्षिक एवं समेकित ग्रेड सहित A4 प्रिंट-रेडी अंकसूची
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setPrintMode('single')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  printMode === 'single'
                    ? 'bg-sky-600 text-white'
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
                    ? 'bg-sky-600 text-white'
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
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              प्रिंट करें (A4)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(Number(e.target.value) as ClassNum)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {allowedClasses.map((cls) => (
              <option key={cls} value={cls}>
                {getClassLabel(cls)} — {cls <= 5 ? 'प्राथमिक' : 'पूर्व माध्यमिक'} ({students.filter((s) => s.classNum === cls).length} छात्र)
              </option>
            ))}
          </select>

          {printMode === 'single' && (
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              disabled={classStudents.length === 0}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {classStudents.map((stu, idx) => (
                <option key={stu.id} value={stu.id}>
                  {idx + 1}. {stu.name} (पिता: {stu.fatherName})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Report Card Display */}
      {classStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="font-bold text-slate-700">
            {getClassLabel(selectedClass)} में कोई विद्यार्थी उपलब्ध नहीं है।
          </p>
        </div>
      ) : printMode === 'single' && currentStudent ? (
        <SingleProgressCard
          school={school}
          student={currentStudent}
          marks={marks}
          settings={settings}
        />
      ) : (
        <div>
          {classStudents.map((stu, index) => (
            <SingleProgressCard
              key={stu.id}
              school={school}
              student={stu}
              marks={marks}
              settings={settings}
              addPageBreak={index < classStudents.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};
