import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AdminRole,
  AdminUser,
  AppSettings,
  CloudSchoolRecord,
  ExamLockInfo,
  ExamType,
  ExamWindowRule,
  MarksEntryWindowConfig,
} from '../types';
import {
  DEFAULT_SETTINGS,
  mergeBackupStates,
  PersistedState,
} from './storage';

export const PORTAL_CONFIG_UDISE = '__PORTAL_CONFIG__';
export const PORTAL_CONFIG_SESSION = 'GLOBAL';
const MARKS_WINDOW_CACHE_KEY = 'cg_pariksha_marks_window_config_v1';

export const DEFAULT_MARKS_WINDOW_CONFIG: MarksEntryWindowConfig = {
  exams: {
    quarterly: { isOpen: true, startAt: '', endAt: '', notice: '' },
    halfYearly: { isOpen: true, startAt: '', endAt: '', notice: '' },
    annual: { isOpen: true, startAt: '', endAt: '', notice: '' },
  },
};

/**
 * Formats an ISO timestamp as DD/MM/YYYY HH:MM in local time
 */
export function formatSyncTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'अभी तक सिंक नहीं';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'अभी तक सिंक नहीं';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function cloudRecordToPersistedState(
  record: CloudSchoolRecord,
  fallbackCurrent: PersistedState
): PersistedState {
  return {
    school: {
      ...fallbackCurrent.school,
      udiseCode: record.udise_code || fallbackCurrent.school.udiseCode,
      session: record.academic_session || fallbackCurrent.school.session,
      district: record.district || fallbackCurrent.school.district,
      block: record.block || fallbackCurrent.school.block,
      cluster: record.cluster || fallbackCurrent.school.cluster,
      schoolName: record.school_name || fallbackCurrent.school.schoolName,
      setupCompleted: true,
    },
    settings: {
      ...DEFAULT_SETTINGS,
      ...fallbackCurrent.settings,
      ...(record.settings_data ?? {}),
    },
    students: Array.isArray(record.students_data) ? record.students_data : [],
    marks: record.marks_data && typeof record.marks_data === 'object' ? record.marks_data : {},
    syncMeta: {
      isSynced: true,
      lastSyncedAt: record.updated_at || new Date().toISOString(),
    },
  };
}

/**
 * Fetches a single school's latest cloud row for (udise_code, academic_session)
 */
export async function fetchSchoolCloudRecord(
  udiseCode: string,
  session: string
): Promise<CloudSchoolRecord | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const udise = udiseCode.trim();
  const sess = session.trim() || '2026-27';
  if (!udise) return null;

  try {
    const { data, error } = await supabase
      .from('school_exam_sync')
      .select('*')
      .eq('udise_code', udise)
      .eq('academic_session', sess)
      .maybeSingle();

    if (error || !data) return null;
    return data as CloudSchoolRecord;
  } catch {
    return null;
  }
}

export interface SyncResult {
  ok: boolean;
  message: string;
  syncedAt?: string;
  mergedState?: PersistedState;
  missingProfileField?: boolean;
}

/**
 * TWO-WAY NON-DESTRUCTIVE SMART SYNC:
 * 1. Fetches the latest cloud row for (udise_code, academic_session).
 * 2. Smart-merges cloud data + local changes so 4+ teachers working simultaneously
 *    on the same school NEVER overwrite each other's classes or subjects.
 * 3. Upserts the merged dataset back to Supabase `school_exam_sync`.
 * 4. Returns the mergedState so this device immediately reflects everyone's updates.
 */
