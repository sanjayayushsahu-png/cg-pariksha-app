export type ClassNum = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type ExamType = 'quarterly' | 'halfYearly' | 'annual';

export type GradeCode = 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' | 'E' | '-';

export type SchoolLevel = 'primary' | 'middle' | 'composite';

export interface SchoolProfile {
  district: string;       // जिला (Default: बेमेतरा)
  block: string;          // विकासखंड (Default: साजा)
  cluster: string;        // संकुल (Default: मोहतरा)
  schoolName: string;     // स्कूल का नाम
  schoolLevel?: SchoolLevel; // प्राथमिक (1-5) | पूर्व माध्यमिक (6-8) | एकीकृत/मर्ज (1-8)
  session: string;        // शैक्षणिक सत्र (e.g. 2026-27)
  udiseCode?: string;     // यूडाइस कोड (11 अंक)
  setupCompleted: boolean;
}

export interface ExamLockInfo {
  locked: boolean;
  lockedAt?: string;
  lockedBy?: 'school' | 'admin' | string;
}

export interface ExamWindowRule {
  /** Whether Block Admin has enabled entry for this exam (false = immediately closed) */
  isOpen: boolean;
  /** Optional local datetime string YYYY-MM-DDTHH:mm (start of entry window) */
  startAt?: string;
  /** Optional local datetime string YYYY-MM-DDTHH:mm (end of entry window — auto-locks after this) */
  endAt?: string;
  /** Optional Hindi instruction/notice shown to teachers on Marks Entry */
  notice?: string;
}

export interface MarksEntryWindowConfig {
  exams: Record<ExamType, ExamWindowRule>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AppSettings {
  /** For Classes 3, 4, 5 Annual Exam: 50 (40W + 10P) or 100 (80W + 20P) */
  class3to5AnnualMax: 50 | 100;
  /** School-level Final Lock per exam (set when school finishes entry, or toggled by Block Admin) */
  examLocks?: Partial<Record<ExamType, ExamLockInfo>>;
}

export type Gender = 'boy' | 'girl';

export interface Student {
  id: string;
  name: string;           // विद्यार्थी का नाम
  fatherName: string;     // पिता का नाम
  motherName: string;     // माता का नाम (वैकल्पिक)
  dob: string;            // जन्म तिथि (DD/MM/YYYY — वैकल्पिक)
  gender?: Gender;        // लिंग (बालक / बालिका)
  pen?: string;           // स्थायी शिक्षा संख्या (Student PEN — वैकल्पिक, डुप्लीकेट रोकथाम हेतु)
  apaarId?: string;       // अपार आई.डी. नं. (APAAR ID — वैकल्पिक)
  admissionNo?: string;   // शाला प्रवेशांक (वैकल्पिक)
  caste?: string;         // जाति (वैकल्पिक)
  certNo?: string;        // प्रमाण पत्र क्रमांक (वैकल्पिक)
  medium?: string;        // माध्यम (डिफ़ॉल्ट: हिन्दी)
  coScholastic?: Record<string, string>; // सह-संज्ञानात्मक ग्रेड (खेलकूद, योग, आदि)
  classNum: ClassNum;     // कक्षा (1 से 8)
  rollNo: string;         // रोल नंबर / सरल क्रमांक
  createdAt: string;
}

export interface SubjectDef {
  id: string;
  name: string;
  shortName: string;
}

export interface MaxMarksRule {
  total: number;
  written: number;
  project: number;
}

export interface SubjectMark {
  written: number | null;
  project: number | null;
}

/**
 * MarksStore structure:
 * marks[studentId][examType][subjectId] = { written, project }
 */
export type MarksStore = Record<
  string,
  Partial<Record<ExamType, Record<string, SubjectMark>>>
>;

export interface AppDataSnapshot {
  version: number;
  exportedAt: string;
  school: SchoolProfile;
  settings: AppSettings;
  students: Student[];
  marks: MarksStore;
}

export interface SyncMeta {
  isSynced: boolean;
  lastSyncedAt: string | null;
}

export type AdminRole = 'block_admin' | 'cac';

export interface AdminUser {
  id: string;
  role: AdminRole;
  name: string;
  mobile: string;
  block: string;
  cluster: string; // Empty for block_admin; assigned cluster for cac
  username: string;
  pin: string;
  is_active: boolean;
  created_at: string;
}

export interface ClusterSchool {
  id: string;
  udise_code: string;
  school_name: string;
  school_type: string;
  district: string;
  block: string;
  cluster: string;
  added_by: string;
  created_at: string;
}

export interface CloudSchoolRecord {
  id: string;
  udise_code: string;
  academic_session: string;
  district: string;
  block: string;
  cluster: string;
  school_name: string;
  total_students: number;
  students_data: Student[];
  marks_data: MarksStore;
  settings_data?: Partial<AppSettings>;
  updated_at: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'students'
  | 'marks'
  | 'goshwara'
  | 'reportCard'
  | 'admin'
  | 'settings';
