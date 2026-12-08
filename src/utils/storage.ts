import {
  AppDataSnapshot,
  AppSettings,
  MarksStore,
  SchoolProfile,
  Student,
} from '../types';
import { SAJA_CLUSTERS } from '../data/sajaClusters';

const LS_KEY = 'cg_pariksha_app_state_v1';
const IDB_NAME = 'CGParikshaDB';
const IDB_STORE = 'state';
const IDB_RECORD_KEY = 'main';

export const DEFAULT_SCHOOL: SchoolProfile = {
  district: 'बेमेतरा',
  block: 'साजा',
  cluster: 'मोहतरा',
  schoolName: '',
  session: '2025-26',
  udiseCode: '',
  setupCompleted: false,
};

export const DEFAULT_SETTINGS: AppSettings = {
  class3to5AnnualMax: 50,
};

export interface PersistedState {
  school: SchoolProfile;
  settings: AppSettings;
  students: Student[];
  marks: MarksStore;
}

export function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        school: { ...DEFAULT_SCHOOL, ...(parsed.school ?? {}) },
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        students: Array.isArray(parsed.students) ? parsed.students : [],
        marks: parsed.marks && typeof parsed.marks === 'object' ? parsed.marks : {},
      };
    }
  } catch {
    // Ignore corrupt localStorage and fall back to defaults
  }
  return {
    school: { ...DEFAULT_SCHOOL },
    settings: { ...DEFAULT_SETTINGS },
    students: [],
    marks: {},
  };
}

function openIDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveState(state: PersistedState): void {
  // Primary durable storage: IndexedDB (including 44 Saja clusters metadata)
  openIDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(state, IDB_RECORD_KEY);
      store.put(SAJA_CLUSTERS, 'saja_clusters_44');
    } catch {
      // Ignore IDB errors
    }
  });
  // Synchronous fast-boot & fallback mirror: LocalStorage
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // LocalStorage quota exceeded — IndexedDB holds full dataset
  }
}