export async function syncSchoolDataToCloud(
  state: PersistedState,
  deletedStudentIds: string[] = []
): Promise<SyncResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      message:
        'इंटरनेट कनेक्शन बंद है (Offline)। आपका डेटा डिवाइस में सुरक्षित है — इंटरनेट आने पर स्वतः सिंक हो जाएगा।',
    };
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      message: 'Supabase कनेक्शन उपलब्ध नहीं है।',
    };
  }

  const { school } = state;
  const udise = (school.udiseCode ?? '').trim();
  const block = (school.block ?? '').trim();
  const cluster = (school.cluster ?? '').trim();
  const schoolName = (school.schoolName ?? '').trim();
  const district = (school.district ?? '').trim();
  const session = (school.session ?? '').trim() || '2026-27';

  const missing: string[] = [];
  if (!udise) missing.push('यूडाइस कोड (UDISE Code)');
  if (!block) missing.push('विकासखंड (Block)');
  if (!cluster) missing.push('संकुल (Cluster)');
  if (!schoolName) missing.push('स्कूल का नाम (School Name)');

  if (missing.length > 0) {
    return {
      ok: false,
      missingProfileField: true,
      message: `ऑनलाइन सिंक के लिए कृपया पहले सेटिंग्स में ये विवरण भरें: ${missing.join(', ')}।`,
    };
  }

  if (!/^\d{11}$/.test(udise)) {
    return {
      ok: false,
      missingProfileField: true,
      message: `अमान्य UDISE कोड (${udise.length} अंक)! कृपया सेटिंग्स में सही 11 अंकों का UDISE कोड दर्ज करें।`,
    };
  }

  const nowIso = new Date().toISOString();

  try {
    // Step 1: Pull latest cloud record first to prevent overwriting other teachers' work
    const remoteRecord = await fetchSchoolCloudRecord(udise, session);
    let finalState: PersistedState = state;

    if (remoteRecord) {
      const deletedSet = new Set(deletedStudentIds);
      const cloudBase = cloudRecordToPersistedState(remoteRecord, state);

      // Remove any students explicitly deleted on this device
      if (deletedSet.size > 0) {
        cloudBase.students = cloudBase.students.filter((s) => !deletedSet.has(s.id));
        for (const delId of deletedSet) {
          delete cloudBase.marks[delId];
        }
      }

      // Merge: keep all cloud students/marks from other teachers, layer local edits on top
      const merged = mergeBackupStates(cloudBase, [state], 'incoming').mergedState;
      finalState = {
        ...merged,
        school: state.school,
        settings: state.settings,
      };
    }

    // Step 2: Upsert merged state to Supabase
    const { error } = await supabase.from('school_exam_sync').upsert(
      {
        udise_code: udise,
        academic_session: session,
        district,
        block,
        cluster,
        school_name: schoolName,
        total_students: finalState.students.length,
        students_data: finalState.students,
        marks_data: finalState.marks,
        settings_data: finalState.settings,
        updated_at: nowIso,
      },
      { onConflict: 'udise_code,academic_session' }
    );

    if (error) {
      return {
        ok: false,
        message: `क्लाउड सिंक विफल रहा: ${error.message} (आपका लोकल डेटा पूरी तरह सुरक्षित है।)`,
      };
    }

    const syncedMergedState: PersistedState = {
      ...finalState,
      syncMeta: {
        isSynced: true,
        lastSyncedAt: nowIso,
      },
    };

    return {
      ok: true,
      syncedAt: nowIso,
      mergedState: syncedMergedState,
      message: `सफलतापूर्वक लाइव सिंक हो गया! (${finalState.students.length} विद्यार्थी • UDISE: ${udise})`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'नेटवर्क त्रुटि';
    return {
      ok: false,
      message: `सिंक करने में त्रुटि हुई: ${errMsg} (आपका लोकल डेटा सुरक्षित है।)`,
    };
  }
}

/**
 * Subscribes to live Supabase Realtime updates for a school (udise_code + academic_session).
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToSchoolRealtime(
  udiseCode: string,
  session: string,
  onRemoteUpdate: (record: CloudSchoolRecord) => void,
  onStatusChange?: (connected: boolean) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const udise = udiseCode.trim();
  const sess = session.trim() || '2026-27';
  if (!udise) return () => {};

  const channelName = `school-live-${udise}-${sess}-${Math.random().toString(36).slice(2, 7)}`;

  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'school_exam_sync',
        filter: `udise_code=eq.${udise}`,
      },
      (payload) => {
        const rec = payload.new as CloudSchoolRecord | undefined;
        if (rec && rec.academic_session === sess) {
          onRemoteUpdate(rec);
        }
      }
    )
    .subscribe((status) => {
      onStatusChange?.(status === 'SUBSCRIBED');
    });

  return () => {
    supabase?.removeChannel(channel);
  };
}

export interface FetchSchoolsResult {
  ok: boolean;
  records: CloudSchoolRecord[];
  message?: string;
}

/**
 * Fetches all synced school rows from Supabase `school_exam_sync` for Block/Cluster Admin view.
 */
