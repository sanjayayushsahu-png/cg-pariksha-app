import * as XLSX from 'xlsx';
import {
  AppSettings,
  ClassNum,
  ExamType,
  Gender,
  MarksStore,
  SchoolProfile,
  Student,
} from '../types';
import {
  computeStudentConsolidatedResult,
  computeStudentExamResult,
  getClassLabel,
  getExamLabel,
  getMaxMarksRule,
  isValidDOB,
  makeDuplicateKey,
  normalizeDOBInput,
  normalizePEN,
  parseClassNum,
  sortStudents,
} from './academic';

export interface ParsedImportRow {
  rowNumber: number;
  name: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: Gender;
  pen: string;
  classNum: ClassNum | null;
  rawClass: string;
  rollNo: string;
  autoAssignedRoll: boolean;
  errors: string[];
  isDuplicate: boolean;
  isValid: boolean;
}

export interface ParsedImportResult {
  rows: ParsedImportRow[];
  detectedUdise: string | null;
  isUdiseFormat: boolean;
}

function parseGenderInput(raw: unknown): Gender {
  const s = String(raw ?? '').trim().toLowerCase();
  if (
    s === 'girl' ||
    s === 'female' ||
    s === 'f' ||
    s.includes('बालिका') ||
    s.includes('लड़की') ||
    s.includes('कन्या') ||
    s.includes('छात्रा')
  ) {
    return 'girl';
  }
  return 'boy';
}

export function downloadSampleStudentTemplate(): void {
  const sampleData = [
    {
      'विद्यार्थी का नाम': 'आर्यन साहू',
      'पिता का नाम': 'रमेश कुमार साहू',
      'माता का नाम': 'सुनीता साहू',
      'लिंग (बालक/बालिका)': 'बालक',
      'जन्म तिथि (DD/MM/YYYY - वैकल्पिक)': '',
      'Student PEN': '23641817947',
      'कक्षा': 1,
      'रोल नंबर (रिक्त छोड़ें तो स्वतः 101 से)': '',
    },
    {
      'विद्यार्थी का नाम': 'प्रियांशी चंद्राकर',
      'पिता का नाम': 'राजेंद्र चंद्राकर',
      'माता का नाम': 'रेखा चंद्राकर',
      'लिंग (बालक/बालिका)': 'बालिका',
      'जन्म तिथि (DD/MM/YYYY - वैकल्पिक)': '19/07/2015',
      'Student PEN': '22649943602',
      'कक्षा': 5,
      'रोल नंबर (रिक्त छोड़ें तो स्वतः 101 से)': '',
    },
    {
      'विद्यार्थी का नाम': 'हिमांशु पटेल',
      'पिता का नाम': 'मनोज पटेल',
      'माता का नाम': 'कविता पटेल',
      'लिंग (बालक/बालिका)': 'बालक',
      'जन्म तिथि (DD/MM/YYYY - वैकल्पिक)': '12/01/2013',
      'Student PEN': '21882654499',
      'कक्षा': 8,
      'रोल नंबर (रिक्त छोड़ें तो स्वतः 101 से)': '801',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 24 },
    { wch: 22 },
    { wch: 18 },
    { wch: 26 },
    { wch: 16 },
    { wch: 10 },
    { wch: 26 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'विद्यार्थी_सूची');
  XLSX.writeFile(wb, 'विद्यार्थी_अपलोड_नमूना_टेम्पलेट.xlsx');
}

function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_\-().]/g, ' ')
    .replace(/\s+/g, ' ');
}

function findColumnIndex(
  normHeaders: string[],
  exactCandidates: string[],
  partialCandidates: string[],
  excludeSubstrings: string[] = []
): number {
  // Pass 1: Exact match priority (prevents "Name" colliding with "Name As per AADHAAR")
  for (let i = 0; i < normHeaders.length; i++) {
    const h = normHeaders[i];
    if (!h) continue;
    if (excludeSubstrings.some((ex) => h.includes(ex))) continue;
    if (exactCandidates.includes(h)) return i;
  }
  // Pass 2: Safe substring match
  for (let i = 0; i < normHeaders.length; i++) {
    const h = normHeaders[i];
    if (!h) continue;
    if (excludeSubstrings.some((ex) => h.includes(ex))) continue;
    if (partialCandidates.some((cand) => h.includes(cand))) return i;
  }
  return -1;
}