export async function loadFromIDBIfEmpty(): Promise<PersistedState | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result as Partial<PersistedState> | undefined;
        if (val && val.school) {
          resolve({
            school: { ...DEFAULT_SCHOOL, ...val.school },
            settings: { ...DEFAULT_SETTINGS, ...(val.settings ?? {}) },
            students: Array.isArray(val.students) ? val.students : [],
            marks: val.marks && typeof val.marks === 'object' ? val.marks : {},
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function buildBackupSnapshot(state: PersistedState): AppDataSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    school: state.school,
    settings: state.settings,
    students: state.students,
    marks: state.marks,
  };
}

export function parseBackupSnapshot(jsonText: string): PersistedState {
  const data = JSON.parse(jsonText) as Partial<AppDataSnapshot>;
  if (!data || typeof data !== 'object' || !Array.isArray(data.students)) {
    throw new Error('अमान्य बैकअप फ़ाइल। कृपया सही JSON बैकअप फ़ाइल चुनें।');
  }
  return {
    school: { ...DEFAULT_SCHOOL, ...(data.school ?? {}), setupCompleted: true },
    settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
    students: data.students,
    marks: data.marks && typeof data.marks === 'object' ? data.marks : {},
  };
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `stu_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Realistic Chhattisgarh sample dataset for quick testing */
export function createSampleDemoData(): { students: Student[]; marks: MarksStore } {
  const now = new Date().toISOString();
  const students: Student[] = [
    {
      id: 'demo_1',
      name: 'आर्यन साहू',
      fatherName: 'रमेश कुमार साहू',
      motherName: 'सुनीता साहू',
      dob: '14/08/2018',
      gender: 'boy',
      classNum: 2,
      rollNo: '101',
      createdAt: now,
    },
    {
      id: 'demo_2',
      name: 'काव्या वर्मा',
      fatherName: 'दिनेश वर्मा',
      motherName: 'मीना वर्मा',
      dob: '22/03/2018',
      gender: 'girl',
      classNum: 2,
      rollNo: '102',
      createdAt: now,
    },
    {
      id: 'demo_3',
      name: 'देवांश निषाद',
      fatherName: 'सुरेश निषाद',
      motherName: 'लक्ष्मी निषाद',
      dob: '05/11/2015',
      gender: 'boy',
      classNum: 5,
      rollNo: '501',
      createdAt: now,
    },
    {
      id: 'demo_4',
      name: 'प्रियांशी चंद्राकर',
      fatherName: 'राजेंद्र चंद्राकर',
      motherName: 'रेखा चंद्राकर',
      dob: '19/07/2015',
      gender: 'girl',
      classNum: 5,
      rollNo: '502',
      createdAt: now,
    },
    {
      id: 'demo_5',
      name: 'हिमांशु पटेल',
      fatherName: 'मनोज पटेल',
      motherName: 'कविता पटेल',
      dob: '12/01/2013',
      gender: 'boy',
      classNum: 8,
      rollNo: '801',
      createdAt: now,
    },
    {
      id: 'demo_6',
      name: 'तनिष्का देवांगन',
      fatherName: 'अशोक देवांगन',
      motherName: 'पुष्पा देवांगन',
      dob: '28/09/2013',
      gender: 'girl',
      classNum: 8,
      rollNo: '802',
      createdAt: now,
    },
    {
      id: 'demo_7',
      name: 'रोहित यादव',
      fatherName: 'गजानंद यादव',
      motherName: 'सविता यादव',
      dob: '03/05/2013',
      gender: 'boy',
      classNum: 8,
      rollNo: '803',
      createdAt: now,
    },
  ];

  const marks: MarksStore = {
    demo_1: {
      quarterly: {
        hindi: { written: 27, project: 19 },
        english: { written: 24, project: 18 },
        maths: { written: 28, project: 20 },
      },
      halfYearly: {
        hindi: { written: 28, project: 19 },
        english: { written: 25, project: 19 },
        maths: { written: 29, project: 20 },
      },
      annual: {
        hindi: { written: 29, project: 20 },
        english: { written: 26, project: 19 },
        maths: { written: 30, project: 20 },
      },
    },
    demo_2: {
      quarterly: {
        hindi: { written: 22, project: 16 },
        english: { written: 20, project: 15 },
        maths: { written: 21, project: 17 },
      },
    },
    demo_3: {
      quarterly: {
        hindi: { written: 34, project: 9 },
        english: { written: 30, project: 8 },
        maths: { written: 36, project: 10 },
        evs: { written: 33, project: 9 },
      },
      halfYearly: {
        hindi: { written: 36, project: 9 },
        english: { written: 32, project: 9 },
        maths: { written: 38, project: 10 },
        evs: { written: 35, project: 9 },
      },
      annual: {
        hindi: { written: 37, project: 10 },
        english: { written: 34, project: 9 },
        maths: { written: 39, project: 10 },
        evs: { written: 36, project: 9 },
      },
    },
    demo_4: {
      quarterly: {
        hindi: { written: 38, project: 10 },
        english: { written: 37, project: 9 },
        maths: { written: 35, project: 9 },
        evs: { written: 39, project: 10 },
      },
    },
    demo_5: {
      quarterly: {
        hindi: { written: 72, project: 19 },
        english: { written: 68, project: 18 },
        sanskrit: { written: 74, project: 19 },
        maths: { written: 76, project: 20 },
        science: { written: 71, project: 19 },
        sst: { written: 70, project: 18 },
      },
      halfYearly: {
        hindi: { written: 74, project: 19 },
        english: { written: 70, project: 19 },
        sanskrit: { written: 75, project: 20 },
        maths: { written: 78, project: 20 },
        science: { written: 73, project: 19 },
        sst: { written: 72, project: 19 },
      },
      annual: {
        hindi: { written: 76, project: 20 },
        english: { written: 72, project: 19 },
        sanskrit: { written: 77, project: 20 },
        maths: { written: 79, project: 20 },
        science: { written: 75, project: 19 },
        sst: { written: 74, project: 19 },
      },
    },
    demo_6: {
      quarterly: {
        hindi: { written: 64, project: 17 },
        english: { written: 60, project: 16 },
        sanskrit: { written: 66, project: 18 },
        maths: { written: 58, project: 17 },
        science: { written: 62, project: 18 },
        sst: { written: 65, project: 17 },
      },
      halfYearly: {
        hindi: { written: 67, project: 18 },
        english: { written: 62, project: 17 },
        sanskrit: { written: 68, project: 18 },
        maths: { written: 61, project: 18 },
        science: { written: 65, project: 18 },
        sst: { written: 67, project: 18 },
      },
      annual: {
        hindi: { written: 70, project: 19 },
        english: { written: 65, project: 18 },
        sanskrit: { written: 71, project: 19 },
        maths: { written: 64, project: 18 },
        science: { written: 68, project: 19 },
        sst: { written: 70, project: 18 },
      },
    },
    demo_7: {
      quarterly: {
        hindi: { written: 38, project: 12 },
        english: { written: 30, project: 10 },
        sanskrit: { written: 42, project: 13 },
        maths: { written: 26, project: 11 },
        science: { written: 34, project: 12 },
        sst: { written: 40, project: 13 },
      },
    },
  };

  return { students, marks };
}