export async function fetchAllSyncedSchools(): Promise<FetchSchoolsResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      records: [],
      message: 'इंटरनेट उपलब्ध नहीं है। क्लाउड से रिपोर्ट लाने के लिए कृपया ऑनलाइन कनेक्ट करें।',
    };
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      records: [],
      message: 'Supabase कनेक्शन उपलब्ध नहीं है।',
    };
  }

  try {
    const { data, error } = await supabase
      .from('school_exam_sync')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      return {
        ok: false,
        records: [],
        message: `डेटा फेच करने में त्रुटि: ${error.message}`,
      };
    }

    const rows = ((data ?? []) as CloudSchoolRecord[]).filter(
      (r) =>
        r.udise_code !== PORTAL_CONFIG_UDISE &&
        !String(r.udise_code || '').startsWith('__')
    );
    return {
      ok: true,
      records: rows,
    };
  } catch (err) {
    return {
      ok: false,
      records: [],
      message: `नेटवर्क त्रुटि: ${err instanceof Error ? err.message : 'कनेक्शन विफल'}`,
    };
  }
}

/**
 * Deletes a synced school record by ID (used by Block/Cluster Admin to remove test/duplicate session rows).
 */
export async function deleteSyncedSchoolRecord(
  id: string
): Promise<{ ok: boolean; message?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कॉन्फ़िगर नहीं है।' };
  }
  try {
    const { error } = await supabase
      .from('school_exam_sync')
      .delete()
      .eq('id', id);
    if (error) {
      return { ok: false, message: `रिकॉर्ड हटाने में त्रुटि: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'रिकॉर्ड हटाने में त्रुटि हुई।',
    };
  }
}

/* ================= BLOCK ADMIN & CAC SUB-ADMIN MANAGEMENT ================= */

const FALLBACK_ADMIN_PIN =
  (import.meta.env.VITE_ADMIN_PIN as string | undefined)?.trim() || '2611';

const PDF_SPELLING_TO_USERNAME: Record<string, string> = {
  mohatara: 'mohtara',
  belatara: 'beltara',
  boysthankha: 'boysthankhamaria',
  chechainmeta: 'chechanmeta',
  chilfee: 'chilfi',
  'chilfee(saja)': 'chilfi',
  chilfeesaja: 'chilfi',
  girlsthankha: 'girlsthankhmaria',
  harduwa: 'hardua',
  khanhera: 'kanhera',
  nawagaonkal: 'nawgaonkala',
  nawagaonkala: 'nawgaonkala',
  padumsra: 'padumsara',
  pathrikala: 'pathrrikala',
};

const ALT_PIN_BY_USERNAME: Record<string, string[]> = {
  mohtara: ['moha1234'],
  beltara: ['bela1234'],
  kanhera: ['khan1234'],
  nawgaonkala: ['nawa1234'],
};

export async function authenticateAdminUser(
  usernameOrCluster: string,
  pin: string
): Promise<{ ok: boolean; user?: AdminUser; message?: string }> {
  const rawInput = usernameOrCluster.trim();
  const compactLower = rawInput.toLowerCase().replace(/\s+/g, '');
  const mappedUsername = PDF_SPELLING_TO_USERNAME[compactLower] ?? compactLower;
  const cleanPin = pin.trim().toLowerCase();

  if (!rawInput || !cleanPin) {
    return { ok: false, message: 'कृपया संकुल / यूज़रनेम और पासवर्ड दोनों दर्ज करें।' };
  }

  if (isSupabaseConfigured && supabase && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      // Match by username (or PDF spelling alias), Hindi cluster name, or mobile number
      const { data, error } = await supabase
        .from('admin_users')
        .select('*')
        .or(
          `username.ilike.${mappedUsername},cluster.eq.${rawInput},mobile.eq.${compactLower}`
        )
        .limit(5);

      if (!error && Array.isArray(data) && data.length > 0) {
        const users = data as AdminUser[];
        const matched = users.find((u) => {
          const storedPin = (u.pin || '').trim().toLowerCase();
          const altPins = ALT_PIN_BY_USERNAME[u.username.toLowerCase()] ?? [];
          return storedPin === cleanPin || altPins.includes(cleanPin);
        });

        if (matched) {
          if (!matched.is_active) {
            return {
              ok: false,
              message:
                'यह खाता निष्क्रिय (Inactive) किया गया है। कृपया ब्लॉक एडमिन से संपर्क करें।',
            };
          }
          return { ok: true, user: matched };
        }

        return {
          ok: false,
          message: 'पासवर्ड गलत है! कृपया सही पासवर्ड दर्ज करें (जैसे: संकुल के शुरू के 4 अक्षर + 1234)।',
        };
      }

      if (!error) {
        return {
          ok: false,
          message: 'यह संकुल / यूज़रनेम नहीं मिला। कृपया सूची से सही संकुल चुनें।',
        };
      }
    } catch {
      // Fall through to offline fallback check
    }
  }

  // Offline / fallback check for Block Admin
  if (mappedUsername === 'admin' && cleanPin === FALLBACK_ADMIN_PIN.toLowerCase()) {
    return {
      ok: true,
      user: {
        id: 'default-block-admin',
        role: 'block_admin',
        name: 'विकासखंड एडमिन (साजा)',
        mobile: '',
        block: 'साजा',
        cluster: '',
        username: 'admin',
        pin: FALLBACK_ADMIN_PIN,
        is_active: true,
        created_at: new Date().toISOString(),
      },
    };
  }

  return {
    ok: false,
    message: 'लॉग-इन विफल! कृपया इंटरनेट कनेक्शन और अपना यूज़रनेम/पासवर्ड जाँचें।',
  };
}

export async function updateAdminUserPin(
  id: string,
  newPin: string
): Promise<{ ok: boolean; message?: string }> {
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4) {
    return { ok: false, message: 'नया पासवर्ड कम से कम 4 अक्षर/अंक का होना चाहिए।' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }
  try {
    const { error } = await supabase
      .from('admin_users')
      .update({ pin: cleanPin })
      .eq('id', id);
    if (error) return { ok: false, message: `पासवर्ड बदलने में त्रुटि: ${error.message}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'त्रुटि हुई' };
  }
}

