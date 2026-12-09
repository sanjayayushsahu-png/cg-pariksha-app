import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AppSettings,
  ClassNum,
  CloudSchoolRecord,
  ExamType,
} from '../types';
import {
  CLASS_LIST,
  computeStudentConsolidatedResult,
  computeStudentExamResult,
  EXAM_TYPES,
  getClassLabel,
  getExamLabel,
  GRADE_SCALE,
} from '../utils/academic';
import { DEFAULT_SETTINGS } from '../utils/storage';
import {
  deleteSyncedSchoolRecord,
  fetchAllSyncedSchools,
  formatSyncTimestamp,
} from '../utils/cloudSync';
import {
  ShieldCheck,
  Lock,
  RefreshCw,
  FileSpreadsheet,
  Building2,
  Users,
  Layers,
  Award,
  AlertCircle,
  LogOut,
  Trash2,
} from 'lucide-react';

type AdminExamFilter = ExamType | 'consolidated';

interface SchoolGradationRow {
  record: CloudSchoolRecord;
  studentCount: number;
  boysCount: number;
  girlsCount: number;
  evaluatedCount: number;
  passedCount: number;
  grades: Record<string, number>;
}

const ADMIN_PIN = (import.meta.env.VITE_ADMIN_PIN as string | undefined)?.trim() || '1234';

