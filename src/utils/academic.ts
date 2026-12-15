import {
  AppSettings,
  ClassNum,
  ExamType,
  GradeCode,
  MarksStore,
  MaxMarksRule,
  SchoolLevel,
  SchoolProfile,
  Student,
  SubjectDef,
  SubjectMark,
} from '../types';

export const CLASS_LIST: ClassNum[] = [1, 2, 3, 4, 5, 6, 7, 8];
export const PRIMARY_CLASS_LIST: ClassNum[] = [1, 2, 3, 4, 5];
export const MIDDLE_CLASS_LIST: ClassNum[] = [6, 7, 8];

export const SCHOOL_LEVEL_OPTIONS: {
  id: SchoolLevel;
  label: string;
  shortLabel: string;
  classesLabel: string;
}[] = [
  {
    id: 'primary',
    label: 'प्राथमिक शाला (कक्षा 1 से 5)',
    shortLabel: 'प्राथमिक (1–5)',
    classesLabel: 'कक्षा 1 से 5',
  },
  {
    id: 'middle',
    label: 'पूर्व माध्यमिक शाला (कक्षा 6 से 8)',
    shortLabel: 'पूर्व माध्यमिक (6–8)',
    classesLabel: 'कक्षा 6 से 8',
  },
  {
    id: 'composite',
    label: 'एकीकृत / मर्ज शाला (कक्षा 1 से 8)',
    shortLabel: 'एकीकृत / मर्ज (1–8)',
    classesLabel: 'कक्षा 1 से 5 एवं 6 से 8 (दो अलग रिपोर्ट)',
  },
];

export function getSchoolLevelLabel(level: SchoolLevel): string {
  return SCHOOL_LEVEL_OPTIONS.find((o) => o.id === level)?.label ?? 'एकीकृत / मर्ज शाला (कक्षा 1 से 8)';
}

/**
 * Resolves a school's effective SchoolLevel:
 * - Uses explicit school.schoolLevel if set (while never hiding students if data spans both levels).
 * - Otherwise auto-infers from student classes and school name.
 */
export function resolveSchoolLevel(
  school: Pick<SchoolProfile, 'schoolName' | 'schoolLevel'>,
  students: Student[] = []
): SchoolLevel {
  const hasPrimary = students.some((s) => s.classNum <= 5);
  const hasMiddle = students.some((s) => s.classNum >= 6);
  if (hasPrimary && hasMiddle) return 'composite';

  if (school.schoolLevel) return school.schoolLevel;

  if (hasPrimary) return 'primary';
  if (hasMiddle) return 'middle';

  const name = (school.schoolName ?? '').trim();
  if (name.includes('एकीकृत') || name.includes('मर्ज')) return 'composite';
  if (name.includes('प्राथमिक') && !name.includes('माध्यमिक')) return 'primary';
  if (name.includes('पूर्व माध्यमिक') || name.includes('माध्यमिक')) return 'middle';
  return 'composite';
}

export function getClassesForSchool(
  school: Pick<SchoolProfile, 'schoolName' | 'schoolLevel'>,
  students: Student[] = []
): ClassNum[] {
  const level = resolveSchoolLevel(school, students);
  if (level === 'primary') return PRIMARY_CLASS_LIST;
  if (level === 'middle') return MIDDLE_CLASS_LIST;
  return CLASS_LIST;
}

export function getSectionLabelForClass(classNum: ClassNum): string {
  return classNum <= 5 ? 'प्राथमिक खंड (कक्षा 1 से 5)' : 'पूर्व माध्यमिक खंड (कक्षा 6 से 8)';
}

export const EXAM_TYPES: { id: ExamType; label: string; shortLabel: string }[] = [
  { id: 'quarterly', label: 'त्रैमासिक परीक्षा', shortLabel: 'त्रैमासिक' },
  { id: 'halfYearly', label: 'अर्धवार्षिक परीक्षा', shortLabel: 'अर्धवार्षिक' },
  { id: 'annual', label: 'वार्षिक परीक्षा', shortLabel: 'वार्षिक' },
];

