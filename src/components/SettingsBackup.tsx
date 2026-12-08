import React, { useRef, useState } from 'react';
import { AppSettings, MarksStore, SchoolProfile, Student } from '../types';
import {
  buildBackupSnapshot,
  parseBackupSnapshot,
  PersistedState,
} from '../utils/storage';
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
} from 'lucide-react';

interface SettingsBackupProps {
  school: SchoolProfile;
  settings: AppSettings;
  students: Student[];
  marks: MarksStore;
  onUpdateSchool: (school: SchoolProfile) => void;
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
  onUpdateSchool,
  onUpdateSettings,
  onRestoreState,
  onLoadDemoData,
  onResetAllData,
}) => {
  const [district, setDistrict] = useState(school.district);
  const [block, setBlock] = useState(school.block);
  const [cluster, setCluster] = useState(school.cluster);
  const [schoolName, setSchoolName] = useState(school.schoolName);
  const [session, setSession] = useState(school.session);
  const [udiseCode, setUdiseCode] = useState(school.udiseCode || '');

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    onUpdateSchool({
      district: district.trim(),
      block: block.trim(),
      cluster: cluster.trim(),
      schoolName: schoolName.trim(),
      session: session.trim() || '2025-26',
      udiseCode: udiseCode.trim(),
      setupCompleted: true,
    });
    showMessage('success', 'शाला का विवरण सफलतापूर्वक अपडेट कर दिया गया है।');
  };

  const handleDownloadBackup = () => {
    const snapshot = buildBackupSnapshot({ school, settings, students, marks });
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `pariksha_backup_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showMessage('success', 'JSON बैकअप फ़ाइल सफलतापूर्वक डाउनलोड हो गई।');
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
        <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
          <Building2 className="w-5 h-5 text-indigo-700" />
          <h3 className="font-extrabold text-slate-900 text-lg">शाला का विवरण संपादित करें</h3>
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

          <div className="max-w-xs">
            <label className="block text-xs font-bold text-slate-600 mb-1">
              यूडाइस कोड (UDISE Code - वैकल्पिक)
            </label>
            <input
              type="text"
              value={udiseCode}
              onChange={(e) => setUdiseCode(e.target.value)}
              placeholder="11 अंकों का UDISE कोड"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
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

      {/* 3. Offline Data Backup & Restore */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-slate-100">
          <Database className="w-5 h-5 text-indigo-700" />
          <h3 className="font-extrabold text-slate-900 text-lg">
            ऑफलाइन डेटा बैकअप एवं रिस्टोर (JSON)
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 mb-4">
          आपका संपूर्ण डेटा (शाला विवरण, 44 संकुल सूची, सभी विद्यार्थी, त्रैमासिक/अर्धवार्षिक/वार्षिक अंक एवं ग्रेड) <strong>IndexedDB</strong> में सुरक्षित है। अपने मोबाइल और स्कूल कंप्यूटर के बीच <strong>WhatsApp या USB</strong> के माध्यम से डेटा ट्रांसफर करने के लिए नीचे से बैकअप डाउनलोड या रीस्टोर करें:
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            डेटा बैकअप लें (Download Backup .JSON)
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
            बैकअप रीस्टोर करें (Restore Data)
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