export async function fetchAdminUsers(): Promise<{
  ok: boolean;
  users: AdminUser[];
  message?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, users: [], message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }
  try {
    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .order('role', { ascending: true })
      .order('cluster', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return { ok: false, users: [], message: `सूची लाने में त्रुटि: ${error.message}` };
    }
    return { ok: true, users: (data ?? []) as AdminUser[] };
  } catch (err) {
    return {
      ok: false,
      users: [],
      message: err instanceof Error ? err.message : 'नेटवर्क त्रुटि',
    };
  }
}

export async function createAdminUser(payload: {
  role: AdminRole;
  name: string;
  mobile: string;
  block: string;
  cluster: string;
  username: string;
  pin: string;
}): Promise<{ ok: boolean; user?: AdminUser; message?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }
  try {
    const { data, error } = await supabase
      .from('admin_users')
      .insert({
        role: payload.role,
        name: payload.name.trim(),
        mobile: payload.mobile.trim(),
        block: payload.block.trim() || 'साजा',
        cluster: payload.role === 'cac' ? payload.cluster.trim() : '',
        username: payload.username.trim().toLowerCase(),
        pin: payload.pin.trim(),
        is_active: true,
      })
      .select('*')
      .single();

    if (error) {
      if (error.message.toLowerCase().includes('duplicate') || error.code === '23505') {
        return {
          ok: false,
          message: 'यह यूज़रनेम पहले से उपयोग में है। कृपया कोई अन्य यूज़रनेम चुनें।',
        };
      }
      return { ok: false, message: `खाता जोड़ने में त्रुटि: ${error.message}` };
    }
    return { ok: true, user: data as AdminUser };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'नेटवर्क त्रुटि',
    };
  }
}

export async function toggleAdminUserActive(
  id: string,
  isActive: boolean
): Promise<{ ok: boolean; message?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }
  try {
    const { error } = await supabase
      .from('admin_users')
      .update({ is_active: isActive })
      .eq('id', id);
    if (error) return { ok: false, message: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'त्रुटि हुई' };
  }
}

