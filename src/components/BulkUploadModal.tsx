import React, { useRef, useState } from 'react';
import { Student } from '../types';
import {
  downloadSampleStudentTemplate,
  ParsedImportRow,
  parseStudentImportFile,
} from '../utils/excel';
import { generateId } from '../utils/storage';
import {
  X,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
} from 'lucide-react';

interface BulkUploadModalProps {
  existingStudents: Student[];
  onImport: (newStudents: Student[]) => void;
  onClose: () => void;
}

export const BulkUploadModal: React.FC<BulkUploadModalProps> = ({
  existingStudents,
  onImport,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedImportRow[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError('');
    setIsLoading(true);
    setFileName(file.name);
    try {
      const parsed = await parseStudentImportFile(file, existingStudents);
      setRows(parsed);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'फ़ाइल पढ़ने में त्रुटि हुई।'
      );
      setRows(null);
    } finally {
      setIsLoading(false);
    }
  };

  const validRows = rows ? rows.filter((r) => r.isValid) : [];
  const invalidRows = rows ? rows.filter((r) => !r.isValid) : [];

  const handleConfirmImport = () => {
    if (validRows.length === 0) return;
    const now = new Date().toISOString();
    const newStudents: Student[] = validRows.map((r) => ({
      id: generateId(),
      name: r.name,
      fatherName: r.fatherName,
      motherName: r.motherName,
      dob: r.dob,
      gender: r.gender,
      classNum: r.classNum!,
      rollNo: r.rollNo,
      createdAt: now,
    }));
    onImport(newStudents);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-5xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-sky-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-6 h-6 text-amber-300" />
            <div>
              <h3 className="font-bold text-lg">विद्यार्थी बल्क अपलोड (Excel / CSV)</h3>
              <p className="text-xs text-indigo-200">
                अनिवार्य कॉलम: विद्यार्थी का नाम, पिता का नाम, जन्म तिथि (DD/MM/YYYY), कक्षा (1-8)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/15 transition cursor-pointer"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* Step 1 & 2 Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col justify-between gap-3">
              <div>
                <h4 className="font-bold text-amber-950 text-sm">
                  चरण 1: नमूना टेम्पलेट डाउनलोड करें
                </h4>
                <p className="text-xs text-amber-800 mt-1">
                  सही कॉलम शीर्षकों के साथ तैयार Excel फ़ाइल डाउनलोड करें और उसमें विद्यार्थियों का विवरण भरें।
                </p>
              </div>
              <button
                type="button"
                onClick={downloadSampleStudentTemplate}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                नमूना टेम्पलेट डाउनलोड करें (.xlsx)
              </button>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col justify-between gap-3">
              <div>
                <h4 className="font-bold text-indigo-950 text-sm">
                  चरण 2: Excel (.xlsx) या CSV फ़ाइल चुनें
                </h4>
                <p className="text-xs text-indigo-800 mt-1">
                  अपलोड करने से पहले सभी त्रुटियाँ, अमान्य दिनांक व डुप्लीकेट प्रविष्टियाँ प्रीव्यू में दिखाई देंगी।
                </p>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {fileName ? `चयनित: ${fileName}` : 'Excel / CSV फ़ाइल अपलोड करें'}
                </button>
              </div>
            </div>
          </div>

          {isLoading && (
            <div className="text-center py-8 text-indigo-700 font-semibold">
              फ़ाइल की जाँच की जा रही है...
            </div>
          )}

          {parseError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              {parseError}
            </div>
          )}

          {/* Preview Table */}
          {rows && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
                  कुल पंक्तियाँ: {rows.length}
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  मान्य (आयात हेतु तैयार): {validRows.length}
                </span>
                {invalidRows.length > 0 && (
                  <span className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-bold flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4" />
                    त्रुटि / डुप्लीकेट (छोड़े जाएंगे): {invalidRows.length}
                  </span>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-[42vh]">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2.5 font-bold border-b">पंक्ति</th>
                      <th className="px-3 py-2.5 font-bold border-b">स्थिति</th>
                      <th className="px-3 py-2.5 font-bold border-b">विद्यार्थी का नाम</th>
                      <th className="px-3 py-2.5 font-bold border-b">पिता का नाम</th>
                      <th className="px-3 py-2.5 font-bold border-b">माता का नाम</th>
                      <th className="px-3 py-2.5 font-bold border-b">जन्म तिथि</th>
                      <th className="px-3 py-2.5 font-bold border-b">कक्षा</th>
                      <th className="px-3 py-2.5 font-bold border-b">रोल नं.</th>
                      <th className="px-3 py-2.5 font-bold border-b">विवरण / त्रुटि</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {rows.map((row) => (
                      <tr
                        key={row.rowNumber}
                        className={
                          row.isValid ? 'bg-white hover:bg-emerald-50/40' : 'bg-rose-50/80'
                        }
                      >
                        <td className="px-3 py-2 font-mono text-xs text-slate-500">
                          #{row.rowNumber}
                        </td>
                        <td className="px-3 py-2">
                          {row.isValid ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3.5 h-3.5" /> मान्य
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {row.isDuplicate ? 'डुप्लीकेट' : 'त्रुटि'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-semibold text-slate-900">
                          {row.name || <span className="text-rose-500 italic">रिक्त</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-800">
                          {row.fatherName || <span className="text-rose-500 italic">रिक्त</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{row.motherName || '-'}</td>
                        <td className="px-3 py-2 font-mono text-xs">
                          {row.dob || <span className="text-rose-500 italic">रिक्त</span>}
                        </td>
                        <td className="px-3 py-2 font-semibold">
                          {row.classNum ? `कक्षा ${row.classNum}` : row.rawClass || '-'}
                        </td>
                        <td className="px-3 py-2">{row.rollNo || '-'}</td>
                        <td className="px-3 py-2 text-xs text-rose-700 font-medium">
                          {row.errors.length > 0 ? row.errors.join(' • ') : 'आयात हेतु सही'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-sm hover:bg-slate-100 transition cursor-pointer"
          >
            रद्द करें
          </button>
          <button
            type="button"
            disabled={validRows.length === 0}
            onClick={handleConfirmImport}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center gap-2 transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {validRows.length > 0
              ? `${validRows.length} मान्य विद्यार्थी आयात करें`
              : 'आयात करने हेतु मान्य डेटा चुनें'}
          </button>
        </div>
      </div>
    </div>
  );
};