export function parseStudentSheetMatrix(
  matrix: unknown[][],
  existingStudents: Student[]
): ParsedImportResult {
  if (!matrix || matrix.length === 0) {
    throw new Error('फ़ाइल खाली है या कोई विद्यार्थी डेटा नहीं मिला।');
  }

  // 1. Scan top 3 rows for UDISE+ title metadata (e.g. "List of All Students - 22231200701 (2026-27)")
  let detectedUdise: string | null = null;
  for (let r = 0; r < Math.min(3, matrix.length); r++) {
    const joined = (matrix[r] ?? []).map((v) => String(v ?? '')).join(' ');
    const udiseMatch = /\b(\d{11})\b/.exec(joined);
    if (udiseMatch) {
      detectedUdise = udiseMatch[1];
      break;
    }
  }

  // 2. Auto-detect actual header row within first 12 rows (handles Row 3 headers in UDISE+ files!)
  let headerRowIdx = -1;
  let normHeaders: string[] = [];

  for (let r = 0; r < Math.min(12, matrix.length); r++) {
    const candidate = (matrix[r] ?? []).map(normalizeHeader);
    const hasNameCol =
      findColumnIndex(
        candidate,
        ['name', 'student name', 'विद्यार्थी का नाम', 'छात्र का नाम', 'नाम'],
        ['student name', 'विद्यार्थी का नाम', 'छात्र का नाम'],
        ['father', 'mother', 'aadhaar', 'aadhar', 'पिता', 'माता']
      ) !== -1;
    const hasClassOrFatherCol =
      findColumnIndex(
        candidate,
        ['class', 'कक्षा', 'std', 'grade'],
        ['class', 'कक्षा']
      ) !== -1 ||
      findColumnIndex(
        candidate,
        ['father name', "father's name", 'पिता का नाम', 'पिता'],
        ['father', 'पिता']
      ) !== -1;

    if (hasNameCol && hasClassOrFatherCol) {
      headerRowIdx = r;
      normHeaders = candidate;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'फ़ाइल में मान्य कॉलम शीर्षक (Class / कक्षा, Name / विद्यार्थी का नाम, Father Name / पिता का नाम) नहीं मिले।'
    );
  }

  // 3. Map column indexes with exact-match priority
  const colName = findColumnIndex(
    normHeaders,
    ['name', 'student name', 'विद्यार्थी का नाम', 'छात्र का नाम', 'नाम'],
    ['student name', 'विद्यार्थी का नाम', 'छात्र का नाम'],
    ['father', 'mother', 'aadhaar', 'aadhar', 'पिता', 'माता']
  );
  const colFather = findColumnIndex(
    normHeaders,
    ['father name', "father's name", 'पिता का नाम', 'पिता'],
    ['father', 'पिता']
  );
  const colMother = findColumnIndex(
    normHeaders,
    ['mother name', "mother's name", 'माता का नाम', 'माता'],
    ['mother', 'माता']
  );
  const colClass = findColumnIndex(
    normHeaders,
    ['class', 'कक्षा', 'std', 'grade'],
    ['class', 'कक्षा']
  );
  const colGender = findColumnIndex(
    normHeaders,
    ['gender', 'sex', 'लिंग'],
    ['gender', 'लिंग', 'बालक']
  );
  const colDob = findColumnIndex(
    normHeaders,
    ['dob', 'date of birth', 'जन्म तिथि', 'जन्मतिथि'],
    ['dob', 'date of birth', 'birth date', 'जन्म तिथि', 'जन्मतिथि']
  );
  const colPen = findColumnIndex(
    normHeaders,
    ['student pen', 'pen', 'pen no', 'pen number', 'पेन', 'पेन नंबर'],
    ['student pen', 'pen no', 'pen number', 'पेन']
  );
  const colRoll = findColumnIndex(
    normHeaders,
    ['roll no', 'roll number', 'roll', 'sr no', 'रोल नंबर', 'सरल क्रमांक', 'रोल', 'क्रमांक'],
    ['roll', 'sr no', 'रोल', 'सरल क्रमांक']
  );

  const isUdiseFormat = colPen !== -1 || Boolean(detectedUdise);

  // 4. Build duplicate lookup sets from existing students
  const existingPenSet = new Set<string>();
  const existingKeySet = new Set<string>();
  const existingNameFatherClassSet = new Set<string>();

  // Track highest numeric roll per class so auto-assigned rolls start cleanly at 101, 201...
  // without colliding with existing students in that class!
  const nextRollCounter: Record<number, number> = {
    1: 100,
    2: 200,
    3: 300,
    4: 400,
    5: 500,
    6: 600,
    7: 700,
    8: 800,
  };

  for (const s of existingStudents) {
    const p = normalizePEN(s.pen);
    if (p) existingPenSet.add(p);
    existingKeySet.add(makeDuplicateKey(s.name, s.fatherName, s.dob, s.classNum));
    existingNameFatherClassSet.add(makeDuplicateKey(s.name, s.fatherName, '', s.classNum));

    const rNum = parseInt(s.rollNo, 10);
    if (!Number.isNaN(rNum) && rNum > (nextRollCounter[s.classNum] ?? s.classNum * 100)) {
      nextRollCounter[s.classNum] = rNum;
    }
  }

  const seenPenInFile = new Set<string>();
  const seenKeyInFile = new Set<string>();

  const rows: ParsedImportRow[] = [];

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r] ?? [];
    // Skip completely empty trailing rows
    const hasAnyCell = rawRow.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasAnyCell) continue;

    const getCell = (idx: number) => (idx >= 0 && idx < rawRow.length ? rawRow[idx] : '');

    const name = String(getCell(colName) ?? '').trim();
    const fatherName = String(getCell(colFather) ?? '').trim();
    const motherName = String(getCell(colMother) ?? '').trim();
    const rawDob = getCell(colDob);
    const dob = normalizeDOBInput(rawDob);
    const gender = parseGenderInput(getCell(colGender));
    const pen = normalizePEN(getCell(colPen));
    const rawClass = String(getCell(colClass) ?? '').trim();
    const classNum = parseClassNum(rawClass);
    const rawRoll = String(getCell(colRoll) ?? '').trim();

    const errors: string[] = [];
    if (!name) errors.push('विद्यार्थी का नाम आवश्यक है');
    if (!fatherName) errors.push('पिता का नाम आवश्यक है');

    // DOB is OPTIONAL (leave blank if missing; validate only when provided!)
    if (dob && !isValidDOB(dob)) {
      errors.push('अमान्य जन्म तिथि (DD/MM/YYYY होना चाहिए या खाली रखें)');
    }

    if (classNum === null) {
      errors.push('अमान्य कक्षा (1 से 8 या I से VIII होना चाहिए)');
    }

    // Duplicate detection: PEN first (guaranteed unique!), then Name + Father + Class/DOB
    let isDuplicate = false;
    if (pen) {
      if (existingPenSet.has(pen)) {
        isDuplicate = true;
        errors.push(`डुप्लीकेट (PEN: ${pen}): यह विद्यार्थी पहले से पंजीकृत है`);
      } else if (seenPenInFile.has(pen)) {
        isDuplicate = true;
        errors.push(`डुप्लीकेट (PEN: ${pen}): फ़ाइल में दोबारा प्रविष्टि`);
      }
    }

    if (!isDuplicate && name && fatherName && classNum !== null) {
      const dobKey = makeDuplicateKey(name, fatherName, dob, classNum);
      const nfcKey = makeDuplicateKey(name, fatherName, '', classNum);
      if (existingKeySet.has(dobKey) || existingNameFatherClassSet.has(nfcKey)) {
        isDuplicate = true;
        errors.push('डुप्लीकेट: यह विद्यार्थी पहले से पंजीकृत है');
      } else if (seenKeyInFile.has(nfcKey)) {
        isDuplicate = true;
        errors.push('डुप्लीकेट: फ़ाइल में दोबारा प्रविष्टि');
      }
    }

    const isValid = errors.length === 0;
    let finalRollNo = rawRoll;
    let autoAssignedRoll = false;

    if (isValid && classNum !== null) {
      if (pen) seenPenInFile.add(pen);
      seenKeyInFile.add(makeDuplicateKey(name, fatherName, '', classNum));

      // Auto-assign Class-wise Roll Number (101, 201, 301...801) when blank in file
      if (!finalRollNo) {
        nextRollCounter[classNum] = (nextRollCounter[classNum] ?? classNum * 100) + 1;
        finalRollNo = String(nextRollCounter[classNum]);
        autoAssignedRoll = true;
      } else {
        const parsedRoll = parseInt(finalRollNo, 10);
        if (!Number.isNaN(parsedRoll) && parsedRoll > (nextRollCounter[classNum] ?? classNum * 100)) {
          nextRollCounter[classNum] = parsedRoll;
        }
      }
    }

    rows.push({
      rowNumber: r + 1,
      name,
      fatherName,
      motherName,
      dob,
      gender,
      pen,
      classNum,
      rawClass,
      rollNo: finalRollNo,
      autoAssignedRoll,
      errors,
      isDuplicate,
      isValid,
    });
  }

  if (rows.length === 0) {
    throw new Error('फ़ाइल में कोई विद्यार्थी पंक्ति नहीं मिली।');
  }

  return { rows, detectedUdise, isUdiseFormat };
}