export async function deleteAdminUser(
  id: string
): Promise<{ ok: boolean; message?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }
  try {
    const { error } = await supabase.from('admin_users').delete().eq('id', id);
    if (error) return { ok: false, message: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'त्रुटि हुई' };
  }
}

/* ================= CAC & BLOCK ADMIN SCHOOL REGISTRATION ================= */

export interface ClusterSchoolOption {
  udise_code: string;
  school_name: string;
  cluster: string;
  block: string;
  district: string;
}

/**
 * Fetches unique registered schools for a given cluster so teachers on OnboardingScreen
 * can pick their school directly without typing/mistyping the 11-digit UDISE code.
 */
export async function fetchSchoolsByCluster(
  cluster: string
): Promise<ClusterSchoolOption[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  if (typeof navigator !== 'undefined' && !navigator.onLine) return [];
  const cleanCluster = cluster.trim();
  if (!cleanCluster) return [];

  try {
    const { data, error } = await supabase
      .from('school_exam_sync')
      .select('udise_code, school_name, cluster, block, district, updated_at')
      .eq('cluster', cleanCluster)
      .order('updated_at', { ascending: false });

    if (error || !Array.isArray(data)) return [];

    // Deduplicate by 11-digit UDISE keeping the latest school_name
    const seen = new Map<string, ClusterSchoolOption>();
    for (const row of data) {
      const u = String(row.udise_code ?? '').trim();
      if (!/^\d{11}$/.test(u) || seen.has(u)) continue;
      seen.set(u, {
        udise_code: u,
        school_name: String(row.school_name ?? '').trim(),
        cluster: String(row.cluster ?? '').trim(),
        block: String(row.block ?? '').trim(),
        district: String(row.district ?? '').trim(),
      });
    }
    return Array.from(seen.values()).sort((a, b) =>
      a.school_name.localeCompare(b.school_name, 'hi')
    );
  } catch {
    return [];
  }
}

/**
 * Safely registers a new school under a Cluster (used by CAC for their own cluster, or Block Admin).
 * Strictly INSERT-only: if (udise_code, academic_session) already exists, it NEVER overwrites existing students/marks!
 */
export async function registerClusterSchool(payload: {
  udiseCode: string;
  schoolName: string;
  cluster: string;
  block: string;
  district: string;
  session: string;
}): Promise<{ ok: boolean; record?: CloudSchoolRecord; message?: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      message: 'इंटरनेट बंद है। नया स्कूल जोड़ने के लिए कृपया ऑनलाइन कनेक्ट करें।',
    };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }

  const udise = payload.udiseCode.replace(/\D/g, '').trim();
  const schoolName = payload.schoolName.trim();
  const cluster = payload.cluster.trim();
  const block = payload.block.trim() || 'साजा';
  const district = payload.district.trim() || 'बेमेतरा';
  const session = payload.session.trim() || '2026-27';

  if (!/^\d{11}$/.test(udise)) {
    return {
      ok: false,
      message: `यूडाइस कोड ठीक 11 अंकों का होना चाहिए (अभी ${udise.length} अंक हैं)।`,
    };
  }
  if (!schoolName) {
    return { ok: false, message: 'कृपया स्कूल का नाम दर्ज करें।' };
  }
  if (!cluster) {
    return { ok: false, message: 'कृपया संकुल चुनें।' };
  }

  try {
    // Check if already registered for this session so existing data is NEVER overwritten
    const { data: existing } = await supabase
      .from('school_exam_sync')
      .select('id, school_name, cluster')
      .eq('udise_code', udise)
      .eq('academic_session', session)
      .maybeSingle();

    if (existing) {
      return {
        ok: false,
        message: `यह UDISE कोड (${udise}) सत्र ${session} में पहले से "${existing.school_name}" (संकुल: ${existing.cluster}) के नाम से पंजीकृत है!`,
      };
    }

    const { data, error } = await supabase
      .from('school_exam_sync')
      .insert({
        udise_code: udise,
        academic_session: session,
        district,
        block,
        cluster,
        school_name: schoolName,
        total_students: 0,
        students_data: [],
        marks_data: {},
        settings_data: {},
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error) {
      return { ok: false, message: `स्कूल जोड़ने में त्रुटि: ${error.message}` };
    }

    return {
      ok: true,
      record: data as CloudSchoolRecord,
      message: `"${schoolName}" (UDISE: ${udise}) सफलतापूर्वक संकुल "${cluster}" में जुड़ गया!`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'नेटवर्क त्रुटि',
    };
  }
}

