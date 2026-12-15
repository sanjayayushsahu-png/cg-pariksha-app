import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  ClassNum,
  ExamType,
  MarksEntryWindowConfig,
  MarksStore,
  SchoolProfile,
  Student,
} from '../types';
import {
  calculateGrade,
  computeStudentExamResult,
  EXAM_TYPES,
  formatPercent,
  getClassesForSchool,
  getClassLabel,
  getExamLabel,
  getGradeBadgeClass,
  getMaxMarksRule,
  getSubjectMark,
  getSubjectsForClass,
  sortStudents,
} from '../utils/academic';
import { evaluateExamEntryStatus } from '../utils/cloudSync';
import {
  User,
  BookOpen,
  Table2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Info,
  Keyboard,
  Lock,
  Unlock,
  Clock,
  ShieldAlert,
  X,
} from 'lucide-react';

interface MarksEntryProps {
  school: SchoolProfile;
  students: Student[];
  marks: MarksStore;
  settings: AppSettings;
  marksWindowConfig: MarksEntryWindowConfig;
  onUpdateMark: (
    studentId: string,
    examType: ExamType,
    subjectId: string,
    field: 'written' | 'project',
    value: number | null
  ) => void;
  onLockExam: (examType: ExamType) => void;
}

type EntryMode = 'student' | 'subject' | 'grid';

