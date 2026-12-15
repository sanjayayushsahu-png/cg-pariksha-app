import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveTab,
  AppSettings,
  CloudSchoolRecord,
  ExamType,
  MarksEntryWindowConfig,
  SchoolProfile,
  Student,
} from './types';
import {
  clearSchoolVault,
  createSampleDemoData,
  DEFAULT_SCHOOL,
  DEFAULT_SETTINGS,
  getInitialState,
  loadFromIDBIfEmpty,
  loadSchoolVault,
  mergeBackupStates,
  PersistedState,
  saveSchoolVault,
  saveState,
} from './utils/storage';
import {
  cloudRecordToPersistedState,
  evaluateExamEntryStatus,
  fetchMarksWindowConfig,
  fetchSchoolCloudRecord,
  formatSyncTimestamp,
  loadCachedMarksWindowConfig,
  subscribeToMarksWindowRealtime,
  subscribeToSchoolRealtime,
  syncSchoolDataToCloud,
} from './utils/cloudSync';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PortalGateway } from './components/PortalGateway';
import { Dashboard } from './components/Dashboard';
import { StudentManager } from './components/StudentManager';
import { MarksEntry } from './components/MarksEntry';
import { GoshwaraReport } from './components/GoshwaraReport';
import { ReportCardView } from './components/ReportCardView';
import { AdminDashboard } from './components/AdminDashboard';
import { SettingsBackup } from './components/SettingsBackup';
import { InstallGuideModal } from './components/InstallGuideModal';
import { BrandLogo } from './components/BrandLogo';
import {
  LayoutDashboard,
  Users,
  ClipboardEdit,
  FileSpreadsheet,
  Award,
  Settings,
  Download,
  ChevronRight,
  School,
  CloudUpload,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  X,
  ArrowLeftRight,
  Home,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const SCHOOL_NAV_ITEMS: {
  id: Exclude<ActiveTab, 'admin'>;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'डैशबोर्ड', shortLabel: 'मुख्य', icon: LayoutDashboard },
  { id: 'students', label: 'विद्यार्थी पंजीयन', shortLabel: 'विद्यार्थी', icon: Users },
  { id: 'marks', label: 'अंक प्रविष्टि', shortLabel: 'अंक', icon: ClipboardEdit },
  { id: 'goshwara', label: 'गोश्वारा / पत्रक', shortLabel: 'गोश्वारा', icon: FileSpreadsheet },
  { id: 'reportCard', label: 'प्रगति पत्रक', shortLabel: 'अंकसूची', icon: Award },
  { id: 'settings', label: 'सेटिंग्स एवं बैकअप', shortLabel: 'सेटिंग्स', icon: Settings },
];

type PortalMode = 'home' | 'school' | 'admin';

