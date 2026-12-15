import React, { useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  ClassNum,
  ExamType,
  GradeCode,
  MarksStore,
  SchoolProfile,
  Student,
} from '../types';
import {
  computeStudentConsolidatedResult,
  computeStudentExamResult,
  EXAM_TYPES,
  formatPercent,
  getClassesForSchool,
  getClassLabel,
  getExamLabel,
  getGradeBadgeClass,
  getMaxMarksRule,
  getSectionLabelForClass,
  getSubjectsForClass,
  GRADE_SCALE,
  sortStudents,
} from '../utils/academic';
import { exportClassResultToSpreadsheet } from '../utils/excel';
import { Printer, FileSpreadsheet, FileText } from 'lucide-react';

interface GoshwaraReportProps {
  school: SchoolProfile;
  students: Student[];
  marks: MarksStore;
  settings: AppSettings;
}

type GoshwaraExamOption = ExamType | 'consolidated';

export const GoshwaraReport: React.FC<GoshwaraReportProps> = ({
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
  const [selectedExam, setSelectedExam] = useState<GoshwaraExamOption>('consolidated');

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

  const subjects = useMemo(
    () => getSubjectsForClass(selectedClass),
    [selectedClass]
  );

  const singleRule = useMemo(
    () =>
      getMaxMarksRule(
        selectedClass,
        selectedExam === 'consolidated' ? 'annual' : selectedExam,
        settings
      ),
    [selectedClass, selectedExam, settings]
  );

  const computedSingleRows = useMemo(() => {
    if (selectedExam === 'consolidated') return [];
    return classStudents.map((stu) => ({
      student: stu,
      result: computeStudentExamResult(stu, selectedExam, marks, settings),
    }));
  }, [classStudents, selectedExam, marks, settings]);

  const computedConsolidatedRows = useMemo(() => {
    if (selectedExam !== 'consolidated') return [];
    return classStudents.map((stu) => ({
      student: stu,
      result: computeStudentConsolidatedResult(stu, marks, settings),
    }));
  }, [classStudents, selectedExam, marks, settings]);

  const gradeSummary = useMemo(() => {
    const boys: Record<string, number> = {};
    const girls: Record<string, number> = {};
    const total: Record<string, number> = {};
    GRADE_SCALE.forEach((g) => {
      boys[g.grade] = 0;
      girls[g.grade] = 0;
      total[g.grade] = 0;
    });

    let totalBoys = 0;
    let totalGirls = 0;

    const pairs =
      selectedExam === 'consolidated'
        ? computedConsolidatedRows.map((r) => ({
            student: r.student,
            grade: r.result.consolidatedGrade,
          }))
        : computedSingleRows.map((r) => ({
            student: r.student,
            grade: r.result.grade,
          }));

    pairs.forEach(({ student, grade }) => {
      const isGirl = student.gender === 'girl';
      if (isGirl) totalGirls++;
      else totalBoys++;

      if (grade !== '-') {
        total[grade] = (total[grade] || 0) + 1;
        if (isGirl) {
          girls[grade] = (girls[grade] || 0) + 1;
        } else {
          boys[grade] = (boys[grade] || 0) + 1;
        }
      }
    });

    return { boys, girls, total, totalBoys, totalGirls };
  }, [selectedExam, computedConsolidatedRows, computedSingleRows]);

  const examTitle =
    selectedExam === 'consolidated'
      ? 'समेकित वार्षिक परीक्षाफल (25% त्रैमासिक + 25% अर्धवार्षिक + 50% वार्षिक)'
      : getExamLabel(selectedExam);

  return (
    <div className="space-y-5">
      {/* Controls (Hidden on Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              गोश्वारा / परीक्षाफल पत्रक (Consolidated Result Sheet)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              A4 ब्लैक-एंड-व्हाइट प्रिंट-रेडी कक्षा-वार समेकित परीक्षाफल तालिका (25% + 25% + 50% सहित)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={classStudents.length === 0}
              className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              प्रिंट करें (A4)
            </button>
            <button
              type="button"
              onClick={() =>
                exportClassResultToSpreadsheet(
                  school,
                  selectedClass,
                  selectedExam,
                  students,
                  marks,
                  settings,
                  'xlsx'
                )
              }
              disabled={classStudents.length === 0}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() =>
                exportClassResultToSpreadsheet(
                  school,
                  selectedClass,
                  selectedExam,
                  students,
                  marks,
                  settings,
                  'csv'
                )
              }
              disabled={classStudents.length === 0}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(Number(e.target.value) as ClassNum)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {allowedClasses.map((cls) => (
              <option key={cls} value={cls}>
                {getClassLabel(cls)} — {cls <= 5 ? 'प्राथमिक' : 'पूर्व माध्यमिक'} ({students.filter((s) => s.classNum === cls).length} छात्र)
              </option>
            ))}
          </select>

          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value as GoshwaraExamOption)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="consolidated">
              समेकित वार्षिक परीक्षाफल (25% त्रै. + 25% अर्ध. + 50% वार्षि.)
            </option>
            {EXAM_TYPES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Printable Goshwara Sheet */}
      {classStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="font-bold text-slate-700">
            {getClassLabel(selectedClass)} में कोई विद्यार्थी उपलब्ध नहीं है।
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-6 shadow-xs print-bw print-landscape print:border-none print:p-0 print:rounded-none">
          {/* Official School Header */}
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {school.schoolName}
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-0.5">
              संकुल: {school.cluster} &nbsp;|&nbsp; विकासखंड: {school.block} &nbsp;|&nbsp; जिला: {school.district}
              {school.udiseCode ? ` | UDISE: ${school.udiseCode}` : ''}
            </p>
            <div className="mt-2 inline-block px-4 py-1 border border-slate-900 rounded font-extrabold text-xs sm:text-sm">
              परीक्षाफल पत्रक (गोश्वारा) — {examTitle} (सत्र {school.session})
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-bold text-slate-800">
              <span>स्तर: {getSectionLabelForClass(selectedClass)}</span>
              <span>कक्षा: {getClassLabel(selectedClass)}</span>
              <span>कुल विद्यार्थी: {classStudents.length}</span>
              {selectedExam === 'consolidated' ? (
                <>
                  <span>प्रति विषय समेकित पूर्णांक: 100 (25% + 25% + 50%)</span>
                  <span>महायोग पूर्णांक: {subjects.length * 100}</span>
                </>
              ) : (
                <>
                  <span>
                    प्रति विषय पूर्णांक: {singleRule.total} (लिखित: {singleRule.written}, प्रायोजना: {singleRule.project})
                  </span>
                  <span>महायोग पूर्णांक: {subjects.length * singleRule.total}</span>
                </>
              )}
            </div>
          </div>

          {/* Main Goshwara Table */}
          <div className="overflow-x-auto">
            {selectedExam === 'consolidated' ? (
              /* ======= CONSOLIDATED 25% + 25% + 50% TABLE ======= */
              <table className="w-full text-[10px] sm:text-[11px] border-collapse border border-slate-900">
                <thead>
                  <tr className="bg-slate-100">
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1.5 text-center">
                      क्र.
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1.5 text-center">
                      रोल नं.
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-2 py-1.5 text-left min-w-[115px]">
                      विद्यार्थी का नाम / पिता का नाम
                    </th>
                    {subjects.map((sub) => (
                      <th
                        key={sub.id}
                        colSpan={5}
                        className="border border-slate-900 px-1 py-1 text-center font-extrabold"
                      >
                        {sub.shortName}
                      </th>
                    ))}
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1.5 text-center font-extrabold">
                      महायोग
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1.5 text-center font-extrabold">
                      प्रतिशत
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1 py-1.5 text-center font-extrabold">
                      ग्रेड
                    </th>
                  </tr>
                  <tr className="bg-slate-50 text-[9px]">
                    {subjects.map((sub) => (
                      <React.Fragment key={sub.id}>
                        <th className="border border-slate-900 px-0.5 py-1 text-center">त्रै.25%</th>
                        <th className="border border-slate-900 px-0.5 py-1 text-center">अर्ध.25%</th>
                        <th className="border border-slate-900 px-0.5 py-1 text-center">वार्षि.50%</th>
                        <th className="border border-slate-900 px-0.5 py-1 text-center font-bold">योग</th>
                        <th className="border border-slate-900 px-0.5 py-1 text-center font-bold">ग्रेड</th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {computedConsolidatedRows.map(({ student, result }, idx) => (
                    <tr key={student.id} className="hover:bg-slate-50">
                      <td className="border border-slate-900 px-1 py-1.5 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-900 px-1 py-1.5 text-center font-semibold">
                        {student.rollNo || '-'}
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-left">
                        <div className="font-bold text-slate-900 leading-tight">{student.name}</div>
                        <div className="text-[9px] text-slate-600">{student.fatherName}</div>
                      </td>
                      {result.subjectConsolidated.map((sc) => (
                        <React.Fragment key={sc.subject.id}>
                          <td className="border border-slate-900 px-0.5 py-1.5 text-center">
                            {sc.qWeighted ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-0.5 py-1.5 text-center">
                            {sc.hWeighted ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-0.5 py-1.5 text-center">
                            {sc.aWeighted ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-0.5 py-1.5 text-center font-bold bg-slate-50/70">
                            {sc.totalObtained ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-0.5 py-1.5 text-center font-extrabold">
                            {sc.grade}
                          </td>
                        </React.Fragment>
                      ))}
                      <td className="border border-slate-900 px-1 py-1.5 text-center font-extrabold">
                        {result.hasAnyMark
                          ? `${result.consolidatedTotal}/${result.consolidatedMax}`
                          : '-'}
                      </td>
                      <td className="border border-slate-900 px-1 py-1.5 text-center font-bold">
                        {formatPercent(result.consolidatedPercentage)}
                      </td>
                      <td className="border border-slate-900 px-1 py-1.5 text-center">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border font-extrabold text-[10px] ${getGradeBadgeClass(
                            result.consolidatedGrade as GradeCode
                          )}`}
                        >
                          {result.consolidatedGrade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              /* ======= SINGLE EXAM TABLE (लि. | प्रा. | योग | ग्रेड) ======= */
              <table className="w-full text-[11px] sm:text-xs border-collapse border border-slate-900">
                <thead>
                  <tr className="bg-slate-100">
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-1.5 text-center">
                      क्र.
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-1.5 text-center">
                      रोल नं.
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-2 py-1.5 text-left min-w-[120px]">
                      विद्यार्थी का नाम / पिता का नाम
                    </th>
                    {subjects.map((sub) => (
                      <th
                        key={sub.id}
                        colSpan={4}
                        className="border border-slate-900 px-1 py-1 text-center font-extrabold"
                      >
                        {sub.shortName}
                      </th>
                    ))}
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-1.5 text-center font-extrabold">
                      महायोग
                      <br />
                      ({subjects.length * singleRule.total})
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-1.5 text-center font-extrabold">
                      प्रतिशत
                    </th>
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-1.5 text-center font-extrabold">
                      ग्रेड
                    </th>
                  </tr>
                  <tr className="bg-slate-50 text-[10px]">
                    {subjects.map((sub) => (
                      <React.Fragment key={sub.id}>
                        <th className="border border-slate-900 px-1 py-1 text-center">लि.</th>
                        <th className="border border-slate-900 px-1 py-1 text-center">प्रा.</th>
                        <th className="border border-slate-900 px-1 py-1 text-center font-bold">योग</th>
                        <th className="border border-slate-900 px-1 py-1 text-center font-bold">ग्रेड</th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {computedSingleRows.map(({ student, result }, idx) => (
                    <tr key={student.id} className="hover:bg-slate-50">
                      <td className="border border-slate-900 px-1.5 py-1.5 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-900 px-1.5 py-1.5 text-center font-semibold">
                        {student.rollNo || '-'}
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-left">
                        <div className="font-bold text-slate-900 leading-tight">{student.name}</div>
                        <div className="text-[10px] text-slate-600">{student.fatherName}</div>
                      </td>
                      {result.subjects.map((s) => (
                        <React.Fragment key={s.subject.id}>
                          <td className="border border-slate-900 px-1 py-1.5 text-center">
                            {s.written ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-1 py-1.5 text-center">
                            {s.project ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-1 py-1.5 text-center font-bold bg-slate-50/70">
                            {s.total ?? '-'}
                          </td>
                          <td className="border border-slate-900 px-1 py-1.5 text-center font-extrabold">
                            {s.grade}
                          </td>
                        </React.Fragment>
                      ))}
                      <td className="border border-slate-900 px-1.5 py-1.5 text-center font-extrabold">
                        {result.hasAnyMark ? result.grandTotal : '-'}
                      </td>
                      <td className="border border-slate-900 px-1.5 py-1.5 text-center font-bold">
                        {formatPercent(result.percentage)}
                      </td>
                      <td className="border border-slate-900 px-1.5 py-1.5 text-center">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border font-extrabold text-[11px] ${getGradeBadgeClass(
                            result.grade as GradeCode
                          )}`}
                        >
                          {result.grade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Grade-wise Summary (बालक / बालिका / कुल) & Signatures */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 items-end print-avoid-break">
            <div>
              <h4 className="text-xs font-extrabold text-slate-900 mb-1.5">
                ग्रेड-वार परीक्षाफल सारांश:
              </h4>
              <table className="w-full text-xs border-collapse border border-slate-900 text-center">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-900 py-1 px-2 text-left font-extrabold">
                      विवरण
                    </th>
                    {GRADE_SCALE.map((g) => (
                      <th key={g.grade} className="border border-slate-900 py-1 px-1.5 font-bold">
                        {g.grade}
                      </th>
                    ))}
                    <th className="border border-slate-900 py-1 px-1.5 font-extrabold">कुल</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-900 py-1 px-2 text-left font-bold">
                      बालक
                    </td>
                    {GRADE_SCALE.map((g) => (
                      <td key={g.grade} className="border border-slate-900 py-1 font-semibold">
                        {gradeSummary.boys[g.grade] || 0}
                      </td>
                    ))}
                    <td className="border border-slate-900 py-1 font-extrabold">
                      {gradeSummary.totalBoys}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 py-1 px-2 text-left font-bold">
                      बालिका
                    </td>
                    {GRADE_SCALE.map((g) => (
                      <td key={g.grade} className="border border-slate-900 py-1 font-semibold">
                        {gradeSummary.girls[g.grade] || 0}
                      </td>
                    ))}
                    <td className="border border-slate-900 py-1 font-extrabold">
                      {gradeSummary.totalGirls}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 font-extrabold">
                    <td className="border border-slate-900 py-1 px-2 text-left font-extrabold">
                      कुल
                    </td>
                    {GRADE_SCALE.map((g) => (
                      <td key={g.grade} className="border border-slate-900 py-1 font-extrabold">
                        {gradeSummary.total[g.grade] || 0}
                      </td>
                    ))}
                    <td className="border border-slate-900 py-1 font-extrabold">
                      {classStudents.length}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex items-end justify-between pt-10 px-2 text-xs font-bold text-slate-900">
              <div className="text-center">
                <div className="w-36 border-t border-slate-900 pt-1">कक्षा शिक्षक के हस्ताक्षर</div>
              </div>
              <div className="text-center">
                <div className="w-44 border-t border-slate-900 pt-1">
                  प्रधान पाठक के हस्ताक्षर एवं सील
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
