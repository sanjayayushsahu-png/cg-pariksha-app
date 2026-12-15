import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AdminRole,
  AdminUser,
  AppSettings,
  ClassNum,
  CloudSchoolRecord,
  ExamType,
  ExamWindowRule,
  MarksEntryWindowConfig,
} from '../types';
import {
  CLASS_LIST,
  computeStudentConsolidatedResult,
  computeStudentExamResult,
  EXAM_TYPES,
  formatPercent,
  getClassLabel,
  getExamLabel,
  getGradeBadgeClass,
  GRADE_SCALE,
  MIDDLE_CLASS_LIST,
  PRIMARY_CLASS_LIST,
  sortStudents,
} from '../utils/academic';
import { DEFAULT_SETTINGS } from '../utils/storage';
import {
  authenticateAdminUser,
  createAdminUser,
  DEFAULT_MARKS_WINDOW_CONFIG,
  deleteAdminUser,
  deleteSyncedSchoolRecord,
  evaluateExamEntryStatus,
  fetchAdminUsers,
  fetchAllSyncedSchools,
  fetchMarksWindowConfig,
  formatLocalDateTimeDisplay,
  formatSyncTimestamp,
  loadCachedMarksWindowConfig,
  registerClusterSchool,
  saveMarksWindowConfig,
  toggleAdminUserActive,
  updateAdminUserPin,
  updateSchoolExamLockInCloud,
} from '../utils/cloudSync';
import { ClusterSelect } from './ClusterSelect';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Clock,
  Save,
  RefreshCw,
  FileSpreadsheet,
  Building2,
  Users,
  Layers,
  Award,
  AlertCircle,
  LogOut,
  Trash2,
  UserPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  BarChart3,
  UserCog,
  KeyRound,
  Download,
  Database,
  X,
  PlusCircle,
} from 'lucide-react';

type AdminExamFilter = ExamType | 'consolidated';
type ReportSection = 'primary' | 'middle';
type ReportSectionFilter = 'both' | 'primary' | 'middle';

interface SchoolGradationRow {
  rowKey: string;
  section: ReportSection;
  sectionLabel: string;
  isMergedSchool: boolean;
  record: CloudSchoolRecord;
  studentCount: number;
  boysCount: number;
  girlsCount: number;
  evaluatedCount: number;
  passedCount: number;
  grades: Record<string, number>;
}