/* ================= MARKS ENTRY TIME-WINDOW & LOCK CONTROL ================= */

function normalizeMarksWindowConfig(raw: unknown): MarksEntryWindowConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<MarksEntryWindowConfig>;
  const examsRaw = (obj.exams && typeof obj.exams === 'object'
    ? obj.exams
    : {}) as Partial<Record<ExamType, Partial<ExamWindowRule>>>;

  const normalizeRule = (r?: Partial<ExamWindowRule>): ExamWindowRule => ({
    isOpen: r?.isOpen !== undefined ? Boolean(r.isOpen) : true,
    startAt: typeof r?.startAt === 'string' ? r.startAt : '',
    endAt: typeof r?.endAt === 'string' ? r.endAt : '',
    notice: typeof r?.notice === 'string' ? r.notice : '',
  });

  return {
    exams: {
      quarterly: normalizeRule(examsRaw.quarterly),
      halfYearly: normalizeRule(examsRaw.halfYearly),
      annual: normalizeRule(examsRaw.annual),
    },
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : undefined,
  };
}

export function loadCachedMarksWindowConfig(): MarksEntryWindowConfig {
  try {
    const raw = localStorage.getItem(MARKS_WINDOW_CACHE_KEY);
    if (!raw) return DEFAULT_MARKS_WINDOW_CONFIG;
    return normalizeMarksWindowConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_MARKS_WINDOW_CONFIG;
  }
}