export const CLASS_1_2_SUBJECTS: SubjectDef[] = [
  { id: 'hindi', name: 'हिंदी', shortName: 'हिंदी' },
  { id: 'english', name: 'अंग्रेजी', shortName: 'अंग्रेजी' },
  { id: 'maths', name: 'गणित', shortName: 'गणित' },
];

export const CLASS_3_5_SUBJECTS: SubjectDef[] = [
  { id: 'hindi', name: 'हिंदी', shortName: 'हिंदी' },
  { id: 'english', name: 'अंग्रेजी', shortName: 'अंग्रेजी' },
  { id: 'maths', name: 'गणित', shortName: 'गणित' },
  { id: 'evs', name: 'पर्यावरण', shortName: 'पर्यावरण' },
];

export const CLASS_6_8_SUBJECTS: SubjectDef[] = [
  { id: 'hindi', name: 'हिंदी', shortName: 'हिंदी' },
  { id: 'english', name: 'अंग्रेजी', shortName: 'अंग्रेजी' },
  { id: 'maths', name: 'गणित', shortName: 'गणित' },
  { id: 'science', name: 'विज्ञान', shortName: 'विज्ञान' },
  { id: 'sst', name: 'सामाजिक विज्ञान', shortName: 'सा.विज्ञान' },
  { id: 'sanskrit', name: 'संस्कृत', shortName: 'संस्कृत' },
];

export function getSubjectsForClass(classNum: ClassNum): SubjectDef[] {
  if (classNum <= 2) return CLASS_1_2_SUBJECTS;
  if (classNum <= 5) return CLASS_3_5_SUBJECTS;
  return CLASS_6_8_SUBJECTS;
}

export function getClassLabel(classNum: ClassNum): string {
  return `कक्षा ${classNum}`;
}

export function getExamLabel(examType: ExamType): string {
  return EXAM_TYPES.find((e) => e.id === examType)?.label ?? examType;
}

/**
 * Strict Chhattisgarh Maximum Marks Rules:
 * - Class 1–2 (Quarterly, Half-Yearly, Annual): Total 50 | Written 30 | Project 20
 * - Class 3–5 (Quarterly, Half-Yearly): Total 50 | Written 40 | Project 10
 * - Class 3–5 (Annual): Configurable in settings: 50 (40W + 10P) or 100 (80W + 20P)
 * - Class 6–8 (Quarterly, Half-Yearly, Annual): Total 100 | Written 80 | Project 20
 */
export function getMaxMarksRule(
  classNum: ClassNum,
  examType: ExamType,
  settings: AppSettings
): MaxMarksRule {
  if (classNum === 1 || classNum === 2) {
    return { total: 50, written: 30, project: 20 };
  }
  if (classNum >= 3 && classNum <= 5) {
    if (examType === 'annual' && settings.class3to5AnnualMax === 100) {
      return { total: 100, written: 80, project: 20 };
    }
    return { total: 50, written: 40, project: 10 };
  }
  // Class 6, 7, 8
  return { total: 100, written: 80, project: 20 };
}

export interface GradeScaleItem {
  grade: Exclude<GradeCode, '-'>;
  rangeLabel: string;
  remark: string;
  badgeClass: string;
}

