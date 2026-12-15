import React, { useMemo, useRef, useState } from 'react';
import { AppSettings, ClassNum, MarksStore, SchoolLevel, SchoolProfile, Student, SyncMeta } from '../types';
import {
  buildBackupSnapshot,
  mergeBackupStates,
  MergeConflictStrategy,
  parseBackupSnapshot,
  PersistedState,
} from '../utils/storage';
import {
  CLASS_LIST,
  getClassLabel,
  resolveSchoolLevel,
  SCHOOL_LEVEL_OPTIONS,
} from '../utils/academic';
import { ClusterSelect } from './ClusterSelect';
import {
  Save,
  Download,
  Upload,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Sliders,
  Database,
  GitMerge,
  X,
  ArrowLeftRight,
} from 'lucide-react';

interface SettingsBackupProps {
  school: SchoolProfile;
  settings: AppSettings;
  students: Student[];
  marks: MarksStore;
  syncMeta: SyncMeta;
  onUpdateSchool: (school: SchoolProfile) => void;
  onSwitchSchool: () => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onRestoreState: (state: PersistedState) => void;
  onLoadDemoData: () => void;
  onResetAllData: () => void;
}

export const SettingsBackup: React.FC<SettingsBackupProps> = ({
  school,
  settings,
  students,
  marks,
  syncMeta,
  onUpdateSchool,
  onSwitchSchool,
  onUpdateSettings,
  onRestoreState,
  onLoadDemoData,
  onResetAllData,
}) => {
  const [district, setDistrict] = useState(school.district);
  const [block, setBlock] = useState(school.block);
  const [cluster, setCluster] = useState(school.cluster);
  const [schoolName, setSchoolName] = useState(school.schoolName);
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>(() =>
    resolveSchoolLevel(school, students)
  );
  const [session, setSession] = useState(school.session);
  const [udiseCode, setUdiseCode] = useState(school.udiseCode || '');

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mergeInputRef = useRef<HTMLInputElement>(null);

  // Class-wise teacher export state
  const [exportClass, setExportClass] = useState<ClassNum>(1);

  // Multi-teacher merge preview state
  const [pendingMergeStates, setPendingMergeStates] = useState<PersistedState[] | null>(null);
  const [pendingMergeFileNames, setPendingMergeFileNames] = useState<string[]>([]);
  const [conflictStrategy, setConflictStrategy] = useState<MergeConflictStrategy>('incoming');

  const mergePreview = useMemo(() => {
    if (!pendingMergeStates || pendingMergeStates.length === 0) return null;
    return mergeBackupStates(
      { school, settings, students, marks, syncMeta },
      pendingMergeStates,
      conflictStrategy
    );
  }, [pendingMergeStates, school, settings, students, marks, syncMeta, conflictStrategy]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!district.trim() || !block.trim() || !cluster.trim() || !schoolName.trim()) {
      showMessage('error', 'कृपया जिला, विकासखंड, संकुल और स्कूल का नाम सभी भरें।');
      return;
    }
    const cleanUdise = udiseCode.replace(/\D/g, '').slice(0, 11);
    if (cleanUdise && cleanUdise.length !== 11) {
      showMessage('error', `यूडाइस कोड ठीक 11 अंकों का होना चाहिए (अभी ${cleanUdise.length} अंक हैं)।`);
      return;
    }
    onUpdateSchool({
      district: district.trim(),
      block: block.trim(),
      cluster: cluster.trim(),
      schoolName: schoolName.trim(),
      schoolLevel,
      session: session.trim() || '2026-27',
      udiseCode: cleanUdise,
      setupCompleted: true,
    });
    showMessage('success', 'शाला का विवरण सफलतापूर्वक अपडेट कर दिया गया है।');
  };

  const handleDownloadBackup = (onlyClass?: ClassNum) => {
    const snapshot = buildBackupSnapshot(
      { school, settings, students, marks, syncMeta },
      onlyClass
    );
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = onlyClass
      ? `pariksha_kaksha_${onlyClass}_${dateStr}.json`
      : `pariksha_backup_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showMessage(
      'success',
      onlyClass
        ? `${getClassLabel(onlyClass)} का बैकअप (.JSON) डाउनलोड हो गया। इसे WhatsApp से मुख्य कंप्यूटर पर भेजकर मर्ज करें।`
        : 'संपूर्ण शाला का JSON बैकअप सफलतापूर्वक डाउनलोड हो गया।'
    );
  };

  const handleSelectMergeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const parsedList: PersistedState[] = [];
      const names: string[] = [];
      for (const file of Array.from(files)) {
        const text = await file.text();
        parsedList.push(parseBackupSnapshot(text));
        names.push(file.name);
      }
      setPendingMergeStates(parsedList);
      setPendingMergeFileNames(names);
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'मर्ज फ़ाइल पढ़ने में त्रुटि हुई।'
      );
    } finally {
      if (mergeInputRef.current) mergeInputRef.current.value = '';
    }
  };

  const handleConfirmMerge = () => {
    if (!mergePreview) return;
    onRestoreState(mergePreview.mergedState);
    showMessage(
      'success',
      `डेटा सफलतापूर्वक मर्ज हो गया! (+${mergePreview.newStudentsCount} नए छात्र, +${mergePreview.newMarkCellsCount} नए अंक, ${mergePreview.updatedMarkCellsCount} अपडेट किए गए)`
    );
    setPendingMergeStates(null);
    setPendingMergeFileNames([]);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseBackupSnapshot(text);
      if (
        window.confirm(
          `इस बैकअप में ${restored.students.length} विद्यार्थी हैं (${restored.school.schoolName})। क्या आप वर्तमान डेटा को इस बैकअप से बदलना चाहते हैं?`
        )
      ) {
        onRestoreState(restored);
        setDistrict(restored.school.district);
        setBlock(restored.school.block);
        setCluster(restored.school.cluster);
        setSchoolName(restored.school.schoolName);
        setSession(restored.school.session);
        setUdiseCode(restored.school.udiseCode || '');
        showMessage('success', 'बैकअप डेटा सफलतापूर्वक रिस्टोर कर दिया गया!');
      }
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'बैकअप रिस्टोर करने में त्रुटि हुई।'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {message && (
        <div
          className={`p-3.5 rounded-xl border text-sm font-bold flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          {message.text}
        </div>
      )}

      {/* 1. School Profile Settings */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-sky-700" />
            <h3 className="font-extrabold text-slate-900 text-lg">शाला का विवरण संपादित करें</h3>
          </div>
          <button
            type="button"
            onClick={onSwitchSchool}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 text-amber-700" />
            नई / अन्य शाला की एंट्री करें (Blank)
          </button>
        </div>

        <form onSubmit={handleSaveSchool} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">जिला (District)</label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                विकासखंड (Block)
              </label>
              <input
                type="text"
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
          </div>

          <div>
            <ClusterSelect
              label="संकुल का नाम (Cluster — 44 संकुल साजा)"
              value={cluster}
              onChange={setCluster}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                स्कूल का नाम (School Name)
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                शैक्षणिक सत्र (Session)
              </label>
              <input
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              शाला स्तर (School Level — प्राथमिक / पूर्व माध्यमिक / एकीकृत मर्ज)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SCHOOL_LEVEL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSchoolLevel(opt.id)}
                  className={`min-h-[48px] px-3.5 py-2 rounded-xl border-2 text-left transition cursor-pointer ${
                    schoolLevel === opt.id
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.shortLabel}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{opt.classesLabel}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="max-w-xs">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-600">
                यूडाइस कोड (11 अंकों का UDISE Code)
              </label>
              <span
                className={`text-[11px] font-extrabold ${
                  udiseCode.length === 11
                    ? 'text-emerald-600'
                    : udiseCode.length > 0
                      ? 'text-rose-600'
                      : 'text-slate-400'
                }`}
              >
                {udiseCode.length}/11 अंक
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={11}
              value={udiseCode}
              onChange={(e) => setUdiseCode(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="11 अंकों का UDISE कोड"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <button
            type="submit"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            शाला विवरण सहेजें
          </button>
        </form>
      </div>

      {/* 2. Exam Max Marks Configuration (Class 3-5 Annual) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-slate-100">
          <Sliders className="w-5 h-5 text-indigo-700" />
          <h3 className="font-extrabold text-slate-900 text-lg">
            परीक्षा पूर्णांक सेटिंग्स (कक्षा 3 से 5 वार्षिक परीक्षा)
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 mb-4">
          कक्षा 3, 4 एवं 5 की <strong>वार्षिक परीक्षा</strong> के लिए प्रति विषय पूर्णांक चुनें (त्रैमासिक एवं अर्धवार्षिक हमेशा 50 अंक — 40 लिखित + 10 प्रायोजना रहेंगे):
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ ...settings, class3to5AnnualMax: 50 });
              showMessage('success', 'कक्षा 3-5 वार्षिक पूर्णांक 50 अंक (40 लिखित + 10 प्रायोजना) सेट किया गया।');
            }}
            className={`p-4 rounded-xl border-2 text-left transition cursor-pointer ${
              settings.class3to5AnnualMax === 50
                ? 'border-sky-600 bg-sky-50'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="font-extrabold text-slate-900 text-base">50 अंक (मानक)</div>
            <div className="text-xs text-slate-600 mt-1">
              लिखित: 40 अंक &nbsp;|&nbsp; प्रायोजना: 10 अंक
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ ...settings, class3to5AnnualMax: 100 });
              showMessage('success', 'कक्षा 3-5 वार्षिक पूर्णांक 100 अंक (80 लिखित + 20 प्रायोजना) सेट किया गया।');
            }}
            className={`p-4 rounded-xl border-2 text-left transition cursor-pointer ${
              settings.class3to5AnnualMax === 100
                ? 'border-sky-600 bg-sky-50'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="font-extrabold text-slate-900 text-base">100 अंक</div>
            <div className="text-xs text-slate-600 mt-1">
              लिखित: 80 अंक &nbsp;|&nbsp; प्रायोजना: 20 अंक
            </div>
          </button>
        </div>
      </div>

      {/* 3. Multi-Teacher Data Merge (NEW: Non-Destructive Class/Subject Merge) */}
      <div className="bg-white rounded-2xl border-2 border-sky-200 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-sky-100">
          <span className="w-9 h-9 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
            <GitMerge className="w-5 h-5" />
          </span>
          <div>
            <h3 className="font-extrabold text-slate-900 text-lg">
              बहु-शिक्षक डेटा मर्ज (Multi-Teacher Merge)
            </h3>
            <p className="text-xs text-slate-500">
              अलग-अलग मोबाइल से भरी गई कक्षाओं व विषयों के अंक बिना पुराने डेटा को मिटाए आपस में जोड़ें
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Class Teacher: Send only their class */}
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
            <div>
              <h4 className="font-extrabold text-amber-950 text-sm">
                1. कक्षा शिक्षक हेतु — अपनी कक्षा का डेटा भेजें
              </h4>
              <p className="text-xs text-amber-800 mt-0.5">
                अपनी कक्षा चुनकर छोटी `.JSON` फ़ाइल डाउनलोड करें और WhatsApp से प्रधान पाठक / कंप्यूटर पर भेजें:
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={exportClass}
                onChange={(e) => setExportClass(Number(e.target.value) as ClassNum)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm font-bold text-slate-900"
              >
                {CLASS_LIST.map((cls) => (
                  <option key={cls} value={cls}>
                    {getClassLabel(cls)} ({students.filter((s) => s.classNum === cls).length} छात्र)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleDownloadBackup(exportClass)}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                कक्षा बैकअप डाउनलोड
              </button>
            </div>
          </div>

          {/* Headmaster / Main PC: Merge multiple teacher backups */}
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 flex flex-col justify-between gap-3">
            <div>
              <h4 className="font-extrabold text-sky-950 text-sm">
                2. मुख्य लैपटॉप / मोबाइल पर — शिक्षकों का डेटा मर्ज करें
              </h4>
              <p className="text-xs text-sky-900 mt-0.5">
                एक या एक से अधिक शिक्षकों की `.JSON` फ़ाइलें एक साथ चुनें। पुराना डेटा सुरक्षित रहेगा और नए छात्र व अंक जुड़ जाएंगे:
              </p>
            </div>
            <div>
              <input
                ref={mergeInputRef}
                type="file"
                accept=".json"
                multiple
                onChange={handleSelectMergeFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => mergeInputRef.current?.click()}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <GitMerge className="w-4 h-4" />
                शिक्षक बैकअप मर्ज करें (1 या अधिक .JSON चुनें)
              </button>
            </div>
          </div>
        </div>

        {/* Live Merge Preview Panel */}
        {mergePreview && (
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 border-2 border-sky-300 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  मर्ज प्रीव्यू ({pendingMergeFileNames.length} फ़ाइलें चयनित)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  फ़ाइलें: {pendingMergeFileNames.join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingMergeStates(null);
                  setPendingMergeFileNames([]);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">नए विद्यार्थी</div>
                <div className="text-xl font-extrabold text-emerald-700">
                  +{mergePreview.newStudentsCount}
                </div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">मौजूदा छात्र (मिलान)</div>
                <div className="text-xl font-extrabold text-sky-700">
                  {mergePreview.matchedStudentsCount}
                </div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">नए अंक जुड़ेंगे</div>
                <div className="text-xl font-extrabold text-emerald-700">
                  +{mergePreview.newMarkCellsCount}
                </div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">टकराव (अलग अंक)</div>
                <div className="text-xl font-extrabold text-amber-600">
                  {mergePreview.conflictCellsCount}
                </div>
              </div>
            </div>

            {mergePreview.classesAffected.length > 0 && (
              <div className="text-xs font-bold text-slate-700">
                प्रभावित कक्षाएं:{' '}
                <span className="text-sky-700">
                  {mergePreview.classesAffected.map((c) => getClassLabel(c)).join(', ')}
                </span>
              </div>
            )}

            {/* Conflict resolution strategy */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">
                यदि किसी छात्र के एक ही विषय में पहले से अलग अंक मौजूद हों तो:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConflictStrategy('incoming')}
                  className={`p-3 rounded-xl border-2 text-left text-xs font-bold transition cursor-pointer ${
                    conflictStrategy === 'incoming'
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  नई फ़ाइल के अंक रखें (अनुशंसित)
                  <span className="block font-normal text-[11px] mt-0.5 opacity-80">
                    खाली अंक सुरक्षित रहेंगे, केवल बदले गए अंक अपडेट होंगे
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setConflictStrategy('existing')}
                  className={`p-3 rounded-xl border-2 text-left text-xs font-bold transition cursor-pointer ${
                    conflictStrategy === 'existing'
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  केवल खाली अंक भरें (पुराने अंक न बदलें)
                  <span className="block font-normal text-[11px] mt-0.5 opacity-80">
                    पहले से दर्ज कोई भी अंक ओवरराइट नहीं होगा
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setPendingMergeStates(null);
                  setPendingMergeFileNames([]);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-sm cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmMerge}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                मर्ज की पुष्टि करें (Merge Now)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Offline Full Data Backup & Replace Restore */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-slate-100">
          <Database className="w-5 h-5 text-sky-700" />
          <h3 className="font-extrabold text-slate-900 text-lg">
            संपूर्ण शाला बैकअप एवं पूर्ण रीस्टोर (JSON)
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 mb-4">
          आपका संपूर्ण डेटा <strong>IndexedDB</strong> में सुरक्षित है। पूर्ण बैकअप डाउनलोड करें या नया डिवाइस सेटअप करने के लिए पूर्ण रीस्टोर करें *(ध्यान दें: पूर्ण रीस्टोर पुराने डेटा को बदल देता है — अलग-अलग शिक्षकों का डेटा जोड़ने के लिए ऊपर दिए गए <strong>बहु-शिक्षक डेटा मर्ज</strong> का उपयोग करें)*:
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleDownloadBackup()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            संपूर्ण डेटा बैकअप लें (Download Backup .JSON)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            पूर्ण बैकअप रीस्टोर करें (Replace All)
          </button>

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'क्या आप परीक्षण के लिए नमूना विद्यार्थी एवं अंक डेटा जोड़ना चाहते हैं?'
                )
              ) {
                onLoadDemoData();
                showMessage('success', 'नमूना डेटा सफलतापूर्वक लोड किया गया!');
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            नमूना डेटा लोड करें
          </button>

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'चेतावनी: क्या आप सभी विद्यार्थियों और अंकों का डेटा स्थायी रूप से हटाना चाहते हैं? पहले बैकअप अवश्य लें।'
                )
              ) {
                onResetAllData();
                showMessage('success', 'सभी विद्यार्थी एवं अंक डेटा साफ़ कर दिया गया है।');
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            सभी विद्यार्थी व अंक रीसेट करें
          </button>
        </div>
      </div>
    </div>
  );
};