export async function parseStudentImportFile(
  file: File,
  existingStudents: Student[]
): Promise<ParsedImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', raw: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('फ़ाइल में कोई शीट नहीं मिली।');
  }
  const sheet = wb.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  return parseStudentSheetMatrix(matrix, existingStudents);
}

export function exportClassResultToSpreadsheet(
  school: SchoolProfile,
  classNum: ClassNum,
  examType: ExamType | 'consolidated',
  allStudents: Student[],
  marks: MarksStore,
  settings: AppSettings,
  format: 'xlsx' | 'csv'
): void {
  const classStudents = sortStudents(
    allStudents.filter((s) => s.classNum === classNum),
    'roll'
  );

  if (examType === 'consolidated') {
    const rows = classStudents.map((stu, idx) => {
      const cRes = computeStudentConsolidatedResult(stu, marks, settings);
      const record: Record<string, string | number> = {
        'क्र.': idx + 1,
        'रोल नंबर': stu.rollNo || '-',
        'Student PEN': stu.pen || '-',
        'विद्यार्थी का नाम': stu.name,
        'लिंग': stu.gender === 'girl' ? 'बालिका' : 'बालक',
        'पिता का नाम': stu.fatherName,
        'जन्म तिथि': stu.dob || '-',
      };

      cRes.subjectConsolidated.forEach((sc) => {
        record[`${sc.subject.name} (त्रै. 25%)`] = sc.qWeighted ?? '';
        record[`${sc.subject.name} (अर्ध. 25%)`] = sc.hWeighted ?? '';
        record[`${sc.subject.name} (वार्षि. 50%)`] = sc.aWeighted ?? '';
        record[`${sc.subject.name} (योग/100)`] = sc.totalObtained ?? '';
        record[`${sc.subject.name} (ग्रेड)`] = sc.grade;
      });

      record['समेकित महायोग'] = cRes.hasAnyMark ? cRes.consolidatedTotal : '';
      record['समेकित पूर्णांक'] = cRes.consolidatedMax;
      record['प्रतिशत (%)'] =
        cRes.consolidatedPercentage !== null
          ? Number(cRes.consolidatedPercentage.toFixed(2))
          : '';
      record['समग्र ग्रेड'] = cRes.consolidatedGrade;
      return record;
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${getClassLabel(classNum)}_समेकित_वार्षिक`.slice(0, 31));
    XLSX.writeFile(
      wb,
      `${school.schoolName || 'शाला'}_कक्षा_${classNum}_समेकित_परीक्षाफल.${format}`,
      { bookType: format }
    );
    return;
  }

  const rule = getMaxMarksRule(classNum, examType, settings);

  const rows = classStudents.map((stu, idx) => {
    const res = computeStudentExamResult(stu, examType, marks, settings);
    const record: Record<string, string | number> = {
      'क्र.': idx + 1,
      'रोल नंबर': stu.rollNo || '-',
      'Student PEN': stu.pen || '-',
      'विद्यार्थी का नाम': stu.name,
      'लिंग': stu.gender === 'girl' ? 'बालिका' : 'बालक',
      'पिता का नाम': stu.fatherName,
      'जन्म तिथि': stu.dob || '-',
    };

    res.subjects.forEach((sub) => {
      record[`${sub.subject.name} (लिखित/${rule.written})`] = sub.written ?? '';
      record[`${sub.subject.name} (प्रायोजना/${rule.project})`] = sub.project ?? '';
      record[`${sub.subject.name} (योग/${rule.total})`] = sub.total ?? '';
      record[`${sub.subject.name} (ग्रेड)`] = sub.grade;
    });

    record['महायोग'] = res.hasAnyMark ? res.grandTotal : '';
    record['पूर्णांक'] = res.maxGrandTotal;
    record['प्रतिशत (%)'] = res.percentage !== null ? Number(res.percentage.toFixed(2)) : '';
    record['समग्र ग्रेड'] = res.grade;

    return record;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  const safeSheetName = `${getClassLabel(classNum)}_${getExamLabel(examType)}`.slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  const filename = `${school.schoolName || 'शाला'}_कक्षा_${classNum}_${getExamLabel(examType)}.${format}`;
  XLSX.writeFile(wb, filename, { bookType: format });
}

export function exportAllStudentsToExcel(
  school: SchoolProfile,
  students: Student[]
): void {
  const sorted = sortStudents(students, 'roll');
  const rows = sorted.map((s, idx) => ({
    'क्र.': idx + 1,
    'कक्षा': getClassLabel(s.classNum),
    'रोल नंबर': s.rollNo || '-',
    'Student PEN': s.pen || '-',
    'विद्यार्थी का नाम': s.name,
    'पिता का नाम': s.fatherName,
    'माता का नाम': s.motherName || '-',
    'लिंग': s.gender === 'girl' ? 'बालिका' : 'बालक',
    'जन्म तिथि': s.dob || '-',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 12 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
    { wch: 20 },
    { wch: 10 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'सभी_विद्यार्थी');
  XLSX.writeFile(wb, `${school.schoolName || 'शाला'}_विद्यार्थी_पंजीयन.xlsx`);
}