export default function App() {
  const [state, setState] = useState<PersistedState>(() => getInitialState());
  const [portalMode, setPortalMode] = useState<PortalMode>('home');
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(false);

  // Cloud Sync & Live Realtime UI state
  const [isSyncing, setIsSyncing] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [marksWindowConfig, setMarksWindowConfig] = useState<MarksEntryWindowConfig>(() =>
    loadCachedMarksWindowConfig()
  );
  const [syncNotice, setSyncNotice] = useState<{
    type: 'success' | 'error';
    text: string;
    goToSettings?: boolean;
  } | null>(null);

  const stateRef = useRef<PersistedState>(state);
  stateRef.current = state;
  const deletedIdsRef = useRef<string[]>([]);
  const lastPushedAtRef = useRef<string | null>(null);
  const isSyncingRef = useRef(false);

  useEffect(() => {
    const standaloneCheck =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standaloneCheck);

    const handleInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleInstallApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstallPrompt(null);
        setShowInstallGuide(false);
      }
    } else {
      setShowInstallGuide(true);
    }
  };

  useEffect(() => {
    if (!state.school.setupCompleted) {
      loadFromIDBIfEmpty().then((idbState) => {
        if (idbState && idbState.school.setupCompleted) {
          setState(idbState);
        }
      });
    }
  }, []);

  useEffect(() => {
    saveState(state);
    // Also mirror active school to its own isolated per-school vault
    const u = (state.school.udiseCode ?? '').trim();
    if (state.school.setupCompleted && /^\d{11}$/.test(u)) {
      saveSchoolVault(u, state.school.session, {
        students: state.students,
        marks: state.marks,
        settings: state.settings,
        syncMeta: state.syncMeta,
      });
    }
  }, [state]);

  // Apply incoming remote cloud record non-destructively (real-time multi-teacher merge)
  const applyRemoteCloudRecord = useCallback((record: CloudSchoolRecord) => {
    // Skip echo of our own just-pushed timestamp
    if (record.updated_at && record.updated_at === lastPushedAtRef.current) {
      return;
    }

    setState((prev) => {
      const incomingState = cloudRecordToPersistedState(record, prev);
      // If local has unsynced edits, preserve local edits while pulling other teachers' data;
      // if local is already synced, let remote updates refresh everything cleanly.
      const strategy = prev.syncMeta.isSynced ? 'incoming' : 'existing';
      const merged = mergeBackupStates(prev, [incomingState], strategy).mergedState;

      // Also apply any explicit remote deletions when local is synced
      const finalStudents = prev.syncMeta.isSynced
        ? incomingState.students
        : merged.students;
      const finalMarks = prev.syncMeta.isSynced
        ? incomingState.marks
        : merged.marks;

      // Always reflect remote exam lock/unlock changes (e.g. Block Admin unlock or another teacher locking)
      const remoteExamLocks = incomingState.settings.examLocks;
      const mergedSettings: AppSettings = {
        ...prev.settings,
        ...(remoteExamLocks ? { examLocks: remoteExamLocks } : {}),
      };

      return {
        ...prev,
        settings: mergedSettings,
        students: finalStudents,
        marks: finalMarks,
        syncMeta: {
          isSynced: prev.syncMeta.isSynced,
          lastSyncedAt: record.updated_at || prev.syncMeta.lastSyncedAt,
        },
      };
    });
  }, []);

  const runCloudSync = useCallback(async (showToastOnSuccess: boolean) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncing(true);
    if (showToastOnSuccess) setSyncNotice(null);

    const currentSnapshot = stateRef.current;
    const deletedIds = [...deletedIdsRef.current];
    const res = await syncSchoolDataToCloud(currentSnapshot, deletedIds);

    isSyncingRef.current = false;
    setIsSyncing(false);

    if (res.ok && res.syncedAt && res.mergedState) {
      lastPushedAtRef.current = res.syncedAt;
      deletedIdsRef.current = [];
      setState(res.mergedState);
      if (showToastOnSuccess) {
        setSyncNotice({ type: 'success', text: res.message });
      }
    } else if (showToastOnSuccess) {
      setSyncNotice({
        type: 'error',
        text: res.message,
        goToSettings: res.missingProfileField,
      });
    }
  }, []);

  const handleCloudSync = useCallback(() => {
    void runCloudSync(true);
  }, [runCloudSync]);

  // 0. Live Block Admin Marks Entry Time-Window Config (fetch + real-time push + 30s refresh)
  useEffect(() => {
    if (!isOnline) return;
    let active = true;
    void fetchMarksWindowConfig().then((cfg) => {
      if (active) setMarksWindowConfig(cfg);
    });
    const unsubCfg = subscribeToMarksWindowRealtime((cfg) => {
      if (active) setMarksWindowConfig(cfg);
    });
    const cfgPoll = window.setInterval(() => {
      void fetchMarksWindowConfig().then((cfg) => {
        if (active) setMarksWindowConfig(cfg);
      });
    }, 30000);
    return () => {
      active = false;
      unsubCfg();
      window.clearInterval(cfgPoll);
    };
  }, [isOnline]);

  // 1. Live Supabase Realtime subscription + initial pull + 15s fallback sync for same school (valid 11-digit UDISE + Session)
  const activeUdise = (state.school.udiseCode ?? '').trim();
  const isValidUdise = /^\d{11}$/.test(activeUdise);
  const activeSession = (state.school.session ?? '').trim() || '2026-27';

  useEffect(() => {
    if (!state.school.setupCompleted || !isValidUdise || !isOnline) {
      setRealtimeConnected(false);
      return;
    }

    // Initial cloud pull when opening app or reconnecting online
    void fetchSchoolCloudRecord(activeUdise, activeSession).then((rec) => {
      if (rec) applyRemoteCloudRecord(rec);
    });

    // Live WebSocket subscription
    const unsubscribe = subscribeToSchoolRealtime(
      activeUdise,
      activeSession,
      applyRemoteCloudRecord,
      setRealtimeConnected
    );

    // Lightweight 15s fallback poll in case mobile carrier drops WebSocket
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine && !isSyncingRef.current) {
        void fetchSchoolCloudRecord(activeUdise, activeSession).then((rec) => {
          if (rec) applyRemoteCloudRecord(rec);
        });
      }
    }, 15000);

    return () => {
      unsubscribe();
      window.clearInterval(pollId);
      setRealtimeConnected(false);
    };
  }, [state.school.setupCompleted, activeUdise, isValidUdise, activeSession, isOnline, applyRemoteCloudRecord]);

  // 2. Automatic debounced background sync (1.5s after any edit) when Online, valid 11-digit UDISE, and at least 1 student exists
  useEffect(() => {
    if (
      !state.school.setupCompleted ||
      !isValidUdise ||
      !isOnline ||
      state.syncMeta.isSynced ||
      state.students.length === 0
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void runCloudSync(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, isValidUdise, isOnline, runCloudSync]);

  const handleOnboardingComplete = (profile: SchoolProfile, loadDemo: boolean) => {
    deletedIdsRef.current = [];
    lastPushedAtRef.current = null;
    const newUdise = (profile.udiseCode ?? '').trim();
    const newSession = (profile.session ?? '').trim() || '2026-27';

    if (loadDemo) {
      const demo = createSampleDemoData();
      setState({
        school: profile,
        settings: { ...DEFAULT_SETTINGS },
        students: demo.students,
        marks: demo.marks,
        syncMeta: { isSynced: false, lastSyncedAt: null },
      });
      setActiveTab('dashboard');
      return;
    }

    // When Online: ALWAYS start 100% BLANK and let live cloud fetch pull ONLY this school's real cloud record.
    // When Offline: restore this school's own isolated local vault (if any), never another school's data.
    const vault = !isOnline ? loadSchoolVault(newUdise, newSession) : null;
    if (isOnline && /^\d{11}$/.test(newUdise)) {
      clearSchoolVault(newUdise, newSession);
    }
    setState({
      school: profile,
      settings: vault?.settings ?? { ...DEFAULT_SETTINGS },
      students: vault?.students ?? [],
      marks: vault?.marks ?? {},
      syncMeta: vault?.syncMeta ?? { isSynced: true, lastSyncedAt: null },
    });
    setActiveTab('dashboard');
  };

  /** Saves current school safely into its own vault and opens fresh blank setup for another school */
  const handleSwitchSchool = () => {
    const curUdise = (state.school.udiseCode ?? '').trim();
    if (/^\d{11}$/.test(curUdise)) {
      saveSchoolVault(curUdise, state.school.session, {
        students: state.students,
        marks: state.marks,
        settings: state.settings,
        syncMeta: state.syncMeta,
      });
    }
    deletedIdsRef.current = [];
    lastPushedAtRef.current = null;
    setSyncNotice(null);
    setPortalMode('school');
    setState({
      school: {
        ...DEFAULT_SCHOOL,
        district: state.school.district || 'बेमेतरा',
        block: state.school.block || 'साजा',
        cluster: state.school.cluster || 'मोहतरा',
        schoolName: '',
        udiseCode: '',
        session: state.school.session || '2026-27',
        setupCompleted: false,
      },
      settings: { ...DEFAULT_SETTINGS },
      students: [],
      marks: {},
      syncMeta: { isSynced: true, lastSyncedAt: null },
    });
  };

  const handleAddStudent = (student: Student) => {
    setState((prev) => ({
      ...prev,
      students: [...prev.students, student],
      syncMeta: { ...prev.syncMeta, isSynced: false },
    }));
  };

  const handleUpdateStudent = (updated: Student) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === updated.id ? updated : s)),
      syncMeta: { ...prev.syncMeta, isSynced: false },
    }));
  };

  const handleDeleteStudent = (id: string) => {
    deletedIdsRef.current = [...deletedIdsRef.current, id];
    setState((prev) => {
      const nextMarks = { ...prev.marks };
      delete nextMarks[id];
      return {
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
        marks: nextMarks,
        syncMeta: { ...prev.syncMeta, isSynced: false },
      };
    });
  };

  const handleBulkAddStudents = (newStudents: Student[]) => {
    setState((prev) => ({
      ...prev,
      students: [...prev.students, ...newStudents],
      syncMeta: { ...prev.syncMeta, isSynced: false },
    }));
  };

  const handleUpdateMark = (
    studentId: string,
    examType: ExamType,
    subjectId: string,
    field: 'written' | 'project',
    value: number | null
  ) => {
    setState((prev) => {
      const entryStatus = evaluateExamEntryStatus(
        examType,
        marksWindowConfig,
        prev.settings.examLocks
      );
      if (!entryStatus.canEdit) {
        return prev;
      }

      const studentMarks = prev.marks[studentId] ?? {};
      const examMarks = studentMarks[examType] ?? {};
      const prevSub = examMarks[subjectId] ?? { written: null, project: null };

      return {
        ...prev,
        marks: {
          ...prev.marks,
          [studentId]: {
            ...studentMarks,
            [examType]: {
              ...examMarks,
              [subjectId]: {
                ...prevSub,
                [field]: value,
              },
            },
          },
        },
        syncMeta: { ...prev.syncMeta, isSynced: false },
      };
    });
  };

  const handleLockSchoolExam = (examType: ExamType) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        examLocks: {
          ...(prev.settings.examLocks ?? {}),
          [examType]: {
            locked: true,
            lockedAt: nowIso,
            lockedBy: 'school',
          },
        },
      },
      syncMeta: { ...prev.syncMeta, isSynced: false },
    }));
    setSyncNotice({
      type: 'success',
      text: 'अंक प्रविष्टि सफलतापूर्वक लॉक (Final Lock) कर दी गई है। डेटा क्लाउड पर स्वतः सिंक हो रहा है।',
    });
  };

  const handleUpdateSchool = (school: SchoolProfile) => {
    const prevUdise = (state.school.udiseCode ?? '').trim();
    const newUdise = (school.udiseCode ?? '').trim();
    const prevSession = (state.school.session ?? '').trim() || '2026-27';
    const newSession = (school.session ?? '').trim() || '2026-27';

    const switchingToDifferentSchool =
      /^\d{11}$/.test(prevUdise) && newUdise !== prevUdise;
    const switchingSession =
      /^\d{11}$/.test(prevUdise) && newSession !== prevSession;

    if (switchingToDifferentSchool || switchingSession) {
      // Save old school's dataset in its isolated vault before switching
      saveSchoolVault(prevUdise, prevSession, {
        students: state.students,
        marks: state.marks,
        settings: state.settings,
        syncMeta: state.syncMeta,
      });

      deletedIdsRef.current = [];
      lastPushedAtRef.current = null;

      // When Online: start 100% BLANK and pull ONLY the new school's cloud record.
      // When Offline: load target school's own local vault if present.
      const targetVault = !isOnline ? loadSchoolVault(newUdise, newSession) : null;
      if (isOnline && /^\d{11}$/.test(newUdise)) {
        clearSchoolVault(newUdise, newSession);
      }
      setState({
        school,
        settings: targetVault?.settings ?? { ...DEFAULT_SETTINGS },
        students: targetVault?.students ?? [],
        marks: targetVault?.marks ?? {},
        syncMeta: targetVault?.syncMeta ?? { isSynced: true, lastSyncedAt: null },
      });

      setSyncNotice({
        type: 'success',
        text: `नई शाला (${school.schoolName} • UDISE: ${newUdise || 'नया'} • सत्र ${newSession}) लोड की गई। पुरानी शाला का डेटा अलग सुरक्षित है।`,
      });
      return;
    }

    // Same school profile edit (e.g. fixing spelling or adding UDISE for the first time)
    setState((prev) => ({
      ...prev,
      school,
      syncMeta: { ...prev.syncMeta, isSynced: false },
    }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({
      ...prev,
      settings,
      syncMeta: { ...prev.syncMeta, isSynced: false },
    }));
  };

  const handleRestoreState = (restored: PersistedState) => {
    setState({
      ...restored,
      syncMeta: { ...restored.syncMeta, isSynced: false },
    });
  };

  const handleLoadDemoData = () => {
    const demo = createSampleDemoData();
    setState((prev) => {
      const existingIds = new Set(prev.students.map((s) => s.id));
      const added = demo.students.filter((s) => !existingIds.has(s.id));
      return {
        ...prev,
        students: [...prev.students, ...added],
        marks: { ...demo.marks, ...prev.marks },
        syncMeta: { ...prev.syncMeta, isSynced: false },
      };
    });
  };

  const handleResetAllData = () => {
    const u = (state.school.udiseCode ?? '').trim();
    if (/^\d{11}$/.test(u)) {
      clearSchoolVault(u, state.school.session);
    }
    setState((prev) => ({
      ...prev,
      students: [],
      marks: {},
      syncMeta: { isSynced: true, lastSyncedAt: null },
    }));
  };

  /* ================= PORTAL MODE 1: TWO-PART SPLIT GATEWAY (HOME) ================= */
  if (portalMode === 'home') {
    return (
      <>
        <PortalGateway
          school={state.school}
          studentCount={state.students.length}
          isOnline={isOnline}
          isStandalone={isStandalone}
          onEnterSchool={() => {
            setPortalMode('school');
            setActiveTab('dashboard');
          }}
          onSwitchNewSchool={handleSwitchSchool}
          onEnterAdmin={() => setPortalMode('admin')}
          onInstallApp={handleInstallApp}
        />
        {showInstallGuide && (
          <InstallGuideModal
            canDirectInstall={Boolean(installPrompt)}
            onDirectInstall={handleInstallApp}
            onClose={() => setShowInstallGuide(false)}
          />
        )}
      </>
    );
  }

  /* ================= PORTAL MODE 2: STANDALONE BLOCK ADMIN / CAC PORTAL ================= */
  if (portalMode === 'admin') {
    return (
      <div className="min-h-screen bg-[#F6F8FC] text-slate-900">
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white border border-teal-200 p-0.5 shrink-0">
                <BrandLogo className="w-full h-full" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="font-extrabold text-sm sm:text-base text-slate-900 truncate flex items-center gap-2">
                  <span>ब्लॉक एडमिन / संकुल (CAC) पोर्टल</span>
                  <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-extrabold">
                    अधिकारी लॉग-इन
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  विकासखंड साजा • जिला बेमेतरा
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-extrabold ${
                  isOnline
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                  }`}
                />
                {isOnline ? 'Online' : 'Offline'}
              </span>

              <button
                type="button"
                onClick={() => setPortalMode('home')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
              >
                <Home className="w-4 h-4" />
                <span>मुख्य पृष्ठ</span>
              </button>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto p-3.5 sm:p-6">
          <AdminDashboard />
        </main>
      </div>
    );
  }

  /* ================= PORTAL MODE 3: SCHOOL PORTAL (ONBOARDING OR DASHBOARD) ================= */
  if (!state.school.setupCompleted) {
    return (
      <OnboardingScreen
        initialSchool={state.school}
        onComplete={handleOnboardingComplete}
        onBackToGateway={() => setPortalMode('home')}
      />
    );
  }

  const hasPendingSync = !state.syncMeta.isSynced;

  return (
    <div className="min-h-screen flex bg-[#F6F8FC] text-slate-900 overflow-x-hidden">
      {/* Clean White Left Sidebar (Desktop) */}
      <aside className="no-print hidden lg:flex flex-col w-64 shrink-0 bg-white border-r border-slate-200/80 sticky top-0 h-screen">
        {/* Brand Logo */}
        <div className="h-18 px-5 flex items-center gap-3 border-b border-slate-100">
          <div className="w-11 h-11 rounded-xl bg-white border border-blue-100 shadow-xs flex items-center justify-center overflow-hidden shrink-0 p-0.5">
            <BrandLogo className="w-full h-full" />
          </div>
          <div className="leading-tight">
            <div className="font-extrabold text-slate-900 text-base tracking-tight">
              स्मार्ट पाठशाला
            </div>
            <div className="text-[11px] font-bold text-blue-700">
              परीक्षा परिणाम पोर्टल
            </div>
          </div>
        </div>

        {/* Navigation Links (Pure School Portal — Admin/CAC is cleanly separated at Home) */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {SCHOOL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-blue-600" />
                )}
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isActive ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 transition ${
                    isActive ? 'text-blue-600 opacity-100' : 'text-slate-300 opacity-60'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Bottom Last Synced & Cluster Info */}
        <div className="p-3.5 border-t border-slate-100 space-y-2">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
            <div className="font-bold text-slate-500">Last Synced:</div>
            <div className="font-mono font-bold text-slate-800 mt-0.5">
              {formatSyncTimestamp(state.syncMeta.lastSyncedAt)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100">
            <div className="text-[10px] font-bold text-blue-700">संकुल / विकासखंड</div>
            <div className="text-xs font-extrabold text-slate-800 truncate mt-0.5">
              {state.school.cluster} • {state.school.block}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSwitchSchool}
            className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-800 text-slate-700 border border-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            अन्य शाला खोलें (Switch School)
          </button>
          <button
            type="button"
            onClick={() => setPortalMode('home')}
            className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            मुख्य पृष्ठ (स्कूल / एडमिन)
          </button>
        </div>
      </aside>

      {/* Right Column: Clean White Topbar + Main Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean White Top Header (Hidden on Print) */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
          <div className="px-3 sm:px-5 py-2 sm:py-0 sm:min-h-[68px] flex flex-wrap items-center justify-between gap-2">
            {/* Left Mobile Brand + Online/Offline Status Dot */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden w-9 h-9 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center overflow-hidden shrink-0 p-0.5">
                <BrandLogo className="w-full h-full" />
              </div>

              {/* Online (Green Dot) / Offline (Red Dot) + Live Realtime Indicator */}
              <span
                title={
                  realtimeConnected
                    ? 'रियल-टाइम मल्टी-यूज़र सिंक सक्रिय — अन्य शिक्षकों के बदलाव स्वतः दिखेंगे'
                    : isOnline
                      ? 'इंटरनेट चालू है'
                      : 'ऑफलाइन मोड — डेटा डिवाइस में सुरक्षित है'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-extrabold shrink-0 ${
                  isOnline
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                  }`}
                />
                {isOnline ? (realtimeConnected ? 'Live Sync' : 'Online') : 'Offline'}
              </span>

              <div className="hidden xl:block min-w-0">
                <p className="text-xs font-bold text-slate-600 truncate">
                  Last Synced:{' '}
                  <span className="font-mono text-slate-900">
                    {formatSyncTimestamp(state.syncMeta.lastSyncedAt)}
                  </span>
                </p>
              </div>
            </div>

            {/* Right Cloud Sync CTA, Install Button & School Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Prominent Sync to Cloud Button with Pending Badge */}
              <button
                type="button"
                onClick={handleCloudSync}
                disabled={isSyncing}
                title={`Last Synced: ${formatSyncTimestamp(state.syncMeta.lastSyncedAt)}`}
                className={`relative min-h-[40px] px-3 sm:px-4 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60 ${
                  hasPendingSync
                    ? 'bg-sky-600 hover:bg-sky-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isSyncing ? (
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <CloudUpload className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {isSyncing ? 'सिंक हो रहा है...' : 'डेटा ऑनलाइन सिंक करें'}
                </span>
                <span className="sm:hidden">
                  {isSyncing ? 'सिंक...' : 'सिंक करें'}
                </span>
                {hasPendingSync && !isSyncing && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-amber-300 text-amber-950 text-[10px] font-extrabold leading-none">
                    Pending
                  </span>
                )}
              </button>

              {/* Install App CTA */}
              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1 shadow-xs transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">ऐप इंस्टॉल</span>
                </button>
              )}

              {/* School Profile Chip (Desktop) */}
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="hidden lg:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition cursor-pointer max-w-[220px]"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0">
                  <School className="w-4 h-4" />
                </div>
                <div className="text-left min-w-0 leading-tight">
                  <div className="text-xs font-extrabold text-slate-800 truncate">
                    {state.school.schoolName}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500">
                    सत्र {state.school.session}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Compact Mobile Last-Synced Strip */}
          <div className="xl:hidden px-3.5 py-1 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
            <span className="truncate font-semibold max-w-[55%]">
              {state.school.schoolName}
            </span>
            <span className="font-mono font-bold shrink-0">
              Last Synced: {formatSyncTimestamp(state.syncMeta.lastSyncedAt)}
            </span>
          </div>

          {/* Mobile Sticky Top Navigation Bar (Pure School Portal + Quick Home button) */}
          <nav className="lg:hidden border-t border-slate-200/80 bg-white px-2 py-1.5 overflow-x-auto">
            <div className="flex items-center gap-1 min-w-max">
              <button
                type="button"
                onClick={() => setPortalMode('home')}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 bg-[#0B1120] text-white shrink-0 cursor-pointer"
                title="मुख्य पृष्ठ (स्कूल / एडमिन चयन)"
              >
                <Home className="w-3.5 h-3.5" />
                <span>होम</span>
              </button>
              {SCHOOL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-500'
                      }`}
                    />
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-3.5 sm:p-6 pb-24 lg:pb-8 max-w-[1400px] w-full mx-auto print:p-0 print:max-w-none space-y-4">
          {/* Cloud Sync Feedback Banner */}
          {syncNotice && (
            <div
              className={`no-print p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-2 shadow-xs ${
                syncNotice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {syncNotice.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
                <span>{syncNotice.text}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {syncNotice.goToSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('settings');
                      setSyncNotice(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    सेटिंग्स खोलें
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSyncNotice(null)}
                  className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <Dashboard
              school={state.school}
              students={state.students}
              marks={state.marks}
              settings={state.settings}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'students' && (
            <StudentManager
              school={state.school}
              students={state.students}
              onAddStudent={handleAddStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onBulkAddStudents={handleBulkAddStudents}
            />
          )}

          {activeTab === 'marks' && (
            <MarksEntry
              school={state.school}
              students={state.students}
              marks={state.marks}
              settings={state.settings}
              marksWindowConfig={marksWindowConfig}
              onUpdateMark={handleUpdateMark}
              onLockExam={handleLockSchoolExam}
            />
          )}

          {activeTab === 'goshwara' && (
            <GoshwaraReport
              school={state.school}
              students={state.students}
              marks={state.marks}
              settings={state.settings}
            />
          )}

          {activeTab === 'reportCard' && (
            <ReportCardView
              school={state.school}
              students={state.students}
              marks={state.marks}
              settings={state.settings}
              onUpdateStudent={handleUpdateStudent}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsBackup
              school={state.school}
              settings={state.settings}
              students={state.students}
              marks={state.marks}
              syncMeta={state.syncMeta}
              onUpdateSchool={handleUpdateSchool}
              onSwitchSchool={handleSwitchSchool}
              onUpdateSettings={handleUpdateSettings}
              onRestoreState={handleRestoreState}
              onLoadDemoData={handleLoadDemoData}
              onResetAllData={handleResetAllData}
            />
          )}
        </main>
      </div>

      {/* PWA Install Guide Modal */}
      {showInstallGuide && (
        <InstallGuideModal
          canDirectInstall={Boolean(installPrompt)}
          onDirectInstall={handleInstallApp}
          onClose={() => setShowInstallGuide(false)}
        />
      )}
    </div>
  );
}