export const GRADE_SCALE: GradeScaleItem[] = [
  { grade: 'A+', rangeLabel: '91% से 100%', remark: 'उत्कृष्ट', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { grade: 'A', rangeLabel: '81% से 90%', remark: 'अति उत्तम', badgeClass: 'bg-green-100 text-green-800 border-green-300' },
  { grade: 'B+', rangeLabel: '71% से 80%', remark: 'उत्तम', badgeClass: 'bg-teal-100 text-teal-800 border-teal-300' },
  { grade: 'B', rangeLabel: '61% से 70%', remark: 'अच्छा', badgeClass: 'bg-sky-100 text-sky-800 border-sky-300' },
  { grade: 'C+', rangeLabel: '51% से 60%', remark: 'संतोषजनक', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
  { grade: 'C', rangeLabel: '41% से 50%', remark: 'सामान्य', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300' },
  { grade: 'D', rangeLabel: '33% से 40%', remark: 'सुधार योग्य', badgeClass: 'bg-orange-100 text-orange-800 border-orange-300' },
  { grade: 'E', rangeLabel: '33% से नीचे', remark: 'विशेष ध्यान आवश्यक', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300' },
];

/**
 * Exact percentage-to-grade mapping without decimal gaps:
 * - > 90% up to 100% -> A+
 * - > 80% up to 90%  -> A
 * - > 70% up to 80%  -> B+
 * - > 60% up to 70%  -> B
 * - > 50% up to 60%  -> C+
 * - > 40% up to 50%  -> C
 * - >= 33% up to 40% -> D
 * - < 33%            -> E
 */
export function calculateGrade(percentage: number | null): GradeCode {
  if (percentage === null || Number.isNaN(percentage)) return '-';
  const p = Math.max(0, Math.min(100, percentage));
  if (p > 90) return 'A+';
  if (p > 80) return 'A';
  if (p > 70) return 'B+';
  if (p > 60) return 'B';
  if (p > 50) return 'C+';
  if (p > 40) return 'C';
  if (p >= 33) return 'D';
  return 'E';
}

export function getGradeBadgeClass(grade: GradeCode): string {
  const found = GRADE_SCALE.find((g) => g.grade === grade);
  return found ? found.badgeClass : 'bg-slate-100 text-slate-500 border-slate-200';
}

export function getGradeRemark(grade: GradeCode): string {
  const found = GRADE_SCALE.find((g) => g.grade === grade);
  return found ? found.remark : '-';
}

export function getSubjectMark(
  marks: MarksStore,
  studentId: string,
  examType: ExamType,
  subjectId: string
): SubjectMark {
  return marks[studentId]?.[examType]?.[subjectId] ?? { written: null, project: null };
}

export interface SubjectComputedResult {
  subject: SubjectDef;
  written: number | null;
  project: number | null;
  total: number | null;
  maxTotal: number;
  percentage: number | null;
  grade: GradeCode;
  hasAnyMark: boolean;
}

export interface StudentExamResult {
  subjects: SubjectComputedResult[];
  grandTotal: number;
  maxGrandTotal: number;
  percentage: number | null;
  grade: GradeCode;
  hasAnyMark: boolean;
  isComplete: boolean;
}

export function computeStudentExamResult(
  student: Student,
  examType: ExamType,
  marks: MarksStore,
  settings: AppSettings
): StudentExamResult {
  const subjects = getSubjectsForClass(student.classNum);
  const rule = getMaxMarksRule(student.classNum, examType, settings);

  let grandTotal = 0;
  let hasAnyMark = false;
  let isComplete = true;

  const subjectResults: SubjectComputedResult[] = subjects.map((subject) => {
    const m = getSubjectMark(marks, student.id, examType, subject.id);
    const hasMark = m.written !== null || m.project !== null;
    if (hasMark) hasAnyMark = true;
    if (m.written === null || m.project === null) isComplete = false;

    const total = hasMark ? (m.written ?? 0) + (m.project ?? 0) : null;
    if (total !== null) {
      grandTotal += total;
    }
    const percentage = total !== null ? (total / rule.total) * 100 : null;
    return {
      subject,
      written: m.written,
      project: m.project,
      total,
      maxTotal: rule.total,
      percentage,
      grade: calculateGrade(percentage),
      hasAnyMark: hasMark,
    };
  });

  const maxGrandTotal = subjects.length * rule.total;
  const percentage = hasAnyMark && maxGrandTotal > 0 ? (grandTotal / maxGrandTotal) * 100 : null;

  return {
    subjects: subjectResults,
    grandTotal,
    maxGrandTotal,
    percentage,
    grade: calculateGrade(percentage),
    hasAnyMark,
    isComplete,
  };
}

export interface SubjectConsolidatedItem {
  subject: SubjectDef;
  qWeighted: number | null; // 25% weightage (out of 25)
  hWeighted: number | null; // 25% weightage (out of 25)
  aWeighted: number | null; // 50% weightage (out of 50)
  totalObtained: number | null;
  totalMax: number;
  percentage: number | null;
  grade: GradeCode;
}

export interface StudentConsolidatedResult {
  quarterly: StudentExamResult;
  halfYearly: StudentExamResult;
  annual: StudentExamResult;
  subjectConsolidated: SubjectConsolidatedItem[];
  consolidatedTotal: number;
  consolidatedMax: number;
  consolidatedPercentage: number | null;
  consolidatedGrade: GradeCode;
  hasAnyMark: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Consolidated Annual Result Formula:
 * - 25% Quarterly (त्रैमासिक)
 * - 25% Half-Yearly (अर्धवार्षिक)
 * - 50% Annual (वार्षिक)
 * Each subject's weighted score is computed out of 100 (25 + 25 + 50).
 * If only a subset of exams have marks entered, totalMax scales to the entered exam weights.
 */
export function computeStudentConsolidatedResult(
  student: Student,
  marks: MarksStore,
  settings: AppSettings
): StudentConsolidatedResult {
  const quarterly = computeStudentExamResult(student, 'quarterly', marks, settings);
  const halfYearly = computeStudentExamResult(student, 'halfYearly', marks, settings);
  const annual = computeStudentExamResult(student, 'annual', marks, settings);

  const subjects = getSubjectsForClass(student.classNum);

  let consolidatedTotal = 0;
  let consolidatedMax = 0;
  let hasAnyMark = false;

  const subjectConsolidated: SubjectConsolidatedItem[] = subjects.map((subject, idx) => {
    const qSub = quarterly.subjects[idx];
    const hSub = halfYearly.subjects[idx];
    const aSub = annual.subjects[idx];

    const qWeighted =
      qSub.hasAnyMark && qSub.total !== null && qSub.maxTotal > 0
        ? round2((qSub.total / qSub.maxTotal) * 25)
        : null;
    const hWeighted =
      hSub.hasAnyMark && hSub.total !== null && hSub.maxTotal > 0
        ? round2((hSub.total / hSub.maxTotal) * 25)
        : null;
    const aWeighted =
      aSub.hasAnyMark && aSub.total !== null && aSub.maxTotal > 0
        ? round2((aSub.total / aSub.maxTotal) * 50)
        : null;

    const subHasAny = qWeighted !== null || hWeighted !== null || aWeighted !== null;
    const subObt = round2((qWeighted ?? 0) + (hWeighted ?? 0) + (aWeighted ?? 0));
    const subMax =
      (qWeighted !== null ? 25 : 0) +
      (hWeighted !== null ? 25 : 0) +
      (aWeighted !== null ? 50 : 0);

    if (subHasAny) {
      hasAnyMark = true;
      consolidatedTotal = round2(consolidatedTotal + subObt);
      consolidatedMax += subMax;
    }

    const pct = subHasAny && subMax > 0 ? (subObt / subMax) * 100 : null;
    return {
      subject,
      qWeighted,
      hWeighted,
      aWeighted,
      totalObtained: subHasAny ? subObt : null,
      totalMax: subMax,
      percentage: pct,
      grade: calculateGrade(pct),
    };
  });

  const consolidatedPercentage =
    hasAnyMark && consolidatedMax > 0 ? (consolidatedTotal / consolidatedMax) * 100 : null;

  return {
    quarterly,
    halfYearly,
    annual,
    subjectConsolidated,
    consolidatedTotal,
    consolidatedMax,
    consolidatedPercentage,
    consolidatedGrade: calculateGrade(consolidatedPercentage),
    hasAnyMark,
  };
}

/** Validate DD/MM/YYYY date string strictly */
export function isValidDOB(dob: string): boolean {
  const trimmed = dob.trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return false;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (year < 1995 || year > 2026) return false;
  if (month < 1 || month > 12) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/** Normalize various date inputs (Excel serial, YYYY-MM-DD, D/M/YYYY, DD-MM-YYYY) to DD/MM/YYYY */
export function normalizeDOBInput(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000 && raw < 60000) {
    // Excel serial date (days since 1899-12-30)
    const utcDays = Math.floor(raw - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = d.getUTCFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  const str = String(raw).trim();
  if (!str) return '';

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(str);
  if (isoMatch) {
    return `${isoMatch[3].padStart(2, '0')}/${isoMatch[2].padStart(2, '0')}/${isoMatch[1]}`;
  }

  // D/M/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(str);
  if (dmyMatch) {
    return `${dmyMatch[1].padStart(2, '0')}/${dmyMatch[2].padStart(2, '0')}/${dmyMatch[3]}`;
  }

  return str;
}

/** Parse class input like "1", "कक्षा 5", "Class 8", "5th", or Roman numerals "I".."VIII" into ClassNum | null */
export function parseClassNum(raw: unknown): ClassNum | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // Convert Devanagari digits if present
  const devDigits: Record<string, string> = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
    '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  };
  const ascii = str.replace(/[०-९]/g, (ch) => devDigits[ch] ?? ch);

  // 1. Check numeric digits (1 to 8)
  const digitMatch = /\b([1-8])\b/.exec(ascii) ?? /([1-8])/.exec(ascii);
  if (digitMatch) {
    const n = parseInt(digitMatch[1], 10);
    if (n >= 1 && n <= 8) return n as ClassNum;
  }

  // 2. Check Roman numerals (exact or prefixed with "Class "/"कक्षा ") — longest first!
  const cleanedRoman = ascii
    .toUpperCase()
    .replace(/^(CLASS|STD|GRADE|कक्षा)\s*[-:.]?\s*/i, '')
    .trim();
  const romanMap: Record<string, ClassNum> = {
    VIII: 8,
    VII: 7,
    VI: 6,
    V: 5,
    IV: 4,
    III: 3,
    II: 2,
    I: 1,
  };
  if (romanMap[cleanedRoman]) {
    return romanMap[cleanedRoman];
  }

  return null;
}

/** Duplicate key based on Name + Father's Name + DOB (or Class when DOB is empty) */
export function makeDuplicateKey(
  name: string,
  fatherName: string,
  dob: string,
  classNum?: ClassNum
): string {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const cleanDob = dob.trim();
  if (cleanDob) {
    return `dob|${norm(name)}|${norm(fatherName)}|${cleanDob}`;
  }
  return `cls|${norm(name)}|${norm(fatherName)}|${classNum ?? ''}`;
}

export function normalizePEN(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str || /^na$/i.test(str) || /^not\s+available$/i.test(str)) return '';
  return str.replace(/\s+/g, '');
}

export function sortStudents(
  students: Student[],
  sortBy: 'roll' | 'name'
): Student[] {
  return [...students].sort((a, b) => {
    if (a.classNum !== b.classNum) return a.classNum - b.classNum;
    if (sortBy === 'roll') {
      const ra = parseInt(a.rollNo, 10);
      const rb = parseInt(b.rollNo, 10);
      if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb;
      if (a.rollNo !== b.rollNo) return a.rollNo.localeCompare(b.rollNo, 'hi');
    }
    return a.name.localeCompare(b.name, 'hi');
  });
}

export function formatPercent(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '-';
  return `${val.toFixed(2)}%`;
}
