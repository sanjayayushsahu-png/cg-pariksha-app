import React, { useMemo, useState } from 'react';
import { ClassNum, Gender, SchoolProfile, Student } from '../types';
import {
  getClassesForSchool,
  getClassLabel,
  isValidDOB,
  makeDuplicateKey,
  normalizeDOBInput,
  normalizePEN,
  sortStudents,
} from '../utils/academic';
import { generateId } from '../utils/storage';
import { exportAllStudentsToExcel } from '../utils/excel';
import { BulkUploadModal } from './BulkUploadModal';
import {
  UserPlus,
  Upload,
  Search,
  Edit3,
  Trash2,
  Download,
  ArrowUpDown,
  X,
  CheckCircle2,
  Users,
} from 'lucide-react';

interface StudentManagerProps {
  school: SchoolProfile;
  students: Student[];
  onAddStudent: (student: Student) => void;
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (id: string) => void;
  onBulkAddStudents: (newStudents: Student[]) => void;
}

export const StudentManager: React.FC<StudentManagerProps> = ({
  school,
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onBulkAddStudents,
}) => {
  const allowedClasses = useMemo(
    () => getClassesForSchool(school, students),
    [school, students]
  );

  const [filterClass, setFilterClass] = useState<ClassNum | 'all'>('all');
  const [sortBy, setSortBy] = useState<'roll' | 'name'>('roll');
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<Gender>('boy');
  const [pen, setPen] = useState('');
  const [classNum, setClassNum] = useState<ClassNum>(allowedClasses[0] ?? 1);
  const [rollNo, setRollNo] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const getNextAutoRollForClass = (cls: ClassNum): string => {
    let maxRoll = cls * 100;
    for (const s of students) {
      if (s.classNum === cls) {
        const n = parseInt(s.rollNo, 10);
        if (!Number.isNaN(n) && n > maxRoll) maxRoll = n;
      }
    }
    return String(maxRoll + 1);
  };

  const openAddForm = () => {
    const targetCls = filterClass === 'all' ? (allowedClasses[0] ?? 1) : filterClass;
    setEditingStudent(null);
    setName('');
    setFatherName('');
    setMotherName('');
    setDob('');
    setGender('boy');
    setPen('');
    setClassNum(targetCls);
    setRollNo(getNextAutoRollForClass(targetCls));
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (stu: Student) => {
    setEditingStudent(stu);
    setName(stu.name);
    setFatherName(stu.fatherName);
    setMotherName(stu.motherName);
    setDob(stu.dob);
    setGender(stu.gender ?? 'boy');
    setPen(stu.pen ?? '');
    setClassNum(stu.classNum);
    setRollNo(stu.rollNo);
    setFormError('');
    setShowForm(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = name.trim();
    const cleanFather = fatherName.trim();
    const cleanMother = motherName.trim();
    const cleanDob = normalizeDOBInput(dob);
    const cleanPen = normalizePEN(pen);
    const cleanRoll = rollNo.trim() || getNextAutoRollForClass(classNum);

    if (!cleanName) {
      setFormError('कृपया विद्यार्थी का नाम दर्ज करें।');
      return;
    }
    if (!cleanFather) {
      setFormError('कृपया पिता का नाम दर्ज करें।');
      return;
    }
    // DOB is optional; validate format only if entered
    if (cleanDob && !isValidDOB(cleanDob)) {
      setFormError('कृपया सही जन्म तिथि DD/MM/YYYY प्रारूप में दर्ज करें या खाली छोड़ दें।');
      return;
    }

    // Duplicate check: PEN first (guaranteed unique!), then Name + Father's Name + Class/DOB
    if (cleanPen) {
      const dupPen = students.find(
        (s) => s.id !== editingStudent?.id && normalizePEN(s.pen) === cleanPen
      );
      if (dupPen) {
        setFormError(
          `यह PEN नंबर (${cleanPen}) पहले से "${dupPen.name}" (${getClassLabel(dupPen.classNum)}) के लिए पंजीकृत है।`
        );
        return;
      }
    }

    const dupKey = makeDuplicateKey(cleanName, cleanFather, cleanDob, classNum);
    const nfcKey = makeDuplicateKey(cleanName, cleanFather, '', classNum);
    const duplicate = students.find(
      (s) =>
        s.id !== editingStudent?.id &&
        (makeDuplicateKey(s.name, s.fatherName, s.dob, s.classNum) === dupKey ||
          makeDuplicateKey(s.name, s.fatherName, '', s.classNum) === nfcKey)
    );
    if (duplicate) {
      setFormError(
        `यह विद्यार्थी (${duplicate.name}, पिता: ${duplicate.fatherName}, ${getClassLabel(duplicate.classNum)}) पहले से पंजीकृत है।`
      );
      return;
    }

    if (editingStudent) {
      onUpdateStudent({
        ...editingStudent,
        name: cleanName,
        fatherName: cleanFather,
        motherName: cleanMother,
        dob: cleanDob,
        gender,
        pen: cleanPen || undefined,
        classNum,
        rollNo: cleanRoll,
      });
      showToast('विद्यार्थी का विवरण सफलतापूर्वक अपडेट किया गया।');
    } else {
      onAddStudent({
        id: generateId(),
        name: cleanName,
        fatherName: cleanFather,
        motherName: cleanMother,
        dob: cleanDob,
        gender,
        pen: cleanPen || undefined,
        classNum,
        rollNo: cleanRoll,
        createdAt: new Date().toISOString(),
      });
      showToast('नया विद्यार्थी सफलतापूर्वक पंजीकृत किया गया।');
    }
    setShowForm(false);
  };

  const handleDelete = (stu: Student) => {
    if (
      window.confirm(
        `क्या आप वाकई "${stu.name}" (${getClassLabel(stu.classNum)}) और उनके सभी अंकों को हटाना चाहते हैं?`
      )
    ) {
      onDeleteStudent(stu.id);
      showToast('विद्यार्थी रिकॉर्ड हटा दिया गया।');
    }
  };

  const filteredStudents = useMemo(() => {
    let list = students;
    if (filterClass !== 'all') {
      list = list.filter((s) => s.classNum === filterClass);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.rollNo.toLowerCase().includes(q) ||
          (s.pen ?? '').toLowerCase().includes(q)
      );
    }
    return sortStudents(list, sortBy);
  }, [students, filterClass, searchQuery, sortBy]);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-sm font-bold flex items-center gap-2 shadow-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          {toast}
        </div>
      )}

      {/* Action Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              विद्यार्थी पंजीयन एवं सूची
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              कुल पंजीकृत: <span className="font-bold text-slate-800">{students.length}</span> •
              प्रदर्शित: <span className="font-bold text-indigo-700">{filteredStudents.length}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddForm}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              नया विद्यार्थी जोड़ें
            </button>
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Excel/CSV बल्क अपलोड
            </button>
            {students.length > 0 && (
              <button
                type="button"
                onClick={() => exportAllStudentsToExcel(school, students)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Excel डाउनलोड
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="नाम, पिता का नाम, रोल नंबर या PEN खोजें..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={filterClass}
            onChange={(e) =>
              setFilterClass(e.target.value === 'all' ? 'all' : (Number(e.target.value) as ClassNum))
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">
              सभी कक्षाएं ({getClassLabel(allowedClasses[0])} से {getClassLabel(allowedClasses[allowedClasses.length - 1])})
            </option>
            {allowedClasses.map((cls) => (
              <option key={cls} value={cls}>
                {getClassLabel(cls)} ({students.filter((s) => s.classNum === cls).length})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'roll' ? 'name' : 'roll'))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-700 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ArrowUpDown className="w-4 h-4 text-indigo-600" />
            क्रम: {sortBy === 'roll' ? 'रोल नंबर के अनुसार' : 'वर्णमाला (नाम) के अनुसार'}
          </button>
        </div>
      </div>

      {/* Students Table / Cards */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-700 text-base">कोई विद्यार्थी नहीं मिला</h3>
          <p className="text-sm text-slate-500 mt-1">
            नया विद्यार्थी जोड़ें या Excel/CSV फ़ाइल से एक साथ सभी छात्रों को अपलोड करें।
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card List (Zero horizontal overflow on smartphones) */}
          <div className="md:hidden space-y-3">
            {filteredStudents.map((stu, idx) => (
              <div
                key={stu.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs">
                        {getClassLabel(stu.classNum)}
                      </span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          stu.gender === 'girl'
                            ? 'bg-pink-100 text-pink-700'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {stu.gender === 'girl' ? 'बालिका' : 'बालक'}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-500">
                        रोल: {stu.rollNo || idx + 1}
                      </span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-base mt-1 leading-snug">
                      {stu.name}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(stu)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 transition cursor-pointer"
                      aria-label="संपादित करें"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(stu)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 transition cursor-pointer"
                      aria-label="हटाएं"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">पिता का नाम</span>
                    <span className="font-bold text-slate-800">{stu.fatherName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">जन्म तिथि</span>
                    <span className="font-mono font-bold text-slate-800">{stu.dob || '-'}</span>
                  </div>
                  {stu.pen && (
                    <div className="col-span-2">
                      <span className="text-slate-500">Student PEN: </span>
                      <span className="font-mono font-bold text-sky-700">{stu.pen}</span>
                    </div>
                  )}
                  {stu.motherName && (
                    <div className="col-span-2">
                      <span className="text-slate-500">माता का नाम: </span>
                      <span className="font-semibold text-slate-700">{stu.motherName}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet Multi-Column Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-bold">क्र.</th>
                    <th className="px-4 py-3 font-bold">कक्षा</th>
                    <th className="px-4 py-3 font-bold">रोल नं. / स.क्र.</th>
                    <th className="px-4 py-3 font-bold">विद्यार्थी का नाम</th>
                    <th className="px-4 py-3 font-bold">लिंग</th>
                    <th className="px-4 py-3 font-bold">पिता का नाम</th>
                    <th className="px-4 py-3 font-bold">माता का नाम</th>
                    <th className="px-4 py-3 font-bold">PEN नंबर</th>
                    <th className="px-4 py-3 font-bold">जन्म तिथि</th>
                    <th className="px-4 py-3 font-bold text-right">कार्य</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((stu, idx) => (
                    <tr key={stu.id} className="hover:bg-indigo-50/40 transition">
                      <td className="px-4 py-3 text-slate-500 font-mono text-xs">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs">
                          {getClassLabel(stu.classNum)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {stu.rollNo || '-'}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{stu.name}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                            stu.gender === 'girl'
                              ? 'bg-pink-100 text-pink-700'
                              : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {stu.gender === 'girl' ? 'बालिका' : 'बालक'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{stu.fatherName}</td>
                      <td className="px-4 py-3 text-slate-600">{stu.motherName || '-'}</td>
                      <td className="px-4 py-3 font-mono text-xs text-sky-700 font-semibold">
                        {stu.pen || '-'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {stu.dob || '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(stu)}
                            className="p-2 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 transition cursor-pointer"
                            title="संपादित करें"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(stu)}
                            className="p-2 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 transition cursor-pointer"
                            title="हटाएं"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Manual Add/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white w-full max-w-lg max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-sky-700 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-lg">
                {editingStudent ? 'विद्यार्थी विवरण संपादित करें' : 'नया विद्यार्थी पंजीयन'}
              </h3>
              <button
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  विद्यार्थी का नाम <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="जैसे: आर्यन साहू"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    पिता का नाम <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="जैसे: रमेश कुमार साहू"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    माता का नाम (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    placeholder="जैसे: सुनीता साहू"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    लिंग (बालक / बालिका) <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setGender('boy')}
                      className={`min-h-[44px] rounded-xl border-2 font-bold text-sm transition cursor-pointer ${
                        gender === 'boy'
                          ? 'border-sky-600 bg-sky-50 text-sky-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      बालक
                    </button>
                    <button
                      type="button"
                      onClick={() => setGender('girl')}
                      className={`min-h-[44px] rounded-xl border-2 font-bold text-sm transition cursor-pointer ${
                        gender === 'girl'
                          ? 'border-pink-600 bg-pink-50 text-pink-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      बालिका
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    जन्म तिथि (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    placeholder="DD/MM/YYYY (या खाली रखें)"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    कक्षा <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={classNum}
                    onChange={(e) => {
                      const nextCls = Number(e.target.value) as ClassNum;
                      setClassNum(nextCls);
                      if (!editingStudent) {
                        setRollNo(getNextAutoRollForClass(nextCls));
                      }
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {allowedClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {getClassLabel(cls)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    रोल नं. / स.क्र.
                  </label>
                  <input
                    type="text"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    placeholder="जैसे: 101"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    Student PEN (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={pen}
                    onChange={(e) => setPen(e.target.value.replace(/\s+/g, ''))}
                    placeholder="11 अंकों का PEN"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-50 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm cursor-pointer"
                >
                  {editingStudent ? 'परिवर्तन सहेजें' : 'विद्यार्थी सहेजें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Upload Modal */}
      {showBulkModal && (
        <BulkUploadModal
          existingStudents={students}
          currentSchoolUdise={school.udiseCode}
          onImport={(newList) => {
            onBulkAddStudents(newList);
            showToast(`${newList.length} विद्यार्थी सफलतापूर्वक आयात किए गए!`);
          }}
          onClose={() => setShowBulkModal(false)}
        />
      )}
    </div>
  );
};