export function saveCachedMarksWindowConfig(config: MarksEntryWindowConfig): void {
  try {
    localStorage.setItem(MARKS_WINDOW_CACHE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function formatLocalDateTimeDisplay(dt?: string): string {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return dt;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hh = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12 || 12;
  return `${dd}/${mm}/${yyyy} ${String(hh).padStart(2, '0')}:${min} ${ampm}`;
}

export interface EvaluatedExamEntryStatus {
  canEdit: boolean;
  reasonCode: 'open' | 'admin_closed' | 'before_start' | 'after_end' | 'school_locked';
  bannerTitle: string;
  bannerDetail: string;
  adminRule: ExamWindowRule;
  schoolLocked: boolean;
  schoolLockedAt?: string;
  schoolLockedBy?: string;
}

/**
 * Evaluates whether marks entry for a given exam is currently editable,
 * checking Block Admin's global open/close + Start/End time window AND the school's own Final Lock.
 */
export function evaluateExamEntryStatus(
  examType: ExamType,
  windowConfig: MarksEntryWindowConfig,
  schoolExamLocks?: Partial<Record<ExamType, ExamLockInfo>>,
  now: Date = new Date()
): EvaluatedExamEntryStatus {
  const adminRule =
    windowConfig?.exams?.[examType] ?? DEFAULT_MARKS_WINDOW_CONFIG.exams[examType];
  const lockInfo = schoolExamLocks?.[examType];
  const schoolLocked = Boolean(lockInfo?.locked);

  // 1. Admin manually closed entry
  if (!adminRule.isOpen) {
    return {
      canEdit: false,
      reasonCode: 'admin_closed',
      bannerTitle: 'ब्लॉक एडमिन द्वारा अंक प्रविष्टि बंद (लॉक) की गई है',
      bannerDetail:
        adminRule.notice?.trim() ||
        'इस परीक्षा की अंक प्रविष्टि वर्तमान में विकासखंड एडमिन (BEO/BRC) द्वारा बंद है। केवल एडमिन इसे पुनः खोल सकते हैं।',
      adminRule,
      schoolLocked,
      schoolLockedAt: lockInfo?.lockedAt,
      schoolLockedBy: lockInfo?.lockedBy,
    };
  }

  // 2. Admin scheduled a start time that hasn't arrived yet
  if (adminRule.startAt) {
    const startDate = new Date(adminRule.startAt);
    if (!Number.isNaN(startDate.getTime()) && now.getTime() < startDate.getTime()) {
      return {
        canEdit: false,
        reasonCode: 'before_start',
        bannerTitle: 'अंक प्रविष्टि का निर्धारित समय अभी शुरू नहीं हुआ है',
        bannerDetail: `अंक प्रविष्टि ${formatLocalDateTimeDisplay(adminRule.startAt)} से प्रारंभ होगी।${
          adminRule.notice?.trim() ? ` • ${adminRule.notice.trim()}` : ''
        }`,
        adminRule,
        schoolLocked,
        schoolLockedAt: lockInfo?.lockedAt,
        schoolLockedBy: lockInfo?.lockedBy,
      };
    }
  }

  // 3. Admin scheduled an end time that has passed (auto-closed!)
  if (adminRule.endAt) {
    const endDate = new Date(adminRule.endAt);
    if (!Number.isNaN(endDate.getTime()) && now.getTime() > endDate.getTime()) {
      return {
        canEdit: false,
        reasonCode: 'after_end',
        bannerTitle: 'निर्धारित समय-सीमा पूर्ण — अंक प्रविष्टि स्वतः बंद हो गई है',
        bannerDetail: `अंतिम समय-सीमा (${formatLocalDateTimeDisplay(adminRule.endAt)}) समाप्त हो चुकी है। डेटा में छेड़छाड़ रोकने हेतु प्रविष्टि लॉक है। पुनः खुलवाने के लिए ब्लॉक एडमिन से संपर्क करें।`,
        adminRule,
        schoolLocked,
        schoolLockedAt: lockInfo?.lockedAt,
        schoolLockedBy: lockInfo?.lockedBy,
      };
    }
  }

  // 4. School itself finalized & locked this exam's entry
  if (schoolLocked) {
    const lockedTimeStr = lockInfo?.lockedAt
      ? ` (${formatSyncTimestamp(lockInfo.lockedAt)})`
      : '';
    const byStr =
      lockInfo?.lockedBy === 'admin'
        ? 'ब्लॉक एडमिन द्वारा'
        : 'शाला द्वारा पूर्ण होने पर';
    return {
      canEdit: false,
      reasonCode: 'school_locked',
      bannerTitle: 'अंक प्रविष्टि लॉक (Final Locked) की जा चुकी है',
      bannerDetail: `यह परीक्षा ${byStr} लॉक की गई है${lockedTimeStr}। डेटा सुरक्षित है — संशोधन हेतु केवल ब्लॉक एडमिन (BRC) ही अनलॉक कर सकते हैं।`,
      adminRule,
      schoolLocked: true,
      schoolLockedAt: lockInfo?.lockedAt,
      schoolLockedBy: lockInfo?.lockedBy,
    };
  }

  // 5. Open for editing!
  const deadlineText = adminRule.endAt
    ? `अंतिम समय-सीमा: ${formatLocalDateTimeDisplay(adminRule.endAt)}`
    : 'अंक प्रविष्टि चालू है — पूर्ण होने पर डेटा को लॉक कर दें।';

  return {
    canEdit: true,
    reasonCode: 'open',
    bannerTitle: 'अंक प्रविष्टि खुली है',
    bannerDetail: adminRule.notice?.trim()
      ? `${deadlineText} • ${adminRule.notice.trim()}`
      : deadlineText,
    adminRule,
    schoolLocked: false,
  };
}

/**
 * Fetches Block Admin's global marks entry time-window config from Supabase (with local cache fallback).
 */
export async function fetchMarksWindowConfig(): Promise<MarksEntryWindowConfig> {
  const cached = loadCachedMarksWindowConfig();
  if (!isSupabaseConfigured || !supabase) return cached;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return cached;

  try {
    const { data, error } = await supabase
      .from('school_exam_sync')
      .select('settings_data, updated_at')
      .eq('udise_code', PORTAL_CONFIG_UDISE)
      .eq('academic_session', PORTAL_CONFIG_SESSION)
      .maybeSingle();

    if (error || !data) return cached;
    const settingsObj = (data.settings_data ?? {}) as Record<string, unknown>;
    if (!settingsObj.marksWindowConfig) return cached;

    const normalized = normalizeMarksWindowConfig(settingsObj.marksWindowConfig);
    saveCachedMarksWindowConfig(normalized);
    return normalized;
  } catch {
    return cached;
  }
}

/**
 * Saves Block Admin's global marks entry time-window config to Supabase so all schools enforce it immediately.
 */
export async function saveMarksWindowConfig(
  config: MarksEntryWindowConfig,
  updatedBy: string = 'admin'
): Promise<{ ok: boolean; config?: MarksEntryWindowConfig; message: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      message: 'इंटरनेट बंद है। अंक प्रविष्टि नियंत्रण सेव करने के लिए ऑनलाइन कनेक्ट करें।',
    };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }

  const nowIso = new Date().toISOString();
  const payloadConfig: MarksEntryWindowConfig = {
    ...normalizeMarksWindowConfig(config),
    updatedAt: nowIso,
    updatedBy,
  };

  try {
    const { error } = await supabase.from('school_exam_sync').upsert(
      {
        udise_code: PORTAL_CONFIG_UDISE,
        academic_session: PORTAL_CONFIG_SESSION,
        district: 'बेमेतरा',
        block: 'साजा',
        cluster: '__SYSTEM__',
        school_name: 'PORTAL_CONTROL_CONFIG',
        total_students: 0,
        students_data: [],
        marks_data: {},
        settings_data: {
          marksWindowConfig: payloadConfig,
        },
        updated_at: nowIso,
      },
      { onConflict: 'udise_code,academic_session' }
    );

    if (error) {
      return {
        ok: false,
        message: `नियंत्रण सेव करने में त्रुटि: ${error.message}`,
      };
    }

    saveCachedMarksWindowConfig(payloadConfig);
    return {
      ok: true,
      config: payloadConfig,
      message: 'अंक प्रविष्टि समय-सीमा एवं लॉक सेटिंग्स सफलतापूर्वक लागू हो गईं! सभी स्कूलों पर तुरंत प्रभावी।',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'नेटवर्क त्रुटि',
    };
  }
}

/**
 * Real-time subscription to Block Admin's global marks entry window config.
 */
export function subscribeToMarksWindowRealtime(
  onUpdate: (config: MarksEntryWindowConfig) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const channelName = `portal-config-live-${Math.random().toString(36).slice(2, 7)}`;

  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'school_exam_sync',
        filter: `udise_code=eq.${PORTAL_CONFIG_UDISE}`,
      },
      (payload) => {
        const rec = payload.new as { settings_data?: Record<string, unknown> } | undefined;
        if (rec?.settings_data?.marksWindowConfig) {
          const normalized = normalizeMarksWindowConfig(rec.settings_data.marksWindowConfig);
          saveCachedMarksWindowConfig(normalized);
          onUpdate(normalized);
        }
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

/**
 * Allows Block Admin to Lock or Unlock a specific school's Final Lock for a given exam directly in Supabase.
 */
export async function updateSchoolExamLockInCloud(
  record: CloudSchoolRecord,
  examType: ExamType,
  locked: boolean,
  actor: string = 'admin'
): Promise<{ ok: boolean; updatedRecord?: CloudSchoolRecord; message: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, message: 'इंटरनेट कनेक्शन बंद है।' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कनेक्शन उपलब्ध नहीं है।' };
  }

  const nowIso = new Date().toISOString();
  const prevSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(record.settings_data ?? {}),
  };
  const nextExamLocks: Partial<Record<ExamType, ExamLockInfo>> = {
    ...(prevSettings.examLocks ?? {}),
    [examType]: locked
      ? { locked: true, lockedAt: nowIso, lockedBy: actor }
      : { locked: false, lockedAt: nowIso, lockedBy: actor },
  };
  const nextSettings: AppSettings = {
    ...prevSettings,
    examLocks: nextExamLocks,
  };

  try {
    const { data, error } = await supabase
      .from('school_exam_sync')
      .update({
        settings_data: nextSettings,
        updated_at: nowIso,
      })
      .eq('id', record.id)
      .select('*')
      .single();

    if (error) {
      return { ok: false, message: `लॉक स्थिति बदलने में त्रुटि: ${error.message}` };
    }

    return {
      ok: true,
      updatedRecord: data as CloudSchoolRecord,
      message: locked
        ? `${record.school_name} की अंक प्रविष्टि लॉक कर दी गई।`
        : `${record.school_name} की अंक प्रविष्टि अनलॉक (खोल) दी गई।`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'नेटवर्क त्रुटि',
    };
  }
}