export const AdminDashboard: React.FC = () => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [records, setRecords] = useState<CloudSchoolRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false);

  // Filters
  const [selectedSession, setSelectedSession] = useState<string>('all');
  const [selectedCluster, setSelectedCluster] = useState<string>('all');
  const [selectedSchoolUdise, setSelectedSchoolUdise] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<ClassNum | 'all'>('all');
  const [selectedExam, setSelectedExam] = useState<AdminExamFilter>('consolidated');

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setIsUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('गलत एडमिन पिन! कृपया सही पिन दर्ज करें।');
    }
  };

  const handleFetchCloudData = async () => {
    setLoading(true);
    setStatusError('');
    const res = await fetchAllSyncedSchools();
    setLoading(false);
    setHasFetchedOnce(true);
    if (!res.ok) {
      setStatusError(res.message ?? 'क्लाउड डेटा लाने में त्रुटि हुई।');
      return;
    }
    setRecords(res.records);
    // Auto-select the latest academic session so a school is never double-counted across sessions
    const sessions = Array.from(
      new Set(res.records.map((r) => r.academic_session).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
    if (sessions.length > 0 && selectedSession === 'all') {
      setSelectedSession(sessions[0]);
    }
  };

  const handleDeleteRecord = async (record: CloudSchoolRecord) => {
    if (
      !window.confirm(
        `क्या आप "${record.school_name}" (UDISE: ${record.udise_code}, सत्र: ${record.academic_session}) का क्लाउड रिकॉर्ड हटाना चाहते हैं?`
      )
    ) {
      return;
    }
    const res = await deleteSyncedSchoolRecord(record.id);
    if (!res.ok) {
      setStatusError(res.message ?? 'रिकॉर्ड हटाने में त्रुटि हुई।');
      return;
    }
    setRecords((prev) => prev.filter((r) => r.id !== record.id));
  };

  const sessionOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.academic_session) set.add(r.academic_session);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const sessionFilteredRecords = useMemo(() => {
    if (selectedSession === 'all') return records;
    return records.filter((r) => r.academic_session === selectedSession);
  }, [records, selectedSession]);

  const clusterOptions = useMemo(() => {
    const set = new Set<string>();
    sessionFilteredRecords.forEach((r) => {
      if (r.cluster) set.add(r.cluster);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'hi'));
  }, [sessionFilteredRecords]);

  const schoolOptions = useMemo(() => {
    return sessionFilteredRecords.filter(
      (r) => selectedCluster === 'all' || r.cluster === selectedCluster
    );
  }, [sessionFilteredRecords, selectedCluster]);

  // Compute gradation per synced school applying session, cluster, school, class, exam filters
  const gradationRows = useMemo<SchoolGradationRow[]>(() => {
    const filteredRecords = sessionFilteredRecords.filter((r) => {
      if (selectedCluster !== 'all' && r.cluster !== selectedCluster) return false;
      if (selectedSchoolUdise !== 'all' && r.udise_code !== selectedSchoolUdise) return false;
      return true;
    });

    return filteredRecords.map((record) => {
      const allStudents = Array.isArray(record.students_data) ? record.students_data : [];
      const students =
        selectedClass === 'all'
          ? allStudents
          : allStudents.filter((s) => s.classNum === selectedClass);
      const marks = record.marks_data ?? {};
      const settings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(record.settings_data ?? {}),
      };

      const grades: Record<string, number> = {};
      GRADE_SCALE.forEach((g) => (grades[g.grade] = 0));

      let boysCount = 0;
      let girlsCount = 0;
      let evaluatedCount = 0;
      let passedCount = 0;

      for (const stu of students) {
        if (stu.gender === 'girl') girlsCount++;
        else boysCount++;

        const grade =
          selectedExam === 'consolidated'
            ? computeStudentConsolidatedResult(stu, marks, settings).consolidatedGrade
            : computeStudentExamResult(stu, selectedExam, marks, settings).grade;

        if (grade !== '-') {
          evaluatedCount++;
          grades[grade] = (grades[grade] || 0) + 1;
          if (grade !== 'E') passedCount++;
        }
      }

      return {
        record,
        studentCount: students.length,
        boysCount,
        girlsCount,
        evaluatedCount,
        passedCount,
        grades,
      };
    });
  }, [records, selectedCluster, selectedSchoolUdise, selectedClass, selectedExam]);

  // Block Grand Totals across filtered rows
  const blockTotals = useMemo(() => {
    const grades: Record<string, number> = {};
    GRADE_SCALE.forEach((g) => (grades[g.grade] = 0));

    let totalStudents = 0;
    let totalBoys = 0;
    let totalGirls = 0;
    let totalEvaluated = 0;
    let totalPassed = 0;

    gradationRows.forEach((row) => {
      totalStudents += row.studentCount;
      totalBoys += row.boysCount;
      totalGirls += row.girlsCount;
      totalEvaluated += row.evaluatedCount;
      totalPassed += row.passedCount;
      GRADE_SCALE.forEach((g) => {
        grades[g.grade] += row.grades[g.grade] || 0;
      });
    });

    const passPct =
      totalEvaluated > 0 ? ((totalPassed / totalEvaluated) * 100).toFixed(1) : '0.0';

    return {
      totalStudents,
      totalBoys,
      totalGirls,
      totalEvaluated,
      totalPassed,
      passPct,
      grades,
    };
  }, [gradationRows]);

  const handleExportBlockExcel = () => {
    if (gradationRows.length === 0) return;

    const examLabel =
      selectedExam === 'consolidated'
        ? 'समेकित (25+25+50)'
        : getExamLabel(selectedExam);
    const classLabel =
      selectedClass === 'all' ? 'सभी कक्षाएं (1-8)' : getClassLabel(selectedClass);

    // Sheet 1: School-wise Consolidated Gradation
    const schoolSheetRows = gradationRows.map((row, idx) => {
      const out: Record<string, string | number> = {
        'क्र.': idx + 1,
        'जिला': row.record.district,
        'विकासखंड': row.record.block,
        'संकुल': row.record.cluster,
        'स्कूल का नाम': row.record.school_name,
        'UDISE कोड': row.record.udise_code,
        'सत्र': row.record.academic_session,
        'कक्षा फ़िल्टर': classLabel,
        'परीक्षा': examLabel,
        'कुल छात्र': row.studentCount,
        'बालक': row.boysCount,
        'बालिका': row.girlsCount,
        'मूल्यांकित': row.evaluatedCount,
      };
      GRADE_SCALE.forEach((g) => {
        out[`ग्रेड ${g.grade}`] = row.grades[g.grade] || 0;
      });
      out['उत्तीर्ण (A+ से D)'] = row.passedCount;
      out['उत्तीर्ण %'] =
        row.evaluatedCount > 0
          ? Number(((row.passedCount / row.evaluatedCount) * 100).toFixed(2))
          : 0;
      out['अंतिम सिंक'] = formatSyncTimestamp(row.record.updated_at);
      return out;
    });

    // Append Block Grand Total row
    const totalRow: Record<string, string | number> = {
      'क्र.': '',
      'जिला': '',
      'विकासखंड': 'महायोग (Block Total)',
      'संकुल': `${clusterOptions.length} संकुल`,
      'स्कूल का नाम': `${gradationRows.length} स्कूल`,
      'UDISE कोड': '',
      'सत्र': '',
      'कक्षा फ़िल्टर': classLabel,
      'परीक्षा': examLabel,
      'कुल छात्र': blockTotals.totalStudents,
      'बालक': blockTotals.totalBoys,
      'बालिका': blockTotals.totalGirls,
      'मूल्यांकित': blockTotals.totalEvaluated,
    };
    GRADE_SCALE.forEach((g) => {
      totalRow[`ग्रेड ${g.grade}`] = blockTotals.grades[g.grade] || 0;
    });
    totalRow['उत्तीर्ण (A+ से D)'] = blockTotals.totalPassed;
    totalRow['उत्तीर्ण %'] = Number(blockTotals.passPct);
    totalRow['अंतिम सिंक'] = '';
    schoolSheetRows.push(totalRow);

    // Sheet 2: Cluster-wise Aggregated Summary
    const clusterMap = new Map<
      string,
      { schools: number; students: number; evaluated: number; passed: number; grades: Record<string, number> }
    >();
    gradationRows.forEach((row) => {
      const cName = row.record.cluster || 'अन्य';
      if (!clusterMap.has(cName)) {
        const gInit: Record<string, number> = {};
        GRADE_SCALE.forEach((g) => (gInit[g.grade] = 0));
        clusterMap.set(cName, {
          schools: 0,
          students: 0,
          evaluated: 0,
          passed: 0,
          grades: gInit,
        });
      }
      const entry = clusterMap.get(cName)!;
      entry.schools += 1;
      entry.students += row.studentCount;
      entry.evaluated += row.evaluatedCount;
      entry.passed += row.passedCount;
      GRADE_SCALE.forEach((g) => {
        entry.grades[g.grade] += row.grades[g.grade] || 0;
      });
    });

    const clusterSheetRows = Array.from(clusterMap.entries()).map(([cluster, st], idx) => {
      const out: Record<string, string | number> = {
        'क्र.': idx + 1,
        'संकुल का नाम': cluster,
        'सिंक किए गए स्कूल': st.schools,
        'कुल विद्यार्थी': st.students,
        'मूल्यांकित': st.evaluated,
      };
      GRADE_SCALE.forEach((g) => {
        out[`ग्रेड ${g.grade}`] = st.grades[g.grade] || 0;
      });
      out['उत्तीर्ण %'] =
        st.evaluated > 0 ? Number(((st.passed / st.evaluated) * 100).toFixed(2)) : 0;
      return out;
    });

    const wb = XLSX.utils.book_new();
    const wsSchools = XLSX.utils.json_to_sheet(schoolSheetRows);
    const wsClusters = XLSX.utils.json_to_sheet(clusterSheetRows);
    XLSX.utils.book_append_sheet(wb, wsSchools, 'स्कूल_वार_ग्रेडेशन');
    XLSX.utils.book_append_sheet(wb, wsClusters, 'संकुल_वार_सारांश');

    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `विकासखंड_समेकित_ग्रेडेशन_रिपोर्ट_${dateStr}.xlsx`);
  };

  /* ================= PIN LOCK SCREEN ================= */
  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto mt-6 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            ब्लॉक / संकुल एडमिन डैशबोर्ड
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            यह मास्टर रिपोर्ट अनुभाग BEO / BRC / CAC अधिकारियों के लिए पिन-सुरक्षित है।
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-4">
          {pinError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {pinError}
            </div>
          )}

          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="एडमिन पिन दर्ज करें (डिफ़ॉल्ट: 1234)"
            className="w-full min-h-[48px] px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 text-center text-lg font-extrabold tracking-widest outline-none"
            required
          />

          <button
            type="submit"
            className="w-full min-h-[48px] py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5" />
            अनलॉक करें (Open Master View)
          </button>
        </form>
      </div>
    );
  }

  /* ================= UNLOCKED MASTER VIEW ================= */
  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                ब्लॉक / संकुल एडमिन मास्टर रिपोर्ट
              </h2>
              <p className="text-xs text-slate-500">
                Supabase क्लाउड (`school_exam_sync`) से सभी सिंक किए गए स्कूलों का समेकित विश्लेषण
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFetchCloudData}
              disabled={loading}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'डेटा लोड हो रहा है...' : 'क्लाउड से स्कूल डेटा लाएं'}
            </button>

            <button
              type="button"
              onClick={handleExportBlockExcel}
              disabled={gradationRows.length === 0}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              ब्लॉक ग्रेडेशन Excel (.xlsx)
            </button>

            <button
              type="button"
              onClick={() => setIsUnlocked(false)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
              title="एडमिन लॉक करें"
            >
              <LogOut className="w-4 h-4" /> लॉक
            </button>
          </div>
        </div>

        {/* Multi-Level Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              शैक्षणिक सत्र (Session)
            </label>
            <select
              value={selectedSession}
              onChange={(e) => {
                setSelectedSession(e.target.value);
                setSelectedSchoolUdise('all');
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-white"
            >
              {sessionOptions.map((sess) => (
                <option key={sess} value={sess}>
                  सत्र {sess}
                </option>
              ))}
              <option value="all">सभी सत्र</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              संकुल फ़िल्टर (Cluster)
            </label>
            <select
              value={selectedCluster}
              onChange={(e) => {
                setSelectedCluster(e.target.value);
                setSelectedSchoolUdise('all');
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-white"
            >
              <option value="all">सभी संकुल ({clusterOptions.length})</option>
              {clusterOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              स्कूल फ़िल्टर (School)
            </label>
            <select
              value={selectedSchoolUdise}
              onChange={(e) => setSelectedSchoolUdise(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-white"
            >
              <option value="all">सभी स्कूल ({schoolOptions.length})</option>
              {schoolOptions.map((s) => (
                <option key={s.id} value={s.udise_code}>
                  {s.school_name} ({s.udise_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              कक्षा फ़िल्टर (Class)
            </label>
            <select
              value={selectedClass}
              onChange={(e) =>
                setSelectedClass(
                  e.target.value === 'all' ? 'all' : (Number(e.target.value) as ClassNum)
                )
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-white"
            >
              <option value="all">सभी कक्षाएं (कक्षा 1 से 8)</option>
              {CLASS_LIST.map((cls) => (
                <option key={cls} value={cls}>
                  {getClassLabel(cls)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              परीक्षा का प्रकार (Exam)
            </label>
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value as AdminExamFilter)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-white"
            >
              <option value="consolidated">समेकित (25% + 25% + 50%)</option>
              {EXAM_TYPES.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {statusError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {statusError}
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#DFF0FE] border border-sky-200/70">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Building2 className="w-4 h-4 text-sky-600" />
            सिंक किए गए स्कूल
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {gradationRows.length}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FDECE0] border border-orange-200/70">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Layers className="w-4 h-4 text-orange-600" />
            सक्रिय संकुल
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {clusterOptions.length}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#D8F8E8] border border-emerald-200/70">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Users className="w-4 h-4 text-emerald-600" />
            कुल विद्यार्थी
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {blockTotals.totalStudents}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FDF5D7] border border-amber-200/70">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Award className="w-4 h-4 text-amber-600" />
            विकासखंड उत्तीर्ण %
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {blockTotals.passPct}%
          </div>
        </div>
      </div>

      {/* Master School-wise Gradation Table */}
      {!hasFetchedOnce ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="font-bold text-slate-700 text-base">
            क्लाउड से सभी सिंक किए गए स्कूलों का डेटा देखने के लिए ऊपर <strong>"क्लाउड से स्कूल डेटा लाएं"</strong> बटन दबाएं।
          </p>
        </div>
      ) : gradationRows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="font-bold text-slate-700">
            चयनित फ़िल्टर के अनुसार अभी कोई सिंक किया गया स्कूल डेटा नहीं मिला।
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse text-center">
              <thead className="bg-[#EEF2FF] text-slate-800 border-b border-slate-200">
                <tr>
                  <th className="px-2 py-3 font-extrabold">क्र.</th>
                  <th className="px-2.5 py-3 text-left font-extrabold">संकुल</th>
                  <th className="px-2.5 py-3 text-left font-extrabold min-w-[170px]">
                    स्कूल का नाम / UDISE
                  </th>
                  <th className="px-2 py-3 font-extrabold">छात्र</th>
                  <th className="px-2 py-3 font-extrabold">बालक</th>
                  <th className="px-2 py-3 font-extrabold">बालिका</th>
                  {GRADE_SCALE.map((g) => (
                    <th key={g.grade} className="px-1.5 py-3 font-extrabold">
                      {g.grade}
                    </th>
                  ))}
                  <th className="px-2 py-3 font-extrabold">अंतिम सिंक</th>
                  <th className="px-2 py-3 font-extrabold">हटाएं</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gradationRows.map((row, idx) => (
                  <tr key={row.record.id} className="hover:bg-sky-50/40">
                    <td className="px-2 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                    <td className="px-2.5 py-2.5 text-left font-bold text-slate-700">
                      {row.record.cluster}
                    </td>
                    <td className="px-2.5 py-2.5 text-left">
                      <div className="font-extrabold text-slate-900">
                        {row.record.school_name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        UDISE: {row.record.udise_code} • सत्र {row.record.academic_session}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 font-extrabold text-slate-900">
                      {row.studentCount}
                    </td>
                    <td className="px-2 py-2.5 font-semibold text-sky-700">{row.boysCount}</td>
                    <td className="px-2 py-2.5 font-semibold text-pink-700">{row.girlsCount}</td>
                    {GRADE_SCALE.map((g) => (
                      <td key={g.grade} className="px-1.5 py-2.5 font-bold text-slate-800">
                        {row.grades[g.grade] || 0}
                      </td>
                    ))}
                    <td className="px-2 py-2.5 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                      {formatSyncTimestamp(row.record.updated_at)}
                    </td>
                    <td className="px-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(row.record)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                        title="यह रिकॉर्ड क्लाउड से हटाएं"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Grand Total Row */}
                <tr className="bg-slate-100 font-extrabold text-slate-900 border-t-2 border-slate-300">
                  <td colSpan={3} className="px-3 py-3 text-left">
                    महायोग ({gradationRows.length} स्कूल)
                  </td>
                  <td className="px-2 py-3">{blockTotals.totalStudents}</td>
                  <td className="px-2 py-3">{blockTotals.totalBoys}</td>
                  <td className="px-2 py-3">{blockTotals.totalGirls}</td>
                  {GRADE_SCALE.map((g) => (
                    <td key={g.grade} className="px-1.5 py-3">
                      {blockTotals.grades[g.grade] || 0}
                    </td>
                  ))}
                  <td colSpan={2} className="px-2 py-3 text-emerald-700">
                    उत्तीर्ण: {blockTotals.passPct}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