export const MarksEntry: React.FC<MarksEntryProps> = ({
  school,
  students,
  marks,
  settings,
  marksWindowConfig,
  onUpdateMark,
  onLockExam,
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

  useEffect(() => {
    if (!allowedClasses.includes(selectedClass)) {
      setSelectedClass(allowedClasses[0] ?? 1);
    }
  }, [allowedClasses, selectedClass]);
  const [selectedExam, setSelectedExam] = useState<ExamType>('quarterly');
  const [mode, setMode] = useState<EntryMode>('student');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('hindi');
  const [validationWarning, setValidationWarning] = useState<string>('');
  const [showLockConfirm, setShowLockConfirm] = useState(false);
  const [nowClock, setNowClock] = useState<Date>(() => new Date());

  // Live 15-second timer so Admin's scheduled start/end deadline enforces automatically in real-time
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const entryStatus = useMemo(
    () =>
      evaluateExamEntryStatus(
        selectedExam,
        marksWindowConfig,
        settings.examLocks,
        nowClock
      ),
    [selectedExam, marksWindowConfig, settings.examLocks, nowClock]
  );
  const isLocked = !entryStatus.canEdit;

  const schoolExamCompletion = useMemo(() => {
    const total = students.length;
    const filled = students.filter(
      (s) => computeStudentExamResult(s, selectedExam, marks, settings).hasAnyMark
    ).length;
    return { total, filled };
  }, [students, selectedExam, marks, settings]);

  const gridContainerRef = useRef<HTMLDivElement>(null);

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

  const rule = useMemo(
    () => getMaxMarksRule(selectedClass, selectedExam, settings),
    [selectedClass, selectedExam, settings]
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

  useEffect(() => {
    if (!subjects.some((sub) => sub.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const triggerWarning = (msg: string) => {
    setValidationWarning(msg);
    setTimeout(() => {
      setValidationWarning((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const handleMarkChange = (
    studentId: string,
    subjectId: string,
    field: 'written' | 'project',
    rawValue: string
  ) => {
    if (isLocked) {
      triggerWarning(entryStatus.bannerTitle);
      return;
    }

    const trimmed = rawValue.trim();
    if (trimmed === '') {
      onUpdateMark(studentId, selectedExam, subjectId, field, null);
      return;
    }

    const parsed = Number(trimmed);
    if (Number.isNaN(parsed) || parsed < 0) {
      triggerWarning('अंक 0 से कम या अमान्य नहीं हो सकते।');
      return;
    }

    const maxAllowed = field === 'written' ? rule.written : rule.project;
    if (parsed > maxAllowed) {
      const fieldLabel = field === 'written' ? 'लिखित' : 'प्रायोजना';
      triggerWarning(
        `${getClassLabel(selectedClass)} (${getExamLabel(selectedExam)}) के लिए ${fieldLabel} अंक अधिकतम ${maxAllowed} से अधिक नहीं हो सकते!`
      );
      return;
    }

    const cleanVal = Math.round(parsed * 10) / 10;
    onUpdateMark(studentId, selectedExam, subjectId, field, cleanVal);
  };

  /**
   * Excel-like Enter / ArrowUp / ArrowDown / ArrowLeft / ArrowRight navigation
   * across any data-grid-row / data-grid-col inputs inside gridContainerRef.
   */
  const handleGridKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    row: number,
    col: number,
    maxRows: number,
    maxCols: number
  ) => {
    let targetRow = row;
    let targetCol = col;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      targetRow = row + 1;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      targetRow = row - 1;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      targetCol = col + 1;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      targetCol = col - 1;
    } else {
      return;
    }

    if (targetRow < 0 || targetRow >= maxRows || targetCol < 0 || targetCol >= maxCols) {
      return;
    }

    const nextInput = gridContainerRef.current?.querySelector<HTMLInputElement>(
      `input[data-grid-row="${targetRow}"][data-grid-col="${targetCol}"]`
    );
    if (nextInput) {
      nextInput.focus();
      nextInput.select();
    }
  };

  const currentStudentIndex = classStudents.findIndex(
    (s) => s.id === selectedStudentId
  );
  const currentStudent =
    currentStudentIndex >= 0 ? classStudents[currentStudentIndex] : null;

  const currentStudentResult = useMemo(() => {
    if (!currentStudent) return null;
    return computeStudentExamResult(currentStudent, selectedExam, marks, settings);
  }, [currentStudent, selectedExam, marks, settings]);

  return (
    <div ref={gridContainerRef} className="space-y-5">
      {/* Top Selection Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              अंक प्रविष्टि (Marks Entry)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              सभी अंक स्वतः ऑफलाइन सुरक्षित होते हैं
            </p>
          </div>

          {/* 3-Mode Switcher: Student-wise, Subject-wise, and Desktop Excel-Style Grid */}
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
            <button
              type="button"
              onClick={() => setMode('student')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'student'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-4 h-4" />
              छात्र-वार
            </button>
            <button
              type="button"
              onClick={() => setMode('subject')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'subject'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              विषय-वार
            </button>
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'grid'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-4 h-4" />
              एक्सेल ग्रिड (सभी विषय)
            </button>
          </div>
        </div>

        {/* Class & Exam Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              कक्षा चुनें (Class)
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(Number(e.target.value) as ClassNum)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {allowedClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {getClassLabel(cls)} ({students.filter((s) => s.classNum === cls).length} छात्र)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              परीक्षा का प्रकार (Exam Type)
            </label>
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value as ExamType)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {EXAM_TYPES.map((ex) => {
                const st = evaluateExamEntryStatus(
                  ex.id,
                  marksWindowConfig,
                  settings.examLocks,
                  nowClock
                );
                return (
                  <option key={ex.id} value={ex.id}>
                    {ex.label} — {st.canEdit ? '🔓 खुला' : '🔒 लॉक'}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Exam Entry Lock & Admin Time-Window Status Banner */}
        {isLocked ? (
          <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                {entryStatus.reasonCode === 'before_start' ||
                entryStatus.reasonCode === 'after_end' ? (
                  <Clock className="w-5 h-5" />
                ) : (
                  <Lock className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold text-rose-900 flex items-center gap-2 flex-wrap">
                  <span>{entryStatus.bannerTitle}</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                    READ-ONLY / लॉक
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-rose-800 mt-1 font-medium leading-relaxed">
                  {entryStatus.bannerDetail}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Unlock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-emerald-950 flex items-center gap-2 flex-wrap">
                  <span>
                    {getExamLabel(selectedExam)} — अंक प्रविष्टि खुली है
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                    प्रविष्टि प्रगति: {schoolExamCompletion.filled}/{schoolExamCompletion.total} छात्र
                  </span>
                </div>
                <p className="text-xs text-emerald-800 mt-0.5 font-medium">
                  {entryStatus.bannerDetail}
                </p>
              </div>
            </div>

            {students.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLockConfirm(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
              >
                <Lock className="w-4 h-4" />
                एंट्री पूर्ण — डेटा लॉक करें
              </button>
            )}
          </div>
        )}

        {/* Strict Max Marks Info Banner */}
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-bold text-blue-950">
            <Info className="w-4 h-4 text-blue-700 shrink-0" />
            <span>
              {getClassLabel(selectedClass)} • {getExamLabel(selectedExam)} पूर्णांक नियम:
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 font-extrabold text-blue-900">
              लिखित अधिकतम: {rule.written}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 font-extrabold text-blue-900">
              प्रायोजना अधिकतम: {rule.project}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-extrabold">
              कुल पूर्णांक: {rule.total}
            </span>
          </div>
        </div>

        {/* Desktop Keyboard Shortcut Hint */}
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
          <Keyboard className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            <strong>कीबोर्ड फास्ट एंट्री:</strong>{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">Enter</kbd> /{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">↓</kbd> अगली पंक्ति •{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">↑</kbd> पिछली पंक्ति •{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">←</kbd>{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">→</kbd> /{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">Tab</kbd> अगला/पिछला कॉलम
          </span>
        </div>
      </div>

      {/* Live Validation Warning */}
      {validationWarning && (
        <div className="p-3.5 rounded-xl bg-rose-600 text-white font-bold text-sm flex items-center gap-2 shadow-lg">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {validationWarning}
        </div>
      )}

      {/* Empty Class Notice */}
      {classStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-base font-bold text-slate-700">
            {getClassLabel(selectedClass)} में अभी कोई विद्यार्थी पंजीकृत नहीं है।
          </p>
          <p className="text-sm text-slate-500 mt-1">
            कृपया पहले "विद्यार्थी पंजीयन" अनुभाग में जाकर इस कक्षा के छात्र जोड़ें।
          </p>
        </div>
      ) : mode === 'student' ? (
        /* ================= MODE 1: STUDENT-WISE ENTRY ================= */
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              disabled={currentStudentIndex <= 0}
              onClick={() =>
                setSelectedStudentId(classStudents[currentStudentIndex - 1].id)
              }
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 font-bold text-sm flex items-center justify-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> पिछला
            </button>

            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border-2 border-indigo-200 bg-indigo-50/40 text-base font-extrabold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {classStudents.map((stu, idx) => (
                <option key={stu.id} value={stu.id}>
                  {idx + 1}. {stu.name} (पिता: {stu.fatherName}){' '}
                  {stu.rollNo ? `— रोल: ${stu.rollNo}` : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={currentStudentIndex >= classStudents.length - 1}
              onClick={() =>
                setSelectedStudentId(classStudents[currentStudentIndex + 1].id)
              }
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 font-bold text-sm flex items-center justify-center gap-1 cursor-pointer"
            >
              अगला <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {currentStudent && currentStudentResult && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-extrabold text-slate-900 text-base">
                    {currentStudent.name}
                  </span>
                  <span className="text-xs text-slate-500 ml-2">
                    पिता: {currentStudent.fatherName} | जन्म तिथि: {currentStudent.dob}
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-600">
                  छात्र {currentStudentIndex + 1} / {classStudents.length}
                </span>
              </div>

              {/* Mobile Zero-Overflow Subject Cards (< sm) */}
              <div className="sm:hidden divide-y divide-slate-100">
                {currentStudentResult.subjects.map((subRes) => (
                  <div key={subRes.subject.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900 text-base">
                        {subRes.subject.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-600">
                          योग: <strong className="text-slate-900 text-sm">{subRes.total ?? '-'}</strong>/{rule.total}
                        </span>
                        <span
                          className={`inline-flex items-center justify-center min-w-[36px] px-2 py-0.5 rounded-lg border font-extrabold text-xs ${getGradeBadgeClass(
                            subRes.grade
                          )}`}
                        >
                          {subRes.grade}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          लिखित (अधि. {rule.written})
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          min={0}
                          max={rule.written}
                          disabled={isLocked}
                          value={subRes.written ?? ''}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            handleMarkChange(
                              currentStudent.id,
                              subRes.subject.id,
                              'written',
                              e.target.value
                            )
                          }
                          placeholder={`0-${rule.written}`}
                          className="w-full min-h-[46px] px-2 rounded-xl border-2 border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-lg font-extrabold text-slate-900 bg-white outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          प्रायोजना (अधि. {rule.project})
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          min={0}
                          max={rule.project}
                          disabled={isLocked}
                          value={subRes.project ?? ''}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            handleMarkChange(
                              currentStudent.id,
                              subRes.subject.id,
                              'project',
                              e.target.value
                            )
                          }
                          placeholder={`0-${rule.project}`}
                          className="w-full min-h-[46px] px-2 rounded-xl border-2 border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-lg font-extrabold text-slate-900 bg-white outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Subject Table (sm+) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-left font-bold">विषय (Subject)</th>
                      <th className="px-3 py-3 text-center font-bold">
                        लिखित <span className="text-indigo-700">(/{rule.written})</span>
                      </th>
                      <th className="px-3 py-3 text-center font-bold">
                        प्रायोजना <span className="text-indigo-700">(/{rule.project})</span>
                      </th>
                      <th className="px-3 py-3 text-center font-bold">
                        योग <span className="text-slate-500">(/{rule.total})</span>
                      </th>
                      <th className="px-3 py-3 text-center font-bold">ग्रेड</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentStudentResult.subjects.map((subRes, rowIdx) => (
                      <tr key={subRes.subject.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900 text-base">
                          {subRes.subject.name}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            max={rule.written}
                            disabled={isLocked}
                            data-grid-row={rowIdx}
                            data-grid-col={0}
                            value={subRes.written ?? ''}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) =>
                              handleGridKeyDown(
                                e,
                                rowIdx,
                                0,
                                currentStudentResult.subjects.length,
                                2
                              )
                            }
                            onChange={(e) =>
                              handleMarkChange(
                                currentStudent.id,
                                subRes.subject.id,
                                'written',
                                e.target.value
                              )
                            }
                            placeholder={`0-${rule.written}`}
                            className="w-22 sm:w-28 min-h-[46px] px-2 rounded-xl border-2 border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-lg font-extrabold text-slate-900 bg-white outline-none transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            max={rule.project}
                            disabled={isLocked}
                            data-grid-row={rowIdx}
                            data-grid-col={1}
                            value={subRes.project ?? ''}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) =>
                              handleGridKeyDown(
                                e,
                                rowIdx,
                                1,
                                currentStudentResult.subjects.length,
                                2
                              )
                            }
                            onChange={(e) =>
                              handleMarkChange(
                                currentStudent.id,
                                subRes.subject.id,
                                'project',
                                e.target.value
                              )
                            }
                            placeholder={`0-${rule.project}`}
                            className="w-22 sm:w-28 min-h-[46px] px-2 rounded-xl border-2 border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-lg font-extrabold text-slate-900 bg-white outline-none transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="text-lg font-extrabold text-slate-900">
                            {subRes.total !== null ? subRes.total : '-'}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex items-center justify-center min-w-[42px] px-2.5 py-1 rounded-lg border font-extrabold text-sm ${getGradeBadgeClass(
                              subRes.grade
                            )}`}
                          >
                            {subRes.grade}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 sm:p-5 bg-indigo-50/70 border-t border-indigo-200 grid grid-cols-3 gap-3 text-center">
                <div className="bg-white rounded-xl p-3 border border-indigo-100">
                  <div className="text-xs font-bold text-slate-500">महायोग</div>
                  <div className="text-lg sm:text-2xl font-extrabold text-indigo-950 mt-0.5">
                    {currentStudentResult.hasAnyMark ? currentStudentResult.grandTotal : '-'}
                    <span className="text-xs sm:text-sm font-semibold text-slate-500">
                      {' '}
                      / {currentStudentResult.maxGrandTotal}
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-indigo-100">
                  <div className="text-xs font-bold text-slate-500">प्रतिशत</div>
                  <div className="text-lg sm:text-2xl font-extrabold text-indigo-950 mt-0.5">
                    {formatPercent(currentStudentResult.percentage)}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-indigo-100 flex flex-col items-center justify-center">
                  <div className="text-xs font-bold text-slate-500">समग्र ग्रेड</div>
                  <span
                    className={`mt-1 inline-flex items-center justify-center px-3.5 py-0.5 rounded-lg border text-base sm:text-lg font-extrabold ${getGradeBadgeClass(
                      currentStudentResult.grade
                    )}`}
                  >
                    {currentStudentResult.grade}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : mode === 'subject' ? (
        /* ================= MODE 2: SUBJECT-WISE BULK ENTRY ================= */
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <label className="block text-xs font-bold text-slate-600 mb-2">
              विषय चुनें (Subject):
            </label>
            <div className="flex flex-wrap gap-2">
              {subjects.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubjectId(sub.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm transition cursor-pointer ${
                    selectedSubjectId === sub.id
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">
                विषय: {subjects.find((s) => s.id === selectedSubjectId)?.name} —{' '}
                {getClassLabel(selectedClass)}
              </h3>
              <span className="text-xs font-bold text-slate-500">
                कुल छात्र: {classStudents.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-3 text-left font-bold w-14">रोल नं.</th>
                    <th className="px-3 py-3 text-left font-bold">विद्यार्थी का नाम</th>
                    <th className="px-2 py-3 text-center font-bold">
                      लिखित <span className="text-indigo-700">(/{rule.written})</span>
                    </th>
                    <th className="px-2 py-3 text-center font-bold">
                      प्रायोजना <span className="text-indigo-700">(/{rule.project})</span>
                    </th>
                    <th className="px-3 py-3 text-center font-bold">
                      योग <span className="text-slate-500">(/{rule.total})</span>
                    </th>
                    <th className="px-3 py-3 text-center font-bold">ग्रेड</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu, rowIdx) => {
                    const m = getSubjectMark(marks, stu.id, selectedExam, selectedSubjectId);
                    const hasAny = m.written !== null || m.project !== null;
                    const total = hasAny ? (m.written ?? 0) + (m.project ?? 0) : null;
                    const pct = total !== null ? (total / rule.total) * 100 : null;
                    const grade = calculateGrade(pct);

                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-600">
                          {stu.rollNo || rowIdx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900">{stu.name}</div>
                          <div className="text-xs text-slate-500">पिता: {stu.fatherName}</div>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            max={rule.written}
                            disabled={isLocked}
                            data-grid-row={rowIdx}
                            data-grid-col={0}
                            value={m.written ?? ''}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) =>
                              handleGridKeyDown(e, rowIdx, 0, classStudents.length, 2)
                            }
                            onChange={(e) =>
                              handleMarkChange(
                                stu.id,
                                selectedSubjectId,
                                'written',
                                e.target.value
                              )
                            }
                            placeholder={`0-${rule.written}`}
                            className="w-20 sm:w-24 min-h-[46px] px-2 rounded-xl border-2 border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-lg font-extrabold text-slate-900 bg-white outline-none transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            max={rule.project}
                            disabled={isLocked}
                            data-grid-row={rowIdx}
                            data-grid-col={1}
                            value={m.project ?? ''}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) =>
                              handleGridKeyDown(e, rowIdx, 1, classStudents.length, 2)
                            }
                            onChange={(e) =>
                              handleMarkChange(
                                stu.id,
                                selectedSubjectId,
                                'project',
                                e.target.value
                              )
                            }
                            placeholder={`0-${rule.project}`}
                            className="w-20 sm:w-24 min-h-[46px] px-2 rounded-xl border-2 border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-lg font-extrabold text-slate-900 bg-white outline-none transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center font-extrabold text-base text-slate-900">
                          {total !== null ? total : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`inline-flex items-center justify-center min-w-[40px] px-2 py-1 rounded-lg border font-extrabold text-xs ${getGradeBadgeClass(
                              grade
                            )}`}
                          >
                            {grade}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ================= MODE 3: EXCEL-STYLE MULTI-COLUMN SPREADSHEET GRID ================= */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                संपूर्ण कक्षा एक्सेल ग्रिड — {getClassLabel(selectedClass)} ({getExamLabel(selectedExam)})
              </h3>
              <p className="text-[11px] text-slate-500">
                कंप्यूटर/लैपटॉप पर कीबोर्ड (Enter / Tab / Arrow Keys) से तेज़ी से सभी विषयों के अंक भरें
              </p>
            </div>
            <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
              {classStudents.length} छात्र × {subjects.length} विषय
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-800 border-b border-slate-300">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 bg-slate-100 px-3 py-2 text-left font-extrabold border-r border-slate-300 min-w-[155px]"
                  >
                    विद्यार्थी (रोल नं.)
                  </th>
                  {subjects.map((sub) => (
                    <th
                      key={sub.id}
                      colSpan={2}
                      className="px-2 py-1.5 text-center font-extrabold border-r border-slate-300"
                    >
                      {sub.shortName}
                    </th>
                  ))}
                  <th rowSpan={2} className="px-2 py-2 text-center font-extrabold border-r border-slate-200">
                    महायोग
                  </th>
                  <th rowSpan={2} className="px-2 py-2 text-center font-extrabold border-r border-slate-200">
                    %
                  </th>
                  <th rowSpan={2} className="px-2 py-2 text-center font-extrabold">
                    ग्रेड
                  </th>
                </tr>
                <tr className="bg-slate-50 text-[11px] text-slate-600 border-b border-slate-300">
                  {subjects.map((sub) => (
                    <React.Fragment key={sub.id}>
                      <th className="px-1 py-1 text-center font-bold border-r border-slate-200">
                        लि.({rule.written})
                      </th>
                      <th className="px-1 py-1 text-center font-bold border-r border-slate-300">
                        प्रा.({rule.project})
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classStudents.map((stu, rowIdx) => {
                  const res = computeStudentExamResult(stu, selectedExam, marks, settings);
                  const totalCols = subjects.length * 2;
                  return (
                    <tr key={stu.id} className="hover:bg-indigo-50/30">
                      <td className="sticky left-0 z-10 bg-white px-3 py-2 border-r border-slate-300 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                        <div className="font-bold text-slate-900 truncate max-w-[145px]">
                          {stu.name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          रोल: {stu.rollNo || rowIdx + 1} • {stu.fatherName}
                        </div>
                      </td>

                      {res.subjects.map((subRes, subIdx) => {
                        const wCol = subIdx * 2;
                        const pCol = subIdx * 2 + 1;
                        return (
                          <React.Fragment key={subRes.subject.id}>
                            <td className="p-1 text-center border-r border-slate-200">
                              <input
                                type="number"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                min={0}
                                max={rule.written}
                                disabled={isLocked}
                                data-grid-row={rowIdx}
                                data-grid-col={wCol}
                                value={subRes.written ?? ''}
                                onFocus={(e) => e.currentTarget.select()}
                                onKeyDown={(e) =>
                                  handleGridKeyDown(
                                    e,
                                    rowIdx,
                                    wCol,
                                    classStudents.length,
                                    totalCols
                                  )
                                }
                                onChange={(e) =>
                                  handleMarkChange(
                                    stu.id,
                                    subRes.subject.id,
                                    'written',
                                    e.target.value
                                  )
                                }
                                className="w-14 min-h-[44px] px-1 rounded-lg border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-sm font-extrabold text-slate-900 bg-white outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                              />
                            </td>
                            <td className="p-1 text-center border-r border-slate-300">
                              <input
                                type="number"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                min={0}
                                max={rule.project}
                                disabled={isLocked}
                                data-grid-row={rowIdx}
                                data-grid-col={pCol}
                                value={subRes.project ?? ''}
                                onFocus={(e) => e.currentTarget.select()}
                                onKeyDown={(e) =>
                                  handleGridKeyDown(
                                    e,
                                    rowIdx,
                                    pCol,
                                    classStudents.length,
                                    totalCols
                                  )
                                }
                                onChange={(e) =>
                                  handleMarkChange(
                                    stu.id,
                                    subRes.subject.id,
                                    'project',
                                    e.target.value
                                  )
                                }
                                className="w-14 min-h-[44px] px-1 rounded-lg border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 text-center text-sm font-extrabold text-slate-900 bg-white outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
                              />
                            </td>
                          </React.Fragment>
                        );
                      })}

                      <td className="px-2 py-2 text-center font-extrabold text-slate-900 border-r border-slate-200">
                        {res.hasAnyMark ? res.grandTotal : '-'}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-slate-700 border-r border-slate-200">
                        {res.percentage !== null ? `${res.percentage.toFixed(1)}%` : '-'}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[34px] px-1.5 py-0.5 rounded border font-extrabold text-xs ${getGradeBadgeClass(
                            res.grade
                          )}`}
                        >
                          {res.grade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmation Modal for School Final Lock */}
      {showLockConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-blue-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-base">
                <ShieldAlert className="w-5 h-5 text-amber-300" />
                अंक प्रविष्टि लॉक (Final Lock) पुष्टि
              </div>
              <button
                type="button"
                onClick={() => setShowLockConfirm(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-1">
                <div className="text-xs font-bold text-blue-700">परीक्षा का प्रकार:</div>
                <div className="text-base font-extrabold text-slate-900">
                  {getExamLabel(selectedExam)}
                </div>
                <div className="text-xs font-bold text-slate-700 pt-1">
                  कुल पंजीकृत छात्र: <strong>{schoolExamCompletion.total}</strong> • अंक प्रविष्ट छात्र:{' '}
                  <strong className="text-emerald-700">{schoolExamCompletion.filled}</strong>
                </div>
              </div>

              {schoolExamCompletion.filled < schoolExamCompletion.total && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                  ध्यान दें: अभी {schoolExamCompletion.total - schoolExamCompletion.filled} छात्रों के अंक भरने शेष हैं। क्या आप फिर भी लॉक करना चाहते हैं?
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                लॉक करने के बाद <strong>{getExamLabel(selectedExam)}</strong> के अंकों में कोई बदलाव या छेड़छाड़ नहीं हो सकेगी। यदि बाद में सुधार की आवश्यकता हुई, तो केवल <strong>ब्लॉक एडमिन (BEO/BRC)</strong> ही इसे अनलॉक कर सकेंगे।
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLockConfirm(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLockExam(selectedExam);
                    setShowLockConfirm(false);
                  }}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  हाँ, डेटा लॉक करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