export const AdminDashboard: React.FC = () => {
  // Auth state
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [loginRoleHint, setLoginRoleHint] = useState<AdminRole>('block_admin');
  const [usernameInput, setUsernameInput] = useState('admin');
  const [pinInput, setPinInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Sub-tab inside Admin Dashboard (Both Block Admin & CAC get 'reports' + 'schools'; Block Admin also gets 'lockControl' + 'users')
  const [adminSubTab, setAdminSubTab] = useState<
    'reports' | 'schools' | 'lockControl' | 'users'
  >('reports');

  // Block Admin Marks Entry Time-Window & Lock Control state
  const [windowConfig, setWindowConfig] = useState<MarksEntryWindowConfig>(() =>
    loadCachedMarksWindowConfig()
  );
  const [loadingWindowConfig, setLoadingWindowConfig] = useState(false);
  const [savingWindowConfig, setSavingWindowConfig] = useState(false);
  const [windowControlMsg, setWindowControlMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [lockSearchQuery, setLockSearchQuery] = useState('');
  const [togglingLockKey, setTogglingLockKey] = useState<string | null>(null);

  // Add Cluster School form state (CAC locked to own cluster; Block Admin can choose any cluster)
  const [newSchoolCluster, setNewSchoolCluster] = useState('मोहतरा');
  const [newSchoolUdise, setNewSchoolUdise] = useState('');
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolSession, setNewSchoolSession] = useState('2026-27');
  const [addingSchool, setAddingSchool] = useState(false);
  const [schoolFormMsg, setSchoolFormMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Cloud school records
  const [records, setRecords] = useState<CloudSchoolRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [hasFetchedOnce, setHasFetchedOnce] = useState(false);

  // Filters
  const [selectedSession, setSelectedSession] = useState<string>('all');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<ReportSectionFilter>('both');
  const [selectedCluster, setSelectedCluster] = useState<string>('all');
  const [selectedSchoolUdise, setSelectedSchoolUdise] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<ClassNum | 'all'>('all');
  const [selectedExam, setSelectedExam] = useState<AdminExamFilter>('consolidated');

  // Admin / CAC Management state (Block Admin only)
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userFormRole, setUserFormRole] = useState<AdminRole>('cac');
  const [userFormName, setUserFormName] = useState('');
  const [userFormMobile, setUserFormMobile] = useState('');
  const [userFormBlock, setUserFormBlock] = useState('साजा');
  const [userFormCluster, setUserFormCluster] = useState('मोहतरा');
  const [userFormUsername, setUserFormUsername] = useState('');
  const [userFormPin, setUserFormPin] = useState('');
  const [userActionMsg, setUserActionMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showPins, setShowPins] = useState<Record<string, boolean>>({});

  // Read-only school detailed viewer modal
  const [viewingRecord, setViewingRecord] = useState<CloudSchoolRecord | null>(null);
  const [viewingSection, setViewingSection] = useState<ReportSection | 'all'>('all');
  const [viewClassFilter, setViewClassFilter] = useState<ClassNum | 'all'>('all');

  // Change own password state
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isBlockAdmin = currentUser?.role === 'block_admin';
  const isCAC = currentUser?.role === 'cac';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    const res = await authenticateAdminUser(usernameInput, pinInput);
    setAuthLoading(false);

    if (!res.ok || !res.user) {
      setAuthError(res.message ?? 'लॉग-इन विफल रहा।');
      return;
    }

    setCurrentUser(res.user);
    setPinInput('');
    setAdminSubTab('reports');
    // Lock cluster immediately for CAC Sub-Admin
    if (res.user.role === 'cac') {
      setSelectedCluster(res.user.cluster);
      setNewSchoolCluster(res.user.cluster);
    } else {
      setSelectedCluster('all');
      void handleLoadWindowConfig();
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
    const sessions = Array.from(
      new Set(res.records.map((r) => r.academic_session).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
    if (sessions.length > 0 && selectedSession === 'all') {
      setSelectedSession(sessions[0]);
    }
  };

  const handleLoadAdminUsers = async () => {
    setUsersLoading(true);
    const res = await fetchAdminUsers();
    setUsersLoading(false);
    if (res.ok) {
      setAdminUsers(res.users);
    } else if (res.message) {
      setUserActionMsg({ type: 'error', text: res.message });
    }
  };

  // Auto-fetch school data right after login
  useEffect(() => {
    if (currentUser) {
      void handleFetchCloudData();
      if (currentUser.role === 'block_admin') {
        void handleLoadAdminUsers();
      }
    }
  }, [currentUser]);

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

  const handleAddClusterSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSchoolFormMsg(null);
    const targetCluster = isCAC ? currentUser.cluster : newSchoolCluster;
    setAddingSchool(true);
    const res = await registerClusterSchool({
      udiseCode: newSchoolUdise,
      schoolName: newSchoolName,
      cluster: targetCluster,
      block: currentUser.block || 'साजा',
      district: 'बेमेतरा',
      session: newSchoolSession,
    });
    setAddingSchool(false);

    if (!res.ok) {
      setSchoolFormMsg({
        type: 'error',
        text: res.message ?? 'स्कूल जोड़ने में त्रुटि हुई।',
      });
      return;
    }

    setSchoolFormMsg({
      type: 'success',
      text: res.message ?? 'स्कूल सफलतापूर्वक जोड़ा गया!',
    });
    setNewSchoolUdise('');
    setNewSchoolName('');
    if (res.record) {
      setRecords((prev) => [res.record!, ...prev]);
      if (selectedSession === 'all') {
        setSelectedSession(res.record.academic_session);
      }
    } else {
      void handleFetchCloudData();
    }
  };

  const handleLoadWindowConfig = async () => {
    setLoadingWindowConfig(true);
    const cfg = await fetchMarksWindowConfig();
    setWindowConfig(cfg);
    setLoadingWindowConfig(false);
  };

  const handleUpdateExamWindowRule = (
    examType: ExamType,
    patch: Partial<ExamWindowRule>
  ) => {
    setWindowConfig((prev) => ({
      ...prev,
      exams: {
        ...prev.exams,
        [examType]: {
          ...(prev.exams?.[examType] ?? DEFAULT_MARKS_WINDOW_CONFIG.exams[examType]),
          ...patch,
        },
      },
    }));
  };

  const toLocalDateTimeInputValue = (d: Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  };

  const handleQuickWindowPreset = (examType: ExamType, addHours: number) => {
    const now = new Date();
    const end = new Date(now.getTime() + addHours * 3600 * 1000);
    handleUpdateExamWindowRule(examType, {
      isOpen: true,
      startAt: toLocalDateTimeInputValue(now),
      endAt: toLocalDateTimeInputValue(end),
    });
  };

  const handleSaveWindowConfig = async () => {
    setSavingWindowConfig(true);
    setWindowControlMsg(null);
    const res = await saveMarksWindowConfig(
      windowConfig,
      currentUser?.username || 'admin'
    );
    setSavingWindowConfig(false);
    if (res.ok && res.config) {
      setWindowConfig(res.config);
      setWindowControlMsg({ type: 'success', text: res.message });
    } else {
      setWindowControlMsg({ type: 'error', text: res.message });
    }
  };

  const handleToggleSchoolExamLock = async (
    record: CloudSchoolRecord,
    examType: ExamType,
    nextLocked: boolean
  ) => {
    const key = `${record.id}_${examType}`;
    setTogglingLockKey(key);
    setWindowControlMsg(null);
    const res = await updateSchoolExamLockInCloud(
      record,
      examType,
      nextLocked,
      currentUser?.username || 'admin'
    );
    setTogglingLockKey(null);
    if (res.ok && res.updatedRecord) {
      setRecords((prev) =>
        prev.map((r) => (r.id === record.id ? res.updatedRecord! : r))
      );
      setWindowControlMsg({ type: 'success', text: res.message });
    } else {
      setWindowControlMsg({ type: 'error', text: res.message });
    }
  };

  const handleCreateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserActionMsg(null);
    if (!userFormName.trim() || !userFormUsername.trim() || !userFormPin.trim()) {
      setUserActionMsg({
        type: 'error',
        text: 'कृपया नाम, यूज़रनेम और पिन सभी अनिवार्य विवरण भरें।',
      });
      return;
    }
    if (userFormRole === 'cac' && !userFormCluster.trim()) {
      setUserActionMsg({ type: 'error', text: 'कृपया CAC के लिए संकुल चुनें।' });
      return;
    }

    const res = await createAdminUser({
      role: userFormRole,
      name: userFormName,
      mobile: userFormMobile,
      block: userFormBlock,
      cluster: userFormCluster,
      username: userFormUsername,
      pin: userFormPin,
    });

    if (!res.ok) {
      setUserActionMsg({
        type: 'error',
        text: res.message ?? 'खाता बनाने में त्रुटि हुई।',
      });
      return;
    }

    setUserActionMsg({
      type: 'success',
      text: `${
        userFormRole === 'cac'
          ? `संकुल समन्वयक (${userFormCluster})`
          : 'ब्लॉक एडमिन'
      } सफलतापूर्वक जोड़ा गया! (ID: ${userFormUsername.trim().toLowerCase()})`,
    });
    setUserFormName('');
    setUserFormMobile('');
    setUserFormUsername('');
    setUserFormPin('');
    void handleLoadAdminUsers();
  };

  const handleToggleUserActive = async (u: AdminUser) => {
    if (u.username === 'admin') return;
    const res = await toggleAdminUserActive(u.id, !u.is_active);
    if (res.ok) {
      setAdminUsers((prev) =>
        prev.map((item) =>
          item.id === u.id ? { ...item, is_active: !u.is_active } : item
        )
      );
    }
  };

  const handleDeleteUser = async (u: AdminUser) => {
    if (u.username === 'admin') return;
    if (!window.confirm(`क्या आप "${u.name}" (${u.username}) का खाता हटाना चाहते हैं?`)) {
      return;
    }
    const res = await deleteAdminUser(u.id);
    if (res.ok) {
      setAdminUsers((prev) => prev.filter((item) => item.id !== u.id));
      setUserActionMsg({ type: 'success', text: 'खाता हटा दिया गया।' });
    }
  };

  const handleResetUserPassword = async (u: AdminUser) => {
    const newPinVal = window.prompt(
      `"${u.name}" (${u.username}) के लिए नया पासवर्ड दर्ज करें (न्यूनतम 4 अक्षर/अंक):`,
      u.pin
    );
    if (!newPinVal || !newPinVal.trim()) return;
    if (newPinVal.trim().length < 4) {
      setUserActionMsg({
        type: 'error',
        text: 'नया पासवर्ड कम से कम 4 अक्षर/अंक का होना चाहिए।',
      });
      return;
    }
    const res = await updateAdminUserPin(u.id, newPinVal.trim());
    if (!res.ok) {
      setUserActionMsg({ type: 'error', text: res.message ?? 'रीसेट विफल रहा।' });
      return;
    }
    setAdminUsers((prev) =>
      prev.map((item) => (item.id === u.id ? { ...item, pin: newPinVal.trim() } : item))
    );
    setUserActionMsg({
      type: 'success',
      text: `"${u.name}" (${u.username}) का पासवर्ड सफलतापूर्वक बदल दिया गया!`,
    });
  };

  const handleExportSingleSchoolExcel = (record: CloudSchoolRecord) => {
    const allStudents = sortStudents(
      Array.isArray(record.students_data) ? record.students_data : [],
      'roll'
    );
    const marks = record.marks_data ?? {};
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(record.settings_data ?? {}),
    };

    const mapRows = (list: typeof allStudents) =>
      list.map((stu, idx) => {
        const cRes = computeStudentConsolidatedResult(stu, marks, settings);
        return {
          'क्र.': idx + 1,
          'स्तर': stu.classNum <= 5 ? 'प्राथमिक (1–5)' : 'पूर्व माध्यमिक (6–8)',
          'कक्षा': getClassLabel(stu.classNum),
          'रोल नं.': stu.rollNo || '-',
          'Student PEN': stu.pen || '-',
          'विद्यार्थी का नाम': stu.name,
          'लिंग': stu.gender === 'girl' ? 'बालिका' : 'बालक',
          'पिता का नाम': stu.fatherName,
          'जन्म तिथि': stu.dob || '-',
          'त्रैमासिक योग': cRes.quarterly.hasAnyMark
            ? `${cRes.quarterly.grandTotal}/${cRes.quarterly.maxGrandTotal}`
            : '-',
          'त्रैमासिक ग्रेड': cRes.quarterly.grade,
          'अर्धवार्षिक योग': cRes.halfYearly.hasAnyMark
            ? `${cRes.halfYearly.grandTotal}/${cRes.halfYearly.maxGrandTotal}`
            : '-',
          'अर्धवार्षिक ग्रेड': cRes.halfYearly.grade,
          'वार्षिक योग': cRes.annual.hasAnyMark
            ? `${cRes.annual.grandTotal}/${cRes.annual.maxGrandTotal}`
            : '-',
          'वार्षिक ग्रेड': cRes.annual.grade,
          'समेकित योग (25+25+50)': cRes.hasAnyMark
            ? `${cRes.consolidatedTotal}/${cRes.consolidatedMax}`
            : '-',
          'समेकित %':
            cRes.consolidatedPercentage !== null
              ? Number(cRes.consolidatedPercentage.toFixed(2))
              : '-',
          'समग्र ग्रेड': cRes.consolidatedGrade,
        };
      });

    const primaryList = allStudents.filter((s) => s.classNum <= 5);
    const middleList = allStudents.filter((s) => s.classNum >= 6);

    const wb = XLSX.utils.book_new();
    if (primaryList.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapRows(primaryList)), 'प्राथमिक_कक्षा_1_से_5');
    }
    if (middleList.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapRows(middleList)), 'पूर्व_माध्यमिक_6_से_8');
    }
    if (primaryList.length === 0 && middleList.length === 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([]), 'विद्यालय_डेटा');
    }

    const safeName = (record.school_name || record.udise_code).replace(/[\\/:*?"<>|]/g, '_');
    XLSX.writeFile(wb, `${safeName}_${record.academic_session}_रिपोर्ट.xlsx`);
  };

  const handleDownloadCloudBackup = () => {
    const scopeRecords = Array.from(
      new Map(gradationRows.map((r) => [r.record.id, r.record])).values()
    );
    if (scopeRecords.length === 0) return;
    const backupPayload = {
      version: 1,
      backupType: isBlockAdmin ? 'block_admin_full_cloud_backup' : 'cac_cluster_cloud_backup',
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser?.username,
      clusterScope: isCAC ? currentUser?.cluster : 'ALL_CLUSTERS',
      totalSchools: scopeRecords.length,
      schools: scopeRecords,
      ...(isBlockAdmin ? { adminUsers } : {}),
    };
    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = isCAC
      ? `संकुल_${currentUser?.cluster || 'CAC'}_क्लाउड_बैकअप_${dateStr}.json`
      : `विकासखंड_संपूर्ण_क्लाउड_बैकअप_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setPwdMsg(null);
    if (oldPwd.trim().toLowerCase() !== currentUser.pin.trim().toLowerCase()) {
      setPwdMsg({ type: 'error', text: 'वर्तमान पासवर्ड गलत है।' });
      return;
    }
    if (newPwd.trim().length < 4) {
      setPwdMsg({ type: 'error', text: 'नया पासवर्ड कम से कम 4 अक्षर/अंक का होना चाहिए।' });
      return;
    }
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdMsg({ type: 'error', text: 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।' });
      return;
    }
    const res = await updateAdminUserPin(currentUser.id, newPwd.trim());
    if (!res.ok) {
      setPwdMsg({ type: 'error', text: res.message ?? 'पासवर्ड अपडेट विफल।' });
      return;
    }
    setCurrentUser({ ...currentUser, pin: newPwd.trim() });
    setOldPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setPwdMsg({ type: 'success', text: 'पासवर्ड सफलतापूर्वक बदल दिया गया!' });
    if (isBlockAdmin) void handleLoadAdminUsers();
  };

  const handleExportCredentialsExcel = () => {
    if (adminUsers.length === 0) return;
    const rows = adminUsers.map((u, idx) => ({
      'क्र.': idx + 1,
      'भूमिका': u.role === 'block_admin' ? 'ब्लॉक एडमिन' : 'संकुल समन्वयक (CAC)',
      'संकुल': u.role === 'block_admin' ? 'संपूर्ण विकासखंड साजा' : u.cluster,
      'प्रभारी का नाम': u.name,
      'मोबाइल नंबर': u.mobile || '-',
      'लॉग-इन ID (Username)': u.username,
      'पासवर्ड (Password)': u.pin,
      'स्थिति': u.is_active ? 'सक्रिय' : 'निष्क्रिय',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 22 },
      { wch: 22 },
      { wch: 24 },
      { wch: 15 },
      { wch: 20 },
      { wch: 16 },
      { wch: 10 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'CAC_ID_Password_List');
    XLSX.writeFile(wb, 'साजा_44_संकुल_CAC_आईडी_पासवर्ड.xlsx');
  };

  // Scope records strictly to the logged-in CAC's cluster if role === 'cac'
  const roleScopedRecords = useMemo(() => {
    if (isCAC && currentUser?.cluster) {
      const targetCluster = currentUser.cluster.trim().toLowerCase();
      return records.filter(
        (r) => (r.cluster || '').trim().toLowerCase() === targetCluster
      );
    }
    return records;
  }, [records, isCAC, currentUser]);

  const sessionOptions = useMemo(() => {
    const set = new Set<string>();
    roleScopedRecords.forEach((r) => {
      if (r.academic_session) set.add(r.academic_session);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [roleScopedRecords]);

  const sessionFilteredRecords = useMemo(() => {
    if (selectedSession === 'all') return roleScopedRecords;
    return roleScopedRecords.filter((r) => r.academic_session === selectedSession);
  }, [roleScopedRecords, selectedSession]);

  const clusterOptions = useMemo(() => {
    const set = new Set<string>();
    sessionFilteredRecords.forEach((r) => {
      if (r.cluster) set.add(r.cluster);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'hi'));
  }, [sessionFilteredRecords]);

  const schoolOptions = useMemo(() => {
    return sessionFilteredRecords.filter(
      (r) => isCAC || selectedCluster === 'all' || r.cluster === selectedCluster
    );
  }, [sessionFilteredRecords, selectedCluster, isCAC]);

  // Compute gradation per synced school split cleanly into Primary (1-5) & Middle (6-8) sections!
  // Merged schools (1-8) automatically produce TWO distinct section reports (Primary 1-5 + Middle 6-8).
  const allSectionGradationRows = useMemo<SchoolGradationRow[]>(() => {
    const filteredRecords = sessionFilteredRecords.filter((r) => {
      if (!isCAC && selectedCluster !== 'all' && r.cluster !== selectedCluster) return false;
      if (selectedSchoolUdise !== 'all' && r.udise_code !== selectedSchoolUdise) return false;
      return true;
    });

    const buildSectionRow = (
      record: CloudSchoolRecord,
      section: ReportSection,
      sectionStudents: CloudSchoolRecord['students_data'],
      isMergedSchool: boolean
    ): SchoolGradationRow => {
      const students =
        selectedClass === 'all'
          ? sectionStudents
          : sectionStudents.filter((s) => s.classNum === selectedClass);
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
        rowKey: `${record.id}_${section}`,
        section,
        sectionLabel: section === 'primary' ? 'प्राथमिक (1–5)' : 'पूर्व माध्यमिक (6–8)',
        isMergedSchool,
        record,
        studentCount: students.length,
        boysCount,
        girlsCount,
        evaluatedCount,
        passedCount,
        grades,
      };
    };

    const out: SchoolGradationRow[] = [];

    for (const record of filteredRecords) {
      const allStudents = Array.isArray(record.students_data) ? record.students_data : [];
      const primaryStudents = allStudents.filter((s) => s.classNum <= 5);
      const middleStudents = allStudents.filter((s) => s.classNum >= 6);
      const isMerged = primaryStudents.length > 0 && middleStudents.length > 0;

      if (isMerged) {
        out.push(buildSectionRow(record, 'primary', primaryStudents, true));
        out.push(buildSectionRow(record, 'middle', middleStudents, true));
      } else if (primaryStudents.length > 0) {
        out.push(buildSectionRow(record, 'primary', primaryStudents, false));
      } else if (middleStudents.length > 0) {
        out.push(buildSectionRow(record, 'middle', middleStudents, false));
      } else {
        // 0-student newly registered school: infer section from school name
        const isMiddleName =
          record.school_name.includes('पूर्व माध्यमिक') ||
          (record.school_name.includes('माध्यमिक') && !record.school_name.includes('प्राथमिक'));
        out.push(
          buildSectionRow(record, isMiddleName ? 'middle' : 'primary', [], false)
        );
      }
    }

    return out;
  }, [
    sessionFilteredRecords,
    isCAC,
    selectedCluster,
    selectedSchoolUdise,
    selectedClass,
    selectedExam,
  ]);

  const gradationRows = useMemo(() => {
    return allSectionGradationRows.filter((row) => {
      if (selectedSectionFilter !== 'both' && row.section !== selectedSectionFilter) {
        return false;
      }
      if (selectedClass !== 'all') {
        const classIsPrimary = selectedClass <= 5;
        if (classIsPrimary && row.section !== 'primary') return false;
        if (!classIsPrimary && row.section !== 'middle') return false;
      }
      return true;
    });
  }, [allSectionGradationRows, selectedSectionFilter, selectedClass]);

  const visibleClassOptions = useMemo(() => {
    if (selectedSectionFilter === 'primary') return PRIMARY_CLASS_LIST;
    if (selectedSectionFilter === 'middle') return MIDDLE_CLASS_LIST;
    return CLASS_LIST;
  }, [selectedSectionFilter]);

  const totals = useMemo(() => {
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

    const uniqueSchoolCount = new Set(gradationRows.map((r) => r.record.id)).size;

    return {
      uniqueSchoolCount,
      totalStudents,
      totalBoys,
      totalGirls,
      totalEvaluated,
      totalPassed,
      passPct,
      grades,
    };
  }, [gradationRows]);

  const handleExportExcel = () => {
    if (allSectionGradationRows.length === 0) return;

    const examLabel =
      selectedExam === 'consolidated'
        ? 'समेकित (25+25+50)'
        : getExamLabel(selectedExam);
    const classLabel =
      selectedClass === 'all' ? 'सभी कक्षाएं' : getClassLabel(selectedClass);

    const buildSheetForSection = (
      rowsList: SchoolGradationRow[],
      sectionTitle: string
    ) => {
      const sheetRows = rowsList.map((row, idx) => {
        const out: Record<string, string | number> = {
          'क्र.': idx + 1,
          'जिला': row.record.district,
          'विकासखंड': row.record.block,
          'संकुल': row.record.cluster,
          'स्कूल का नाम': row.record.school_name,
          'रिपोर्ट स्तर': row.sectionLabel + (row.isMergedSchool ? ' (मर्ज शाला)' : ''),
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

      // Compute section grand totals
      const secGrades: Record<string, number> = {};
      GRADE_SCALE.forEach((g) => (secGrades[g.grade] = 0));
      let sStu = 0,
        sBoys = 0,
        sGirls = 0,
        sEval = 0,
        sPass = 0;
      rowsList.forEach((r) => {
        sStu += r.studentCount;
        sBoys += r.boysCount;
        sGirls += r.girlsCount;
        sEval += r.evaluatedCount;
        sPass += r.passedCount;
        GRADE_SCALE.forEach((g) => (secGrades[g.grade] += r.grades[g.grade] || 0));
      });

      const totalRow: Record<string, string | number> = {
        'क्र.': '',
        'जिला': '',
        'विकासखंड': `${sectionTitle} महायोग`,
        'संकुल': isCAC ? currentUser?.cluster || '' : `${clusterOptions.length} संकुल`,
        'स्कूल का नाम': `${rowsList.length} शाला खंड`,
        'रिपोर्ट स्तर': sectionTitle,
        'UDISE कोड': '',
        'सत्र': selectedSession === 'all' ? 'सभी सत्र' : selectedSession,
        'कक्षा फ़िल्टर': classLabel,
        'परीक्षा': examLabel,
        'कुल छात्र': sStu,
        'बालक': sBoys,
        'बालिका': sGirls,
        'मूल्यांकित': sEval,
      };
      GRADE_SCALE.forEach((g) => {
        totalRow[`ग्रेड ${g.grade}`] = secGrades[g.grade] || 0;
      });
      totalRow['उत्तीर्ण (A+ से D)'] = sPass;
      totalRow['उत्तीर्ण %'] =
        sEval > 0 ? Number(((sPass / sEval) * 100).toFixed(2)) : 0;
      totalRow['अंतिम सिंक'] = '';
      sheetRows.push(totalRow);

      return XLSX.utils.json_to_sheet(sheetRows);
    };

    const primaryRows = allSectionGradationRows.filter((r) => r.section === 'primary');
    const middleRows = allSectionGradationRows.filter((r) => r.section === 'middle');

    const wb = XLSX.utils.book_new();
    // Always generate TWO separate sheets: Primary (1-5) and Middle (6-8)!
    if (selectedSectionFilter !== 'middle') {
      XLSX.utils.book_append_sheet(
        wb,
        buildSheetForSection(primaryRows, 'प्राथमिक (कक्षा 1 से 5)'),
        'प्राथमिक_1_से_5_रिपोर्ट'
      );
    }
    if (selectedSectionFilter !== 'primary') {
      XLSX.utils.book_append_sheet(
        wb,
        buildSheetForSection(middleRows, 'पूर्व माध्यमिक (कक्षा 6 से 8)'),
        'पूर्व_माध्यमिक_6_से_8'
      );
    }

    // For Block Admin, also include Sheet 3: Cluster-wise Primary + Middle Summary
    if (isBlockAdmin) {
      const clusterMap = new Map<
        string,
        {
          primarySchools: number;
          middleSchools: number;
          students: number;
          evaluated: number;
          passed: number;
          grades: Record<string, number>;
        }
      >();
      gradationRows.forEach((row) => {
        const cName = row.record.cluster || 'अन्य';
        if (!clusterMap.has(cName)) {
          const gInit: Record<string, number> = {};
          GRADE_SCALE.forEach((g) => (gInit[g.grade] = 0));
          clusterMap.set(cName, {
            primarySchools: 0,
            middleSchools: 0,
            students: 0,
            evaluated: 0,
            passed: 0,
            grades: gInit,
          });
        }
        const entry = clusterMap.get(cName)!;
        if (row.section === 'primary') entry.primarySchools += 1;
        else entry.middleSchools += 1;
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
          'प्राथमिक खंड (1-5)': st.primarySchools,
          'पूर्व मा. खंड (6-8)': st.middleSchools,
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

      const wsClusters = XLSX.utils.json_to_sheet(clusterSheetRows);
      XLSX.utils.book_append_sheet(wb, wsClusters, 'संकुल_वार_सारांश');
    }

    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = isCAC
      ? `संकुल_${currentUser?.cluster || 'CAC'}_प्राथमिक_एवं_पूर्व_माध्यमिक_रिपोर्ट_${dateStr}.xlsx`
      : `विकासखंड_प्राथमिक_एवं_पूर्व_माध्यमिक_ग्रेडेशन_${dateStr}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  /* ================= ROLE-BASED LOGIN SCREEN ================= */
  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto mt-4 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            ब्लॉक एडमिन / संकुल (CAC) लॉग-इन
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            विकासखंड अधिकारी (BEO/BRC) सभी स्कूलों की और संकुल समन्वयक (CAC) अपने संकुल की रिपोर्ट देख सकते हैं
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
          <button
            type="button"
            onClick={() => {
              setLoginRoleHint('block_admin');
              setUsernameInput('admin');
              setAuthError('');
            }}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              loginRoleHint === 'block_admin'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ब्लॉक एडमिन (BRC)
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginRoleHint('cac');
              setUsernameInput('मोहतरा');
              setAuthError('');
            }}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              loginRoleHint === 'cac'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            संकुल सब-एडमिन (CAC)
          </button>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {authError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {authError}
            </div>
          )}

          {loginRoleHint === 'cac' ? (
            <div>
              <ClusterSelect
                label="अपना संकुल चुनें (44 संकुल साजा)"
                value={usernameInput}
                onChange={setUsernameInput}
                required
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                यूज़रनेम / लॉग-इन आईडी (Username)
              </label>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="जैसे: admin"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-sky-600 text-base font-bold outline-none"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              पासवर्ड / पिन (Password)
            </label>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={
                loginRoleHint === 'block_admin'
                  ? 'एडमिन पासवर्ड दर्ज करें'
                  : 'जैसे: moht1234 (शुरू के 4 अक्षर + 1234)'
              }
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-sky-600 text-base font-extrabold outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="w-full min-h-[48px] py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5" />
            {authLoading ? 'जाँच हो रही है...' : 'लॉग-इन करें'}
          </button>

          {loginRoleHint === 'cac' && (
            <p className="text-[11px] text-center text-slate-500">
              पासवर्ड: संकुल के शुरू के 4 अक्षर + 1234 (जैसे <strong>moht1234</strong>) • पासवर्ड भूलने पर ब्लॉक एडमिन से रीसेट करवाएं।
            </p>
          )}
        </form>
      </div>
    );
  }

  /* ================= LOGGED-IN DASHBOARD (BLOCK ADMIN OR CAC) ================= */
  return (
    <div className="space-y-5">
      {/* Top Role Header & Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 ${
                isBlockAdmin ? 'bg-sky-600' : 'bg-amber-500'
              }`}
            >
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-xl font-extrabold text-slate-900">
                  {isBlockAdmin
                    ? 'विकासखंड एडमिन मास्टर डैशबोर्ड'
                    : `संकुल समन्वयक (CAC) डैशबोर्ड — ${currentUser.cluster}`}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isBlockAdmin
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {isBlockAdmin ? 'ब्लॉक एडमिन' : `संकुल: ${currentUser.cluster}`}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                लॉग-इन: <strong>{currentUser.name}</strong> ({currentUser.username}) • विकासखंड: {currentUser.block}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setAdminSubTab('reports')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  adminSubTab === 'reports'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                स्कूल रिपोर्ट
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminSubTab('schools');
                  setSchoolFormMsg(null);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  adminSubTab === 'schools'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                {isCAC ? 'संकुल स्कूल जोड़ें' : 'स्कूल जोड़ें'}
              </button>
              {isBlockAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminSubTab('lockControl');
                    setWindowControlMsg(null);
                    void handleLoadWindowConfig();
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                    adminSubTab === 'lockControl'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  अंक प्रविष्टि नियंत्रण
                </button>
              )}
              {isBlockAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminSubTab('users');
                    void handleLoadAdminUsers();
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                    adminSubTab === 'users'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCog className="w-3.5 h-3.5" />
                  एडमिन / CAC जोड़ें ({adminUsers.length})
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowChangePwd((prev) => !prev);
                setPwdMsg(null);
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" /> पासवर्ड बदलें
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentUser(null);
                setRecords([]);
                setHasFetchedOnce(false);
                setShowChangePwd(false);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> लॉग-आउट
            </button>
          </div>
        </div>

        {/* Inline Change Own Password Panel */}
        {showChangePwd && (
          <form
            onSubmit={handleChangeOwnPassword}
            className="pt-4 border-t border-slate-200 space-y-3"
          >
            <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-amber-600" />
              अपना पासवर्ड बदलें ({currentUser.username})
            </div>
            {pwdMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs font-bold ${
                  pwdMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {pwdMsg.text}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="password"
                value={oldPwd}
                onChange={(e) => setOldPwd(e.target.value)}
                placeholder="वर्तमान पासवर्ड"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                required
              />
              <input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="नया पासवर्ड (न्यूनतम 4 अक्षर)"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                required
              />
              <input
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="नया पासवर्ड पुनः लिखें"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                required
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm cursor-pointer"
              >
                पासवर्ड सहेजें
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ================= SUB-TAB A: REPORTS VIEW (BLOCK ADMIN & CAC) ================= */}
      {adminSubTab === 'reports' ? (
        <div className="space-y-5">
          {/* Action & Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-bold text-slate-700">
                {isCAC
                  ? `संकुल "${currentUser.cluster}" के अंतर्गत सिंक किए गए स्कूल`
                  : 'संपूर्ण विकासखंड के सिंक किए गए स्कूल'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleFetchCloudData}
                  disabled={loading}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'लोड हो रहा...' : 'डेटा रिफ्रेश करें'}
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={gradationRows.length === 0}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  {isCAC ? 'संकुल रिपोर्ट Excel (.xlsx)' : 'विकासखंड रिपोर्ट Excel (.xlsx)'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCloudBackup}
                  disabled={gradationRows.length === 0}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 shadow-xs cursor-pointer"
                  title="सभी सिंक किए गए स्कूलों का ऑफलाइन JSON बैकअप सुरक्षित रखें"
                >
                  <Database className="w-4 h-4" />
                  क्लाउड बैकअप (.JSON)
                </button>
              </div>
            </div>

            {/* Primary (1-5) vs Middle (6-8) Dedicated Section Report Switcher */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-extrabold text-slate-600">रिपोर्ट खंड चुनें:</span>
              <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSectionFilter('both');
                    setSelectedClass('all');
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    selectedSectionFilter === 'both'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  दोनों अलग-अलग (1–5 व 6–8)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSectionFilter('primary');
                    setSelectedClass('all');
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    selectedSectionFilter === 'primary'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  प्राथमिक (कक्षा 1 से 5)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSectionFilter('middle');
                    setSelectedClass('all');
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    selectedSectionFilter === 'middle'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  पूर्व माध्यमिक (कक्षा 6 से 8)
                </button>
              </div>
              <span className="text-[11px] text-slate-500">
                (मर्ज 1–8 शाला की 2 अलग रिपोर्ट व Excel शीट स्वतः बनती हैं)
              </span>
            </div>

            {/* Filters */}
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                isBlockAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
              } gap-3 pt-3 border-t border-slate-100`}
            >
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

              {isBlockAdmin && (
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
              )}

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
                  <option value="all">
                    {selectedSectionFilter === 'primary'
                      ? 'सभी प्राथमिक कक्षाएं (1 से 5)'
                      : selectedSectionFilter === 'middle'
                        ? 'सभी पूर्व मा. कक्षाएं (6 से 8)'
                        : 'सभी कक्षाएं (1 से 8)'}
                  </option>
                  {visibleClassOptions.map((cls) => (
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
                सिंक किए गए स्कूल / खंड
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 flex items-baseline gap-1.5 flex-wrap">
                <span>{totals.uniqueSchoolCount}</span>
                {gradationRows.length !== totals.uniqueSchoolCount && (
                  <span className="text-xs font-bold text-sky-700">
                    ({gradationRows.length} रिपोर्ट खंड)
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FDECE0] border border-orange-200/70">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Layers className="w-4 h-4 text-orange-600" />
                {isCAC ? 'आपका संकुल' : 'सक्रिय संकुल'}
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2 truncate">
                {isCAC ? currentUser.cluster : clusterOptions.length}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#D8F8E8] border border-emerald-200/70">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Users className="w-4 h-4 text-emerald-600" />
                कुल विद्यार्थी
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                {totals.totalStudents}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FDF5D7] border border-amber-200/70">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Award className="w-4 h-4 text-amber-600" />
                {isCAC ? 'संकुल उत्तीर्ण %' : 'विकासखंड उत्तीर्ण %'}
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                {totals.passPct}%
              </div>
            </div>
          </div>

          {/* School-wise Gradation Table */}
          {!hasFetchedOnce && loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sky-700 font-bold">
              क्लाउड से स्कूल डेटा लोड हो रहा है...
            </div>
          ) : gradationRows.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <p className="font-bold text-slate-700">
                {isCAC
                  ? `संकुल "${currentUser.cluster}" में अभी किसी स्कूल ने डेटा सिंक नहीं किया है।`
                  : 'चयनित फ़िल्टर के अनुसार कोई सिंक किया गया स्कूल डेटा नहीं मिला।'}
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
                      <th className="px-2 py-3 font-extrabold">डेटा देखें / डाउनलोड</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gradationRows.map((row, idx) => (
                      <tr key={row.rowKey} className="hover:bg-sky-50/40">
                        <td className="px-2 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                        <td className="px-2.5 py-2.5 text-left font-bold text-slate-700">
                          {row.record.cluster}
                        </td>
                        <td className="px-2.5 py-2.5 text-left">
                          <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <span>{row.record.school_name}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                row.section === 'primary'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                            >
                              {row.sectionLabel}
                            </span>
                            {row.isMergedSchool && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9px] font-bold border border-indigo-200">
                                मर्ज शाला
                              </span>
                            )}
                            {row.studentCount === 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                एंट्री शेष
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            UDISE: {row.record.udise_code} • सत्र {row.record.academic_session}
                          </div>
                        </td>
                        <td className="px-2 py-2.5 font-extrabold text-slate-900">
                          {row.studentCount}
                        </td>
                        <td className="px-2 py-2.5 font-semibold text-sky-700">{row.boysCount}</td>
                        <td className="px-2 py-2.5 font-semibold text-pink-700">
                          {row.girlsCount}
                        </td>
                        {GRADE_SCALE.map((g) => (
                          <td key={g.grade} className="px-1.5 py-2.5 font-bold text-slate-800">
                            {row.grades[g.grade] || 0}
                          </td>
                        ))}
                        <td className="px-2 py-2.5 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                          {formatSyncTimestamp(row.record.updated_at)}
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setViewingRecord(row.record);
                                setViewingSection(row.section);
                                setViewClassFilter('all');
                              }}
                              className="px-2 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="केवल देखने हेतु (Read-Only) सभी छात्र व अंक खोलें"
                            >
                              <Eye className="w-3.5 h-3.5" /> देखें
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportSingleSchoolExcel(row.record)}
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                              title="इस स्कूल का पूरा Excel डाउनलोड करें"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {isBlockAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(row.record)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                                title="यह रिकॉर्ड क्लाउड से हटाएं"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}

                    {/* Grand Total Row */}
                    <tr className="bg-slate-100 font-extrabold text-slate-900 border-t-2 border-slate-300">
                      <td colSpan={3} className="px-3 py-3 text-left">
                        महायोग ({gradationRows.length} शाला खंड)
                      </td>
                      <td className="px-2 py-3">{totals.totalStudents}</td>
                      <td className="px-2 py-3">{totals.totalBoys}</td>
                      <td className="px-2 py-3">{totals.totalGirls}</td>
                      {GRADE_SCALE.map((g) => (
                        <td key={g.grade} className="px-1.5 py-3">
                          {totals.grades[g.grade] || 0}
                        </td>
                      ))}
                      <td colSpan={2} className="px-2 py-3 text-emerald-700">
                        उत्तीर्ण: {totals.passPct}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : adminSubTab === 'schools' ? (
        /* ================= SUB-TAB C: CAC & BLOCK ADMIN ADD SCHOOL TO CLUSTER ================= */
        <div className="space-y-5">
          {schoolFormMsg && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-bold flex items-center gap-2 ${
                schoolFormMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              {schoolFormMsg.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" />
              )}
              {schoolFormMsg.text}
            </div>
          )}

          {/* Add New School Form */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
              <Building2 className="w-5 h-5 text-sky-600" />
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  {isCAC
                    ? `संकुल "${currentUser.cluster}" में नया स्कूल जोड़ें`
                    : 'किसी भी संकुल में नया स्कूल जोड़ें'}
                </h3>
                <p className="text-xs text-slate-500">
                  यहाँ जोड़े गए स्कूल सीधे शिक्षक के शाला सेटअप ड्रॉपडाउन में दिखेंगे — जिससे UDISE कोड में कभी गलती नहीं होगी। (मौजूदा अंक डेटा पर कोई असर नहीं होगा)
                </p>
              </div>
            </div>

            <form onSubmit={handleAddClusterSchool} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  {isCAC ? (
                    <>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        आपका संकुल (लॉक्ड)
                      </label>
                      <input
                        type="text"
                        value={currentUser.cluster}
                        readOnly
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm font-extrabold text-slate-700 cursor-not-allowed"
                      />
                    </>
                  ) : (
                    <ClusterSelect
                      label="संकुल चुनें (44 संकुल साजा)"
                      value={newSchoolCluster}
                      onChange={setNewSchoolCluster}
                      required
                    />
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      11 अंकों का UDISE कोड <span className="text-rose-500">*</span>
                    </label>
                    <span
                      className={`text-[11px] font-extrabold ${
                        newSchoolUdise.length === 11
                          ? 'text-emerald-600'
                          : newSchoolUdise.length > 0
                            ? 'text-rose-600'
                            : 'text-slate-400'
                      }`}
                    >
                      {newSchoolUdise.length}/11
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    value={newSchoolUdise}
                    onChange={(e) =>
                      setNewSchoolUdise(e.target.value.replace(/\D/g, '').slice(0, 11))
                    }
                    placeholder="जैसे: 22231200701"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    स्कूल का पूरा नाम <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newSchoolName}
                    onChange={(e) => setNewSchoolName(e.target.value)}
                    placeholder="जैसे: शासकीय प्राथमिक शाला गाड़ाभाठा"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    शैक्षणिक सत्र
                  </label>
                  <input
                    type="text"
                    value={newSchoolSession}
                    onChange={(e) => setNewSchoolSession(e.target.value)}
                    placeholder="2026-27"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={addingSchool}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                {addingSchool ? 'जुड़ रहा है...' : 'संकुल में स्कूल जोड़ें'}
              </button>
            </form>
          </div>

          {/* Registered Schools List for CAC's Cluster / Block */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                {isCAC
                  ? `संकुल "${currentUser.cluster}" के पंजीकृत स्कूल (${roleScopedRecords.length})`
                  : `पंजीकृत स्कूल सूची (${roleScopedRecords.length})`}
              </h3>
              <span className="text-xs font-bold text-slate-500">
                नोट: जिन स्कूलों में छात्र दर्ज हो चुके हैं उन्हें CAC द्वारा हटाया/बदला नहीं जा सकता
              </span>
            </div>

            {roleScopedRecords.length === 0 ? (
              <div className="p-8 text-center text-sm font-bold text-slate-500">
                अभी कोई स्कूल पंजीकृत नहीं है — ऊपर फॉर्म से अपने संकुल के स्कूल जोड़ें।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-bold">क्र.</th>
                      <th className="px-4 py-3 font-bold">संकुल</th>
                      <th className="px-4 py-3 font-bold">स्कूल का नाम</th>
                      <th className="px-4 py-3 font-bold">UDISE कोड</th>
                      <th className="px-4 py-3 font-bold">सत्र</th>
                      <th className="px-4 py-3 font-bold">स्थिति</th>
                      <th className="px-4 py-3 font-bold text-right">कार्य</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roleScopedRecords.map((rec, idx) => {
                      const stuCount = Array.isArray(rec.students_data)
                        ? rec.students_data.length
                        : rec.total_students || 0;
                      const canDelete = isBlockAdmin || (isCAC && stuCount === 0);
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-700">{rec.cluster}</td>
                          <td className="px-4 py-3 font-extrabold text-slate-900">
                            {rec.school_name}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-sky-700">
                            {rec.udise_code}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{rec.academic_session}</td>
                          <td className="px-4 py-3">
                            {stuCount > 0 ? (
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                                ✅ सिंक ({stuCount} छात्र)
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                                ⏳ एंट्री शेष (0 छात्र)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canDelete ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(rec)}
                                className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                title={
                                  isCAC
                                    ? 'खाली पंजीकृत स्कूल हटाएं'
                                    : 'क्लाउड रिकॉर्ड हटाएं'
                                }
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className="text-[11px] font-bold text-slate-400">
                                सुरक्षित (Read-Only)
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : adminSubTab === 'lockControl' && isBlockAdmin ? (
        /* ================= SUB-TAB C: BLOCK ADMIN MARKS ENTRY WINDOW & LOCK CONTROL ================= */
        <div className="space-y-5">
          {windowControlMsg && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-bold flex items-center gap-2 ${
                windowControlMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              {windowControlMsg.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" />
              )}
              {windowControlMsg.text}
            </div>
          )}

          {/* Global Block-Wide Schedule & Open/Close Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                  <Clock className="w-5 h-5 text-teal-700" />
                  अंक प्रविष्टि समय-सीमा एवं लॉक नियंत्रण (Block-Wide Control)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  एडमिन समयानुसार किसी भी परीक्षा की अंक प्रविष्टि खोल या बंद कर सकते हैं — अंतिम समय पूर्ण होते ही सभी स्कूलों में अंक प्रविष्टि स्वतः लॉक हो जाएगी।
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleLoadWindowConfig()}
                  disabled={loadingWindowConfig}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingWindowConfig ? 'animate-spin' : ''}`} />
                  रिफ्रेश
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveWindowConfig()}
                  disabled={savingWindowConfig}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-extrabold text-sm flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingWindowConfig ? 'सहेजा जा रहा है...' : 'नियंत्रण सहेजें व लागू करें'}
                </button>
              </div>
            </div>

            {windowConfig.updatedAt && (
              <div className="text-[11px] font-bold text-slate-500">
                अंतिम अपडेट: <span className="font-mono text-slate-700">{formatSyncTimestamp(windowConfig.updatedAt)}</span>
                {windowConfig.updatedBy ? ` (${windowConfig.updatedBy})` : ''}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {EXAM_TYPES.map((ex) => {
                const rule =
                  windowConfig.exams?.[ex.id] ?? DEFAULT_MARKS_WINDOW_CONFIG.exams[ex.id];
                const evalSt = evaluateExamEntryStatus(ex.id, windowConfig);

                return (
                  <div
                    key={ex.id}
                    className={`rounded-2xl border-2 p-4 space-y-3.5 transition ${
                      evalSt.canEdit
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-rose-200 bg-rose-50/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-extrabold text-slate-900 text-sm sm:text-base">
                        {ex.label}
                      </h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          evalSt.canEdit
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {evalSt.canEdit
                          ? '🔓 अभी खुली है'
                          : evalSt.reasonCode === 'after_end'
                            ? '⏰ समय पूर्ण (बंद)'
                            : evalSt.reasonCode === 'before_start'
                              ? '⏳ समय शेष (बंद)'
                              : '🔒 बंद / लॉक'}
                      </span>
                    </div>

                    {/* Immediate Open / Close Toggle */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleUpdateExamWindowRule(ex.id, { isOpen: true })}
                        className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                          rule.isOpen
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        एंट्री खोलें
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateExamWindowRule(ex.id, { isOpen: false })}
                        className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                          !rule.isOpen
                            ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-rose-50'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        एंट्री बंद करें
                      </button>
                    </div>

                    {/* Scheduled Start & End Date-Time */}
                    <div className="space-y-2.5 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          प्रारंभ दिनांक व समय (वैकल्पिक):
                        </label>
                        <input
                          type="datetime-local"
                          value={rule.startAt || ''}
                          onChange={(e) =>
                            handleUpdateExamWindowRule(ex.id, { startAt: e.target.value })
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          अंतिम समय-सीमा (इसके बाद स्वतः लॉक):
                        </label>
                        <input
                          type="datetime-local"
                          value={rule.endAt || ''}
                          onChange={(e) =>
                            handleUpdateExamWindowRule(ex.id, { endAt: e.target.value })
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                        />
                      </div>

                      {/* Quick Time Presets */}
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickWindowPreset(ex.id, 24)}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 text-[10px] font-extrabold text-teal-800 cursor-pointer"
                        >
                          +24 घंटे
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickWindowPreset(ex.id, 72)}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 text-[10px] font-extrabold text-teal-800 cursor-pointer"
                        >
                          +3 दिन
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickWindowPreset(ex.id, 168)}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 text-[10px] font-extrabold text-teal-800 cursor-pointer"
                        >
                          +7 दिन
                        </button>
                        {(rule.startAt || rule.endAt) && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateExamWindowRule(ex.id, { startAt: '', endAt: '' })
                            }
                            className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-extrabold text-rose-700 cursor-pointer"
                          >
                            समय हटाएँ
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          शिक्षकों के लिए सूचना (वैकल्पिक):
                        </label>
                        <input
                          type="text"
                          value={rule.notice || ''}
                          onChange={(e) =>
                            handleUpdateExamWindowRule(ex.id, { notice: e.target.value })
                          }
                          placeholder="जैसे: 20 दिसंबर शाम 5 बजे तक अंक भरकर लॉक करें"
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900"
                        />
                      </div>

                      {rule.endAt && (
                        <div className="text-[11px] font-bold text-slate-600 bg-white/80 rounded-lg px-2.5 py-1.5 border border-slate-200">
                          निर्धारित समाप्ति:{' '}
                          <span className="text-slate-900">
                            {formatLocalDateTimeDisplay(rule.endAt)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Per-School Final Lock Management Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                  <Lock className="w-4 h-4 text-teal-700" />
                  शाला-वार अंक प्रविष्टि लॉक / अनलॉक प्रबंधन ({sessionFilteredRecords.length} शालाएं)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  यदि किसी स्कूल ने अंक प्रविष्टि लॉक कर दी हो और सुधार की आवश्यकता हो, तो ब्लॉक एडमिन यहाँ से 1 क्लिक में अनलॉक या लॉक कर सकते हैं।
                </p>
              </div>
              <input
                type="text"
                value={lockSearchQuery}
                onChange={(e) => setLockSearchQuery(e.target.value)}
                placeholder="स्कूल नाम, संकुल या UDISE खोजें..."
                className="min-h-[40px] w-full sm:w-64 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              />
            </div>

            {sessionFilteredRecords.length === 0 ? (
              <div className="p-8 text-center text-sm font-bold text-slate-500">
                इस सत्र में अभी कोई स्कूल डेटा उपलब्ध नहीं है।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-3 text-left font-extrabold">संकुल</th>
                      <th className="px-3 py-3 text-left font-extrabold">स्कूल का नाम / UDISE</th>
                      {EXAM_TYPES.map((ex) => (
                        <th key={ex.id} className="px-3 py-3 text-center font-extrabold">
                          {ex.shortLabel}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sessionFilteredRecords
                      .filter((rec) => {
                        const q = lockSearchQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          rec.school_name.toLowerCase().includes(q) ||
                          rec.cluster.toLowerCase().includes(q) ||
                          rec.udise_code.includes(q)
                        );
                      })
                      .map((rec) => {
                        const examLocks = rec.settings_data?.examLocks ?? {};
                        return (
                          <tr key={rec.id} className="hover:bg-slate-50">
                            <td className="px-3 py-3 font-bold text-slate-700">{rec.cluster}</td>
                            <td className="px-3 py-3">
                              <div className="font-extrabold text-slate-900">{rec.school_name}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                UDISE: {rec.udise_code} • {rec.total_students} छात्र
                              </div>
                            </td>
                            {EXAM_TYPES.map((ex) => {
                              const locked = Boolean(examLocks[ex.id]?.locked);
                              const busy = togglingLockKey === `${rec.id}_${ex.id}`;
                              return (
                                <td key={ex.id} className="px-3 py-3 text-center">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleToggleSchoolExamLock(rec, ex.id, !locked)
                                    }
                                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                                      locked
                                        ? 'bg-rose-100 hover:bg-emerald-100 text-rose-800 hover:text-emerald-800 border border-rose-200'
                                        : 'bg-emerald-50 hover:bg-rose-100 text-emerald-800 hover:text-rose-800 border border-emerald-200'
                                    }`}
                                    title={
                                      locked
                                        ? 'क्लिक करके इस स्कूल के लिए अनलॉक करें'
                                        : 'क्लिक करके इस स्कूल के लिए लॉक करें'
                                    }
                                  >
                                    {locked ? (
                                      <>
                                        <Lock className="w-3.5 h-3.5" />
                                        {busy ? '...' : 'लॉक (अनलॉक करें)'}
                                      </>
                                    ) : (
                                      <>
                                        <Unlock className="w-3.5 h-3.5" />
                                        {busy ? '...' : 'खुला (लॉक करें)'}
                                      </>
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ================= SUB-TAB B: BLOCK ADMIN & CAC SUB-ADMIN MANAGEMENT ================= */
        <div className="space-y-5">
          {userActionMsg && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-bold flex items-center gap-2 ${
                userActionMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              {userActionMsg.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" />
              )}
              {userActionMsg.text}
            </div>
          )}

          {/* Add New Block Admin / CAC Sub-Admin Form */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
              <UserPlus className="w-5 h-5 text-sky-600" />
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  नया ब्लॉक एडमिन या संकुल सब-एडमिन (CAC) जोड़ें
                </h3>
                <p className="text-xs text-slate-500">
                  बनाया गया CAC केवल अपने आवंटित संकुल के स्कूलों का डेटा देख और डाउनलोड कर सकेगा
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAdminUser} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    भूमिका चुनें (Role) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={userFormRole}
                    onChange={(e) => setUserFormRole(e.target.value as AdminRole)}
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white"
                  >
                    <option value="cac">संकुल समन्वयक (CAC / Sub-Admin)</option>
                    <option value="block_admin">विकासखंड एडमिन (Block Admin)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    अधिकारी / CAC का नाम <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={userFormName}
                    onChange={(e) => setUserFormName(e.target.value)}
                    placeholder="जैसे: श्री राजेश साहू (CAC)"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    मोबाइल नंबर (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={userFormMobile}
                    onChange={(e) => setUserFormMobile(e.target.value)}
                    placeholder="10 अंकों का मोबाइल नंबर"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    विकासखंड (Block)
                  </label>
                  <input
                    type="text"
                    value={userFormBlock}
                    onChange={(e) => setUserFormBlock(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  />
                </div>

                {userFormRole === 'cac' && (
                  <div>
                    <ClusterSelect
                      label="संकुल चुनें (44 संकुल साजा)"
                      value={userFormCluster}
                      onChange={setUserFormCluster}
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    लॉग-इन यूज़रनेम (Username) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={userFormUsername}
                    onChange={(e) => setUserFormUsername(e.target.value)}
                    placeholder="जैसे: cac_mohtara"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    लॉग-इन पिन (4–6 अंक) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={userFormPin}
                    onChange={(e) => setUserFormPin(e.target.value)}
                    placeholder="जैसे: 4545"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                खाता जोड़ें (Create Account)
              </button>
            </form>
          </div>

          {/* Registered Block Admins & CAC Sub-Admins List */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                पंजीकृत ब्लॉक एडमिन एवं संकुल समन्वयक (CAC) सूची ({adminUsers.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCredentialsExcel}
                  disabled={adminUsers.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  सभी ID/Password Excel
                </button>
                <button
                  type="button"
                  onClick={handleLoadAdminUsers}
                  disabled={usersLoading}
                  className="text-xs font-bold text-sky-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                  रिफ्रेश
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-bold">भूमिका</th>
                    <th className="px-4 py-3 font-bold">नाम / मोबाइल</th>
                    <th className="px-4 py-3 font-bold">आवंटित संकुल</th>
                    <th className="px-4 py-3 font-bold">यूज़रनेम</th>
                    <th className="px-4 py-3 font-bold">पिन</th>
                    <th className="px-4 py-3 font-bold">स्थिति</th>
                    <th className="px-4 py-3 font-bold text-right">कार्य</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                            u.role === 'block_admin'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {u.role === 'block_admin' ? 'ब्लॉक एडमिन' : 'CAC सब-एडमिन'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        {u.mobile && (
                          <div className="text-xs font-mono text-slate-500">{u.mobile}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-800">
                        {u.role === 'block_admin' ? 'सभी 44 संकुल' : u.cluster}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-sky-700">{u.username}</td>
                      <td className="px-4 py-3 font-mono">
                        <div className="inline-flex items-center gap-1.5">
                          <span>{showPins[u.id] ? u.pin : '••••'}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setShowPins((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                            }
                            className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                          >
                            {showPins[u.id] ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={u.username === 'admin'}
                          onClick={() => handleToggleUserActive(u)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer disabled:cursor-default ${
                            u.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {u.is_active ? 'सक्रिय' : 'निष्क्रिय'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResetUserPassword(u)}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="पासवर्ड रीसेट करें"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> रीसेट
                          </button>
                          {u.username !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                              title="हटाएं"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= READ-ONLY SCHOOL DETAILED DATA MODAL ================= */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white w-full max-w-5xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-sky-700 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-base sm:text-lg truncate">
                    {viewingRecord.school_name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold">
                    {viewingSection === 'primary'
                      ? 'प्राथमिक खंड (कक्षा 1–5) • Read-Only'
                      : viewingSection === 'middle'
                        ? 'पूर्व माध्यमिक खंड (कक्षा 6–8) • Read-Only'
                        : 'केवल देखने हेतु (Read-Only)'}
                  </span>
                </div>
                <p className="text-xs text-sky-100 mt-0.5">
                  संकुल: {viewingRecord.cluster} • UDISE: {viewingRecord.udise_code} • सत्र:{' '}
                  {viewingRecord.academic_session}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="p-2 rounded-xl hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <select
                value={viewClassFilter}
                onChange={(e) =>
                  setViewClassFilter(
                    e.target.value === 'all' ? 'all' : (Number(e.target.value) as ClassNum)
                  )
                }
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-800"
              >
                <option value="all">
                  {viewingSection === 'primary'
                    ? `प्राथमिक कक्षाएं 1–5 (${(viewingRecord.students_data ?? []).filter((s) => s.classNum <= 5).length} छात्र)`
                    : viewingSection === 'middle'
                      ? `पूर्व मा. कक्षाएं 6–8 (${(viewingRecord.students_data ?? []).filter((s) => s.classNum >= 6).length} छात्र)`
                      : `सभी कक्षाएं (${viewingRecord.students_data?.length ?? 0} छात्र)`}
                </option>
                {(viewingSection === 'primary'
                  ? PRIMARY_CLASS_LIST
                  : viewingSection === 'middle'
                    ? MIDDLE_CLASS_LIST
                    : CLASS_LIST
                ).map((cls) => (
                  <option key={cls} value={cls}>
                    {getClassLabel(cls)} (
                    {(viewingRecord.students_data ?? []).filter((s) => s.classNum === cls).length})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleExportSingleSchoolExcel(viewingRecord)}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                इस स्कूल का Excel डाउनलोड करें (.xlsx)
              </button>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-xs border-collapse text-left">
                <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">क्र.</th>
                    <th className="px-3 py-2.5 font-bold">कक्षा</th>
                    <th className="px-3 py-2.5 font-bold">रोल</th>
                    <th className="px-3 py-2.5 font-bold">विद्यार्थी / पिता का नाम</th>
                    <th className="px-2 py-2.5 text-center font-bold">त्रैमासिक</th>
                    <th className="px-2 py-2.5 text-center font-bold">अर्धवार्षिक</th>
                    <th className="px-2 py-2.5 text-center font-bold">वार्षिक</th>
                    <th className="px-2 py-2.5 text-center font-bold">समेकित %</th>
                    <th className="px-2 py-2.5 text-center font-bold">ग्रेड</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortStudents(
                    (viewingRecord.students_data ?? []).filter((s) => {
                      if (viewingSection === 'primary' && s.classNum > 5) return false;
                      if (viewingSection === 'middle' && s.classNum < 6) return false;
                      return viewClassFilter === 'all' || s.classNum === viewClassFilter;
                    }),
                    'roll'
                  ).map((stu, idx) => {
                    const marks = viewingRecord.marks_data ?? {};
                    const settings: AppSettings = {
                      ...DEFAULT_SETTINGS,
                      ...(viewingRecord.settings_data ?? {}),
                    };
                    const cRes = computeStudentConsolidatedResult(stu, marks, settings);
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 font-bold text-sky-800">
                          {getClassLabel(stu.classNum)}
                        </td>
                        <td className="px-3 py-2 font-mono">{stu.rollNo || '-'}</td>
                        <td className="px-3 py-2">
                          <div className="font-bold text-slate-900">{stu.name}</div>
                          <div className="text-[10px] text-slate-500">
                            पिता: {stu.fatherName} • {stu.gender === 'girl' ? 'बालिका' : 'बालक'}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-center font-semibold">
                          {cRes.quarterly.hasAnyMark
                            ? `${cRes.quarterly.grandTotal}/${cRes.quarterly.maxGrandTotal}`
                            : '-'}
                        </td>
                        <td className="px-2 py-2 text-center font-semibold">
                          {cRes.halfYearly.hasAnyMark
                            ? `${cRes.halfYearly.grandTotal}/${cRes.halfYearly.maxGrandTotal}`
                            : '-'}
                        </td>
                        <td className="px-2 py-2 text-center font-semibold">
                          {cRes.annual.hasAnyMark
                            ? `${cRes.annual.grandTotal}/${cRes.annual.maxGrandTotal}`
                            : '-'}
                        </td>
                        <td className="px-2 py-2 text-center font-extrabold text-slate-900">
                          {formatPercent(cRes.consolidatedPercentage)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border font-extrabold text-xs ${getGradeBadgeClass(
                              cRes.consolidatedGrade
                            )}`}
                          >
                            {cRes.consolidatedGrade}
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
      )}
    </div>
  );
};
