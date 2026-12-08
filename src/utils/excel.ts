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
  getSubjectsForClass,
  isValidDOB,
  makeDuplicateKey,
  normalizeDOBInput,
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
  classNum: ClassNum | null;
  rawClass: string;
  rollNo: string;
  errors: string[];
  isDuplicate: boolean;
  isValid: boolean;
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
      'जन्म तिथि (DD/MM/YYYY)': '14/08/2018',
      'कक्षा': 2,
      'रोल नंबर': '101',
    },
    {
      'विद्यार्थी का नाम': 'प्रियांशी चंद्राकर',
      'पिता का नाम': 'राजेंद्र चंद्राकर',
      'माता का नाम': 'रेखा चंद्राकर',
      'लिंग (बालक/बालिका)': 'बालिका',
      'जन्म तिथि (DD/MM/YYYY)': '19/07/2015',
      'कक्षा': 5,
      'रोल नंबर': '501',
    },
    {
      'विद्यार्थी का नाम': 'हिमांशु पटेल',
      'पिता का नाम': 'मनोज पटेल',
      'माता का नाम': 'कविता पटेल',
      'लिंग (बालक/बालिका)': 'बालक',
      'जन्म तिथि (DD/MM/YYYY)': '12/01/2013',
      'कक्षा': 8,
      'रोल नंबर': '801',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 24 },
    { wch: 22 },
    { wch: 18 },
    { wch: 22 },
    { wch: 10 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'विद्यार्थी_सूची');
  XLSX.writeFile(wb, 'विद्यार्थी_अपलोड_नमूना_टेम्पलेट.xlsx');
}

function findColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const key of keys) {
    const normKey = key.trim().toLowerCase().replace(/[_\-().]/g, ' ').replace(/\s+/g, ' ');
    for (const cand of candidates) {
      if (normKey === cand || normKey.includes(cand)) {
        return row[key];
      }
    }
  }
  return '';
}

export async function parseStudentImportFile(
  file: File,
  existingStudents: Student[]
): Promise<ParsedImportRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', raw: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('फ़ाइल में कोई शीट नहीं मिली।');
  }
  const sheet = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  if (rawRows.length === 0) {
    throw new Error('फ़ाइल खाली है या कोई विद्यार्थी डेटा नहीं मिला।');
  }

  const existingKeys = new Set(
    existingStudents.map((s) => makeDuplicateKey(s.name, s.fatherName, s.dob))
  );
  const seenInFile = new Set<string>();

  return rawRows.map((row, index) => {
    const rawName = findColumnValue(row, [
      'विद्यार्थी का नाम',
      'छात्र का नाम',
      'नाम',
      'student name',
      'name',
    ]);
    const rawFather = findColumnValue(row, [
      'पिता का नाम',
      'पिता',
      'father name',
      "father's name",
      'father',
    ]);
    const rawMother = findColumnValue(row, [
      'माता का नाम',
      'माता',
      'mother name',
      "mother's name",
      'mother',
    ]);
    const rawDob = findColumnValue(row, [
      'जन्म तिथि',
      'जन्मतिथि',
      'date of birth',
      'dob',
      'birth date',
    ]);
    const rawGender = findColumnValue(row, [
      'लिंग',
      'gender',
      'sex',
      'बालक',
      'बालिका',
    ]);
    const rawClassVal = findColumnValue(row, ['कक्षा', 'class', 'std', 'grade']);
    const rawRoll = findColumnValue(row, [
      'रोल नंबर',
      'सरल क्रमांक',
      'रोल',
      'क्रमांक',
      'roll no',
      'roll number',
      'sr no',
      'roll',
    ]);

    const name = String(rawName ?? '').trim();
    const fatherName = String(rawFather ?? '').trim();
    const motherName = String(rawMother ?? '').trim();
    const dob = normalizeDOBInput(rawDob);
    const gender = parseGenderInput(rawGender);
    const rawClass = String(rawClassVal ?? '').trim();
    const classNum = parseClassNum(rawClassVal);
    const rollNo = String(rawRoll ?? '').trim();

    const errors: string[] = [];
    if (!name) errors.push('विद्यार्थी का नाम आवश्यक है');
    if (!fatherName) errors.push('पिता का नाम आवश्यक है');
    if (!dob) {
      errors.push('जन्म तिथि आवश्यक है');
    } else if (!isValidDOB(dob)) {
      errors.push('अमान्य जन्म तिथि (DD/MM/YYYY होना चाहिए)');
    }
    if (classNum === null) {
      errors.push('अमान्य कक्षा (1 से 8 के बीच होना चाहिए)');
    }

    let isDuplicate = false;
    if (name && fatherName && dob && isValidDOB(dob)) {
      const key = makeDuplicateKey(name, fatherName, dob);
      if (existingKeys.has(key)) {
        isDuplicate = true;
        errors.push('डुप्लीकेट: यह विद्यार्थी पहले से पंजीकृत है');
      } else if (seenInFile.has(key)) {
        isDuplicate = true;
        errors.push('डुप्लीकेट: फ़ाइल में दोबारा प्रविष्टि');
      } else {
        seenInFile.add(key);
      }
    }

    return {
      rowNumber: index + 2, // Row 1 is header
      name,
      fatherName,
      motherName,
      dob,
      gender,
      classNum,
      rawClass,
      rollNo,
      errors,
      isDuplicate,
      isValid: errors.length === 0,
    };
  });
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
        'विद्यार्थी का नाम': stu.name,
        'लिंग': stu.gender === 'girl' ? 'बालिका' : 'बालक',
        'पिता का नाम': stu.fatherName,
        'जन्म तिथि': stu.dob,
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
      'विद्यार्थी का नाम': stu.name,
      'लिंग': stu.gender === 'girl' ? 'बालिका' : 'बालक',
      'पिता का नाम': stu.fatherName,
      'जन्म तिथि': stu.dob,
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
    'विद्यार्थी का नाम': s.name,
    'पिता का नाम': s.fatherName,
    'माता का नाम': s.motherName || '-',
    'लिंग': s.gender === 'girl' ? 'बालिका' : 'बालक',
    'जन्म तिथि': s.dob,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 12 },
    { wch: 24 },
    { wch: 24 },
    { wch: 20 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'सभी_विद्यार्थी');
  XLSX.writeFile(wb, `${school.schoolName || 'शाला'}_विद्यार्थी_पंजीयन.xlsx`);
}
